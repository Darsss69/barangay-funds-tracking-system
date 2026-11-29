<?php

namespace App\Http\Controllers;

use App\Http\Requests\CollectionRequest;
use App\Http\Resources\TransactionResource;
use App\Models\AuditLog;
use App\Models\Transaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/** Income such as clearance fees. Listing uses GET /transactions?type=collection. */
class CollectionController extends Controller
{
    public function store(CollectionRequest $r)
    {
        Gate::authorize('record-collection');
        $d = $r->validated();

        $t = DB::transaction(function () use ($r, $d) {
            $t = Transaction::create([
                'type' => Transaction::COLLECTION, 'fund_id' => $d['fund_id'], 'amount' => $d['amount'],
                'transaction_date' => $d['transaction_date'], 'reference_no' => $d['or_no'], 'recorded_by' => $r->user()->id,
            ]);
            $t->collectionDetail()->create([
                'or_no' => $d['or_no'], 'payor' => $d['payor'], 'nature_of_collection' => $d['nature_of_collection'],
            ]);
            AuditLog::record('created', $t, null, ['type' => 'collection', 'amount' => $t->amount, 'or_no' => $d['or_no'], 'payor' => $d['payor']]);

            return $t;
        });

        return (new TransactionResource($t->load(TransactionController::WITH)))->response()->setStatusCode(201);
    }
}
