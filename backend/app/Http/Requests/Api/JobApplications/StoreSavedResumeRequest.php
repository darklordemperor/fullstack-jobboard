<?php

namespace App\Http\Requests\Api\JobApplications;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\File;

final class StoreSavedResumeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'jobseeker';
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        return ['resume' => ['required', File::types(['pdf'])->max(5 * 1024)]];
    }
}
