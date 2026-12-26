<?php

namespace App\Domain\JobApplications\ValueObjects;

final readonly class CareerProfile
{
    /** @param list<string> $skills */
    public function __construct(public array $skills, public ?string $experience, public ?string $portfolioUrl) {}

    /** @param array{skills?: list<string>|null, experience?: string|null, portfolioUrl?: string|null} $values */
    public static function fromArray(array $values): self
    {
        return new self($values['skills'] ?? [], $values['experience'] ?? null, $values['portfolioUrl'] ?? null);
    }

    /** @return array{skills: list<string>, experience: ?string, portfolioUrl: ?string} */
    public function toArray(): array
    {
        return ['skills' => $this->skills, 'experience' => $this->experience, 'portfolioUrl' => $this->portfolioUrl];
    }

    public function searchText(): string
    {
        return mb_strtolower(implode("\n", [...$this->skills, $this->experience ?? '']));
    }
}
