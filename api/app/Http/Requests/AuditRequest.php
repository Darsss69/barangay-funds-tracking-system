<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Auditor's per-line review plus the overall decision. */
class AuditRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'decision' => ['required', 'in:approve,return'],
            'remarks' => ['required_if:decision,return', 'nullable', 'string', 'max:2000'],
            'lines' => ['present', 'array'],
            'lines.*.transaction_id' => ['required', 'integer', 'distinct'],
            'lines.*.review_status' => ['required', 'in:approved,rejected'],
            'lines.*.review_remarks' => ['required_if:lines.*.review_status,rejected', 'nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'remarks.required_if' => 'Explain what needs to be corrected.',
            'lines.*.review_remarks.required_if' => 'Write why this line is flagged.',
        ];
    }
}
