<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\InterviewChoices;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class EloquentInterviewChoices implements InterviewChoices
{
    public function available(int $listingId, int $employerId, ?int $candidateId = null): array
    {
        $choices = DB::table('interview_choices')->where('job_listing_id', $listingId)->whereNull('interview_id')
            ->where('starts_at', '>', now('UTC'))->orderBy('starts_at')->limit(100)->get();
        if ($choices->isEmpty()) {
            return [];
        }
        $occupied = DB::table('interviews')->whereIn('status', ['scheduled', 'confirmed'])
            ->where(fn ($query) => $query->where('employer_id', $employerId)->when($candidateId, fn ($q) => $q->orWhere('candidate_id', $candidateId)))
            ->whereBetween('scheduled_at', [CarbonImmutable::parse($choices->first()->starts_at, 'UTC')->subHours(8), CarbonImmutable::parse($choices->last()->starts_at, 'UTC')->addHours(8)])
            ->get(['scheduled_at', 'duration_minutes'])->map(function ($interview) {
                $start = CarbonImmutable::parse($interview->scheduled_at, 'UTC')->timestamp;

                return [$start, $start + 60 * $interview->duration_minutes];
            });

        return $choices->reject(function ($row) use ($occupied) {
            $start = CarbonImmutable::parse($row->starts_at, 'UTC')->timestamp;
            $end = $start + 60 * $row->minutes;

            return $occupied->contains(fn ($interval) => $start < $interval[1] && $end > $interval[0]);
        })->values()->map(fn ($row) => ['id' => (int) $row->id, 'startsAt' => str_replace(' ', 'T', $row->starts_at).'Z', 'minutes' => $row->minutes, 'location' => $row->location])->all();
    }

    public function offer(int $listingId, array $times, int $minutes, string $location): void
    {
        DB::transaction(function () use ($listingId, $times, $minutes, $location) {
            DB::table('job_listings')->where('id', $listingId)->lockForUpdate()->first();
            foreach ($times as $iso) {
                $at = CarbonImmutable::parse($iso)->utc()->format('Y-m-d H:i:s');
                $query = DB::table('interview_choices')->where('job_listing_id', $listingId)->where('starts_at', $at);
                $existing = $query->first();
                if ($existing && ($existing->minutes != $minutes || $existing->location !== $location)) {
                    throw new \DomainException('An option already exists at this time with different details.');
                }
                if (! $existing) {
                    DB::table('interview_choices')->insert(['job_listing_id' => $listingId, 'starts_at' => $at, 'minutes' => $minutes, 'location' => $location]);
                }
            }
        });
    }

    public function reserve(int $listingId, int $choiceId, int $applicationId, \Closure $schedule): int
    {
        return DB::transaction(function () use ($listingId, $choiceId, $applicationId, $schedule) {
            DB::table('job_applications')->where('id', $applicationId)->lockForUpdate()->first();
            $row = DB::table('interview_choices')->where('id', $choiceId)->where('job_listing_id', $listingId)->lockForUpdate()->first();
            if (! $row) {
                throw new \DomainException('This time is unavailable.');
            }
            if ($row->interview_id && DB::table('interviews')->where('id', $row->interview_id)->where('job_application_id', $applicationId)->exists()) {
                return (int) $row->interview_id;
            }
            if ($row->interview_id || DB::table('interview_choices as c')->join('interviews as i', 'i.id', '=', 'c.interview_id')
                ->where('i.job_application_id', $applicationId)->whereIn('i.status', ['scheduled', 'confirmed'])->exists()) {
                throw new \DomainException('A time has already been reserved. Refresh the available options.');
            }
            $interviewId = $schedule($row->starts_at, (int) $row->minutes, $row->location);
            DB::table('interview_choices')->where('id', $choiceId)->update(['interview_id' => $interviewId]);

            return $interviewId;
        }, 3);
    }
}
