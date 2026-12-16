<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final readonly class ScheduledReassignments
{
    public function __construct(private WorkloadRebalance $rebalance) {}

    public function schedule(int $owner, array $data): int
    {
        return DB::transaction(function () use ($owner, $data) {
            $date = $data['date'];
            $plan = $this->rebalance->plan($owner, $data['excluded'], null, $date);
            if (! $plan['moves'] || ! hash_equals($plan['token'], $data['token'])) {
                throw new \DomainException('Preview changed.');
            }
            $pending = DB::table('reassignment_plans')->where('owner_id', $owner)->where('status', 'pending')->lockForUpdate()->get();
            foreach ($pending as $other) {
                if (array_intersect(array_column($plan['moves'], 'id'), array_column(json_decode($other->moves, true), 'id'))) {
                    throw new \DomainException('Already scheduled.');
                }
            }

            return DB::table('reassignment_plans')->insertGetId(['owner_id' => $owner, 'forecast_date' => $date, 'due_at' => CarbonImmutable::parse($date.' 09:00', 'Asia/Bangkok')->utc(), 'moves' => json_encode($plan['moves'], JSON_THROW_ON_ERROR), 'excluded' => json_encode($data['excluded'], JSON_THROW_ON_ERROR)]);
        }, 3);
    }

    public function history(int $owner): array
    {
        return DB::table('reassignment_plans')->where('owner_id', $owner)
            ->orderByRaw("case when status='pending' then 0 else 1 end")->orderByDesc('id')->get()
            ->map(fn ($p) => ['id' => $p->id, 'date' => $p->forecast_date, 'status' => $p->status, 'conflicts' => json_decode($p->conflicts ?? '[]', true), 'excluded' => json_decode($p->excluded, true), 'moves' => json_decode($p->moves, true, flags: JSON_THROW_ON_ERROR)])->all();
    }

    public function cancel(int $owner, int $id): bool
    {
        return DB::table('reassignment_plans')->where(['owner_id' => $owner, 'id' => $id, 'status' => 'pending'])->update(['status' => 'cancelled', 'finished_at' => now('UTC')]) === 1;
    }

    public function run(): void
    {
        $due = DB::table('reassignment_plans')->where('status', 'pending')->where('due_at', '<=', now('UTC'));
        foreach ((clone $due)->select('id')->lazyById(100) as $job) {
            try {
                DB::transaction(function () use ($job, $due) {
                    $plan = (clone $due)->where('id', $job->id)->lockForUpdate()->first();
                    if (! $plan) {
                        return;
                    }
                    $status = $this->execute($plan);
                    DB::table('reassignment_plans')->where('id', $job->id)->update(['status' => $status, 'finished_at' => now('UTC')]);
                }, 3);
            } catch (\Throwable $error) {
                (clone $due)->where('id', $job->id)->update(['status' => $error instanceof \DomainException ? 'skipped' : 'failed', 'finished_at' => now('UTC')]);
                if (! $error instanceof \DomainException) {
                    report($error);
                }
            }
        }
    }

    private function execute(object $plan): string
    {
        $owner = $plan->owner_id;
        if ($plan->forecast_date !== now('Asia/Bangkok')->toDateString()) {
            return 'expired';
        }
        $account = DB::table('users')->where('id', $owner)->lockForUpdate()->first();
        if (! $account || $account->role !== 'employer' || $account->suspended_at || $account->closed_at) {
            return 'revoked';
        }
        $excluded = json_decode($plan->excluded, true, flags: JSON_THROW_ON_ERROR);
        $current = $this->rebalance->plan($owner, $excluded, null, $plan->forecast_date);
        // A partial replay can consume capacity needed by another move. Apply the approved set atomically.
        $approved = json_decode($plan->moves, true, flags: JSON_THROW_ON_ERROR);
        if ($current['moves'] != $approved) {
            $next = array_column($current['moves'], null, 'id');
            $blocked = array_column($current['blocked'], 'reason', 'id');
            $conflicts = [];
            foreach ($approved as $move) {
                $id = $move['id'];
                if (($next[$id] ?? null) != $move) {
                    $conflicts[] = ['id' => $id, 'reason' => $blocked[$id] ?? (isset($next[$id]) ? 'Assignment changed' : 'No longer eligible')];
                }
                unset($next[$id]);
            }
            foreach ($next as $move) {
                $conflicts[] = ['id' => $move['id'], 'reason' => 'New assignment required'];
            }
            if (! $conflicts) {
                $conflicts[] = ['id' => $approved[0]['id'], 'reason' => 'Assignment order changed'];
            }
            DB::table('reassignment_plans')->where('id', $plan->id)->update(['conflicts' => json_encode($conflicts, JSON_THROW_ON_ERROR)]);

            return 'skipped';
        }
        $this->rebalance->plan($owner, $excluded, $current['token'], $plan->forecast_date, scheduled: true);

        return 'completed';
    }
}
