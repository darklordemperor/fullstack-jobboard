<?php

namespace App\Domain\JobApplications\ValueObjects;

final readonly class CareerProfile
{
    /**
     * @param  list<string>  $skills
     * @param  array<string, mixed>  $resume  Sections of the online resume.
     */
    public function __construct(public array $skills, public ?string $experience, public ?string $portfolioUrl, public array $resume = []) {}

    /** @param array{skills?: list<string>|null, experience?: string|null, portfolioUrl?: string|null, resume?: array<string, mixed>} $values */
    public static function fromArray(array $values): self
    {
        return new self($values['skills'] ?? [], $values['experience'] ?? null, $values['portfolioUrl'] ?? null, $values['resume'] ?? []);
    }

    /** @return array{skills: list<string>, experience: ?string, portfolioUrl: ?string, resume?: array<string, mixed>} */
    public function toArray(): array
    {
        return ['skills' => $this->skills, 'experience' => $this->experience, 'portfolioUrl' => $this->portfolioUrl]
            + ($this->resume === [] ? [] : ['resume' => $this->resume]);
    }
}
