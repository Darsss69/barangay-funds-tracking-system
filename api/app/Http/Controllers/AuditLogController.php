<?php

namespace App\Http\Controllers;

use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class AuditLogController extends Controller
{
    /** GET /audit-logs?user_id=&action=&subject_type=&from=&to=&per_page= */
    public function index(Request $r)
    {
        Gate::authorize('view-audit-log');
        $logs = AuditLog::with(['user', 'subject'])
            ->when($r->filled('user_id'), fn ($q) => $q->where('user_id', $r->integer('user_id')))
            ->when($r->filled('action'), fn ($q) => $q->where('action', $r->string('action')))
            ->when($r->filled('subject_type'), fn ($q) => $q->where('subject_type', $r->string('subject_type')))
            ->when($r->filled('from'), fn ($q) => $q->whereDate('created_at', '>=', $r->date('from')))
            ->when($r->filled('to'), fn ($q) => $q->whereDate('created_at', '<=', $r->date('to')))
            ->orderByDesc('created_at')->orderByDesc('id')
            ->paginate(min(max($r->integer('per_page', 30), 1), 200));

        return AuditLogResource::collection($logs)->additional([
            'actions' => AuditLog::query()->distinct()->orderBy('action')->pluck('action'),
        ]);
    }
}
