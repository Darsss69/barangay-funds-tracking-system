<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** A deactivated account is signed out on its next request. */
class EnsureUserIsActive
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        if ($user && ! $user->is_active) {
            $user->currentAccessToken()?->delete();

            return response()->json(['message' => 'This account is deactivated. Contact the administrator.'], 401);
        }

        return $next($request);
    }
}
