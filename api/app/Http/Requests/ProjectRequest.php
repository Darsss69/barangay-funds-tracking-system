<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Create or edit a project (draft). */
class ProjectRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'fund_id' => ['required', 'integer', 'exists:funds,id'],
            'budget' => ['required', 'numeric', 'min:1', 'max:999999999999.99', 'decimal:0,2'],
            'start_date' => ['nullable', 'date'],
            'target_end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ];
    }

    public function attributes(): array
    {
        return ['fund_id' => 'fund source', 'target_end_date' => 'target end date'];
    }
}
