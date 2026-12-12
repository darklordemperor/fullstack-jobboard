<?php

namespace App\Domain\JobListings\Entities;

use App\Domain\JobListings\ValueObjects\JobListingSearchCriteria;
use DateTimeImmutable;

final readonly class SavedJobSearch
{
    public function __construct(
        public int $id,
        public int $userId,
        public string $name,
        public JobListingSearchCriteria $criteria,
        public ?DateTimeImmutable $digestEnabledAt,
        public ?string $lastDigestOn,
    ) {}

    /** @return array{keyword: ?string, location: ?string, employmentTypes: list<string>, salaryCap: ?int, category: ?string, sort: string, postedWithinDays: ?int} */
    public function filters(): array
    {
        return [
            'keyword' => $this->criteria->keyword,
            'location' => $this->criteria->location,
            'employmentTypes' => array_map(fn ($type): string => $type->value, $this->criteria->employmentTypes),
            'salaryCap' => $this->criteria->salaryCap,
            'salaryFloor' => $this->criteria->salaryFloor,
            'category' => $this->criteria->category,
            'sort' => $this->criteria->sort,
            'postedWithinDays' => $this->criteria->postedWithinDays,
            'closingWithinDays' => $this->criteria->closingWithinDays,
        ];
    }
}
