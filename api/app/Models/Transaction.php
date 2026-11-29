<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * SUPERTYPE of the generic entity. `type` is the discriminator:
 *   release    -> ReleaseDetail
 *   expense    -> ExpenseDetail
 *   refund     -> RefundDetail (+ RefundDenomination rows)
 *   collection -> CollectionDetail
 */
class Transaction extends Model
{
    public const RELEASE = 'release';
    public const EXPENSE = 'expense';
    public const REFUND = 'refund';
    public const COLLECTION = 'collection';

    public const TYPES = [self::RELEASE, self::EXPENSE, self::REFUND, self::COLLECTION];

    protected $fillable = [
        'type', 'fund_id', 'project_id', 'allocation_id', 'amount', 'transaction_date', 'reference_no',
        'status', 'recorded_by', 'voided_by', 'voided_at', 'void_reason',
    ];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'transaction_date' => 'date:Y-m-d', 'voided_at' => 'datetime'];
    }

    /** Only posted (non-voided) rows count toward totals. */
    public function scopePosted(Builder $q): Builder
    {
        return $q->where('transactions.status', 'posted');
    }

    public function scopeOfType(Builder $q, string $type): Builder
    {
        return $q->where('transactions.type', $type);
    }

    public function isVoid(): bool
    {
        return $this->status === 'void';
    }

    /** The subtype row that belongs to this transaction's type. */
    public function detail(): ?Model
    {
        return match ($this->type) {
            self::RELEASE => $this->releaseDetail,
            self::EXPENSE => $this->expenseDetail,
            self::REFUND => $this->refundDetail,
            self::COLLECTION => $this->collectionDetail,
            default => null,
        };
    }

    // --- Subtypes (1-to-1, shared primary key) ---
    public function releaseDetail(): HasOne
    {
        return $this->hasOne(ReleaseDetail::class, 'transaction_id');
    }

    public function expenseDetail(): HasOne
    {
        return $this->hasOne(ExpenseDetail::class, 'transaction_id');
    }

    public function refundDetail(): HasOne
    {
        return $this->hasOne(RefundDetail::class, 'transaction_id');
    }

    public function collectionDetail(): HasOne
    {
        return $this->hasOne(CollectionDetail::class, 'transaction_id');
    }

    public function denominations(): HasMany
    {
        return $this->hasMany(RefundDenomination::class, 'transaction_id');
    }

    // --- Context ---
    public function fund(): BelongsTo
    {
        return $this->belongsTo(Fund::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function allocation(): BelongsTo
    {
        return $this->belongsTo(Allocation::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function voider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }
}
