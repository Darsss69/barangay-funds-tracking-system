<?php

namespace App\Http\Controllers;

use App\Http\Requests\DecisionRequest;
use App\Http\Requests\ProjectRequest;
use App\Http\Resources\AuditLogResource;
use App\Http\Resources\ProjectResource;
use App\Models\AuditLog;
use App\Models\Fund;
use App\Models\Project;
use App\Models\User;
use App\Services\Ledger;
use App\Support\Fail;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ProjectController extends Controller
{
    /** GET /projects?status=&fund_id=&year=&q=&archived=1 */
    public function index(Request $r)
    {
        $user = $r->user();
        $projects = Project::query()
            ->with(['fund', 'creator', 'approver', 'allocations' => fn ($q) => Ledger::withAllocationTotals($q)])
            ->when($user->hasRole(User::CUSTODIAN), fn (Builder $q) => $q->whereHas('allocations', fn ($a) => $a->where('custodian_id', $user->id)))
            ->when($r->boolean('archived'), fn ($q) => $q->where('status', 'archived'),
                fn ($q) => $q->when(! $r->filled('status'), fn ($q) => $q->where('status', '!=', 'archived')))
            ->when($r->filled('status'), fn ($q) => $q->whereIn('status', explode(',', $r->string('status'))))
            ->when($r->filled('fund_id'), fn ($q) => $q->where('fund_id', $r->integer('fund_id')))
            ->when($r->filled('year'), fn ($q) => $q->whereHas('fund', fn ($f) => $f->where('fiscal_year', $r->integer('year'))))
            ->when($r->filled('q'), function ($q) use ($r) {
                $term = '%'.$r->string('q').'%';
                $q->where(fn ($w) => $w->where('name', 'like', $term)->orWhere('code', 'like', $term)->orWhere('description', 'like', $term));
            })
            ->orderByDesc('created_at')->orderByDesc('id');

        return ProjectResource::collection($this->listOrPage($projects, $r));
    }

    public function show(Request $r, Project $project)
    {
        Gate::authorize('view', $project);

        return $this->detail($r, $project);
    }

    public function store(ProjectRequest $r)
    {
        Gate::authorize('create', Project::class);
        $project = DB::transaction(function () use ($r) {
            $data = $r->validated();
            $this->ensureWithinFund($data['fund_id'], $data['budget']);
            $project = Project::create($data + ['status' => 'draft', 'created_by' => $r->user()->id]);
            AuditLog::record('created', $project, null, $project->only('code', 'name', 'budget', 'fund_id', 'status'));

            return $project;
        });

        return $this->detail($r, $project)->response()->setStatusCode(201);
    }

    public function update(ProjectRequest $r, Project $project)
    {
        Gate::authorize('update', $project);
        DB::transaction(function () use ($r, $project) {
            $data = $r->validated();
            $this->ensureWithinFund($data['fund_id'], $data['budget'], $project->id);
            $this->saveWithLog($project, $data, 'updated');
        });

        return $this->detail($r, $project);
    }

    /** Draft / rejected -> For approval */
    public function submit(Request $r, Project $project)
    {
        Gate::authorize('submit', $project);
        DB::transaction(function () use ($project) {
            $this->ensureWithinFund($project->fund_id, $project->budget, $project->id);
            $this->saveWithLog($project, ['status' => 'for_approval', 'submitted_at' => now()], 'submitted');
        });

        return $this->detail($r, $project);
    }

    public function approve(DecisionRequest $r, Project $project)
    {
        Gate::authorize('decide', $project);
        DB::transaction(function () use ($r, $project) {
            $this->ensureWithinFund($project->fund_id, $project->budget, $project->id);
            $this->saveWithLog($project, [
                'status' => 'approved', 'approved_by' => $r->user()->id, 'approved_at' => now(),
                'decision_remarks' => $r->input('remarks'),
            ], 'approved');
        });

        return $this->detail($r, $project);
    }

    public function reject(DecisionRequest $r, Project $project)
    {
        Gate::authorize('decide', $project);
        DB::transaction(fn () => $this->saveWithLog($project, [
            'status' => 'rejected', 'decision_remarks' => $r->input('remarks'),
        ], 'rejected'));

        return $this->detail($r, $project);
    }

    /** A project can be closed only when every cash advance is settled (or cancelled). */
    public function close(Request $r, Project $project)
    {
        Gate::authorize('close', $project);
        DB::transaction(function () use ($project) {
            $open = $project->allocations()->whereNotIn('status', ['settled', 'cancelled'])->pluck('code');
            if ($open->isNotEmpty()) {
                Fail::with('status', 'Settle every cash advance before closing. Still open: '.$open->join(', ').'.');
            }
            $this->saveWithLog($project, ['status' => 'closed', 'closed_at' => now()], 'closed');
        });

        return $this->detail($r, $project);
    }

    public function archive(Request $r, Project $project)
    {
        Gate::authorize('archive', $project);
        DB::transaction(fn () => $this->saveWithLog($project, ['status' => 'archived', 'archived_at' => now()], 'archived'));

        return $this->detail($r, $project);
    }

    /** Timeline for the Activity tab: the project, its cash advances, and their transactions. */
    public function activity(Request $r, Project $project)
    {
        Gate::authorize('view', $project);
        $allocationIds = $project->allocations()
            ->when($r->user()->hasRole(User::CUSTODIAN), fn ($q) => $q->where('custodian_id', $r->user()->id))
            ->pluck('id');
        $transactionIds = $project->transactions()->whereIn('allocation_id', $allocationIds)->pluck('id');

        $logs = AuditLog::with(['user', 'subject'])
            ->where(function ($q) use ($project, $allocationIds, $transactionIds) {
                $q->where(fn ($w) => $w->where('subject_type', 'project')->where('subject_id', $project->id))
                    ->orWhere(fn ($w) => $w->where('subject_type', 'allocation')->whereIn('subject_id', $allocationIds))
                    ->orWhere(fn ($w) => $w->where('subject_type', 'transaction')->whereIn('subject_id', $transactionIds));
            })
            ->orderByDesc('created_at')->orderByDesc('id')->limit(200)->get();

        return AuditLogResource::collection($logs);
    }

    // ---------------------------------------------------------------- helpers

    private function detail(Request $r, Project $project): ProjectResource
    {
        $project->refresh()->load([
            'fund', 'creator', 'approver',
            'allocations' => fn ($q) => Ledger::withAllocationTotals($q)
                ->with(['custodian', 'approver', 'releaser', 'auditor'])->orderBy('code'),
        ]);
        $user = $r->user();
        $visible = $user->hasRole(User::CUSTODIAN)
            ? $project->allocations->where('custodian_id', $user->id)->values()
            : $project->allocations;

        return (new ProjectResource($project))->withAllocations($visible);
    }

    private function ensureWithinFund(int $fundId, mixed $budget, ?int $excludeProjectId = null): void
    {
        $fund = Fund::whereKey($fundId)->lockForUpdate()->firstOrFail();
        $available = Ledger::fundCents($fund, $excludeProjectId)['available'];
        if (Ledger::cents($budget) > $available) {
            Fail::with('budget', sprintf('The budget is more than the available balance of %s (₱%s).',
                $fund->code, number_format($available / 100, 2)));
        }
    }

    private function saveWithLog(Project $project, array $changes, string $action): void
    {
        $project->fill($changes);
        $new = $project->getDirty();
        $old = array_intersect_key($project->getOriginal(), $new);
        $project->save();
        AuditLog::record($action, $project, $old, $new);
    }
}
