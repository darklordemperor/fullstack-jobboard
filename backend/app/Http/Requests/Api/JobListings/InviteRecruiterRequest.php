<?php

namespace App\Http\Requests\Api\JobListings;

final class InviteRecruiterRequest extends SaveRecruitingPermissionsRequest
{
    public function rules(): array
    {
        return ['email' => ['required', 'string', 'email:filter', 'max:255']] + parent::rules();
    }
}
