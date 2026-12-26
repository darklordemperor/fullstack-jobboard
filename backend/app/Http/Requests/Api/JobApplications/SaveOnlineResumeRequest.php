<?php

namespace App\Http\Requests\Api\JobApplications;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\ValueObjects\ThaiProvinces;
use App\Domain\JobListings\Enums\EmploymentType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class SaveOnlineResumeRequest extends FormRequest
{
    public const array SKILL_LEVELS = ['learning', 'basic', 'intermediate', 'advanced', 'expert'];

    public const array LANGUAGE_LEVELS = ['basic', 'fair', 'good', 'excellent'];

    public const array DEGREES = ['secondary', 'vocational', 'high_vocational', 'bachelor', 'master', 'doctorate', 'other'];

    public const array AVAILABLE = ['now', 'two_weeks', 'one_month', 'two_months', 'later'];

    public const array EXTRA_TYPES = ['certificate', 'activity', 'training', 'award'];

    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Jobseeker->value;
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        $province = Rule::in(array_keys(ThaiProvinces::NAMES));
        $employment = Rule::enum(EmploymentType::class);

        return match ($this->route('section')) {
            'personal' => [
                'nameTh' => self::text(120),
                'nameEn' => self::text(120),
                'phone' => ['nullable', 'string', 'regex:/\A\+?[0-9][0-9 ()-]{6,18}[0-9]\z/'],
                'lineId' => self::text(50),
                'province' => ['nullable', 'string', $province],
                'portfolioUrl' => ['nullable', 'string', 'url:http,https', 'max:500'],
            ],
            'about' => [
                'goals' => ['present', 'array', 'list', 'max:2'],
                'goals.*' => ['required', 'string', 'max:120', 'distinct'],
                'text' => self::text(2500),
            ],
            'skills' => self::items(15, 60) + ['items.*.level' => ['nullable', Rule::in(self::SKILL_LEVELS)]],
            'languages' => self::items(8, 60) + array_fill_keys(
                ['items.*.listening', 'items.*.speaking', 'items.*.reading', 'items.*.writing'],
                ['required', Rule::in(self::LANGUAGE_LEVELS)],
            ),
            'tests' => self::items(10, 100) + ['items.*.score' => ['required', 'string', 'max:50']],
            'desiredJob' => [
                'category' => self::text(100),
                'locations' => ['present', 'array', 'list', 'max:5'],
                'locations.*' => ['required', 'string', 'distinct', $province],
                'salaryMinimum' => ['nullable', 'integer', 'min:0', 'max:10000000'],
                'salaryMaximum' => ['nullable', 'integer', 'min:0', 'max:10000000', Rule::when($this->filled('salaryMinimum'), 'gte:salaryMinimum')],
                'employmentTypes' => ['present', 'array', 'list'],
                'employmentTypes.*' => ['required', 'distinct', $employment],
                'available' => ['nullable', Rule::in(self::AVAILABLE)],
            ],
            'work' => [
                'position' => ['required', 'string', 'max:120'],
                'company' => ['required', 'string', 'max:150'],
                'employmentType' => ['nullable', $employment],
                'field' => self::text(100),
                'province' => ['nullable', 'string', $province],
                'start' => ['required', ...self::month()],
                'end' => ['nullable', ...self::month(), 'after_or_equal:start'],
                'duties' => self::text(2000),
                'achievements' => self::text(2000),
            ],
            'education' => [
                'degree' => ['required', Rule::in(self::DEGREES)],
                'school' => ['required', 'string', 'max:150'],
                'faculty' => self::text(150),
                'major' => self::text(150),
                'grade' => self::text(20),
                'graduationYear' => ['nullable', 'integer', 'min:1950', 'max:'.(now()->year + 10)],
                'activities' => self::text(2000),
            ],
            'extras' => [
                'type' => ['required', Rule::in(self::EXTRA_TYPES)],
                'name' => ['required', 'string', 'max:150'],
                'organization' => self::text(150),
                'role' => self::text(100),
                'start' => ['nullable', ...self::month()],
                'end' => ['nullable', ...self::month(), Rule::when($this->filled('start'), 'after_or_equal:start')],
                'details' => self::text(1000),
            ],
        };
    }

    /** @return array<string, mixed> Every field of the section, with null for those that were left out. */
    public function fields(): array
    {
        $names = array_filter(array_keys($this->rules()), static fn (string $name): bool => ! str_contains($name, '.'));

        return array_replace(array_fill_keys($names, null), $this->validated());
    }

    /** @return list<string> */
    private static function text(int $length): array
    {
        return ['nullable', 'string', "max:$length"];
    }

    /** @return list<string> */
    private static function month(): array
    {
        return ['string', 'date_format:Y-m', 'before_or_equal:'.now('Asia/Bangkok')->format('Y-m')];
    }

    /** @return array<string, list<string>> */
    private static function items(int $count, int $length): array
    {
        return ['items' => ['present', 'array', 'list', "max:$count"], 'items.*.name' => ['required', 'string', "max:$length", 'distinct:ignore_case']];
    }
}
