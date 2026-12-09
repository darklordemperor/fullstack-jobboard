<?php

namespace App\Http\Requests\Api\JobApplications;

use Illuminate\Foundation\Http\FormRequest;

final class SendJobOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'employer';
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'terms' => ['required', 'string', 'max:3000'],
            'expiresAt' => ['sometimes', 'filled', 'string', 'date', 'regex:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/D'],
        ];
    }
}
