<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Approve (remarks optional) or reject / return (remarks required). */
class DecisionRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->routeIs('*.reject', '*.cancel') ? 'required' : 'nullable';

        return ['remarks' => [$required, 'string', 'max:2000']];
    }

    public function messages(): array
    {
        return ['remarks.required' => 'Please write the reason in the remarks.'];
    }
}
