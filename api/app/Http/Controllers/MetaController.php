<?php

namespace App\Http\Controllers;

use App\Models\Allocation;
use App\Models\Fund;
use App\Models\Project;
use App\Models\RefundDenomination;
use App\Models\User;
use Illuminate\Http\Request;

/** Lookup data for forms and labels, plus the global search box. */
class MetaController extends Controller
{
    public function meta(Request $r)
    {
        $u = $r->user();
        $years = Fund::query()->distinct()->orderByDesc('fiscal_year')->pluck('fiscal_year');
        $signatory = fn (string $role) => User::where('role', $role)->where('is_active', true)->orderBy('id')
            ->first(['name', 'position_title'])?->only('name', 'position_title');

        return [
            'barangay' => config('barangay'),
            'roles' => User::ROLES,
            'project_statuses' => Project::STATUSES,
            'allocation_statuses' => Allocation::STATUSES,
            'denominations' => ['bill' => RefundDenomination::BILLS, 'coin' => RefundDenomination::COINS],
            'fiscal_years' => $years,
            'current_year' => $years->contains(now()->year) ? now()->year : ($years->first() ?? now()->year),
            'funds' => Fund::orderByDesc('fiscal_year')->orderBy('code')->get(['id', 'code', 'name', 'fiscal_year']),
            'custodians' => $u->hasRole(User::CUSTODIAN) ? [] : User::where('role', User::CUSTODIAN)->where('is_active', true)
                ->orderBy('name')->get(['id', 'name', 'position_title']),
            'signatories' => [
                'prepared_by' => $signatory(User::TREASURER),
                'reviewed_by' => $signatory(User::AUDITOR),
                'approved_by' => $signatory(User::PUNONG_BARANGAY),
            ],
        ];
    }

    /** GET /search?q= — projects and cash advances by code or name (respects custodian visibility). */
    public function search(Request $r)
    {
        $r->validate(['q' => ['required', 'string', 'min:2', 'max:100']]);
        $u = $r->user();
        $term = '%'.$r->string('q').'%';
        $mine = $u->hasRole(User::CUSTODIAN);

        $projects = Project::query()
            ->when($mine, fn ($q) => $q->whereHas('allocations', fn ($a) => $a->where('custodian_id', $u->id)))
            ->where(fn ($w) => $w->where('code', 'like', $term)->orWhere('name', 'like', $term))
            ->orderByDesc('id')->limit(6)->get(['id', 'code', 'name', 'status']);
        $allocations = Allocation::with('custodian:id,name')
            ->when($mine, fn ($q) => $q->where('custodian_id', $u->id))
            ->where(fn ($w) => $w->where('code', 'like', $term)->orWhere('purpose', 'like', $term))
            ->orderByDesc('id')->limit(6)->get(['id', 'code', 'purpose', 'status', 'custodian_id']);

        return [
            'projects' => $projects,
            'allocations' => $allocations->map(fn ($a) => $a->only('id', 'code', 'purpose', 'status') + ['custodian' => $a->custodian?->name]),
        ];
    }
}
