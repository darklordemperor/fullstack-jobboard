<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Repositories\JobListingTemplates;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class EloquentJobListingTemplates implements JobListingTemplates
{
    public function names(int $employerId): array
    {
        return DB::table('job_listing_templates')->where('employer_id', $employerId)->orderBy('name')
            ->get(['id', 'name'])->map(static fn (object $row) => ['id' => (int) $row->id, 'name' => $row->name])->all();
    }

    public function draft(int $employerId, int $templateId): ?array
    {
        $draft = $this->owned($employerId, $templateId)->value('draft');

        return $draft === null ? null : json_decode($draft, true, flags: JSON_THROW_ON_ERROR);
    }

    public function save(int $employerId, string $name, array $draft): void
    {
        DB::table('job_listing_templates')->upsert([
            'employer_id' => $employerId, 'name' => $name, 'draft' => json_encode($draft, JSON_THROW_ON_ERROR),
        ], ['employer_id', 'name'], ['draft']);
    }

    public function rename(int $employerId, int $templateId, string $name): bool
    {
        $template = $this->owned($employerId, $templateId);

        // A nested transaction keeps an outer one usable after a duplicate name.
        return DB::transaction(fn (): bool => $template->update(['name' => $name]) > 0 || $template->exists());
    }

    public function delete(int $employerId, int $templateId): bool
    {
        return $this->owned($employerId, $templateId)->delete() > 0;
    }

    private function owned(int $employerId, int $templateId): Builder
    {
        return DB::table('job_listing_templates')->where('employer_id', $employerId)->where('id', $templateId);
    }
}
