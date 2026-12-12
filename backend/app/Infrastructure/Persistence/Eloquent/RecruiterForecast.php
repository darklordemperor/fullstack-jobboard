<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class RecruiterForecast
{
    public function days(int $owner, array $members, int $days): array
    {
        $loads = AssignmentEscalation::loads($owner);
        $caps = json_decode(DB::table('assignment_rules')->where('employer_id', $owner)->value('capacities') ?? '{}', true);
        $rules = DB::table('recruiter_availability')->whereIn('user_id', array_column($members, 'id'))->pluck('rules', 'user_id');
        $now = CarbonImmutable::now('UTC');
        $schedule = DB::table('interviews as i')->join('job_applications as a', 'a.id', '=', 'i.job_application_id')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->where('j.employer_id', $owner)->whereIn('i.status', ['scheduled', 'confirmed'])->whereBetween('i.scheduled_at', [$now, $now->addDays($days + 1)])->get(['a.assigned_recruiter_id', 'i.scheduled_at', 'i.duration_minutes'])->groupBy('assigned_recruiter_id');
        $result = [];
        foreach ($members as $member) {
            $id = $member['id'];
            $rule = json_decode($rules[$id] ?? '{}', true);
            $zone = $rule['timezone'] ?? 'Asia/Bangkok';
            $minutes = [];
            foreach ($schedule[$id] ?? [] as $slot) {
                $date = CarbonImmutable::parse($slot->scheduled_at, 'UTC')->setTimezone($zone)->toDateString();
                $minutes[$date] = ($minutes[$date] ?? 0) + $slot->duration_minutes;
            }
            for ($i = 0; $i < $days; $i++) {
                $day = $now->setTimezone($zone)->addDays($i);
                $date = $day->toDateString();
                $leave = self::away($rule, $date);
                $booked = $minutes[$date] ?? 0;
                $active = (int) ($loads[$id] ?? 0);
                $cap = $caps[$id] ?? null;
                $hours = $day->setTimeFromTimeString($rule['opensAt'] ?? '09:00')->diffInMinutes($day->setTimeFromTimeString($rule['closesAt'] ?? '17:00'));
                $available = $leave ? 0 : max(0, $hours - $booked);
                $capacity = $available <= 0 ? 0 : ($cap === null ? null : (int) floor($cap * $available / max(1, $hours)));
                $risk = ($capacity !== null && $active > $capacity) || ($booked > 0 && ($leave || $booked > $hours));
                $result[] = ['member' => $id, 'name' => $member['name'], 'date' => $date, 'timezone' => $zone, 'active' => $active, 'interviewMinutes' => $booked, 'off' => $leave, 'capacity' => $capacity, 'risk' => $risk];
            }
        }

        return $result;
    }

    public static function away(array $rules, string $date): bool
    {
        return in_array($date, $rules['daysOff'] ?? [], true) || ! in_array(CarbonImmutable::parse($date)->dayOfWeekIso, $rules['weekdays'] ?? range(1, 7), true);
    }
}
