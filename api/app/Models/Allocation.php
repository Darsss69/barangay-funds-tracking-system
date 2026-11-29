<?php

namespace App\Models;

use App\Support\CodeGenerator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Allocation extends Model
{
    public const STATUSES = [
        'for_approval' => 'For approval',
        'approved' => 'Approved',
        'released' => 'Released',
        'liquidating' => 'Liquidating',
        'submitted' => 'Submitted',
        'returned_for_correction' => 'Returned for correction',
        'audited' => 'Audited',
        'settled' => 'Settled',
        'cancelled' => 'Cancelled',
    ];

    protected $fillable = [
        'code', 'project_id', 'custodian_id', 'purpose', 'amount', 'due_date', 'status',
        'approved_by', 'approved_at', 'decision_remarks', 'released_by', 'released_at',
        'liquidation_submitted_at', 'audited_by', 'audited_at', 'audit_remarks',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'due_date' => 'date:Y-m-d',
            'approved_at' => 'datetime',
            'released_at' => 'datetime',
            'liquidation_submitted_at' => 'datetime',
            'audited_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // CA-2026-001: year follows the project's fund fiscal year.
        static::creating(function (Allocation $a) {
            if (! $a->code) {
                $year = Project::query()->join('funds', 'funds.id', '=', 'projects.fund_id')
                    ->where('projects.id', $a->project_id)->value('funds.fiscal_year') ?? now()->year;
                $a->code = CodeGenerator::next(self::class, 'CA', (int) $year);
            }
        });
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function custodian(): BelongsTo
    {
        return $this->belongsTo(User::class, 'custodian_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function releaser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'released_by');
    }

    public function auditor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'audited_by');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(Transaction::class)->where('type', Transaction::EXPENSE);
    }

    public function release(): HasOne
    {
        return $this->hasOne(Transaction::class)->where('type', Transaction::RELEASE)->where('status', 'posted');
    }

    public function refunds(): HasMany
    {
        return $this->hasMany(Transaction::class)->where('type', Transaction::REFUND);
    }
}
