<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RefundDenomination extends Model
{
    /** Philippine bills and coins accepted in a return of change. */
    public const BILLS = [1000, 500, 200, 100, 50, 20];
    public const COINS = [20, 10, 5, 1, 0.25];

    public $timestamps = false;

    protected $fillable = ['transaction_id', 'kind', 'denomination', 'quantity', 'subtotal'];

    protected function casts(): array
    {
        return ['denomination' => 'decimal:2', 'quantity' => 'integer', 'subtotal' => 'decimal:2'];
    }

    public function refund(): BelongsTo
    {
        return $this->belongsTo(RefundDetail::class, 'transaction_id', 'transaction_id');
    }
}
