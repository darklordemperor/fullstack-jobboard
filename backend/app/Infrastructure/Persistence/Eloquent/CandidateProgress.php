<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\User;
use App\Notifications\GoalSummary;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class CandidateProgress
{
    public function weeks(int $id): array
    {
        $monday = CarbonImmutable::now('Asia/Bangkok')->startOfWeek(1);
        $weeks = [];
        for ($i = 0; $i < 4; $i++) {
            $week = $monday->subWeeks($i);
            $weeks[] = ['week' => $week->toDateString(), 'applications' => 0, 'interviews' => 0, 'offers' => 0];
        }
        $apps = DB::table('job_applications')->where('applicant_id', $id);
        $sources = ['applications' => [$apps, 'created_at'], 'interviews' => [DB::table('interviews')->where('candidate_id', $id)->where('status', '!=', 'cancelled'), 'scheduled_at'], 'offers' => [DB::table('job_offers')->whereIn('job_application_id', (clone $apps)->select('id')), 'sent_at']];
        foreach ($sources as $name => [$query,$column]) {
            $query->where($column, '>=', $monday->subWeeks(3)->utc())->where($column, '<', $monday->addWeek()->utc());
            foreach ($query->select($column)->cursor() as $row) {
                $date = CarbonImmutable::parse($row->$column, 'UTC')->setTimezone('Asia/Bangkok')->startOfWeek(1);
                $weeks[(int) $date->diffInWeeks($monday)][$name]++;
            }
        }

        return $weeks;
    }

    public function summaries(): void
    {
        $week = CarbonImmutable::now('Asia/Bangkok')->subWeek()->startOfWeek(1)->toDateString();
        $eligible = DB::table('application_goals')->where('notify', true)->where(fn ($q) => $q->whereNull('last_week')->orWhere('last_week', '<', $week));
        (clone $eligible)->chunkById(100, function ($rows) use ($eligible, $week) {
            foreach ($rows as $row) {
                DB::transaction(function () use ($row, $eligible, $week) {
                    $user = User::lockForUpdate()->find($row->user_id);
                    if (! $user || $user->isSuspended()) {
                        return;
                    }
                    $goal = (clone $eligible)->where('user_id', $user->id)->lockForUpdate()->first();
                    if (! $goal) {
                        return;
                    }
                    $user->notify(new GoalSummary($this->weeks($user->id)[1], $goal->target));
                    DB::table('application_goals')->where('user_id', $user->id)->update(['last_week' => $week]);
                });
            }
        }, 'user_id');
    }
}
