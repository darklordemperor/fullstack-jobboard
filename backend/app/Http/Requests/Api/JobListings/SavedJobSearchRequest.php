<?php

namespace App\Http\Requests\Api\JobListings;

use Illuminate\Foundation\Http\FormRequest;

final class SavedJobSearchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'jobseeker';
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        if ($this->isMethod('PATCH')) {
            return ['digestEnabled' => ['required', 'boolean']];
        }
        if (! $this->isMethod('POST')) {
            return [];
        }

        $rules = [
            'name' => ['required', 'string', 'max:100'],
            'filters' => ['present', 'array:keyword,location,employmentTypes,salaryCap,category,sort,postedWithinDays'],
            'digestEnabled' => ['sometimes', 'boolean'],
        ];
        foreach (SearchJobListingsRequest::filterRules() as $key => $filterRules) {
            $rules["filters.{$key}"] = $filterRules;
        }

        return $rules;
    }
}
