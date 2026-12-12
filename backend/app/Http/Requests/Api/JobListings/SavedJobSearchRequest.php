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
            return ['digestEnabled' => ['required', 'boolean'],
                'delivery' => ['sometimes', 'required', 'array:frequency,time,timezone,channel'],
                'delivery.frequency' => ['required_with:delivery', 'in:instant,daily,weekly'],
                'delivery.time' => ['required_with:delivery', 'date_format:H:i'],
                'delivery.timezone' => ['required_with:delivery', 'timezone:all_with_bc'],
                'delivery.channel' => ['required_with:delivery', 'in:in_app,email,both'],
            ];
        }
        if (! $this->isMethod('POST') && ! $this->isMethod('PUT')) {
            return [];
        }

        $rules = [
            'name' => ['required', 'string', 'max:100'],
            'filters' => ['present', 'array:keyword,location,employmentTypes,salaryCap,salaryFloor,category,sort,workMode,closingWithinDays,postedWithinDays'],
        ];
        if ($this->isMethod('POST')) {
            $rules['digestEnabled'] = ['sometimes', 'boolean'];
        }
        foreach (SearchJobListingsRequest::filterRules($this->filled('filters.salaryCap') ? 'filters.salaryCap' : null) as $key => $filterRules) {
            $rules["filters.{$key}"] = $filterRules;
        }

        return $rules;
    }
}
