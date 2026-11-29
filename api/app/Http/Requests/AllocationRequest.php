<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Create or edit a cash advance. */
class AllocationRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'project_id' => [$this->isMethod('post') ? 'required' : 'prohibited', 'integer', 'exists:projects,id'],
            'custodian_id' => ['required', 'integer', Rule::exists('users', 'id')
                ->where('role', User::CUSTODIAN)->where('is_active', true)],
            'purpose' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:1', 'max:999999999999.99', 'decimal:0,2'],
            'due_date' => ['required', 'date', 'after_or_equal:today'],
        ];
    }

    public function attributes(): array
    {
        return ['custodian_id' => 'custodian', 'due_date' => 'liquidation due date'];
    }

    public function messages(): array
    {
        return ['custodian_id.exists' => 'Choose an active custodian.'];
    }
}
