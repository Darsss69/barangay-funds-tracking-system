<?php

namespace App\Http\Controllers;

use App\Http\Requests\FundRequest;
use App\Http\Resources\FundResource;
use App\Models\AuditLog;
use App\Models\Fund;
use App\Services\Ledger;
use App\Support\Fail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class FundController extends Controller
{
    /** GET /funds?year= */
    public function index(Request $r)
    {
        Gate::authorize('view-funds');
        $funds = Fund::query()
            ->when($r->filled('year'), fn ($q) => $q->where('fiscal_year', $r->integer('year')))
            ->orderByDesc('fiscal_year')->orderBy('code')->get();

        return FundResource::collection($funds);
    }

    public function store(FundRequest $r)
    {
        Gate::authorize('manage-funds');
        $fund = DB::transaction(function () use ($r) {
            $fund = Fund::create($r->validated());
            AuditLog::record('created', $fund, null, $fund->only('code', 'name', 'source', 'fiscal_year', 'appropriation'));

            return $fund;
        });

        return (new FundResource($fund))->response()->setStatusCode(201);
    }

    public function update(FundRequest $r, Fund $fund)
    {
        Gate::authorize('manage-funds');
        DB::transaction(function () use ($r, $fund) {
            $committed = Ledger::fundCents($fund)['committed'];
            if (Ledger::cents($r->input('appropriation')) < $committed) {
                Fail::with('appropriation', sprintf('Projects already use ₱%s of this fund. The appropriation cannot be lower.',
                    number_format($committed / 100, 2)));
            }
            $fund->fill($r->validated());
            $new = $fund->getDirty();
            $old = array_intersect_key($fund->getOriginal(), $new);
            $fund->save();
            AuditLog::record('updated', $fund, $old, $new);
        });

        return new FundResource($fund);
    }
}
