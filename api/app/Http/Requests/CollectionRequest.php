<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CollectionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'fund_id' => ['required', 'integer', 'exists:funds,id'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:999999999999.99', 'decimal:0,2'],
            'transaction_date' => ['required', 'date', 'before_or_equal:today'],
            'or_no' => ['required', 'string', 'max:50'],
            'payor' => ['required', 'string', 'max:150'],
            'nature_of_collection' => ['required', 'string', 'max:150'],
        ];
    }

    public function attributes(): array
    {
        return ['fund_id' => 'fund', 'or_no' => 'OR number', 'transaction_date' => 'date',
            'nature_of_collection' => 'nature of collection'];
    }
}
