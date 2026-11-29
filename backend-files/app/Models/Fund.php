<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Fund extends Model {
    protected $fillable = ['code', 'name', 'source', 'fiscal_year', 'allocated_amount'];
    public function transactions() { return $this->hasMany(Transaction::class); }
}
