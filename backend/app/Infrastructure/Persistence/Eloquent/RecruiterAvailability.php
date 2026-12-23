<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;

final class RecruiterAvailability
{
    public function rules(int $employer): ?array
    {
        $rules = DB::table('recruiter_availability')->where('user_id', $employer)->value('rules');

        return $rules === null ? null : json_decode($rules, true, flags: JSON_THROW_ON_ERROR);
    }

    /**
     * @param  list<int>  $employers
     * @return array<int, array<string, mixed>|null>
     */
    public function rulesFor(array $employers, bool $lock = false): array
    {
        $rows = DB::table('recruiter_availability')->whereIn('user_id', $employers)->orderBy('user_id')
            ->when($lock, fn ($query) => $query->lockForUpdate())->pluck('rules', 'user_id');
        $rules = [];
        foreach ($employers as $employer) {
            $raw = $rows->get($employer);
            $rules[$employer] = $raw === null ? null : json_decode($raw, true, flags: JSON_THROW_ON_ERROR);
        }

        return $rules;
    }

    public function save(int $employer, array $rules): void
    {
        DB::table('recruiter_availability')->upsert([
            ['user_id' => $employer, 'rules' => json_encode($rules, JSON_THROW_ON_ERROR)],
        ], ['user_id'], ['rules']);
    }

    public function allows(int $employer, string $time, int $minutes, ?array $rules, ?int $ignoreInterview = null, bool $lock = false): bool
    {
        return $this->allowsMembers($employer, $time, $minutes, [$rules], $ignoreInterview, $lock)[0];
    }

    /**
     * Check several recruiters' rules against the workspace interviews with one query.
     *
     * @param  array<int, array<string, mixed>|null>  $rules
     * @return array<int, bool>
     */
    public function allowsMembers(int $employer, string $time, int $minutes, array $rules, ?int $ignoreInterview = null, bool $lock = false): array
    {
        $allowed = $windows = [];
        foreach ($rules as $member => $rule) {
            $window = $rule === null ? null : $this->bufferedWindow($time, $minutes, $rule);
            $allowed[$member] = $rule === null || $window !== null;
            if ($window !== null) {
                $windows[$member] = $window;
            }
        }
        if ($windows === []) {
            return $allowed;
        }

        $interviews = DB::table('interviews')->where('employer_id', $employer)
            ->whereIn('status', ['scheduled', 'confirmed'])
            ->when($ignoreInterview !== null, fn ($query) => $query->where('id', '!=', $ignoreInterview))
            ->where('scheduled_at', '<', max(array_column($windows, 1)))
            ->where('scheduled_at', '>', min(array_column($windows, 0))->subHours(8))
            ->when($lock, fn ($query) => $query->lockForUpdate())
            ->get(['scheduled_at', 'duration_minutes'])->map(function ($interview): array {
                $start = CarbonImmutable::parse($interview->scheduled_at, 'UTC');

                return [$start, $start->addMinutes($interview->duration_minutes)];
            });
        foreach ($windows as $member => [$lower, $upper]) {
            $allowed[$member] = $interviews->doesntContain(fn (array $busy): bool => $busy[0]->isBefore($upper) && $busy[1]->isAfter($lower));
        }

        return $allowed;
    }

    /** @return array{CarbonImmutable, CarbonImmutable}|null */
    private function bufferedWindow(string $time, int $minutes, array $rules): ?array
    {
        $start = CarbonImmutable::parse($time, 'UTC')->setTimezone($rules['timezone']);
        $end = $start->addMinutes($minutes);
        if (! in_array($start->dayOfWeekIso, $rules['weekdays'], true)
            || in_array($start->toDateString(), $rules['daysOff'], true)
            || ! $start->isSameDay($end)
            || $start->format('H:i') < $rules['opensAt']
            || $end->format('H:i:s') > $rules['closesAt'].':00') {
            return null;
        }

        return [$start->utc()->subMinutes($rules['bufferMinutes']), $end->utc()->addMinutes($rules['bufferMinutes'])];
    }

    public function ensureForApplication(int $application, int $employer, \DateTimeImmutable $time, int $minutes, ?int $ignoreInterview = null): void
    {
        $recruiter = DB::table('job_applications')->where('id', $application)->value('assigned_recruiter_id');
        $rules = $this->rules((int) ($recruiter ?? $employer));
        if (! $this->allows($employer, $time->format(DATE_ATOM), $minutes, $rules, $ignoreInterview, lock: true)) {
            throw new DomainException('Choose an interview time within working hours, days off, and interview buffers.');
        }
    }

    public function ensure(int $employer, array $times, int $minutes, ?int $recruiter = null): void
    {
        $rules = $this->rules($recruiter ?? $employer);
        foreach ($times as $time) {
            if (! $this->allows($employer, $time, $minutes, $rules)) {
                throw new DomainException('Choose an interview time within working hours, days off, and interview buffers.');
            }
        }
    }
}
