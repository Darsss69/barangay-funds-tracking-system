<?php

namespace App\Http\Controllers;

use App\Http\Resources\AllocationResource;
use App\Http\Resources\ProjectResource;
use App\Http\Resources\TransactionResource;
use App\Models\Allocation;
use App\Models\Fund;
use App\Models\Project;
use App\Models\Transaction;
use App\Models\User;
use App\Services\Ledger;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;

/** Printable reports. All totals use posted transactions only; voided rows are listed but not counted. */
class ReportController extends Controller
{
    private const TYPES = [Transaction::COLLECTION, Transaction::RELEASE, Transaction::EXPENSE, Transaction::REFUND];

    /** GET /reports/daily?date=2026-11-30 — everything that happened on one day. */
    public function daily(Request $r)
    {
        Gate::authorize('view-reports');
        $r->validate(['date' => ['nullable', 'date']]);
        $date = $r->date('date') ?? today();

        $rows = Transaction::with(TransactionController::WITH)
            ->whereDate('transaction_date', $date)->orderBy('type')->orderBy('id')->get();

        return [
            'date' => $date->toDateString(),
            'totals' => $this->totals($rows),
            'cash' => $this->cashPosition($rows),
            'rows' => TransactionResource::collection($rows),
        ];
    }

    /** GET /reports/monthly?year=2026&month=11 */
    public function monthly(Request $r)
    {
        Gate::authorize('view-reports');
        $r->validate(['year' => ['nullable', 'integer'], 'month' => ['nullable', 'integer', 'between:1,12']]);
        $start = Carbon::create($r->integer('year') ?: now()->year, $r->integer('month') ?: now()->month, 1)->startOfDay();
        $end = $start->copy()->endOfMonth();

        $rows = Transaction::with(TransactionController::WITH)
            ->whereBetween('transaction_date', [$start->toDateString(), $end->toDateString()])
            ->orderBy('transaction_date')->orderBy('id')->get();
        $posted = $rows->where('status', 'posted');

        $byDay = $posted->groupBy(fn ($t) => $t->transaction_date->toDateString())
            ->map(fn ($items, $day) => ['date' => $day] + $this->sumByType($items))->sortKeys()->values();
        $byFund = $posted->groupBy('fund_id')
            ->map(fn ($items) => ['fund' => $items->first()->fund->only('id', 'code', 'name')] + $this->sumByType($items))->values();

        return [
            'year' => $start->year, 'month' => $start->month, 'label' => $start->format('F Y'),
            'totals' => $this->totals($rows),
            'cash' => $this->cashPosition($rows),
            'by_day' => $byDay,
            'by_fund' => $byFund,
            'rows' => TransactionResource::collection($rows),
        ];
    }

    /** GET /reports/year-end?year=2026 — status of every fund for the fiscal year. */
    public function yearEnd(Request $r)
    {
        Gate::authorize('view-reports');
        $year = $r->integer('year') ?: now()->year;

        $funds = Fund::where('fiscal_year', $year)->orderBy('code')->get()->map(function (Fund $f) {
            $projects = $f->projects()->with(['allocations' => fn ($q) => Ledger::withAllocationTotals($q)])
                ->whereNotIn('status', ['draft', 'rejected'])->orderBy('code')->get()
                ->map(fn (Project $p) => $p->only('id', 'code', 'name', 'status') + Ledger::project($p))->values();

            return ['id' => $f->id, 'code' => $f->code, 'name' => $f->name, 'source' => $f->source]
                + Ledger::fund($f) + ['projects' => $projects];
        })->values();

        $keys = ['appropriation', 'committed', 'available', 'released', 'spent', 'returned', 'collections'];
        $totals = collect($keys)->mapWithKeys(fn ($k) => [$k => Ledger::money($funds->sum(fn ($f) => Ledger::cents($f[$k])))]);

        return ['year' => $year, 'funds' => $funds, 'totals' => $totals];
    }

    /** GET /reports/projects/{project} — final liquidation report of one project. */
    public function project(Request $r, Project $project)
    {
        Gate::authorize('view-reports');
        $project->load(['fund', 'creator', 'approver', 'allocations' => fn ($q) => Ledger::withAllocationTotals($q)]);

        $allocations = Ledger::withAllocationTotals(Allocation::where('project_id', $project->id))
            ->with([
                'project', 'custodian', 'approver', 'releaser', 'auditor',
                'release.releaseDetail', 'release.recorder',
                'expenses' => fn ($q) => $q->with(['expenseDetail', 'recorder', 'voider'])->orderBy('transaction_date'),
                'refunds' => fn ($q) => $q->with(['refundDetail.receiver', 'denominations', 'recorder', 'voider']),
            ])->orderBy('code')->get();

        return [
            'project' => new ProjectResource($project),
            'allocations' => AllocationResource::collection($allocations),
        ];
    }

    /** GET /reports/custodians — outstanding cash advances per accountable person; overdue flagged. */
    public function custodians(Request $r)
    {
        $u = $r->user();
        $open = Ledger::withAllocationTotals(Allocation::query())
            ->with(['project.fund', 'custodian'])
            ->whereIn('status', ['released', 'liquidating', 'submitted', 'returned_for_correction', 'audited'])
            ->when($u->hasRole(User::CUSTODIAN), fn ($q) => $q->where('custodian_id', $u->id))
            ->orderBy('due_date')->get();

        $people = $open->groupBy('custodian_id')->map(function (Collection $items) {
            $sum = fn ($k) => Ledger::money($items->sum(fn ($a) => Ledger::allocationCents($a)[$k]));

            return [
                'custodian' => $items->first()->custodian->only('id', 'name', 'position_title'),
                'released' => $sum('released'), 'spent' => $sum('spent'), 'returned' => $sum('returned'),
                'balance' => $sum('balance'),
                'overdue' => $items->filter(fn ($a) => $this->isOverdue($a))->count(),
                'allocations' => AllocationResource::collection($items->values()),
            ];
        })->sortByDesc(fn ($p) => (float) $p['balance'])->values();

        return [
            'as_of' => today()->toDateString(),
            'total_balance' => Ledger::money($open->sum(fn ($a) => Ledger::allocationCents($a)['balance'])),
            'overdue' => $open->filter(fn ($a) => $this->isOverdue($a))->count(),
            'custodians' => $people,
        ];
    }

    // ---------------------------------------------------------------- helpers

    private function isOverdue(Allocation $a): bool
    {
        return in_array($a->status, ['released', 'liquidating', 'returned_for_correction'], true) && $a->due_date->isBefore(today());
    }

    private function sumByType(Collection $items): array
    {
        $out = [];
        foreach (self::TYPES as $type) {
            $out[$type] = Ledger::money($items->where('type', $type)->sum(fn ($t) => Ledger::cents($t->amount)));
        }

        return $out;
    }

    private function totals(Collection $rows): array
    {
        $posted = $rows->where('status', 'posted');

        return $this->sumByType($posted) + [
            'count' => $posted->count(),
            'voided_count' => $rows->where('status', 'void')->count(),
        ];
    }

    /** Treasury cash movement: money in (collections, returned change) minus money out (releases). */
    private function cashPosition(Collection $rows): array
    {
        $posted = $rows->where('status', 'posted');
        $sum = fn ($type) => $posted->where('type', $type)->sum(fn ($t) => Ledger::cents($t->amount));
        $in = $sum(Transaction::COLLECTION) + $sum(Transaction::REFUND);
        $out = $sum(Transaction::RELEASE);

        return ['cash_in' => Ledger::money($in), 'cash_out' => Ledger::money($out), 'net' => Ledger::money($in - $out)];
    }
}
