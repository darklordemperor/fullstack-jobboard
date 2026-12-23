<?php

namespace App\Http\Requests\Api\JobApplications;

use App\Domain\Auth\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

final class CreateRecruiterNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Employer->value;
    }

    public function rules(): array
    {
        return ['clientKey' => ['sometimes', 'uuid'], 'body' => ['required', 'string', 'max:2000']];
    }
}
