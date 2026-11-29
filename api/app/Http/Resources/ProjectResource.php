<?php

namespace App\Http\Resources;

use App\Models\Project;
use App\Services\Ledger;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;

/** @mixin Project */
class ProjectResource extends JsonResource
{
    /** Allocations to list on the detail page (already filtered for custodians). */
    public ?Collection $visibleAllocations = null;

    public function withAllocations(Collection $allocations): static
    {
        $this->visibleAllocations = $allocations;

        return $this;
    }

    public function toArray(Request $request): array
    {
        $u = $request->user();

        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'description' => $this->description,
            'status' => $this->status,
            'status_label' => Project::STATUSES[$this->status] ?? $this->status,
            'is_read_only' => $this->isReadOnly(),
            'fund' => $this->whenLoaded('fund', fn () => [
                'id' => $this->fund->id, 'code' => $this->fund->code,
                'name' => $this->fund->name, 'fiscal_year' => $this->fund->fiscal_year,
            ]),
            'budget' => $this->budget,
            'start_date' => $this->start_date?->toDateString(),
            'target_end_date' => $this->target_end_date?->toDateString(),
            'created_by' => UserBrief::make($this->creator),
            'submitted_at' => $this->submitted_at,
            'approved_by' => UserBrief::make($this->approver),
            'approved_at' => $this->approved_at,
            'decision_remarks' => $this->decision_remarks,
            'closed_at' => $this->closed_at,
            'archived_at' => $this->archived_at,
            'created_at' => $this->created_at,
            'summary' => Ledger::project($this->resource),
            'allocations' => $this->when($this->visibleAllocations !== null,
                fn () => AllocationResource::collection($this->visibleAllocations)),
            'can' => [
                'update' => $u->can('update', $this->resource),
                'submit' => $u->can('submit', $this->resource),
                'decide' => $u->can('decide', $this->resource),
                'close' => $u->can('close', $this->resource),
                'archive' => $u->can('archive', $this->resource),
                'allocate' => $u->can('allocate', $this->resource),
            ],
        ];
    }
}
