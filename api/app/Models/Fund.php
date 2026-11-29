<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Fund extends Model
{
    protected $fillable = ['code', 'name', 'source', 'fiscal_year', 'appropriation'];

    protected function casts(): array
    {
        return ['fiscal_year' => 'integer', 'appropriation' => 'decimal:2'];
    }

    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }
}
