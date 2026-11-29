<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** One expense line. The amount is computed on the server (quantity x unit cost). */
class ExpenseRequest extends FormRequest
{
    public function rules(): array
    {
        $creating = $this->routeIs('expenses.store');

        return [
            'item_description' => ['required', 'string', 'max:255'],
            'quantity' => ['required', 'numeric', 'gt:0', 'max:9999999999', 'decimal:0,2'],
            'unit' => ['required', 'string', 'max:30'],
            'unit_cost' => ['required', 'numeric', 'gt:0', 'max:999999999999.99', 'decimal:0,2'],
            'supplier' => ['required', 'string', 'max:150'],
            'receipt_no' => ['required', 'string', 'max:50'],
            'transaction_date' => ['required', 'date', 'before_or_equal:today'],
            'receipt' => [$creating ? 'required' : 'nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ];
    }

    public function attributes(): array
    {
        return ['item_description' => 'item', 'receipt_no' => 'receipt / invoice number',
            'transaction_date' => 'date', 'receipt' => 'receipt photo or PDF'];
    }

    public function messages(): array
    {
        return [
            'receipt.required' => 'Attach a photo or PDF of the receipt.',
            'receipt.mimes' => 'The receipt must be a JPG, PNG, or PDF file.',
            'receipt.max' => 'The receipt file must not be larger than 5 MB.',
        ];
    }
}
