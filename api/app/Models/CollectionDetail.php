<?php

namespace App\Models;

use App\Models\Concerns\IsTransactionSubtype;
use Illuminate\Database\Eloquent\Model;

class CollectionDetail extends Model
{
    use IsTransactionSubtype;

    protected $fillable = ['transaction_id', 'or_no', 'payor', 'nature_of_collection'];
}
