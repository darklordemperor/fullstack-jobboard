<?php

namespace App\Http\Requests\Api\JobApplications;

use App\Domain\Auth\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

final class SaveCareerProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Jobseeker->value;
    }

    public function rules(): array
    {
        return self::fieldRules();
    }

    /** @return array<string, list<string>> */
    public static function fieldRules(string $prefix = ''): array
    {
        return [
            $prefix.'skills' => ['nullable', 'array', 'list', 'max:15'],
            $prefix.'skills.*' => ['required', 'string', 'max:60', 'distinct:ignore_case'],
            $prefix.'experience' => ['nullable', 'string', 'max:2500'],
            $prefix.'portfolioUrl' => ['nullable', 'string', 'url:http,https', 'max:500'],
        ];
    }
}
