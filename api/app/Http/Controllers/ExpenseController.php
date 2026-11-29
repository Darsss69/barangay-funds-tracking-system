<?php

namespace App\Http\Controllers;

use App\Http\Requests\ExpenseRequest;
use App\Http\Resources\TransactionResource;
use App\Models\Allocation;
use App\Models\AuditLog;
use App\Models\Transaction;
use App\Services\Ledger;
use App\Support\Fail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Throwable;

/** Liquidation lines. Amount = quantity x unit cost, computed here, never taken from the browser. */
class ExpenseController extends Controller
{
    /** POST /allocations/{allocation}/expenses (multipart, with "receipt" file) */
    public function store(ExpenseRequest $r, Allocation $allocation)
    {
        Gate::authorize('liquidate', $allocation);
        $d = $r->validated();
        $amount = $this->amountCents($d);
        $path = $r->file('receipt')->store("receipts/{$allocation->code}", 'local');

        try {
            $t = DB::transaction(function () use ($r, $allocation, $d, $amount, $path) {
                $a = Allocation::whereKey($allocation->id)->lockForUpdate()->first();
                $this->ensureWithinRelease($a, $amount);

                $t = Transaction::create([
                    'type' => Transaction::EXPENSE, 'fund_id' => $a->project->fund_id, 'project_id' => $a->project_id,
                    'allocation_id' => $a->id, 'amount' => Ledger::money($amount), 'transaction_date' => $d['transaction_date'],
                    'reference_no' => $d['receipt_no'], 'recorded_by' => $r->user()->id,
                ]);
                $t->expenseDetail()->create([
                    'item_description' => $d['item_description'], 'quantity' => $d['quantity'], 'unit' => $d['unit'],
                    'unit_cost' => $d['unit_cost'], 'supplier' => $d['supplier'], 'receipt_no' => $d['receipt_no'],
                    'receipt_path' => $path, 'review_status' => 'pending',
                ]);
                AuditLog::record('expense_recorded', $t, null, [
                    'allocation' => $a->code, 'item' => $d['item_description'], 'amount' => $t->amount, 'receipt_no' => $d['receipt_no'],
                ]);
                if ($a->status === 'released') {
                    $a->update(['status' => 'liquidating']);
                    AuditLog::record('status_changed', $a, ['status' => 'released'], ['status' => 'liquidating']);
                }

                return $t;
            });
        } catch (Throwable $e) {
            Storage::disk('local')->delete($path); // don't keep a file for a line that was not saved

            throw $e;
        }

        return (new TransactionResource($this->load($t)))->response()->setStatusCode(201);
    }

    /** POST /expenses/{transaction} (multipart; receipt optional). Sends the line back to "pending" review. */
    public function update(ExpenseRequest $r, Transaction $transaction)
    {
        Gate::authorize('updateExpense', $transaction);
        $d = $r->validated();
        $amount = $this->amountCents($d);
        $path = $r->hasFile('receipt') ? $r->file('receipt')->store("receipts/{$transaction->allocation->code}", 'local') : null;

        try {
            DB::transaction(function () use ($transaction, $d, $amount, $path) {
                $a = Allocation::whereKey($transaction->allocation_id)->lockForUpdate()->first();
                $this->ensureWithinRelease($a, $amount, $transaction);

                $detail = $transaction->expenseDetail;
                $old = ['amount' => $transaction->amount, 'transaction_date' => $transaction->transaction_date?->toDateString()]
                    + $detail->only('item_description', 'quantity', 'unit', 'unit_cost', 'supplier', 'receipt_no', 'review_status');

                $transaction->update([
                    'amount' => Ledger::money($amount), 'transaction_date' => $d['transaction_date'], 'reference_no' => $d['receipt_no'],
                ]);
                // The old receipt file is kept on disk for the audit trail.
                $detail->update(collect($d)->only('item_description', 'quantity', 'unit', 'unit_cost', 'supplier', 'receipt_no')->all()
                    + ['review_status' => 'pending', 'review_remarks' => null]
                    + ($path ? ['receipt_path' => $path] : []));

                $new = ['amount' => $transaction->amount, 'transaction_date' => $d['transaction_date']]
                    + $detail->only('item_description', 'quantity', 'unit', 'unit_cost', 'supplier', 'receipt_no', 'review_status')
                    + ($path ? ['receipt' => 'replaced'] : []);
                AuditLog::record('updated', $transaction, $old, $new);
            });
        } catch (Throwable $e) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }

            throw $e;
        }

        return new TransactionResource($this->load($transaction->fresh()));
    }

    /** GET /expenses/{transaction}/receipt — only for signed-in users allowed to see the expense. */
    public function receipt(Transaction $transaction)
    {
        Gate::authorize('view', $transaction);
        $detail = $transaction->expenseDetail;
        if ($transaction->type !== Transaction::EXPENSE || ! $detail || ! Storage::disk('local')->exists($detail->receipt_path)) {
            abort(404, 'Receipt file not found.');
        }
        $ext = pathinfo($detail->receipt_path, PATHINFO_EXTENSION);

        return Storage::disk('local')->response($detail->receipt_path, "receipt-{$detail->receipt_no}.$ext", [
            'Cache-Control' => 'private, max-age=300',
            'X-Content-Type-Options' => 'nosniff',
        ], 'inline');
    }

    // ---------------------------------------------------------------- helpers

    private function amountCents(array $d): int
    {
        return (int) round(((float) $d['quantity']) * Ledger::cents($d['unit_cost']));
    }

    /** Expenses (plus change already returned) can never be more than the released cash. */
    private function ensureWithinRelease(Allocation $a, int $amount, ?Transaction $replacing = null): void
    {
        $c = Ledger::allocationCents($a);
        $current = $c['spent'] - ($replacing && ! $replacing->isVoid() ? Ledger::cents($replacing->amount) : 0);
        $room = $c['released'] - $c['returned'] - $current;
        if ($amount > $room) {
            Fail::with('amount', sprintf('This expense (₱%s) is more than the cash left from this advance (₱%s).',
                number_format($amount / 100, 2), number_format($room / 100, 2)));
        }
    }

    private function load(Transaction $t): Transaction
    {
        return $t->load(['expenseDetail', 'recorder', 'voider', 'fund', 'project', 'allocation.custodian']);
    }
}
