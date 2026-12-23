<?php

namespace App\Http\Requests\Api\JobListings;

use App\Domain\JobListings\Enums\EmploymentType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SearchJobListingsRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('savedOnly') && is_string($this->input('savedOnly'))) {
            $parsed = filter_var($this->input('savedOnly'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed !== null) {
                $this->merge(['savedOnly' => $parsed]);
            }
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return self::filterRules($this->filled('salaryCap') ? 'salaryCap' : null) + [
            'savedOnly' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'perPage' => ['nullable', 'integer', 'min:1', 'max:50'],
        ];
    }

    /** @return array<string, array<mixed>> */
    public static function filterRules(?string $cap = null): array
    {
        return [
            'keyword' => ['nullable', 'string', 'max:100'],
            'location' => ['nullable', 'string', 'max:100'],
            'workMode' => ['nullable', 'in:onsite,hybrid,remote'],
            'employmentTypes' => ['nullable', 'array', 'max:6'],
            'employmentTypes.*' => [Rule::enum(EmploymentType::class)],
            'salaryCap' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'salaryFloor' => ['nullable', 'integer', 'min:0', 'max:10000000', ...($cap ? ['lte:'.$cap] : [])],
            'category' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', Rule::in(['newest', 'closing_soon', 'salary_desc', 'relevance'])],
            'postedWithinDays' => ['nullable', 'integer', Rule::in([7, 30, 90])],
            'closingWithinDays' => ['nullable', 'integer', Rule::in([3, 7, 14])],
        ];
    }
}
