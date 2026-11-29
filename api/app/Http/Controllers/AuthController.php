<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const TTL = 300; // OTP lives 5 minutes

    private function fail(string $field, string $msg): never
    {
        throw ValidationException::withMessages([$field => $msg]);
    }

    private function shape(User $u): array
    {
        return $u->only('id', 'name', 'email', 'role', 'position_title')
            + ['role_label' => User::ROLES[$u->role] ?? $u->role];
    }

    public function login(Request $r)
    {
        $d = $r->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', $d['email'])->first();
        if (! $user || ! Hash::check($d['password'], $user->password)) {
            if ($user) {
                AuditLog::record('login_failed', $user, null, null, $user->id);
            }
            $this->fail('email', 'Incorrect email or password.');
        }
        if (! $user->is_active) {
            $this->fail('email', 'This account is deactivated. Contact the administrator.');
        }

        return $this->sendOtp($user, Str::random(40));
    }

    private function sendOtp(User $user, string $token)
    {
        $code = (string) random_int(100000, 999999);
        Cache::put("otp:$token", ['user' => $user->id, 'hash' => Hash::make($code), 'tries' => 0], self::TTL);
        try {
            Mail::raw("Your Barangay Funds verification code is $code. It expires in 5 minutes.",
                fn ($m) => $m->to($user->email)->subject('Your verification code'));
        } catch (\Throwable $e) {
            report($e);
        }
        [$name, $domain] = explode('@', $user->email);

        return response()->json([
            'token' => $token,
            'email' => Str::mask($name, '*', 2, max(strlen($name) - 2, 1)).'@'.$domain,
            'dev_code' => config('app.debug') ? $code : null,
        ]);
    }

    public function verifyOtp(Request $r)
    {
        $d = $r->validate(['token' => 'required|string', 'code' => 'required|digits:6']);
        $key = 'otp:'.$d['token'];
        $s = Cache::get($key);
        if (! $s) {
            $this->fail('code', 'This code has expired. Request a new one or sign in again.');
        }
        if ($s['tries'] >= 5) {
            Cache::forget($key);
            $this->fail('code', 'Too many wrong attempts. Please sign in again.');
        }
        if (! Hash::check($d['code'], $s['hash'])) {
            $s['tries']++;
            Cache::put($key, $s, self::TTL);
            $this->fail('code', 'That code is not correct.');
        }
        Cache::forget($key);
        $user = User::findOrFail($s['user']);
        if (! $user->is_active) {
            $this->fail('code', 'This account is deactivated. Contact the administrator.');
        }
        AuditLog::record('login', $user, null, null, $user->id);

        return ['token' => $user->createToken('web')->plainTextToken, 'user' => $this->shape($user)];
    }

    public function resendOtp(Request $r)
    {
        $d = $r->validate(['token' => 'required|string']);
        $s = Cache::get('otp:'.$d['token']);
        if (! $s) {
            $this->fail('code', 'Your sign-in session expired. Please sign in again.');
        }

        return $this->sendOtp(User::findOrFail($s['user']), $d['token']);
    }

    public function me(Request $r)
    {
        return $this->shape($r->user());
    }

    public function logout(Request $r)
    {
        AuditLog::record('logout', $r->user());
        $r->user()->currentAccessToken()->delete();

        return response()->noContent();
    }
}
