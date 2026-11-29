<?php

namespace App\Http\Resources;

use App\Models\Fund;
use App\Services\Ledger;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Fund */
class FundResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'source' => $this->source,
            'fiscal_year' => $this->fiscal_year,
            'appropriation' => $this->appropriation,
            'summary' => Ledger::fund($this->resource),
            'can' => ['update' => $request->user()->can('manage-funds')],
        ];
    }
}
