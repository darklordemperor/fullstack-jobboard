<?php

namespace App\Http\Requests\Api\JobListings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class StoreJobListingReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'jobseeker';
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        return [
            'category' => ['required', Rule::in(['suspected_scam', 'misleading', 'inappropriate', 'other'])],
            'details' => ['required', 'string', 'max:2000'],
        ];
    }
}
