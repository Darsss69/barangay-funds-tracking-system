<?php

namespace App\Services;

use App\Models\Allocation;
use App\Models\Fund;
use App\Models\Project;
use App\Models\Transaction;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;

/**
 * Every money total is computed here, on the server, from POSTED transactions only
 * (voided rows never count). Internally we work in centavos (integers) so that
 * comparisons such as "denominations must equal the refund" are exact.
 */
class Ledger
{
    public static function cents(mixed $value): int
    {
        return (int) round(((float) $value) * 100);
    }

    public static function money(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }

    /** Adds released_total, spent_total and returned_total columns to an allocation query. */
    public static function withAllocationTotals(Builder|Relation $q): Builder|Relation
    {
        return $q
            ->withSum(['transactions as released_total' => fn ($t) => $t->posted()->ofType(Transaction::RELEASE)], 'amount')
            ->withSum(['transactions as spent_total' => fn ($t) => $t->posted()->ofType(Transaction::EXPENSE)], 'amount')
            ->withSum(['transactions as returned_total' => fn ($t) => $t->posted()->ofType(Transaction::REFUND)], 'amount');
    }

    /** Money position of one cash advance (in centavos). */
    public static function allocationCents(Allocation $a): array
    {
        if (array_key_exists('released_total', $a->getAttributes())) {
            $released = self::cents($a->released_total);
            $spent = self::cents($a->spent_total);
            $returned = self::cents($a->returned_total);
        } else {
            $sums = Transaction::posted()->where('allocation_id', $a->id)
                ->selectRaw('type, SUM(amount) as total')->groupBy('type')->pluck('total', 'type');
            $released = self::cents($sums[Transaction::RELEASE] ?? 0);
            $spent = self::cents($sums[Transaction::EXPENSE] ?? 0);
            $returned = self::cents($sums[Transaction::REFUND] ?? 0);
        }
        $amount = self::cents($a->amount);

        return [
            'amount' => $amount,
            'released' => $released,
            'spent' => $spent,
            'returned' => $returned,
            // cash still in the custodian's hands
            'balance' => $released - $spent - $returned,
            // how much of the project budget this allocation uses up
            'committed' => match ($a->status) {
                'cancelled' => 0,
                'settled' => $spent,
                default => $amount,
            },
        ];
    }

    public static function allocation(Allocation $a): array
    {
        $c = self::allocationCents($a);

        return array_map([self::class, 'money'], $c) + [
            'used_percent' => $c['released'] > 0 ? round($c['spent'] / $c['released'] * 100, 1) : 0,
        ];
    }

    /** Budget / Allocated / Released / Spent / Returned / Remaining of one project (centavos). */
    public static function projectCents(Project $p, ?int $excludeAllocationId = null): array
    {
        // Reuse allocations already loaded with totals; otherwise query them.
        $loaded = $p->relationLoaded('allocations') ? $p->allocations : null;
        $hasTotals = $loaded && ($loaded->isEmpty() || array_key_exists('released_total', $loaded->first()->getAttributes()));
        $allocations = $hasTotals ? $loaded : self::withAllocationTotals($p->allocations())->get();

        $t = ['allocated' => 0, 'released' => 0, 'spent' => 0, 'returned' => 0, 'committed' => 0];
        foreach ($allocations as $a) {
            if ($a->id === $excludeAllocationId) {
                continue;
            }
            $c = self::allocationCents($a);
            $t['allocated'] += $a->status === 'cancelled' ? 0 : $c['amount'];
            $t['released'] += $c['released'];
            $t['spent'] += $c['spent'];
            $t['returned'] += $c['returned'];
            $t['committed'] += $c['committed'];
        }
        $budget = self::cents($p->budget);

        return $t + [
            'budget' => $budget,
            'remaining' => $budget - $t['committed'],       // still available to allocate
            'unliquidated' => $t['released'] - $t['spent'] - $t['returned'],
        ];
    }

    public static function project(Project $p): array
    {
        $c = self::projectCents($p);

        return array_map([self::class, 'money'], $c) + [
            'spent_percent' => $c['budget'] > 0 ? round($c['spent'] / $c['budget'] * 100, 1) : 0,
        ];
    }

    /** How much of a fund's appropriation each project ties up (centavos). */
    public static function projectCommitment(Project $p, ?int $spentCents = null): int
    {
        return match ($p->status) {
            'draft', 'rejected' => 0,
            // finished projects only use what they actually spent; the change went back to the fund
            'closed', 'archived' => $spentCents ?? self::cents(
                Transaction::posted()->ofType(Transaction::EXPENSE)->where('project_id', $p->id)->sum('amount')
            ),
            default => self::cents($p->budget),
        };
    }

    public static function fundCents(Fund $f, ?int $excludeProjectId = null): array
    {
        $projects = $f->projects()->when($excludeProjectId, fn ($q) => $q->whereKeyNot($excludeProjectId))->get(['id', 'status', 'budget']);
        $spentByProject = Transaction::posted()->ofType(Transaction::EXPENSE)
            ->whereIn('project_id', $projects->pluck('id'))
            ->selectRaw('project_id, SUM(amount) as total')->groupBy('project_id')->pluck('total', 'project_id');

        $committed = 0;
        foreach ($projects as $p) {
            $committed += self::projectCommitment($p, self::cents($spentByProject[$p->id] ?? 0));
        }

        $sums = Transaction::posted()->where('fund_id', $f->id)
            ->selectRaw('type, SUM(amount) as total')->groupBy('type')->pluck('total', 'type');
        $appropriation = self::cents($f->appropriation);

        return [
            'appropriation' => $appropriation,
            'committed' => $committed,
            'available' => $appropriation - $committed,
            'released' => self::cents($sums[Transaction::RELEASE] ?? 0),
            'spent' => self::cents($sums[Transaction::EXPENSE] ?? 0),
            'returned' => self::cents($sums[Transaction::REFUND] ?? 0),
            'collections' => self::cents($sums[Transaction::COLLECTION] ?? 0),
        ];
    }

    public static function fund(Fund $f): array
    {
        $c = self::fundCents($f);

        return array_map([self::class, 'money'], $c) + [
            'committed_percent' => $c['appropriation'] > 0 ? round($c['committed'] / $c['appropriation'] * 100, 1) : 0,
        ];
    }
}
