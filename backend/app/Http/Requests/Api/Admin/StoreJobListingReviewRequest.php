<?php

namespace App\Http\Requests\Api\Admin;

use App\Domain\JobListings\Enums\JobListingReviewAction;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class StoreJobListingReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'admin';
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        return [
            'action' => ['required', Rule::enum(JobListingReviewAction::class)],
            'reason' => ['required', 'string', 'max:2000'],
            'employerFeedback' => ['required_if:action,request_changes', 'nullable', 'string', 'max:2000'],
            'revisionId' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
