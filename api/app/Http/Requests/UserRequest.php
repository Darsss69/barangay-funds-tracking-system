<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UserRequest extends FormRequest
{
    public function rules(): array
    {
        $creating = $this->isMethod('post');

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($this->route('user'))],
            'role' => ['required', Rule::in(array_keys(User::ROLES))],
            'position_title' => ['nullable', 'string', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
            'password' => [$creating ? 'required' : 'nullable', Password::min(8)->letters()->numbers()],
        ];
    }
}
