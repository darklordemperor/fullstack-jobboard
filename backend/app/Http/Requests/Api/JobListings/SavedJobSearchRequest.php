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
        if (! $this->isMethod('POST') && ! $this->isMethod('PUT')) {
            return [];
        }

        $rules = [
            'name' => ['required', 'string', 'max:100'],
            'filters' => ['present', 'array:keyword,location,employmentTypes,salaryCap,salaryFloor,category,sort,closingWithinDays,postedWithinDays'],
        ];
        if ($this->isMethod('POST')) {
            $rules['digestEnabled'] = ['sometimes', 'boolean'];
        }
        foreach (SearchJobListingsRequest::filterRules() as $key => $filterRules) {
            $rules["filters.{$key}"] = $filterRules;
        }

        return $rules;
    }
}
