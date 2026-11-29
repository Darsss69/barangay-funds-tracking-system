<?php

namespace App\Providers;

use App\Models\Allocation;
use App\Models\Fund;
use App\Models\Project;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Short, readable names stored in audit_logs.subject_type
        Relation::enforceMorphMap([
            'user' => User::class,
            'fund' => Fund::class,
            'project' => Project::class,
            'allocation' => Allocation::class,
            'transaction' => Transaction::class,
        ]);
    }
}
