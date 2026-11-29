<?php

namespace App\Http\Controllers;

use App\Http\Resources\AuditLogResource;
use App\Models\Allocation;
use App\Models\AuditLog;
use App\Models\Fund;
use App\Models\Project;
use App\Models\Transaction;
use App\Models\User;
use App\Services\Ledger;
use Illuminate\Http\Request;

/** Role-aware dashboard. GET /dashboard?year=2026 */
class DashboardController extends Controller
{
    private const OPEN = ['released', 'liquidating', 'submitted', 'returned_for_correction', 'audited'];

    public function __invoke(Request $r)
    {
        $u = $r->user();
        $year = $r->integer('year') ?: (int) (Fund::max('fiscal_year') ?? now()->year);
        $isCustodian = $u->hasRole(User::CUSTODIAN);

        $allocations = Ledger::withAllocationTotals(Allocation::query())
            ->with(['project', 'custodian'])
            ->whereHas('project.fund', fn ($f) => $f->where('fiscal_year', $year))
            ->when($isCustodian, fn ($q) => $q->where('custodian_id', $u->id))
            ->get();

        $c = fn (Allocation $a) => Ledger::allocationCents($a);
        $toReturn = $allocations->whereIn('status', ['submitted', 'returned_for_correction', 'audited'])->sum(fn ($a) => max($c($a)['balance'], 0));
        $outstanding = $allocations->whereIn('status', self::OPEN)->sum(fn ($a) => max($c($a)['balance'], 0));

        $txYear = Transaction::posted()
            ->whereHas('fund', fn ($f) => $f->where('fiscal_year', $year))
            ->when($isCustodian, fn ($q) => $q->whereHas('allocation', fn ($a) => $a->where('custodian_id', $u->id)));
        $byType = (clone $txYear)->selectRaw('type, SUM(amount) as total')->groupBy('type')->pluck('total', 'type');

        $kpis = [
            'appropriation' => $isCustodian
                ? Ledger::money($allocations->whereNotIn('status', ['cancelled'])->sum(fn ($a) => Ledger::cents($a->amount)))
                : Ledger::money(Ledger::cents(Fund::where('fiscal_year', $year)->sum('appropriation'))),
            'released' => Ledger::money(Ledger::cents($byType[Transaction::RELEASE] ?? 0)),
            'liquidated' => Ledger::money(Ledger::cents($byType[Transaction::EXPENSE] ?? 0)),
            'returned' => Ledger::money(Ledger::cents($byType[Transaction::REFUND] ?? 0)),
            'collections' => Ledger::money(Ledger::cents($byType[Transaction::COLLECTION] ?? 0)),
            'to_be_returned' => Ledger::money($toReturn),
            'outstanding' => Ledger::money($outstanding),
            'spent_this_month' => Ledger::money(Ledger::cents((clone $txYear)->ofType(Transaction::EXPENSE)
                ->whereYear('transaction_date', now()->year)->whereMonth('transaction_date', now()->month)->sum('amount'))),
            'overdue_count' => $allocations->whereIn('status', ['released', 'liquidating', 'returned_for_correction'])
                ->filter(fn ($a) => $a->due_date->isBefore(today()))->count(),
        ];

        // Monthly spending chart (expenses vs releases vs collections), grouped in PHP so it works on any database.
        $monthly = collect(range(1, 12))->mapWithKeys(fn ($m) => [$m => [
            'month' => sprintf('%d-%02d', $year, $m), 'expense' => 0, 'release' => 0, 'refund' => 0, 'collection' => 0,
        ]])->all();
        foreach ((clone $txYear)->get(['type', 'amount', 'transaction_date']) as $t) {
            if ($t->transaction_date->year === $year) {
                $monthly[$t->transaction_date->month][$t->type] += Ledger::cents($t->amount);
            }
        }
        $monthly = array_values(array_map(fn ($row) => ['month' => $row['month']]
            + array_map([Ledger::class, 'money'], array_diff_key($row, ['month' => 1])), $monthly));

        $funds = $isCustodian ? [] : Fund::where('fiscal_year', $year)->orderBy('code')->get()->map(fn (Fund $f) => [
            'id' => $f->id, 'code' => $f->code, 'name' => $f->name,
        ] + Ledger::fund($f))->values();

        $projects = Project::with(['fund', 'allocations' => fn ($q) => Ledger::withAllocationTotals($q)])
            ->whereHas('fund', fn ($f) => $f->where('fiscal_year', $year))
            ->whereIn('status', ['approved', 'ongoing', 'for_closing'])
            ->when($isCustodian, fn ($q) => $q->whereHas('allocations', fn ($a) => $a->where('custodian_id', $u->id)))
            ->get()->map(fn (Project $p) => [
                'id' => $p->id, 'code' => $p->code, 'name' => $p->name, 'status' => $p->status,
                'fund_code' => $p->fund->code,
            ] + Ledger::project($p))->values();

        // "Used / limit" per custodian (open cash advances only).
        $custodians = $allocations->whereIn('status', self::OPEN)->groupBy('custodian_id')->map(function ($items) {
            $sum = fn ($k) => $items->sum(fn ($a) => Ledger::allocationCents($a)[$k]);
            $first = $items->first();

            return [
                'id' => $first->custodian->id, 'name' => $first->custodian->name,
                'position_title' => $first->custodian->position_title,
                'cash_advances' => $items->count(),
                'released' => Ledger::money($sum('released')),
                'spent' => Ledger::money($sum('spent')),
                'balance' => Ledger::money($sum('balance')),
                'overdue' => $items->filter(fn ($a) => in_array($a->status, ['released', 'liquidating', 'returned_for_correction'], true)
                    && $a->due_date->isBefore(today()))->count(),
            ];
        })->values();

        $recent = AuditLog::with(['user', 'subject'])
            ->when($isCustodian, function ($q) use ($u) {
                $ids = Allocation::where('custodian_id', $u->id)->pluck('id');
                $tx = Transaction::whereIn('allocation_id', $ids)->pluck('id');
                $q->where(fn ($w) => $w->where('user_id', $u->id)
                    ->orWhere(fn ($x) => $x->where('subject_type', 'allocation')->whereIn('subject_id', $ids))
                    ->orWhere(fn ($x) => $x->where('subject_type', 'transaction')->whereIn('subject_id', $tx)));
            })
            ->whereNotIn('action', ['login', 'logout', 'login_failed'])
            ->orderByDesc('created_at')->orderByDesc('id')->limit(10)->get();

        return [
            'year' => $year,
            'kpis' => $kpis,
            'waiting' => ApprovalController::build($u),
            'monthly' => $monthly,
            'funds' => $funds,
            'projects' => $projects,
            'custodians' => $custodians,
            'recent' => AuditLogResource::collection($recent),
        ];
    }
}
