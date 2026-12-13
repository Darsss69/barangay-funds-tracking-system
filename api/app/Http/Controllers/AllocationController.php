<?php

namespace App\Http\Controllers;

use App\Http\Requests\AllocationRequest;
use App\Http\Requests\AuditRequest;
use App\Http\Requests\DecisionRequest;
use App\Http\Requests\RefundRequest;
use App\Http\Requests\ReleaseRequest;
use App\Http\Resources\AllocationResource;
use App\Models\Allocation;
use App\Models\AuditLog;
use App\Models\Project;
use App\Models\Transaction;
use App\Models\User;
use App\Services\Ledger;
use App\Services\Workflow;
use App\Support\Fail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/** Cash advances: create -> approve -> release -> liquidate -> audit -> return change -> settled. */
class AllocationController extends Controller
{
    /** GET /allocations?status=&project_id=&custodian_id=&q=&year=&overdue=1 */
    public function index(Request $r)
    {
        $user = $r->user();
        $q = Ledger::withAllocationTotals(Allocation::query())
            ->with(['project.fund', 'custodian', 'approver', 'releaser', 'auditor'])
            ->when($user->hasRole(User::CUSTODIAN), fn ($q) => $q->where('custodian_id', $user->id))
            ->when($r->filled('status'), fn ($q) => $q->whereIn('status', explode(',', $r->string('status'))))
            ->when($r->filled('project_id'), fn ($q) => $q->where('project_id', $r->integer('project_id')))
            ->when($r->filled('custodian_id'), fn ($q) => $q->where('custodian_id', $r->integer('custodian_id')))
            ->when($r->filled('year'), fn ($q) => $q->whereHas('project.fund', fn ($f) => $f->where('fiscal_year', $r->integer('year'))))
            ->when($r->boolean('overdue'), fn ($q) => $q
                ->whereIn('status', ['released', 'liquidating', 'returned_for_correction'])
                ->whereDate('due_date', '<', today()))
            ->when($r->filled('q'), function ($q) use ($r) {
                $term = '%'.$r->string('q').'%';
                $q->where(fn ($w) => $w->where('code', 'like', $term)->orWhere('purpose', 'like', $term)
                    ->orWhereHas('custodian', fn ($c) => $c->where('name', 'like', $term))
                    ->orWhereHas('project', fn ($p) => $p->where('name', 'like', $term)->orWhere('code', 'like', $term)));
            })
            ->orderByDesc('created_at')->orderByDesc('id');

        // Totals for the summary cards cover every matching cash advance, not only the page shown.
        $ids = (clone $q)->reorder()->select('allocations.id');
        $sums = Transaction::posted()->whereIn('allocation_id', $ids)
            ->selectRaw('type, SUM(amount) as total')->groupBy('type')->pluck('total', 'type')
            ->map(fn ($v) => Ledger::cents($v));
        $released = $sums[Transaction::RELEASE] ?? 0;
        $spent = $sums[Transaction::EXPENSE] ?? 0;
        $returned = $sums[Transaction::REFUND] ?? 0;
        $overdue = (clone $q)->reorder()
            ->whereIn('status', ['released', 'liquidating', 'returned_for_correction'])
            ->whereDate('due_date', '<', today())->count();

        return AllocationResource::collection($this->listOrPage($q, $r))->additional(['totals' => [
            'released' => Ledger::money($released),
            'spent' => Ledger::money($spent),
            'balance' => Ledger::money($released - $spent - $returned),
            'overdue' => $overdue,
        ]]);
    }

    public function show(Request $r, Allocation $allocation)
    {
        Gate::authorize('view', $allocation);

        return $this->detail($allocation);
    }

    public function store(AllocationRequest $r)
    {
        $project = Project::findOrFail($r->integer('project_id'));
        Gate::authorize('allocate', $project);

        $allocation = DB::transaction(function () use ($r, $project) {
            Project::whereKey($project->id)->lockForUpdate()->first();
            $this->ensureWithinBudget($project, $r->input('amount'));
            $a = Allocation::create($r->validated() + ['status' => 'for_approval']);
            AuditLog::record('created', $a, null, $a->only('code', 'project_id', 'custodian_id', 'purpose', 'amount', 'due_date'));
            Workflow::refreshProject($project);

            return $a;
        });

        return $this->detail($allocation)->response()->setStatusCode(201);
    }

    public function update(AllocationRequest $r, Allocation $allocation)
    {
        Gate::authorize('update', $allocation);
        DB::transaction(function () use ($r, $allocation) {
            Project::whereKey($allocation->project_id)->lockForUpdate()->first();
            $this->ensureWithinBudget($allocation->project, $r->input('amount'), $allocation->id);
            $this->saveWithLog($allocation, $r->validated(), 'updated');
        });

        return $this->detail($allocation);
    }

    public function approve(DecisionRequest $r, Allocation $allocation)
    {
        Gate::authorize('decide', $allocation);
        DB::transaction(fn () => $this->saveWithLog($allocation, [
            'status' => 'approved', 'approved_by' => $r->user()->id, 'approved_at' => now(),
            'decision_remarks' => $r->input('remarks'),
        ], 'approved'));

        return $this->detail($allocation);
    }

    /** Rejected cash advances are cancelled (with the Punong Barangay's remarks). */
    public function reject(DecisionRequest $r, Allocation $allocation)
    {
        Gate::authorize('decide', $allocation);
        DB::transaction(function () use ($r, $allocation) {
            $this->saveWithLog($allocation, ['status' => 'cancelled', 'decision_remarks' => $r->input('remarks')], 'rejected');
            Workflow::refreshProject($allocation->project);
        });

        return $this->detail($allocation);
    }

    public function cancel(DecisionRequest $r, Allocation $allocation)
    {
        Gate::authorize('cancel', $allocation);
        DB::transaction(function () use ($r, $allocation) {
            $this->saveWithLog($allocation, ['status' => 'cancelled', 'decision_remarks' => $r->input('remarks')], 'cancelled');
            Workflow::refreshProject($allocation->project);
        });

        return $this->detail($allocation);
    }

    /** Treasurer hands the cash/check to the custodian. Amount always equals the approved amount. */
    public function release(ReleaseRequest $r, Allocation $allocation)
    {
        Gate::authorize('release', $allocation);
        DB::transaction(function () use ($r, $allocation) {
            $a = Allocation::whereKey($allocation->id)->lockForUpdate()->first();
            if ($a->status !== 'approved') {
                Fail::with('status', 'This cash advance was already released.');
            }
            $d = $r->validated();
            $t = Transaction::create([
                'type' => Transaction::RELEASE, 'fund_id' => $a->project->fund_id, 'project_id' => $a->project_id,
                'allocation_id' => $a->id, 'amount' => $a->amount, 'transaction_date' => $d['transaction_date'],
                'reference_no' => $d['dv_no'], 'recorded_by' => $r->user()->id,
            ]);
            $t->releaseDetail()->create([
                'dv_no' => $d['dv_no'], 'payment_mode' => $d['payment_mode'],
                'check_no' => $d['payment_mode'] === 'check' ? $d['check_no'] : null,
                'received_by_name' => $d['received_by_name'],
            ]);
            AuditLog::record('created', $t, null, ['type' => 'release', 'amount' => $t->amount, 'dv_no' => $d['dv_no']]);
            $this->saveWithLog($a, ['status' => 'released', 'released_by' => $r->user()->id, 'released_at' => now()], 'released');
            Workflow::refreshProject($a->project);
        });

        return $this->detail($allocation);
    }

    /** Custodian (or treasurer) sends the liquidation to the auditor. */
    public function submit(Request $r, Allocation $allocation)
    {
        Gate::authorize('liquidate', $allocation);
        DB::transaction(function () use ($allocation) {
            $flagged = $allocation->expenses()->posted()
                ->whereHas('expenseDetail', fn ($d) => $d->where('review_status', 'rejected'))->count();
            if ($flagged > 0) {
                Fail::with('status', "Correct or void the $flagged flagged expense(s) before submitting again.");
            }
            $this->saveWithLog($allocation, ['status' => 'submitted', 'liquidation_submitted_at' => now()], 'liquidation_submitted');
        });

        return $this->detail($allocation);
    }

    /** Auditor reviews every expense line, then approves or returns the liquidation. */
    public function audit(AuditRequest $r, Allocation $allocation)
    {
        Gate::authorize('audit', $allocation);
        DB::transaction(function () use ($r, $allocation) {
            $expenses = $allocation->expenses()->posted()->with('expenseDetail')->get()->keyBy('id');
            $lines = collect($r->input('lines'))->keyBy('transaction_id');

            $missing = $expenses->keys()->diff($lines->keys());
            $unknown = $lines->keys()->diff($expenses->keys());
            if ($missing->isNotEmpty() || $unknown->isNotEmpty()) {
                Fail::with('lines', 'Review every expense line of this liquidation (and only those).');
            }
            $anyRejected = $lines->contains(fn ($l) => $l['review_status'] === 'rejected');
            if ($r->input('decision') === 'approve' && $anyRejected) {
                Fail::with('decision', 'You flagged at least one line. Return the liquidation for correction instead.');
            }

            foreach ($lines as $id => $line) {
                $detail = $expenses[$id]->expenseDetail;
                $detail->update([
                    'review_status' => $line['review_status'],
                    'review_remarks' => $line['review_remarks'] ?? null,
                ]);
            }

            if ($r->input('decision') === 'approve') {
                $this->saveWithLog($allocation, [
                    'status' => 'audited', 'audited_by' => $r->user()->id, 'audited_at' => now(),
                    'audit_remarks' => $r->input('remarks'),
                ], 'audited');
                // Nothing left to return? Then it is settled right away.
                if (Ledger::allocationCents($allocation)['balance'] === 0) {
                    $this->saveWithLog($allocation, ['status' => 'settled'], 'settled');
                    Workflow::refreshProject($allocation->project);
                }
            } else {
                $this->saveWithLog($allocation, [
                    'status' => 'returned_for_correction', 'audit_remarks' => $r->input('remarks'),
                ], 'returned_for_correction');
            }
        });

        return $this->detail($allocation);
    }

    /** Treasurer records the returned change; the bills and coins must add up exactly. */
    public function refund(RefundRequest $r, Allocation $allocation)
    {
        Gate::authorize('refund', $allocation);
        DB::transaction(function () use ($r, $allocation) {
            $a = Allocation::whereKey($allocation->id)->lockForUpdate()->first();
            $required = Ledger::allocationCents($a)['balance'];
            if ($required <= 0) {
                Fail::with('denominations', 'There is no change to return for this cash advance.');
            }

            $rows = collect($r->input('denominations'))
                ->map(fn ($d) => [
                    'kind' => $d['kind'],
                    'denomination' => Ledger::money(Ledger::cents($d['denomination'])),
                    'quantity' => (int) $d['quantity'],
                    'subtotal_cents' => Ledger::cents($d['denomination']) * (int) $d['quantity'],
                ])
                ->filter(fn ($d) => $d['quantity'] > 0);
            $counted = $rows->sum('subtotal_cents');

            if ($counted !== $required) {
                Fail::with('denominations', sprintf('The bills and coins add up to ₱%s, but the change to return is exactly ₱%s.',
                    number_format($counted / 100, 2), number_format($required / 100, 2)));
            }

            $t = Transaction::create([
                'type' => Transaction::REFUND, 'fund_id' => $a->project->fund_id, 'project_id' => $a->project_id,
                'allocation_id' => $a->id, 'amount' => Ledger::money($required),
                'transaction_date' => $r->input('transaction_date'), 'reference_no' => $r->input('or_no'),
                'recorded_by' => $r->user()->id,
            ]);
            $refund = $t->refundDetail()->create(['or_no' => $r->input('or_no'), 'received_by' => $r->user()->id]);
            foreach ($rows as $row) {
                $refund->denominations()->create([
                    'kind' => $row['kind'], 'denomination' => $row['denomination'], 'quantity' => $row['quantity'],
                    'subtotal' => Ledger::money($row['subtotal_cents']),
                ]);
            }
            AuditLog::record('refund_recorded', $t, null, [
                'amount' => $t->amount, 'or_no' => $r->input('or_no'),
                'denominations' => $rows->map(fn ($d) => "{$d['quantity']} x ₱{$d['denomination']} {$d['kind']}")->values()->all(),
            ]);
            $this->saveWithLog($a, ['status' => 'settled'], 'settled');
            Workflow::refreshProject($a->project);
        });

        return $this->detail($allocation);
    }

    // ---------------------------------------------------------------- helpers

    private function detail(Allocation $allocation): AllocationResource
    {
        $fresh = Ledger::withAllocationTotals(Allocation::whereKey($allocation->id))
            ->with([
                'project.fund', 'custodian', 'approver', 'releaser', 'auditor',
                'release.releaseDetail', 'release.recorder', 'release.voider',
                'expenses' => fn ($q) => $q->with(['expenseDetail', 'recorder', 'voider', 'project', 'allocation'])
                    ->orderBy('transaction_date')->orderBy('id'),
                'refunds' => fn ($q) => $q->with(['refundDetail.receiver', 'denominations', 'recorder', 'voider']),
            ])->firstOrFail();

        return new AllocationResource($fresh);
    }

    /** Total of all cash advances can never exceed the project budget. */
    private function ensureWithinBudget(Project $project, mixed $amount, ?int $excludeAllocationId = null): void
    {
        $remaining = Ledger::projectCents($project->fresh(), $excludeAllocationId)['remaining'];
        if (Ledger::cents($amount) > $remaining) {
            Fail::with('amount', sprintf('The amount is more than what is left of the project budget (₱%s).',
                number_format($remaining / 100, 2)));
        }
    }

    private function saveWithLog(Allocation $a, array $changes, string $action): void
    {
        $a->fill($changes);
        $new = $a->getDirty();
        $old = array_intersect_key($a->getOriginal(), $new);
        $a->save();
        AuditLog::record($action, $a, $old, $new);
    }
}
