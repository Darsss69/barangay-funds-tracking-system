<?php

namespace App\Http\Resources;

use App\Models\Transaction;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One row of the SUPERTYPE plus the fields of its SUBTYPE under "details".
 *
 * @mixin Transaction
 */
class TransactionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $u = $request->user();

        return [
            'id' => $this->id,
            'type' => $this->type,
            'fund' => $this->whenLoaded('fund', fn () => ['id' => $this->fund->id, 'code' => $this->fund->code, 'name' => $this->fund->name]),
            'project' => $this->whenLoaded('project', fn () => $this->project
                ? ['id' => $this->project->id, 'code' => $this->project->code, 'name' => $this->project->name] : null),
            'allocation' => $this->whenLoaded('allocation', fn () => $this->allocation
                ? ['id' => $this->allocation->id, 'code' => $this->allocation->code,
                    'custodian' => $this->allocation->relationLoaded('custodian') ? $this->allocation->custodian->name : null] : null),
            'amount' => $this->amount,
            'transaction_date' => $this->transaction_date?->toDateString(),
            'reference_no' => $this->reference_no,
            'status' => $this->status,
            'recorded_by' => UserBrief::make($this->recorder),
            'voided_by' => UserBrief::make($this->voider),
            'voided_at' => $this->voided_at,
            'void_reason' => $this->void_reason,
            'created_at' => $this->created_at,
            'details' => $this->details(),
            'can' => [
                'void' => $u->can('void', $this->resource),
                'edit' => $this->type === Transaction::EXPENSE && $u->can('updateExpense', $this->resource),
            ],
        ];
    }

    private function details(): ?array
    {
        $d = $this->detail();
        if (! $d) {
            return null;
        }

        return match ($this->type) {
            Transaction::RELEASE => $d->only('dv_no', 'payment_mode', 'check_no', 'received_by_name'),
            Transaction::EXPENSE => $d->only('item_description', 'quantity', 'unit', 'unit_cost', 'supplier',
                'receipt_no', 'review_status', 'review_remarks') + [
                    'receipt_url' => "/api/expenses/{$this->id}/receipt",
                    'receipt_type' => str_ends_with(strtolower($d->receipt_path), '.pdf') ? 'pdf' : 'image',
                ],
            Transaction::REFUND => [
                'or_no' => $d->or_no,
                'received_by' => UserBrief::make($d->receiver),
                'denominations' => $this->denominations->map->only('kind', 'denomination', 'quantity', 'subtotal')->values(),
            ],
            Transaction::COLLECTION => $d->only('or_no', 'payor', 'nature_of_collection'),
            default => null,
        };
    }
}
