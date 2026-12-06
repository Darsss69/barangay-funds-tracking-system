<?php

namespace App\Providers;

use App\Models\Allocation;
use App\Models\Fund;
use App\Models\Project;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\Facades\Gate;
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

        // Permissions that are not about one specific record (see README roles table).
        // Model policies (app/Policies) are discovered automatically.
        Gate::define('manage-users', fn (User $u) => $u->hasRole(User::ADMIN));
        Gate::define('manage-funds', fn (User $u) => $u->hasRole(User::ADMIN, User::TREASURER));
        Gate::define('record-collection', fn (User $u) => $u->hasRole(User::ADMIN, User::TREASURER));
        Gate::define('view-reports', fn (User $u) => ! $u->hasRole(User::CUSTODIAN));
        Gate::define('view-audit-log', fn (User $u) => $u->hasRole(User::ADMIN, User::PUNONG_BARANGAY, User::AUDITOR));
        Gate::define('view-collections', fn (User $u) => ! $u->hasRole(User::CUSTODIAN));
        Gate::define('view-funds', fn (User $u) => ! $u->hasRole(User::CUSTODIAN));
    }
}
