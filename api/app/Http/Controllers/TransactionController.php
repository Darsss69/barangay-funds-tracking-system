<?php

namespace App\Http\Controllers;

use App\Http\Requests\VoidRequest;
use App\Http\Resources\TransactionResource;
use App\Models\Allocation;
use App\Models\AuditLog;
use App\Models\Transaction;
use App\Models\User;
use App\Services\Ledger;
use App\Services\Workflow;
use App\Support\Fail;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/** Read-only ledger of every transaction (all subtypes), plus Void. */
class TransactionController extends Controller
{
    public const WITH = [
        'fund', 'project', 'allocation.custodian', 'recorder', 'voider',
        'releaseDetail', 'expenseDetail', 'refundDetail.receiver', 'collectionDetail', 'denominations',
    ];

    /** GET /transactions?type=&status=&fund_id=&project_id=&allocation_id=&date=&from=&to=&year=&q=&per_page= */
    public function index(Request $r)
    {
        $q = $this->filtered($r);
        $totals = (clone $q)->reorder()->where('transactions.status', 'posted')
            ->selectRaw('transactions.type, SUM(transactions.amount) as total, COUNT(*) as count')
            ->groupBy('transactions.type')->get()
            ->mapWithKeys(fn ($row) => [$row->type => ['total' => Ledger::money(Ledger::cents($row->total)), 'count' => (int) $row->count]]);

        $page = $q->with(self::WITH)->paginate(min(max($r->integer('per_page', 25), 1), 200));

        return TransactionResource::collection($page)->additional(['totals' => $totals]);
    }

    public function show(Transaction $transaction)
    {
        Gate::authorize('view', $transaction);

        return new TransactionResource($transaction->load(self::WITH));
    }

    /** Never delete money: mark it void with a reason. Voided rows are excluded from all totals. */
    public function void(VoidRequest $r, Transaction $transaction)
    {
        Gate::authorize('void', $transaction);

        DB::transaction(function () use ($r, $transaction) {
            $a = $transaction->allocation_id ? Allocation::whereKey($transaction->allocation_id)->lockForUpdate()->first() : null;

            match ($transaction->type) {
                Transaction::RELEASE => $this->beforeVoidRelease($a),
                Transaction::EXPENSE => $this->beforeVoidExpense($a),
                default => null,
            };

            $transaction->update([
                'status' => 'void', 'voided_by' => $r->user()->id, 'voided_at' => now(), 'void_reason' => $r->input('reason'),
            ]);
            AuditLog::record('voided', $transaction, ['status' => 'posted'], ['status' => 'void', 'reason' => $r->input('reason')]);

            // A voided refund means the change was not really returned: back to "Audited".
            if ($transaction->type === Transaction::REFUND && $a && $a->status === 'settled') {
                $a->update(['status' => 'audited']);
                AuditLog::record('status_changed', $a, ['status' => 'settled'], ['status' => 'audited']);
            }
            if ($a) {
                Workflow::refreshProject($a->project);
            }
        });

        return new TransactionResource($transaction->fresh()->load(self::WITH));
    }

    private function beforeVoidRelease(?Allocation $a): void
    {
        $hasActivity = $a->transactions()->posted()->whereIn('type', [Transaction::EXPENSE, Transaction::REFUND])->exists();
        if ($hasActivity) {
            Fail::with('reason', 'Void the expenses and returns of this cash advance first.');
        }
        $a->update(['status' => 'approved', 'released_by' => null, 'released_at' => null]);
        AuditLog::record('status_changed', $a, ['status' => 'released'], ['status' => 'approved']);
    }

    private function beforeVoidExpense(?Allocation $a): void
    {
        if (! in_array($a->status, ['released', 'liquidating', 'returned_for_correction'], true)) {
            Fail::with('reason', 'This liquidation is with the auditor or already audited, so its expenses cannot be voided now.');
        }
    }

    private function filtered(Request $r): Builder
    {
        $user = $r->user();

        return Transaction::query()
            ->when($user->hasRole(User::CUSTODIAN), fn ($q) => $q->whereHas('allocation', fn ($a) => $a->where('custodian_id', $user->id)))
            ->when($r->filled('type'), fn ($q) => $q->whereIn('transactions.type', explode(',', $r->string('type'))))
            ->when($r->filled('status'), fn ($q) => $q->where('transactions.status', $r->string('status')))
            ->when($r->filled('fund_id'), fn ($q) => $q->where('fund_id', $r->integer('fund_id')))
            ->when($r->filled('project_id'), fn ($q) => $q->where('project_id', $r->integer('project_id')))
            ->when($r->filled('allocation_id'), fn ($q) => $q->where('allocation_id', $r->integer('allocation_id')))
            ->when($r->filled('date'), fn ($q) => $q->whereDate('transaction_date', $r->date('date')))
            ->when($r->filled('from'), fn ($q) => $q->whereDate('transaction_date', '>=', $r->date('from')))
            ->when($r->filled('to'), fn ($q) => $q->whereDate('transaction_date', '<=', $r->date('to')))
            ->when($r->filled('year'), fn ($q) => $q->whereYear('transaction_date', $r->integer('year')))
            ->when($r->filled('q'), function ($q) use ($r) {
                $term = '%'.$r->string('q').'%';
                $q->where(fn ($w) => $w->where('reference_no', 'like', $term)
                    ->orWhereHas('expenseDetail', fn ($d) => $d->where('item_description', 'like', $term)->orWhere('supplier', 'like', $term))
                    ->orWhereHas('collectionDetail', fn ($d) => $d->where('payor', 'like', $term)->orWhere('nature_of_collection', 'like', $term))
                    ->orWhereHas('project', fn ($p) => $p->where('code', 'like', $term)->orWhere('name', 'like', $term)));
            })
            ->orderByDesc('transaction_date')->orderByDesc('transactions.id');
    }
}
