<?php

namespace App\Http\Controllers;

use App\Http\Requests\UserRequest;
use App\Http\Resources\UserResource;
use App\Models\AuditLog;
use App\Models\User;
use App\Support\Fail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/** Admin manages accounts. There is no public sign-up. Users are deactivated, never deleted. */
class UserController extends Controller
{
    public function index(Request $r)
    {
        Gate::authorize('manage-users');
        $users = User::query()
            ->when($r->filled('role'), fn ($q) => $q->where('role', $r->string('role')))
            ->when($r->filled('active'), fn ($q) => $q->where('is_active', $r->boolean('active')))
            ->when($r->filled('q'), fn ($q) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%'.$r->string('q').'%')->orWhere('email', 'like', '%'.$r->string('q').'%')))
            ->orderBy('name')->get();

        return UserResource::collection($users);
    }

    public function store(UserRequest $r)
    {
        Gate::authorize('manage-users');
        $user = DB::transaction(function () use ($r) {
            $user = User::create($r->validated() + ['is_active' => true, 'email_verified_at' => now()]);
            AuditLog::record('created', $user, null, $user->only('name', 'email', 'role', 'position_title'));

            return $user;
        });

        return (new UserResource($user))->response()->setStatusCode(201);
    }

    public function update(UserRequest $r, User $user)
    {
        Gate::authorize('manage-users');
        $data = array_filter($r->validated(), fn ($v, $k) => $k !== 'password' || filled($v), ARRAY_FILTER_USE_BOTH);

        $deactivating = array_key_exists('is_active', $data) && ! filter_var($data['is_active'], FILTER_VALIDATE_BOOLEAN);
        if ($user->is($r->user()) && (($data['role'] ?? $user->role) !== $user->role || $deactivating)) {
            Fail::with('role', 'You cannot change your own role or deactivate your own account.');
        }

        DB::transaction(function () use ($user, $data) {
            $user->fill($data);
            $new = $user->getDirty();
            $old = array_intersect_key($user->getOriginal(), $new);
            unset($old['password']);
            if (isset($new['password'])) {
                $new['password'] = '(changed)';
            }
            $user->save();
            if ($user->wasChanged('is_active') && ! $user->is_active) {
                $user->tokens()->delete(); // sign the person out everywhere
            }
            AuditLog::record('updated', $user, $old, $new);
        });

        return new UserResource($user);
    }
}
