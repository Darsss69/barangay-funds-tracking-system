<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** Return of change with the bill/coin breakdown. */
class RefundRequest extends FormRequest
{
    public const ALLOWED = [
        'bill' => ['1000', '500', '200', '100', '50', '20'],
        'coin' => ['20', '10', '5', '1', '0.25'],
    ];

    public function rules(): array
    {
        return [
            'or_no' => ['required', 'string', 'max:50'],
            'transaction_date' => ['required', 'date', 'before_or_equal:today'],
            'denominations' => ['required', 'array', 'min:1'],
            'denominations.*.kind' => ['required', 'in:bill,coin'],
            'denominations.*.denomination' => ['required', 'numeric'],
            'denominations.*.quantity' => ['required', 'integer', 'min:0', 'max:100000'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $v) {
            $seen = [];
            foreach ((array) $this->input('denominations', []) as $i => $d) {
                $kind = $d['kind'] ?? null;
                $value = rtrim(rtrim(number_format((float) ($d['denomination'] ?? 0), 2, '.', ''), '0'), '.');
                if (! in_array($value, self::ALLOWED[$kind] ?? [], true)) {
                    $v->errors()->add("denominations.$i.denomination", "₱$value is not a valid $kind.");
                }
                if (isset($seen["$kind-$value"])) {
                    $v->errors()->add("denominations.$i.denomination", "₱$value $kind is listed twice.");
                }
                $seen["$kind-$value"] = true;
            }
        }];
    }

    public function attributes(): array
    {
        return ['or_no' => 'OR number', 'transaction_date' => 'date returned'];
    }
}
