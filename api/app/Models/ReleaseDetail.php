<?php

namespace App\Models;

use App\Models\Concerns\IsTransactionSubtype;
use Illuminate\Database\Eloquent\Model;

class ReleaseDetail extends Model
{
    use IsTransactionSubtype;

    protected $fillable = ['transaction_id', 'dv_no', 'payment_mode', 'check_no', 'received_by_name'];
}
