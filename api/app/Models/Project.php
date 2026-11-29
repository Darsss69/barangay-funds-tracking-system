<?php

namespace App\Models;

use App\Support\CodeGenerator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    public const STATUSES = [
        'draft' => 'Draft',
        'for_approval' => 'For approval',
        'approved' => 'Approved',
        'ongoing' => 'Ongoing',
        'for_closing' => 'For closing',
        'closed' => 'Closed',
        'archived' => 'Archived',
        'rejected' => 'Rejected',
    ];

    protected $fillable = [
        'code', 'name', 'description', 'fund_id', 'budget', 'status', 'start_date', 'target_end_date',
        'created_by', 'submitted_at', 'approved_by', 'approved_at', 'decision_remarks', 'closed_at', 'archived_at',
    ];

    protected function casts(): array
    {
        return [
            'budget' => 'decimal:2',
            'start_date' => 'date:Y-m-d',
            'target_end_date' => 'date:Y-m-d',
            'submitted_at' => 'datetime',
            'approved_at' => 'datetime',
            'closed_at' => 'datetime',
            'archived_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // Code year follows the fiscal year of the fund (PRJ-2026-001).
        static::creating(function (Project $p) {
            if (! $p->code) {
                $year = Fund::whereKey($p->fund_id)->value('fiscal_year') ?? now()->year;
                $p->code = CodeGenerator::next(self::class, 'PRJ', (int) $year);
            }
        });
    }

    public function isReadOnly(): bool
    {
        return in_array($this->status, ['closed', 'archived', 'rejected'], true);
    }

    public function fund(): BelongsTo
    {
        return $this->belongsTo(Fund::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(Allocation::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }
}
