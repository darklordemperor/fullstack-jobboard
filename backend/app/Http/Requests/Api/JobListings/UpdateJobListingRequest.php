<?php

namespace App\Http\Requests\Api\JobListings;

use App\Domain\JobListings\Enums\EmploymentType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateJobListingRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->role === 'employer';
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'min:50', 'max:20000'],
            'location' => ['required', 'string', 'max:100'],
            'employmentType' => ['required', Rule::enum(EmploymentType::class)],
            'category' => ['required', 'string', 'max:100'],
            'salaryMinimum' => ['required', 'integer', 'min:0', 'max:10000000'],
            'salaryMaximum' => ['required', 'integer', 'gte:salaryMinimum', 'max:10000000'],
            'hiringTarget' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:4294967295'],
            'workMode' => ['sometimes', 'nullable', 'in:onsite,hybrid,remote', 'exclude_if:employmentType,remote'],
            'applicationDeadline' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'submitForReview' => ['sometimes', 'boolean'],
        ] + StoreJobListingRequest::screeningRules();
    }
}
