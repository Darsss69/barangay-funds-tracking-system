<?php

namespace Database\Seeders;

use App\Models\Allocation;
use App\Models\AuditLog;
use App\Models\Fund;
use App\Models\Project;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

/**
 * Walks the sample data through the real process:
 * project -> approval -> allocations -> release -> expenses -> audit -> refund -> settle -> close -> archive.
 */
class DemoWorkflowSeeder extends Seeder
{
    private array $u = [];

    public function run(): void
    {
        $this->u = User::pluck('id', 'email')->all();
        $this->copyReceipts();

        $this->archivedStreetLighting2025();
        $this->barangayHallRepair2026();
        $this->drainageForApproval2026();
        $this->collections2026();
    }

    // ------------------------------------------------------------------ projects

    /** PRJ-2026-001: the professor's scenario (₱500,000; Yabo ₱100,000 cement; Juan ₱400,000). */
    private function barangayHallRepair2026(): void
    {
        $fund = Fund::where('code', 'BDF-2026')->first();

        $project = $this->make(Project::class, [
            'code' => 'PRJ-2026-001',
            'name' => 'Barangay Hall Repair 2026',
            'description' => 'Repair of the barangay hall: floor slab, roofing, ceiling, and repainting.',
            'fund_id' => $fund->id, 'budget' => 500000, 'status' => 'ongoing',
            'start_date' => '2026-10-05', 'target_end_date' => '2026-12-31',
            'created_by' => $this->id('treasurer'),
            'submitted_at' => '2026-10-01 09:30:00',
            'approved_by' => $this->id('punong.barangay'), 'approved_at' => '2026-10-03 10:00:00',
            'decision_remarks' => 'Approved. Proceed with the repair as planned.',
        ], '2026-10-01 09:00:00');
        $this->log('treasurer', 'created', $project, null, ['budget' => '500000.00', 'status' => 'draft'], '2026-10-01 09:00:00');
        $this->log('treasurer', 'submitted', $project, ['status' => 'draft'], ['status' => 'for_approval'], '2026-10-01 09:30:00');
        $this->log('punong.barangay', 'approved', $project, ['status' => 'for_approval'], ['status' => 'approved'], '2026-10-03 10:00:00');

        // --- Allocation 1: Yabo, ₱100,000 for cement — fully settled ---
        $yabo = $this->make(Allocation::class, [
            'code' => 'CA-2026-001', 'project_id' => $project->id, 'custodian_id' => $this->id('yabo'),
            'purpose' => 'Purchase of cement for floor slab repair', 'amount' => 100000,
            'due_date' => '2026-10-31', 'status' => 'settled',
            'approved_by' => $this->id('punong.barangay'), 'approved_at' => '2026-10-05 09:00:00',
            'released_by' => $this->id('treasurer'), 'released_at' => '2026-10-06 10:00:00',
            'liquidation_submitted_at' => '2026-10-10 15:00:00',
            'audited_by' => $this->id('auditor'), 'audited_at' => '2026-10-13 11:00:00',
            'audit_remarks' => 'Receipt matches the quantity and unit cost. Approved.',
        ], '2026-10-04 14:00:00');
        $this->log('treasurer', 'created', $yabo, null, ['amount' => '100000.00', 'custodian' => 'Yabo'], '2026-10-04 14:00:00');
        $this->log('punong.barangay', 'approved', $yabo, ['status' => 'for_approval'], ['status' => 'approved'], '2026-10-05 09:00:00');
        $this->release($yabo, 'DV-2026-10-001', '0004521', 'Yabo', '2026-10-06', '2026-10-06 10:00:00');
        $this->expense($yabo, 'yabo', '2026-10-08', 'Portland cement, 40 kg', 330, 'bags', 300,
            'JMR Hardware & Construction Supply', 'SI-004512', 'si-004512-cement.png', 'approved', '2026-10-08 16:00:00');
        $this->log('yabo', 'liquidation_submitted', $yabo, ['status' => 'liquidating'], ['status' => 'submitted'], '2026-10-10 15:00:00');
        $this->log('auditor', 'audited', $yabo, ['status' => 'submitted'], ['status' => 'audited'], '2026-10-13 11:00:00');
        $this->refund($yabo, 'OR-0007202', '2026-10-14', [[500, 1], [100, 3], [50, 4]], '2026-10-14 09:30:00');
        $this->log('treasurer', 'settled', $yabo, ['status' => 'audited'], ['status' => 'settled'], '2026-10-14 09:31:00');

        // --- Allocation 2: Juan Dela Cruz, ₱400,000 — liquidation still in progress ---
        $juan = $this->make(Allocation::class, [
            'code' => 'CA-2026-002', 'project_id' => $project->id, 'custodian_id' => $this->id('juan'),
            'purpose' => 'Other construction materials and labor', 'amount' => 400000,
            'due_date' => '2026-12-15', 'status' => 'liquidating',
            'approved_by' => $this->id('punong.barangay'), 'approved_at' => '2026-10-05 09:05:00',
            'released_by' => $this->id('treasurer'), 'released_at' => '2026-10-06 10:15:00',
        ], '2026-10-04 14:10:00');
        $this->log('treasurer', 'created', $juan, null, ['amount' => '400000.00', 'custodian' => 'Juan Dela Cruz'], '2026-10-04 14:10:00');
        $this->log('punong.barangay', 'approved', $juan, ['status' => 'for_approval'], ['status' => 'approved'], '2026-10-05 09:05:00');
        $this->release($juan, 'DV-2026-10-002', '0004522', 'Juan Dela Cruz', '2026-10-06', '2026-10-06 10:15:00');
        $this->expense($juan, 'juan', '2026-10-12', 'Marine plywood 1/2 in.', 80, 'sheets', 1250,
            'Golden Lumber Trading', 'SI-118734', 'si-118734-plywood.png', 'pending', '2026-10-12 17:00:00');
        $this->expense($juan, 'juan', '2026-10-15', 'GI roofing sheet, ga. 26', 60, 'pcs', 850,
            'JMR Hardware & Construction Supply', 'SI-004601', 'si-004601-roofing.png', 'pending', '2026-10-15 17:00:00');
        $this->expense($juan, 'treasurer', '2026-11-03', 'Latex paint, white', 40, 'gallons', 950,
            'Colorlane Paint Center', 'OR-022871', 'or-022871-paint.png', 'pending', '2026-11-03 16:00:00');
        $this->expense($juan, 'juan', '2026-11-20', 'Carpentry labor', 60, 'man-days', 750,
            'Pedro Villanueva (Labor Contractor)', 'AR-0031', 'ar-0031-labor.png', 'pending', '2026-11-20 17:30:00');
    }

    /** PRJ-2025-001: a finished, archived project so the Archive page has data. */
    private function archivedStreetLighting2025(): void
    {
        $fund = Fund::where('code', 'BDF-2025')->first();

        $project = $this->make(Project::class, [
            'code' => 'PRJ-2025-001',
            'name' => 'Street Lighting Installation 2025',
            'description' => 'Installation of LED street lights along the main barangay road.',
            'fund_id' => $fund->id, 'budget' => 150000, 'status' => 'archived',
            'start_date' => '2025-08-01', 'target_end_date' => '2025-09-30',
            'created_by' => $this->id('treasurer'),
            'submitted_at' => '2025-07-01 09:00:00',
            'approved_by' => $this->id('punong.barangay'), 'approved_at' => '2025-07-05 10:00:00',
            'decision_remarks' => 'Approved.',
            'closed_at' => '2025-09-30 16:00:00', 'archived_at' => '2026-01-15 09:00:00',
        ], '2025-07-01 08:30:00');
        $this->log('treasurer', 'created', $project, null, ['budget' => '150000.00'], '2025-07-01 08:30:00');
        $this->log('treasurer', 'submitted', $project, ['status' => 'draft'], ['status' => 'for_approval'], '2025-07-01 09:00:00');
        $this->log('punong.barangay', 'approved', $project, ['status' => 'for_approval'], ['status' => 'approved'], '2025-07-05 10:00:00');

        $a = $this->make(Allocation::class, [
            'code' => 'CA-2025-001', 'project_id' => $project->id, 'custodian_id' => $this->id('juan'),
            'purpose' => 'Street lights, wiring, and installation', 'amount' => 150000,
            'due_date' => '2025-09-15', 'status' => 'settled',
            'approved_by' => $this->id('punong.barangay'), 'approved_at' => '2025-07-20 09:00:00',
            'released_by' => $this->id('treasurer'), 'released_at' => '2025-08-01 10:00:00',
            'liquidation_submitted_at' => '2025-09-05 15:00:00',
            'audited_by' => $this->id('auditor'), 'audited_at' => '2025-09-12 11:00:00',
            'audit_remarks' => 'All receipts verified.',
        ], '2025-07-18 14:00:00');
        $this->log('treasurer', 'created', $a, null, ['amount' => '150000.00'], '2025-07-18 14:00:00');
        $this->log('punong.barangay', 'approved', $a, ['status' => 'for_approval'], ['status' => 'approved'], '2025-07-20 09:00:00');
        $this->release($a, 'DV-2025-08-014', '0003310', 'Juan Dela Cruz', '2025-08-01', '2025-08-01 10:00:00');
        $this->expense($a, 'juan', '2025-08-12', 'LED street light, 100 W', 25, 'units', 4200,
            'Brightway Electrical Supply', 'SI-007781', 'si-007781-streetlight.png', 'approved', '2025-08-12 16:00:00');
        $this->expense($a, 'juan', '2025-08-14', 'THHN wire 3.5 mm2', 10, 'rolls', 3375,
            'Brightway Electrical Supply', 'SI-007790', 'si-007790-wire.png', 'approved', '2025-08-14 16:00:00');
        $this->expense($a, 'juan', '2025-08-28', 'Installation labor', 1, 'lot', 10000,
            'Ramon Electrical Services', 'AR-0112', 'ar-0112-installation.png', 'approved', '2025-08-28 16:00:00');
        $this->log('juan', 'liquidation_submitted', $a, ['status' => 'liquidating'], ['status' => 'submitted'], '2025-09-05 15:00:00');
        $this->log('auditor', 'audited', $a, ['status' => 'submitted'], ['status' => 'audited'], '2025-09-12 11:00:00');
        $this->refund($a, 'OR-0006532', '2025-09-12', [[1000, 1], [200, 1], [50, 1]], '2025-09-12 14:00:00');
        $this->log('treasurer', 'settled', $a, ['status' => 'audited'], ['status' => 'settled'], '2025-09-12 14:01:00');
        $this->log('punong.barangay', 'closed', $project, ['status' => 'for_closing'], ['status' => 'closed'], '2025-09-30 16:00:00');
        $this->log('admin', 'archived', $project, ['status' => 'closed'], ['status' => 'archived'], '2026-01-15 09:00:00');
    }

    /** PRJ-2026-002: waiting for the Punong Barangay, so the Approvals inbox has an item. */
    private function drainageForApproval2026(): void
    {
        $project = $this->make(Project::class, [
            'code' => 'PRJ-2026-002',
            'name' => 'Drainage Canal Desilting 2026',
            'description' => 'Desilting of the Purok 2 to Purok 4 drainage canal before the rainy season.',
            'fund_id' => Fund::where('code', 'DRRM-2026')->value('id'), 'budget' => 80000, 'status' => 'for_approval',
            'start_date' => '2026-12-07', 'target_end_date' => '2026-12-20',
            'created_by' => $this->id('treasurer'), 'submitted_at' => '2026-11-25 10:00:00',
        ], '2026-11-25 09:40:00');
        $this->log('treasurer', 'created', $project, null, ['budget' => '80000.00', 'status' => 'draft'], '2026-11-25 09:40:00');
        $this->log('treasurer', 'submitted', $project, ['status' => 'draft'], ['status' => 'for_approval'], '2026-11-25 10:00:00');
    }

    private function collections2026(): void
    {
        $fund = Fund::where('code', 'LRF-2026')->first();
        $rows = [
            ['2026-10-05', 'OR-0007201', 'Various residents', 'Barangay clearance fees', 2450],
            ['2026-10-15', 'OR-0007203', "Aling Nena's Sari-Sari Store", 'Business clearance fee', 1500],
            ['2026-10-28', 'OR-0007204', 'Various residents', 'Barangay clearance fees', 3100],
            ['2026-11-04', 'OR-0007205', 'Santos Rice Trading', 'Business clearance fee', 2000],
            ['2026-11-12', 'OR-0007206', 'Purok 3 Youth Association', 'Rental of covered court', 1800],
            ['2026-11-20', 'OR-0007207', 'Various residents', 'Barangay clearance fees', 2750],
            ['2026-11-27', 'OR-0007208', 'Various residents', 'Certification fees', 650],
            ['2026-11-30', 'OR-0007209', 'Various residents', 'Barangay clearance fees', 1200],
        ];
        foreach ($rows as [$date, $or, $payor, $nature, $amount]) {
            $t = $this->make(Transaction::class, [
                'type' => Transaction::COLLECTION, 'fund_id' => $fund->id, 'amount' => $amount,
                'transaction_date' => $date, 'reference_no' => $or, 'status' => 'posted',
                'recorded_by' => $this->id('treasurer'),
            ], "$date 15:00:00");
            $t->collectionDetail()->create(['or_no' => $or, 'payor' => $payor, 'nature_of_collection' => $nature]);
            $this->log('treasurer', 'created', $t, null, ['type' => 'collection', 'amount' => number_format($amount, 2, '.', '')], "$date 15:00:00");
        }
    }

    // ------------------------------------------------------------------ helpers

    private function release(Allocation $a, string $dv, string $checkNo, string $receivedBy, string $date, string $at): void
    {
        $t = $this->make(Transaction::class, [
            'type' => Transaction::RELEASE, 'fund_id' => $a->project->fund_id, 'project_id' => $a->project_id,
            'allocation_id' => $a->id, 'amount' => $a->amount, 'transaction_date' => $date,
            'reference_no' => $dv, 'status' => 'posted', 'recorded_by' => $this->id('treasurer'),
        ], $at);
        $t->releaseDetail()->create([
            'dv_no' => $dv, 'payment_mode' => 'check', 'check_no' => $checkNo, 'received_by_name' => $receivedBy,
        ]);
        $this->log('treasurer', 'released', $a, ['status' => 'approved'], ['status' => 'released', 'dv_no' => $dv], $at);
    }

    private function expense(Allocation $a, string $by, string $date, string $item, float $qty, string $unit,
        float $unitCost, string $supplier, string $receiptNo, string $file, string $review, string $at): void
    {
        $amount = round($qty * $unitCost, 2);
        $t = $this->make(Transaction::class, [
            'type' => Transaction::EXPENSE, 'fund_id' => $a->project->fund_id, 'project_id' => $a->project_id,
            'allocation_id' => $a->id, 'amount' => $amount, 'transaction_date' => $date,
            'reference_no' => $receiptNo, 'status' => 'posted', 'recorded_by' => $this->id($by),
        ], $at);
        $t->expenseDetail()->create([
            'item_description' => $item, 'quantity' => $qty, 'unit' => $unit, 'unit_cost' => $unitCost,
            'supplier' => $supplier, 'receipt_no' => $receiptNo, 'receipt_path' => 'receipts/seed/'.$file,
            'review_status' => $review,
        ]);
        $this->log($by, 'expense_recorded', $t, null, ['item' => $item, 'amount' => number_format($amount, 2, '.', '')], $at);
    }

    /** @param array<array{0: float, 1: int}> $bills [denomination, quantity] pairs */
    private function refund(Allocation $a, string $or, string $date, array $bills, string $at): void
    {
        $total = array_sum(array_map(fn ($b) => $b[0] * $b[1], $bills));
        $t = $this->make(Transaction::class, [
            'type' => Transaction::REFUND, 'fund_id' => $a->project->fund_id, 'project_id' => $a->project_id,
            'allocation_id' => $a->id, 'amount' => $total, 'transaction_date' => $date,
            'reference_no' => $or, 'status' => 'posted', 'recorded_by' => $this->id('treasurer'),
        ], $at);
        $refund = $t->refundDetail()->create(['or_no' => $or, 'received_by' => $this->id('treasurer')]);
        foreach ($bills as [$denom, $qty]) {
            $refund->denominations()->create([
                'kind' => 'bill', 'denomination' => $denom, 'quantity' => $qty, 'subtotal' => $denom * $qty,
            ]);
        }
        $this->log('treasurer', 'refund_recorded', $t, null, ['amount' => number_format($total, 2, '.', ''), 'or_no' => $or], $at);
    }

    /** Create a model with back-dated created_at / updated_at. */
    private function make(string $class, array $attrs, string $at): Model
    {
        $m = new $class($attrs);
        $m->created_at = $m->updated_at = Carbon::parse($at);
        $m->save();

        return $m;
    }

    private function log(string $who, string $action, Model $subject, ?array $old, ?array $new, string $at): void
    {
        $log = new AuditLog([
            'user_id' => $this->id($who), 'action' => $action,
            'subject_type' => $subject->getMorphClass(), 'subject_id' => $subject->getKey(),
            'old_values' => $old, 'new_values' => $new, 'ip_address' => '127.0.0.1',
        ]);
        $log->created_at = Carbon::parse($at);
        $log->save();
    }

    /** Demo account id by key (admin, treasurer, yabo, …); works with real emails set in .env too. */
    private function id(string $key): int
    {
        return $this->u[UserSeeder::email($key)];
    }

    /** Copy the committed sample receipts into private storage (storage/app/private/receipts/seed). */
    private function copyReceipts(): void
    {
        foreach (File::files(database_path('seeders/receipts')) as $file) {
            Storage::disk('local')->put('receipts/seed/'.$file->getFilename(), File::get($file->getPathname()));
        }
    }
}
