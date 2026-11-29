<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReleaseRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'dv_no' => ['required', 'string', 'max:50'],
            'transaction_date' => ['required', 'date', 'before_or_equal:today'],
            'payment_mode' => ['required', 'in:cash,check'],
            'check_no' => ['required_if:payment_mode,check', 'nullable', 'string', 'max:50'],
            'received_by_name' => ['required', 'string', 'max:150'],
        ];
    }

    public function attributes(): array
    {
        return ['dv_no' => 'DV number', 'transaction_date' => 'release date', 'check_no' => 'check number',
            'received_by_name' => 'received by'];
    }
}
