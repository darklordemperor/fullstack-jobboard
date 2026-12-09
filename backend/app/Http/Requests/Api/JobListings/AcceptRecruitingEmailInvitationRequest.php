<?php

namespace App\Http\Requests\Api\JobListings;

use Illuminate\Foundation\Http\FormRequest;

final class AcceptRecruitingEmailInvitationRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['token' => ['required', 'string', 'regex:/\A[a-f0-9]{64}\z/']];
    }
}
