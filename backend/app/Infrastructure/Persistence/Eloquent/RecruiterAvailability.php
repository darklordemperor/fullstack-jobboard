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

    public function save(int $employer, array $rules): void
    {
        DB::table('recruiter_availability')->upsert([
            ['user_id' => $employer, 'rules' => json_encode($rules, JSON_THROW_ON_ERROR)],
        ], ['user_id'], ['rules']);
    }

    public function allows(int $employer, string $time, int $minutes, ?array $rules, ?int $ignoreInterview = null, bool $lock = false): bool
    {
        if ($rules === null) {
            return true;
        }
        $start = CarbonImmutable::parse($time, 'UTC')->setTimezone($rules['timezone']);
        $end = $start->addMinutes($minutes);
        if (! in_array($start->dayOfWeekIso, $rules['weekdays'], true)
            || in_array($start->toDateString(), $rules['daysOff'], true)
            || ! $start->isSameDay($end)
            || $start->format('H:i') < $rules['opensAt']
            || $end->format('H:i:s') > $rules['closesAt'].':00') {
            return false;
        }

        $lower = $start->utc()->subMinutes($rules['bufferMinutes']);
        $upper = $end->utc()->addMinutes($rules['bufferMinutes']);

        return DB::table('interviews')->where('employer_id', $employer)
            ->whereIn('status', ['scheduled', 'confirmed'])
            ->when($ignoreInterview !== null, fn ($query) => $query->where('id', '!=', $ignoreInterview))
            ->where('scheduled_at', '<', $upper)->where('scheduled_at', '>', $lower->subHours(8))
            ->when($lock, fn ($query) => $query->lockForUpdate())
            ->get(['scheduled_at', 'duration_minutes'])->doesntContain(
                fn ($interview) => CarbonImmutable::parse($interview->scheduled_at, 'UTC')->addMinutes($interview->duration_minutes)->isAfter($lower),
            );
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
