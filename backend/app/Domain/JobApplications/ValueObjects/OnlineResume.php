<?php

namespace App\Domain\JobApplications\ValueObjects;

use DomainException;

/** The resume a jobseeker fills in section by section. Everything others see of it is made here. */
final readonly class OnlineResume
{
    public const array SECTIONS = ['personal', 'about', 'skills', 'languages', 'tests', 'desiredJob'];

    /** Sections with entries that are saved one at a time. */
    public const array LISTS = ['work', 'education', 'extras'];

    /** What a jobseeker may add to an application. */
    public const array SHAREABLE = ['about', 'work', 'education', 'skills', 'languages', 'tests', 'extras', 'contact', 'desiredJob'];

    public const int MAX_ENTRIES = 20;

    private const array EMPTY = [
        'personal' => ['nameTh' => null, 'nameEn' => null, 'phone' => null, 'lineId' => null, 'province' => null, 'portfolioUrl' => null],
        'about' => ['goals' => [], 'text' => null],
        'work' => [],
        'education' => [],
        'skills' => [],
        'languages' => [],
        'tests' => [],
        'desiredJob' => null,
        'extras' => [],
    ];

    /** @param array<string, mixed> $sections */
    private function __construct(private array $sections) {}

    /** @param array<string, mixed> $details Profiles saved before the sections existed have only the three old fields. */
    public static function fromDetails(array $details): self
    {
        $sections = $details['sections'] ?? [
            'personal' => ['portfolioUrl' => $details['portfolioUrl'] ?? null],
            'about' => ['text' => $details['experience'] ?? null],
            'skills' => array_map(static fn (string $name): array => ['name' => $name, 'level' => null], $details['skills'] ?? []),
        ];
        $complete = array_replace(self::EMPTY, array_intersect_key($sections, self::EMPTY));
        foreach (['personal', 'about'] as $section) {
            $complete[$section] = array_replace(self::EMPTY[$section], $complete[$section]);
        }

        return new self($complete);
    }

    /** @return array<string, mixed> The old fields stay, so an older version of the site can still read them. */
    public function details(): array
    {
        return array_diff_key($this->careerProfile()->toArray(), ['resume' => true]) + ['sections' => $this->sections];
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return $this->sections;
    }

    /** @param array<array-key, mixed> $value */
    public function with(string $section, array $value): self
    {
        $empty = array_filter($value, static fn (mixed $field): bool => $field !== null && $field !== []) === [];

        return self::fromDetails(['sections' => [$section => $section === 'desiredJob' && $empty ? null : $value] + $this->sections]);
    }

    /** @param array<string, mixed> $entry */
    public function withEntry(string $list, string $id, array $entry): self
    {
        $entries = array_column($this->sections[$list], null, 'id');
        if (! isset($entries[$id]) && count($entries) >= self::MAX_ENTRIES) {
            throw new DomainException('This section is full. Remove an entry first.');
        }
        $entries[$id] = ['id' => $id] + $entry;

        return $this->with($list, self::newestFirst($list, array_values($entries)));
    }

    public function withoutEntry(string $list, string $id): self
    {
        return $this->with($list, array_values(array_filter($this->sections[$list], static fn (array $entry): bool => $entry['id'] !== $id)));
    }

    public function careerProfile(): CareerProfile
    {
        return new CareerProfile(
            array_column($this->sections['skills'], 'name'),
            $this->experience(),
            $this->sections['personal']['portfolioUrl'],
            $this->share(self::SHAREABLE),
        );
    }

    /**
     * @param  list<string>  $names
     * @return array<string, mixed> Only sections that have something in them.
     */
    public function share(array $names): array
    {
        $contact = array_filter(['phone' => $this->sections['personal']['phone'], 'lineId' => $this->sections['personal']['lineId']]);
        $all = ['contact' => $contact, 'about' => array_filter($this->sections['about'])] + $this->sections;

        return array_filter(array_intersect_key($all, array_flip(array_intersect(self::SHAREABLE, $names))));
    }

    /** @return array<string, mixed> For the People pages. The phone number, LINE ID and expected salary are never included. */
    public function forPeople(): array
    {
        $public = $this->share(array_diff(self::SHAREABLE, ['contact']));
        if (isset($public['desiredJob'])) {
            unset($public['desiredJob']['salaryMinimum'], $public['desiredJob']['salaryMaximum']);
        }
        $names = array_filter(array_intersect_key($this->sections['personal'], ['nameTh' => true, 'nameEn' => true, 'province' => true]));

        return ($names === [] ? [] : ['personal' => $names]) + $public;
    }

    /** The newest job, for one line in a list of people. */
    public function headline(): ?string
    {
        $job = $this->sections['work'][0] ?? null;

        return $job === null ? null : $job['position'].' · '.$job['company'];
    }

    public function province(): ?string
    {
        return $this->sections['personal']['province'];
    }

    /** @return array<string, mixed>|null */
    public function desiredJob(): ?array
    {
        return $this->sections['desiredJob'];
    }

    /** Leaves out everything that People does not show, so a search cannot be used to guess it. */
    public function searchText(): string
    {
        $words = [];
        $public = $this->forPeople();
        array_walk_recursive($public, static function (mixed $value, string|int $key) use (&$words): void {
            if (is_string($value) && ! in_array($key, ['id', 'level', 'type', 'start', 'end', 'employmentType', 'available', 'listening', 'speaking', 'reading', 'writing'], true)) {
                $words[] = $value;
            }
        });

        // The column holds 64 KB.
        return mb_strcut(mb_strtolower(implode("\n", [...$words, ...ThaiProvinces::spellings($this->province())])), 0, 60_000);
    }

    private function experience(): ?string
    {
        $parts = [$this->sections['about']['text']];
        foreach ($this->sections['work'] as $job) {
            $parts[] = implode("\n", array_filter([
                "{$job['position']} · {$job['company']} · {$job['start']} – {$job['end']}",
                $job['duties'], $job['achievements'],
            ]));
        }

        return mb_substr(implode("\n\n", array_filter($parts)), 0, 2500) ?: null;
    }

    /**
     * @param  list<array<string, mixed>>  $entries
     * @return list<array<string, mixed>>
     */
    private static function newestFirst(string $list, array $entries): array
    {
        $date = static fn (array $entry): array => match ($list) {
            'work' => [$entry['end'] ?? '9999-12', $entry['start']],
            'education' => [$entry['graduationYear'] ?? 9999],
            default => [$entry['end'] ?? $entry['start'] ?? ''],
        };
        usort($entries, static fn (array $a, array $b): int => $date($b) <=> $date($a));

        return $entries;
    }
}
