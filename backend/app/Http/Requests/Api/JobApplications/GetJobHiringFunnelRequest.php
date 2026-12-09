<?php

namespace App\Http\Requests\Api\JobApplications;

use Illuminate\Foundation\Http\FormRequest;

final class GetJobHiringFunnelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'employer';
    }

    /** @return array<string, array<string>> */
    public function rules(): array
    {
        return [
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', ...($this->filled('from') ? ['after_or_equal:from'] : [])],
        ];
    }
}
