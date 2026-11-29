<?php

namespace App\Models;

use App\Models\Concerns\IsTransactionSubtype;
use Illuminate\Database\Eloquent\Model;

class ExpenseDetail extends Model
{
    use IsTransactionSubtype;

    protected $fillable = [
        'transaction_id', 'item_description', 'quantity', 'unit', 'unit_cost',
        'supplier', 'receipt_no', 'receipt_path', 'review_status', 'review_remarks',
    ];

    protected $hidden = ['receipt_path']; // served only through the authenticated route

    protected function casts(): array
    {
        return ['quantity' => 'decimal:2', 'unit_cost' => 'decimal:2'];
    }
}
