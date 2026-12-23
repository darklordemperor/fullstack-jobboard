<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;

final readonly class ResumeRetention
{
    public function __construct(private ResumeStorage $storage) {}

    public function preview(int $days): array
    {
        $cutoff = Date::now('UTC')->subDays($days);
        $items = $this->eligible($cutoff)->orderBy('status_changed_at')->orderBy('id')->limit(50)
            ->get(['id', 'job_listing_id', 'status', 'status_changed_at'])->map(static fn (object $row): array => [
                'id' => (int) $row->id, 'listingId' => (int) $row->job_listing_id, 'status' => $row->status,
                'closedAt' => Carbon::parse($row->status_changed_at, 'UTC')->toISOString(),
            ]);
        $history = DB::table('resume_retention_actions')->orderByDesc('id')->limit(20)
            ->get(['job_application_id', 'actor_id', 'retention_days', 'removed_at'])->map(static fn (object $row): array => [
                'id' => (int) $row->job_application_id, 'actorId' => $row->actor_id === null ? null : (int) $row->actor_id,
                'days' => (int) $row->retention_days, 'removedAt' => Carbon::parse($row->removed_at, 'UTC')->toISOString(),
            ]);

        return ['days' => $days, 'cutoff' => $cutoff->toISOString(), 'items' => $items, 'history' => $history];
    }

    /** @return 'removed'|'already_removed'|'ineligible'|'shared'|'failed'|null Null when the application does not exist. */
    public function remove(int $application, int $actor, int $days): ?string
    {
        $now = Date::now('UTC');

        return DB::transaction(function () use ($application, $actor, $days, $now): ?string {
            $row = DB::table('job_applications')->where('id', $application)->lockForUpdate()->first();
            if ($row === null) {
                return null;
            }
            if (DB::table('resume_retention_actions')->where('job_application_id', $application)->exists()) {
                return 'already_removed';
            }
            if (! $this->eligible($now->copy()->subDays($days))->where('id', $application)->exists()) {
                return 'ineligible';
            }

            $attachment = new ResumeAttachment($row->resume_path, $row->resume_original_name, $row->resume_mime_type, (int) $row->resume_size);
            if ($this->shared($application, $attachment->path)) {
                return 'shared';
            }
            $this->storage->delete($attachment->path);
            if ($this->storage->exists($attachment)) {
                return 'failed';
            }
            DB::table('job_applications')->where('id', $application)->update([
                'resume_path' => null, 'resume_original_name' => null, 'resume_mime_type' => null, 'resume_size' => null,
            ]);
            DB::table('resume_retention_actions')->insert([
                'job_application_id' => $application, 'actor_id' => $actor, 'retention_days' => $days, 'removed_at' => $now,
            ]);

            return 'removed';
        });
    }

    private function eligible(Carbon $cutoff): Builder
    {
        return DB::table('job_applications')->whereIn('status', ['hired', 'rejected', 'withdrawn'])
            ->where('status_changed_at', '<', $cutoff)->whereNotNull('resume_path');
    }

    private function shared(int $application, string $path): bool
    {
        return DB::table('job_applications')->where('id', '<>', $application)->where('resume_path', $path)->exists()
            || DB::table('saved_resumes')->where('path', $path)->exists()
            || DB::table('job_application_drafts')->where('resume_path', $path)->exists();
    }
}
