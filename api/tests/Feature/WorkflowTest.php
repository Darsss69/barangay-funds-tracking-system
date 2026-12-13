<?php

namespace Tests\Feature;

use App\Models\Allocation;
use App\Models\AuditLog;
use App\Models\Fund;
use App\Models\Project;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The process from the professor's scenario, and the business rules that protect it.
 * Runs on an in-memory SQLite database (see phpunit.xml) — the real database is never touched.
 */
class WorkflowTest extends TestCase
{
    use RefreshDatabase;

    private User $admin, $captain, $treasurer, $yabo, $juan, $auditor;

    private Fund $bdf;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->admin = User::factory()->role('admin')->create();
        $this->captain = User::factory()->role('punong_barangay')->create();
        $this->treasurer = User::factory()->role('treasurer')->create();
        $this->yabo = User::factory()->role('custodian')->create(['name' => 'Yabo']);
        $this->juan = User::factory()->role('custodian')->create(['name' => 'Juan Dela Cruz']);
        $this->auditor = User::factory()->role('auditor')->create();
        $this->bdf = Fund::create(['code' => 'BDF-2026', 'name' => 'BDF 20%', 'source' => 'IRA', 'fiscal_year' => 2026, 'appropriation' => 640000]);
    }

    // ------------------------------------------------------------------ the whole story

    public function test_professor_scenario_end_to_end(): void
    {
        $project = $this->approvedProject(500000);
        $this->assertSame('PRJ-2026-001', $project->code);

        $yaboCa = $this->approvedAllocation($project, $this->yabo, 100000);
        $juanCa = $this->approvedAllocation($project, $this->juan, 400000);
        $this->assertSame('CA-2026-001', $yaboCa->code);

        // Yabo: ₱100,000 released, 330 bags x ₱300 = ₱99,000 spent, ₱1,000 returned.
        $this->release($yaboCa);
        $this->assertSame('ongoing', $project->fresh()->status);
        $this->as($this->yabo)->addExpense($yaboCa, 330, 300)->assertCreated()
            ->assertJsonPath('data.amount', '99000.00')
            ->assertJsonPath('data.details.receipt_url', fn ($url) => str_contains($url, '/receipt'));
        $this->as($this->yabo)->postJson("/api/allocations/{$yaboCa->id}/submit")->assertOk()
            ->assertJsonPath('data.status', 'submitted');
        $this->approveAudit($yaboCa)->assertJsonPath('data.status', 'audited')
            ->assertJsonPath('data.summary.balance', '1000.00');

        $this->as($this->treasurer)->postJson("/api/allocations/{$yaboCa->id}/refund", $this->refundBody([
            ['bill', 500, 1], ['bill', 100, 3], ['bill', 50, 4],
        ]))->assertOk()->assertJsonPath('data.status', 'settled');

        $refund = Transaction::where('type', 'refund')->first();
        $this->assertSame('1000.00', $refund->amount);
        $this->assertCount(3, $refund->denominations);

        // Juan spends exactly his ₱400,000, so audit settles it immediately (nothing to return).
        $this->release($juanCa);
        $this->as($this->juan)->addExpense($juanCa, 400, 1000)->assertCreated();
        $this->as($this->juan)->postJson("/api/allocations/{$juanCa->id}/submit")->assertOk();
        $this->approveAudit($juanCa)->assertJsonPath('data.status', 'settled');

        // Every cash advance settled -> For closing -> Closed -> Archived.
        $this->assertSame('for_closing', $project->fresh()->status);
        $this->as($this->captain)->postJson("/api/projects/{$project->id}/close")->assertOk()
            ->assertJsonPath('data.status', 'closed')
            ->assertJsonPath('data.summary.spent', '499000.00')
            ->assertJsonPath('data.summary.returned', '1000.00');
        $this->as($this->admin)->postJson("/api/projects/{$project->id}/archive")->assertOk()
            ->assertJsonPath('data.status', 'archived')
            ->assertJsonPath('data.is_read_only', true);

        // Closed project gives back the unspent ₱1,000 to the fund: 640,000 - 499,000.
        $this->as($this->treasurer)->getJson('/api/funds')->assertJsonPath('data.0.summary.available', '141000.00');

        // History was written for each step.
        foreach (['created', 'submitted', 'approved', 'released', 'expense_recorded', 'liquidation_submitted', 'audited', 'refund_recorded', 'settled', 'closed', 'archived'] as $action) {
            $this->assertTrue(AuditLog::where('action', $action)->exists(), "missing audit log: $action");
        }

        // Archive search by name and year.
        $this->as($this->captain)->getJson('/api/projects?archived=1&year=2026&q=Hall')->assertJsonCount(1, 'data');
    }

    // ------------------------------------------------------------------ required rules

    public function test_allocations_cannot_exceed_the_project_budget(): void
    {
        $project = $this->approvedProject(500000);
        $this->createAllocation($project, $this->yabo, 100000)->assertCreated();

        $this->createAllocation($project, $this->juan, 400000.01)
            ->assertUnprocessable()->assertJsonValidationErrors('amount');
        $this->createAllocation($project, $this->juan, 400000)->assertCreated();
        $this->assertSame(2, Allocation::count());
    }

    public function test_expenses_cannot_exceed_the_released_amount(): void
    {
        $ca = $this->approvedAllocation($this->approvedProject(500000), $this->yabo, 100000);
        $this->release($ca);

        $this->as($this->yabo)->addExpense($ca, 330, 300)->assertCreated();              // ₱99,000
        $this->as($this->yabo)->addExpense($ca, 2, 600)                                   // ₱1,200 > ₱1,000 left
            ->assertUnprocessable()->assertJsonValidationErrors('amount');
        $this->as($this->yabo)->addExpense($ca, 2, 500)->assertCreated();                 // exactly ₱1,000 is fine
        $this->assertCount(2, Storage::disk('local')->allFiles(), 'rejected upload was cleaned up');
    }

    public function test_denominations_must_equal_the_change_exactly(): void
    {
        $ca = $this->auditedAllocationWithChange();   // ₱1,000 to return

        $this->as($this->treasurer)->postJson("/api/allocations/{$ca->id}/refund", $this->refundBody([
            ['bill', 500, 1], ['bill', 100, 3], ['bill', 50, 3],                           // ₱950
        ]))->assertUnprocessable()->assertJsonValidationErrors('denominations');

        $this->as($this->treasurer)->postJson("/api/allocations/{$ca->id}/refund", $this->refundBody([
            ['bill', 300, 3],                                                              // no ₱300 bill
        ]))->assertUnprocessable();

        $this->as($this->treasurer)->postJson("/api/allocations/{$ca->id}/refund", $this->refundBody([
            ['bill', 500, 1], ['bill', 200, 2], ['coin', 20, 4], ['coin', 0.25, 80],     // 500+400+80+20
        ]))->assertOk()->assertJsonPath('data.status', 'settled');
    }

    public function test_custodian_sees_only_their_own_cash_advances(): void
    {
        $project = $this->approvedProject(500000);
        $mine = $this->approvedAllocation($project, $this->yabo, 100000);
        $theirs = $this->approvedAllocation($project, $this->juan, 400000);
        $this->release($theirs);
        $this->as($this->juan)->addExpense($theirs, 10, 100)->assertCreated();
        $juansExpense = Transaction::where('type', 'expense')->first();

        $this->as($this->yabo)->getJson('/api/allocations')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $mine->id);
        $this->as($this->yabo)->getJson("/api/allocations/{$theirs->id}")->assertForbidden();
        $this->as($this->yabo)->getJson("/api/expenses/{$juansExpense->id}/receipt")->assertForbidden();
        $this->as($this->yabo)->getJson('/api/transactions')->assertJsonCount(0, 'data');
        $this->as($this->yabo)->getJson("/api/projects/{$project->id}")->assertOk()
            ->assertJsonCount(1, 'data.allocations');
        $this->as($this->yabo)->addExpense($theirs, 1, 1)->assertForbidden();

        $this->as($this->juan)->getJson("/api/expenses/{$juansExpense->id}/receipt")->assertOk();
        $this->as($this->auditor)->getJson('/api/allocations')->assertJsonCount(2, 'data');
    }

    public function test_project_cannot_close_until_every_cash_advance_is_settled(): void
    {
        $project = $this->approvedProject(500000);
        $ca = $this->approvedAllocation($project, $this->yabo, 100000);
        $this->release($ca);

        $this->as($this->captain)->postJson("/api/projects/{$project->id}/close")
            ->assertUnprocessable()->assertJsonValidationErrors('status');
        $this->assertSame('ongoing', $project->fresh()->status);
    }

    // ------------------------------------------------------------------ more protection

    public function test_project_budget_cannot_exceed_the_fund_balance(): void
    {
        $this->approvedProject(600000);
        $this->as($this->treasurer)->postJson('/api/projects', $this->projectBody(40000.01))
            ->assertUnprocessable()->assertJsonValidationErrors('budget');
        $this->as($this->treasurer)->postJson('/api/projects', $this->projectBody(40000))->assertCreated();
    }

    public function test_roles_are_enforced(): void
    {
        $project = $this->draftProject(1000);
        $this->as($this->treasurer)->postJson("/api/projects/{$project->id}/submit")->assertOk();
        $this->as($this->treasurer)->postJson("/api/projects/{$project->id}/approve")->assertForbidden();
        $this->as($this->auditor)->postJson('/api/projects', $this->projectBody(10))->assertForbidden();
        $this->as($this->captain)->postJson("/api/projects/{$project->id}/reject")
            ->assertUnprocessable()->assertJsonValidationErrors('remarks');      // reason required
        $this->as($this->captain)->postJson("/api/projects/{$project->id}/reject", ['remarks' => 'Lacks details'])
            ->assertOk()->assertJsonPath('data.status', 'rejected');
        $this->as($this->juan)->getJson('/api/users')->assertForbidden();
        $this->as($this->juan)->getJson('/api/reports/daily')->assertForbidden();
        $this->as($this->juan)->getJson('/api/funds')->assertForbidden();
        $this->as($this->auditor)->getJson('/api/funds')->assertOk();
    }

    public function test_void_keeps_the_row_but_removes_it_from_totals(): void
    {
        $ca = $this->approvedAllocation($this->approvedProject(500000), $this->yabo, 100000);
        $this->release($ca);
        $this->as($this->yabo)->addExpense($ca, 10, 100)->assertCreated();
        $expense = Transaction::where('type', 'expense')->first();

        $this->as($this->yabo)->postJson("/api/transactions/{$expense->id}/void", ['reason' => 'Wrong amount'])->assertForbidden();
        $this->as($this->treasurer)->postJson("/api/transactions/{$expense->id}/void", ['reason' => 'Wrong amount'])
            ->assertOk()->assertJsonPath('data.status', 'void');

        $this->assertDatabaseHas('transactions', ['id' => $expense->id, 'status' => 'void']);
        $this->as($this->treasurer)->getJson("/api/allocations/{$ca->id}")->assertJsonPath('data.summary.spent', '0.00');
        $this->assertTrue(AuditLog::where('action', 'voided')->exists());
    }

    public function test_lists_are_paged_and_cash_advance_totals_cover_every_page(): void
    {
        $project = $this->approvedProject(500000);
        $yaboCa = $this->approvedAllocation($project, $this->yabo, 100000);
        $this->approvedAllocation($project, $this->juan, 400000);
        $this->release($yaboCa);
        $this->as($this->yabo)->addExpense($yaboCa, 330, 300)->assertCreated();

        // One cash advance per page, but the summary totals still count both.
        $this->as($this->treasurer)->getJson('/api/allocations?per_page=1&page=2')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('totals.released', '100000.00')
            ->assertJsonPath('totals.spent', '99000.00')
            ->assertJsonPath('totals.balance', '1000.00')
            ->assertJsonPath('totals.overdue', 0);

        $this->draftProject(1000);
        $this->as($this->treasurer)->getJson('/api/projects?per_page=1')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('meta.total', 2);

        // Without per_page (drop-downs, Reports) the full list comes back, unpaged.
        $this->as($this->treasurer)->getJson('/api/projects')->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonMissingPath('meta');
    }

    public function test_auditor_can_return_a_liquidation_for_correction(): void
    {
        $ca = $this->approvedAllocation($this->approvedProject(500000), $this->yabo, 100000);
        $this->release($ca);
        $this->as($this->yabo)->addExpense($ca, 330, 300)->assertCreated();
        $this->as($this->yabo)->postJson("/api/allocations/{$ca->id}/submit")->assertOk();
        $line = Transaction::where('type', 'expense')->first();

        $this->as($this->auditor)->postJson("/api/allocations/{$ca->id}/audit", [
            'decision' => 'return', 'remarks' => 'Receipt is blurry',
            'lines' => [['transaction_id' => $line->id, 'review_status' => 'rejected', 'review_remarks' => 'Unreadable']],
        ])->assertOk()->assertJsonPath('data.status', 'returned_for_correction');

        // Cannot resubmit until the flagged line is corrected.
        $this->as($this->yabo)->postJson("/api/allocations/{$ca->id}/submit")->assertUnprocessable();
        $this->as($this->yabo)->post("/api/expenses/{$line->id}", $this->expenseBody(330, 300, withFile: true), ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('data.details.review_status', 'pending');
        $this->as($this->yabo)->postJson("/api/allocations/{$ca->id}/submit")->assertOk();
    }

    public function test_receipts_require_sign_in(): void
    {
        $ca = $this->approvedAllocation($this->approvedProject(500000), $this->yabo, 100000);
        $this->release($ca);
        $this->as($this->yabo)->addExpense($ca, 1, 100)->assertCreated();
        $id = Transaction::where('type', 'expense')->value('id');

        $this->app['auth']->forgetGuards();
        $this->getJson("/api/expenses/{$id}/receipt")->assertUnauthorized();
    }

    public function test_two_step_sign_in_still_works_and_is_logged(): void
    {
        config(['app.debug' => true]);
        $res = $this->postJson('/api/auth/login', ['email' => $this->yabo->email, 'password' => 'password'])
            ->assertOk()->assertJsonStructure(['token', 'email', 'dev_code']);

        $this->postJson('/api/auth/verify-otp', ['token' => $res['token'], 'code' => $res['dev_code']])
            ->assertOk()->assertJsonPath('user.role', 'custodian')->assertJsonPath('user.role_label', 'Custodian');
        $this->assertTrue(AuditLog::where('action', 'login')->where('user_id', $this->yabo->id)->exists());
    }

    // ------------------------------------------------------------------ helpers

    private function as(User $u): static
    {
        Sanctum::actingAs($u);

        return $this;
    }

    private function projectBody(float $budget): array
    {
        return ['name' => 'Barangay Hall Repair 2026', 'fund_id' => $this->bdf->id, 'budget' => $budget,
            'start_date' => today()->toDateString(), 'target_end_date' => today()->addMonth()->toDateString()];
    }

    private function draftProject(float $budget): Project
    {
        $id = $this->as($this->treasurer)->postJson('/api/projects', $this->projectBody($budget))->assertCreated()->json('data.id');

        return Project::find($id);
    }

    private function approvedProject(float $budget): Project
    {
        $p = $this->draftProject($budget);
        $this->as($this->treasurer)->postJson("/api/projects/{$p->id}/submit")->assertOk();
        $this->as($this->captain)->postJson("/api/projects/{$p->id}/approve", ['remarks' => 'OK'])->assertOk();

        return $p->fresh();
    }

    private function createAllocation(Project $p, User $custodian, float $amount)
    {
        return $this->as($this->treasurer)->postJson('/api/allocations', [
            'project_id' => $p->id, 'custodian_id' => $custodian->id, 'purpose' => 'Materials',
            'amount' => $amount, 'due_date' => today()->addDays(14)->toDateString(),
        ]);
    }

    private function approvedAllocation(Project $p, User $custodian, float $amount): Allocation
    {
        $id = $this->createAllocation($p, $custodian, $amount)->assertCreated()->json('data.id');
        $this->as($this->captain)->postJson("/api/allocations/{$id}/approve")->assertOk();

        return Allocation::find($id);
    }

    private function release(Allocation $a): void
    {
        $this->as($this->treasurer)->postJson("/api/allocations/{$a->id}/release", [
            'dv_no' => 'DV-'.$a->id, 'transaction_date' => today()->toDateString(),
            'payment_mode' => 'check', 'check_no' => '0001', 'received_by_name' => 'Custodian',
        ])->assertOk()->assertJsonPath('data.status', 'released');
    }

    private function expenseBody(float $qty, float $unitCost, bool $withFile = true): array
    {
        return [
            'item_description' => 'Portland cement', 'quantity' => $qty, 'unit' => 'bags', 'unit_cost' => $unitCost,
            'supplier' => 'JMR Hardware', 'receipt_no' => 'SI-'.random_int(1000, 9999),
            'transaction_date' => today()->toDateString(),
        ] + ($withFile ? ['receipt' => UploadedFile::fake()->create('receipt.pdf', 120, 'application/pdf')] : []);
    }

    private function addExpense(Allocation $a, float $qty, float $unitCost)
    {
        return $this->post("/api/allocations/{$a->id}/expenses", $this->expenseBody($qty, $unitCost), ['Accept' => 'application/json']);
    }

    private function approveAudit(Allocation $a)
    {
        $lines = Transaction::where('allocation_id', $a->id)->where('type', 'expense')->posted()->pluck('id')
            ->map(fn ($id) => ['transaction_id' => $id, 'review_status' => 'approved'])->all();

        return $this->as($this->auditor)->postJson("/api/allocations/{$a->id}/audit", ['decision' => 'approve', 'lines' => $lines])->assertOk();
    }

    private function auditedAllocationWithChange(): Allocation
    {
        $ca = $this->approvedAllocation($this->approvedProject(500000), $this->yabo, 100000);
        $this->release($ca);
        $this->as($this->yabo)->addExpense($ca, 330, 300)->assertCreated();
        $this->as($this->yabo)->postJson("/api/allocations/{$ca->id}/submit")->assertOk();
        $this->approveAudit($ca);

        return $ca->fresh();
    }

    /** @param array<array{0: string, 1: float, 2: int}> $rows [kind, denomination, quantity] */
    private function refundBody(array $rows): array
    {
        return [
            'or_no' => 'OR-0001', 'transaction_date' => today()->toDateString(),
            'denominations' => array_map(fn ($r) => ['kind' => $r[0], 'denomination' => $r[1], 'quantity' => $r[2]], $rows),
        ];
    }
}
