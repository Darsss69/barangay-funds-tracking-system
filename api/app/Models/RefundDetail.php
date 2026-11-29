<?php

namespace App\Models;

use App\Models\Concerns\IsTransactionSubtype;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RefundDetail extends Model
{
    use IsTransactionSubtype;

    protected $fillable = ['transaction_id', 'or_no', 'received_by'];

    public function receiver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function denominations(): HasMany
    {
        return $this->hasMany(RefundDenomination::class, 'transaction_id', 'transaction_id');
    }
}
