<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FundRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:20', 'regex:/^[A-Z0-9-]+$/',
                Rule::unique('funds', 'code')->ignore($this->route('fund'))],
            'name' => ['required', 'string', 'max:150'],
            'source' => ['required', 'string', 'max:100'],
            'fiscal_year' => ['required', 'integer', 'between:2000,2100'],
            'appropriation' => ['required', 'numeric', 'min:0', 'max:999999999999.99', 'decimal:0,2'],
        ];
    }

    public function messages(): array
    {
        return ['code.regex' => 'Use capital letters, numbers, and dashes only (e.g. BDF-2026).'];
    }
}
