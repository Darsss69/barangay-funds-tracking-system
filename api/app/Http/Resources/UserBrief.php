<?php

namespace App\Http\Resources;

use App\Models\User;

/** Small user shape used inside other resources. */
class UserBrief
{
    public static function make(?User $u): ?array
    {
        return $u ? [
            'id' => $u->id,
            'name' => $u->name,
            'role' => $u->role,
            'position_title' => $u->position_title,
        ] : null;
    }
}
