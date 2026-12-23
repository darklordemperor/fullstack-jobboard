<?php

namespace App\Http\Requests\Api\JobListings;

use App\Domain\JobListings\ValueObjects\RecruitingPermissions;
use Illuminate\Foundation\Http\FormRequest;

class SaveRecruitingPermissionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'employer';
    }

    public function rules(): array
    {
        return ['manageListings' => ['required', 'boolean'], 'manageApplications' => ['required', 'boolean']];
    }

    public function permissions(): RecruitingPermissions
    {
        return new RecruitingPermissions($this->boolean('manageListings'), $this->boolean('manageApplications'));
    }
}
