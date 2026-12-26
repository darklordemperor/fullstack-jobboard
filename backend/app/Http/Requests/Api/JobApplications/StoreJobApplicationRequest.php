<?php

namespace App\Http\Requests\Api\JobApplications;

use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\OnlineResume;
use App\Domain\JobListings\ValueObjects\ScreeningSubmission;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class StoreJobApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'jobseeker';
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'coverLetter' => ['required', 'string', 'min:50', 'max:5000'],
            'resume' => ['nullable', File::types(['pdf'])->max(5 * 1024)],
            'draftResumeRevision' => ['sometimes', 'string', 'regex:/\A[a-f0-9]{32}\z/', 'prohibits:resume'],
            'savedResumeId' => ['sometimes', 'integer', 'min:1', 'prohibits:resume,draftResumeRevision'],
            'source' => ['sometimes', 'string', 'regex:/\A(?:search|campaign:[a-z0-9][a-z0-9_-]{0,64})\z/'],
        ] + self::careerProfileRules() + self::screeningRules();
    }

    /** The browser names the resume sections to include, and their contents come from the saved resume. */
    public function careerProfile(): ?CareerProfile
    {
        $fields = $this->validated('careerProfile') ?? [];
        $sections = $fields['sections'] ?? [];
        if ($sections !== []) {
            $fields['resume'] = app(CareerProfileRepository::class)->resume((int) $this->user()->getAuthIdentifier())->share($sections);
        }

        return $fields === [] ? null : CareerProfile::fromArray($fields);
    }

    /** @return array<string, list<mixed>> */
    protected static function careerProfileRules(): array
    {
        return [
            'careerProfile' => ['nullable', 'array:skills,experience,portfolioUrl,sections'],
            'careerProfile.skills' => ['nullable', 'array', 'list', 'max:15'],
            'careerProfile.skills.*' => ['required', 'string', 'max:60', 'distinct:ignore_case'],
            'careerProfile.experience' => ['nullable', 'string', 'max:2500'],
            'careerProfile.portfolioUrl' => ['nullable', 'string', 'url:http,https', 'max:500'],
            'careerProfile.sections' => ['nullable', 'array', 'list'],
            'careerProfile.sections.*' => ['required', 'string', 'distinct', Rule::in(OnlineResume::SHAREABLE)],
        ];
    }

    public function screening(): ?ScreeningSubmission
    {
        $version = $this->validated('screeningVersion');

        return $version === null ? null : new ScreeningSubmission($version, $this->validated('screeningAnswers', []));
    }

    /** @return array<string, list<string>> */
    protected static function screeningRules(): array
    {
        return [
            'screeningVersion' => ['required_with:screeningAnswers', 'nullable', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
            'screeningAnswers' => ['sometimes', 'array', 'list', 'max:8'],
            'screeningAnswers.*' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
