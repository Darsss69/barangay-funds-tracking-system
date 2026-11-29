<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    private const ROLES = ['admin', 'treasurer', 'viewer'];

    public function index()
    {
        return User::orderBy('name')->get(['id', 'name', 'email', 'role', 'is_active']);
    }

    public function store(Request $r)
    {
        $d = $r->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:8',
            'role' => ['required', Rule::in(self::ROLES)],
        ]);
        $user = User::create($d + ['is_active' => true]);

        return response()->json($user->only('id', 'name', 'email', 'role', 'is_active'), 201);
    }

    public function update(Request $r, User $user)
    {
        $d = $r->validate([
            'name' => 'sometimes|string|max:100',
            'role' => ['sometimes', Rule::in(self::ROLES)],
            'is_active' => 'sometimes|boolean',
            'password' => 'nullable|string|min:8',
        ]);
        $self = $user->is($r->user());
        if ($self && ((isset($d['role']) && $d['role'] !== 'admin') || (isset($d['is_active']) && ! $d['is_active']))) {
            throw ValidationException::withMessages(['role' => 'You cannot change your own role or deactivate yourself.']);
        }
        $user->update(array_filter($d, fn ($v) => $v !== null));
        if (isset($d['is_active']) && ! $d['is_active']) {
            $user->tokens()->delete();
        }

        return $user->only('id', 'name', 'email', 'role', 'is_active');
    }
}
