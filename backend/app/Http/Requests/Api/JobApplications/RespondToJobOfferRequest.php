<?php

namespace App\Http\Requests\Api\JobApplications;

use Illuminate\Foundation\Http\FormRequest;

final class RespondToJobOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'jobseeker';
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['decision' => ['required', 'in:accept,decline']];
    }
}
