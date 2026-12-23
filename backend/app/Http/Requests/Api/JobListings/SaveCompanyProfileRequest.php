<?php

namespace App\Http\Requests\Api\JobListings;

use App\Domain\Auth\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

final class SaveCompanyProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Employer->value;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:5000'],
            'website' => ['nullable', 'string', 'url:http,https', 'max:500'],
            'logo' => ['nullable', 'prohibited_if:removeLogo,true,1', 'image', 'mimetypes:image/png,image/jpeg,image/webp', 'max:1024', 'dimensions:max_width=2048,max_height=2048'],
            'removeLogo' => ['sometimes', 'boolean'],
        ];
    }
}
