<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model {
    protected $fillable = ['fund_id', 'type', 'reference_no', 'particulars', 'party', 'amount', 'transaction_date'];
    public function fund() { return $this->belongsTo(Fund::class); }
}
