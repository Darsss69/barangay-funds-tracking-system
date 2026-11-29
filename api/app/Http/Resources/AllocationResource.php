<?php

namespace App\Http\Resources;

use App\Models\Allocation;
use App\Models\Project;
use App\Services\Ledger;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Allocation */
class AllocationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $u = $request->user();
        $summary = Ledger::allocation($this->resource);
        $open = in_array($this->status, ['released', 'liquidating', 'returned_for_correction'], true);

        return [
            'id' => $this->id,
            'code' => $this->code,
            'project' => $this->whenLoaded('project', fn () => [
                'id' => $this->project->id, 'code' => $this->project->code, 'name' => $this->project->name,
                'status' => $this->project->status,
                'status_label' => Project::STATUSES[$this->project->status] ?? $this->project->status,
                'fund_code' => $this->project->relationLoaded('fund') ? $this->project->fund->code : null,
            ]),
            'custodian' => UserBrief::make($this->custodian),
            'purpose' => $this->purpose,
            'amount' => $this->amount,
            'due_date' => $this->due_date?->toDateString(),
            'is_overdue' => $open && $this->due_date && $this->due_date->isBefore(today()),
            'days_to_due' => $this->due_date ? (int) today()->diffInDays($this->due_date, false) : null,
            'status' => $this->status,
            'status_label' => Allocation::STATUSES[$this->status] ?? $this->status,
            'approved_by' => UserBrief::make($this->approver),
            'approved_at' => $this->approved_at,
            'decision_remarks' => $this->decision_remarks,
            'released_by' => UserBrief::make($this->releaser),
            'released_at' => $this->released_at,
            'liquidation_submitted_at' => $this->liquidation_submitted_at,
            'audited_by' => UserBrief::make($this->auditor),
            'audited_at' => $this->audited_at,
            'audit_remarks' => $this->audit_remarks,
            'summary' => $summary,
            'release' => $this->whenLoaded('release', fn () => $this->release ? new TransactionResource($this->release) : null),
            'expenses' => TransactionResource::collection($this->whenLoaded('expenses')),
            'refunds' => TransactionResource::collection($this->whenLoaded('refunds')),
            'can' => [
                'update' => $u->can('update', $this->resource),
                'decide' => $u->can('decide', $this->resource),
                'cancel' => $u->can('cancel', $this->resource),
                'release' => $u->can('release', $this->resource),
                'liquidate' => $u->can('liquidate', $this->resource),
                'audit' => $u->can('audit', $this->resource),
                'refund' => $u->can('refund', $this->resource) && Ledger::cents($summary['balance']) > 0,
            ],
        ];
    }
}
