<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

/** Business-rule failure, returned as a 422 with a message under a form field. */
class Fail
{
    public static function with(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
