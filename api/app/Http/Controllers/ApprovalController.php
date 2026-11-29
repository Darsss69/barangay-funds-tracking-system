<?php

namespace App\Http\Controllers;

use App\Http\Resources\AllocationResource;
use App\Http\Resources\ProjectResource;
use App\Models\Allocation;
use App\Models\Project;
use App\Models\User;
use App\Services\Ledger;
use Illuminate\Http\Request;

/** "Waiting for you": the work each role has to act on now. */
class ApprovalController extends Controller
{
    public function __invoke(Request $r)
    {
        return self::build($r->user());
    }

    public static function build(User $u): array
    {
        $allocations = fn () => Ledger::withAllocationTotals(Allocation::query())
            ->with(['project.fund', 'custodian', 'approver', 'releaser', 'auditor'])->orderBy('due_date');
        $projects = fn () => Project::with(['fund', 'creator', 'approver'])->orderBy('submitted_at');

        $lists = [];
        if ($u->hasRole(User::PUNONG_BARANGAY)) {
            $lists['projects'] = $projects()->where('status', 'for_approval')->get();
            $lists['allocations'] = $allocations()->where('status', 'for_approval')->get();
        }
        if ($u->hasRole(User::AUDITOR)) {
            $lists['liquidations'] = $allocations()->where('status', 'submitted')->get();
        }
        if ($u->hasRole(User::TREASURER)) {
            $lists['releases'] = $allocations()->where('status', 'approved')->get();
            $lists['refunds'] = $allocations()->where('status', 'audited')->get()
                ->filter(fn ($a) => Ledger::allocationCents($a)['balance'] > 0)->values();
            $lists['drafts'] = $projects()->whereIn('status', ['draft', 'rejected'])->get();
        }
        if ($u->hasRole(User::PUNONG_BARANGAY, User::ADMIN)) {
            $lists['closing'] = $projects()->where('status', 'for_closing')->get();
        }
        if ($u->hasRole(User::CUSTODIAN)) {
            $lists['my_cash_advances'] = $allocations()->where('custodian_id', $u->id)
                ->whereIn('status', ['released', 'liquidating', 'returned_for_correction'])->get();
        }

        $counts = array_map(fn ($l) => $l->count(), $lists);
        $messages = self::messages($lists);

        $out = ['counts' => $counts, 'total' => array_sum($counts), 'messages' => $messages];
        foreach ($lists as $key => $items) {
            $isProject = in_array($key, ['projects', 'closing', 'drafts'], true);
            $out[$key] = $isProject ? ProjectResource::collection($items) : AllocationResource::collection($items);
        }

        return $out;
    }

    /** Plain-language lines for the "Waiting for you" banner. */
    private static function messages(array $lists): array
    {
        $plural = fn (int $n, string $word) => $n.' '.$word.($n === 1 ? '' : 's');
        $m = [];
        if ($n = count($lists['projects'] ?? [])) {
            $m[] = ['text' => $plural($n, 'project').' waiting for your approval', 'tone' => 'warning', 'link' => '/approvals?tab=projects'];
        }
        if ($n = count($lists['allocations'] ?? [])) {
            $m[] = ['text' => $plural($n, 'cash advance').' waiting for your approval', 'tone' => 'warning', 'link' => '/approvals?tab=allocations'];
        }
        if ($n = count($lists['liquidations'] ?? [])) {
            $m[] = ['text' => $plural($n, 'liquidation').' to audit', 'tone' => 'warning', 'link' => '/approvals?tab=liquidations'];
        }
        if ($n = count($lists['releases'] ?? [])) {
            $m[] = ['text' => $plural($n, 'approved cash advance').' to release', 'tone' => 'info', 'link' => '/cash-advances?status=approved'];
        }
        if ($n = count($lists['refunds'] ?? [])) {
            $m[] = ['text' => $plural($n, 'return').' of change to receive', 'tone' => 'info', 'link' => '/cash-advances?status=audited'];
        }
        if ($n = count($lists['closing'] ?? [])) {
            $m[] = ['text' => $plural($n, 'project').' ready to close', 'tone' => 'info', 'link' => '/projects?status=for_closing'];
        }
        foreach ($lists['my_cash_advances'] ?? [] as $a) {
            $days = (int) today()->diffInDays($a->due_date, false);
            $text = match (true) {
                $a->status === 'returned_for_correction' => "Liquidation of {$a->code} was returned for correction",
                $days < 0 => "Liquidation of {$a->code} is overdue by ".$plural(-$days, 'day'),
                $days === 0 => "Liquidation of {$a->code} is due today",
                default => "Liquidation of {$a->code} is due in ".$plural($days, 'day'),
            };
            $tone = $a->status === 'returned_for_correction' || $days < 0 ? 'error' : ($days <= 7 ? 'warning' : 'info');
            $m[] = ['text' => $text, 'tone' => $tone, 'link' => "/cash-advances/{$a->id}"];
        }

        return $m;
    }
}
