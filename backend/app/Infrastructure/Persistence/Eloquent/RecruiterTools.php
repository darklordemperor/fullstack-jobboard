<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** A recruiter's own filter presets and follow-up tasks inside one workspace. */
final class RecruiterTools
{
    public function presets(int $owner, int $recruiter, string $area): Collection
    {
        return $this->presetRows($owner, $recruiter, $area)->orderBy('name')->get(['id', 'name', 'filters'])
            ->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'filters' => json_decode($r->filters, true)]);
    }

    /** Returns false when the name is already used. */
    public function createPreset(int $owner, int $recruiter, string $area, string $name, array $filters): bool
    {
        return DB::table('recruiter_filter_presets')->insertOrIgnore([
            'owner_id' => $owner, 'recruiter_id' => $recruiter, 'area' => $area,
            'name' => $name, 'filters' => json_encode($filters, JSON_THROW_ON_ERROR),
        ]) === 1;
    }

    /** Returns null for an unknown preset and false when the name is already used. */
    public function renamePreset(int $owner, int $recruiter, string $area, int $preset, string $name): ?bool
    {
        $row = $this->presetRows($owner, $recruiter, $area)->where('id', $preset);
        if (! (clone $row)->lockForUpdate()->first()) {
            return null;
        }
        try {
            DB::transaction(fn () => $row->update(['name' => $name]));
        } catch (UniqueConstraintViolationException) {
            return false;
        }

        return true;
    }

    public function deletePreset(int $owner, int $recruiter, string $area, int $preset): bool
    {
        return $this->presetRows($owner, $recruiter, $area)->where('id', $preset)->delete() > 0;
    }

    public function followUps(int $owner, int $recruiter, ?int $application, bool $completed, int $page): array
    {
        $rows = $this->followUpRows($owner, $recruiter)
            ->when($application !== null, fn (Builder $query) => $query->where('application_id', $application))
            ->whereNull('completed_at', 'and', $completed)->orderBy('due_at')->orderBy('id')->paginate(20, page: $page);

        return [
            'items' => $rows->getCollection()->map(fn ($r) => ['id' => $r->id, 'task' => $r->task, 'priority' => $r->priority, 'application' => $r->application_id, 'dueAt' => CarbonImmutable::parse($r->due_at, 'UTC')->toISOString(), 'completedAt' => $r->completed_at ? CarbonImmutable::parse($r->completed_at, 'UTC')->toISOString() : null]),
            'lastPage' => $rows->lastPage(),
        ];
    }

    /** Returns null when the application is outside the workspace. */
    public function createFollowUp(int $owner, int $recruiter, int $application, string $task, string $priority, CarbonImmutable $due): ?int
    {
        if (! DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->where('a.id', $application)->where('j.employer_id', $owner)->exists()) {
            return null;
        }

        return DB::table('recruiter_follow_ups')->insertGetId(['owner_id' => $owner, 'recruiter_id' => $recruiter, 'application_id' => $application, 'task' => $task, 'priority' => $priority, 'due_at' => $due]);
    }

    public function completeFollowUp(int $owner, int $recruiter, int $task): bool
    {
        $row = $this->followUpRows($owner, $recruiter)->where('id', $task);
        if (! (clone $row)->lockForUpdate()->first()) {
            return false;
        }
        $row->whereNull('completed_at')->update(['completed_at' => now('UTC')]);

        return true;
    }

    private function presetRows(int $owner, int $recruiter, string $area): Builder
    {
        return DB::table('recruiter_filter_presets')->where(['owner_id' => $owner, 'recruiter_id' => $recruiter, 'area' => $area]);
    }

    private function followUpRows(int $owner, int $recruiter): Builder
    {
        return DB::table('recruiter_follow_ups')->where(['owner_id' => $owner, 'recruiter_id' => $recruiter]);
    }
}
