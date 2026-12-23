<?php

namespace App\Http\Requests\Api\JobApplications;

final class StoreJobApplicationDraftRequest extends StoreJobApplicationRequest
{
    public const REVISION_RULES = ['sometimes', 'string', 'regex:/\A(?:missing|[a-f0-9]{32})\z/'];

    public function rules(): array
    {
        return [
            'coverLetter' => ['present', 'nullable', 'string', 'max:5000'],
            'expectedRevision' => self::REVISION_RULES,
            'resume' => [...parent::rules()['resume'], 'prohibits:removeResume'],
            'removeResume' => ['sometimes', 'boolean'],
            'savedResumeId' => ['sometimes', 'integer', 'min:1', 'prohibits:resume,removeResume'],
        ] + self::careerProfileRules() + self::screeningRules();
    }
}
