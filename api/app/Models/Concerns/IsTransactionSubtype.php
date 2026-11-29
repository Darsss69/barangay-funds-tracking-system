<?php

namespace App\Models\Concerns;

use App\Models\Transaction;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Shared setup for subtype tables whose primary key is transactions.id. */
trait IsTransactionSubtype
{
    public function initializeIsTransactionSubtype(): void
    {
        $this->primaryKey = 'transaction_id';
        $this->incrementing = false;
        $this->timestamps = false;
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class, 'transaction_id');
    }
}
