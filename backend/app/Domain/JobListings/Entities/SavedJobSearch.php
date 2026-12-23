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
        public ?array $delivery = null,
        public array $history = [],
    ) {}

    public function dueDay(DateTimeImmutable $at, bool $scheduled): ?string
    {
        $zone = new \DateTimeZone($this->delivery['timezone'] ?? 'Asia/Bangkok');
        $local = $at->setTimezone($zone);
        $day = $local->format('Y-m-d');
        $frequency = $this->delivery['frequency'] ?? 'daily';
        if ($frequency === 'instant') {
            return $day;
        }
        if (($scheduled || $this->delivery !== null) && $local->format('H:i') < ($this->delivery['time'] ?? '08:00')) {
            return null;
        }
        if ($this->lastDigestOn !== null) {
            $next = (new DateTimeImmutable($this->lastDigestOn, $zone))->modify($frequency === 'weekly' ? '+7 days' : '+1 day');
            if ($next->format('Y-m-d') > $day) {
                return null;
            }
        }

        return $day;
    }

    /** @return array{keyword: ?string, location: ?string, employmentTypes: list<string>, salaryCap: ?int, salaryFloor: ?int, category: ?string, sort: string, postedWithinDays: ?int, closingWithinDays: ?int, workMode: ?string} */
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
            'workMode' => $this->criteria->workMode,
            'closingWithinDays' => $this->criteria->closingWithinDays,
        ];
    }
}
