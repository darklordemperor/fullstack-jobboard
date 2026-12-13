<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use App\Support\ApiResponse;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;

final class AdminResumeRetentionController
{
    public function preview(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $days = $this->days();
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

        return ApiResponse::success(['days' => $days, 'cutoff' => $cutoff->toISOString(), 'items' => $items, 'history' => $history])
            ->header('Cache-Control', 'private, no-store');
    }

    public function remove(Request $request, int $application, ResumeStorage $storage): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $request->validate(['confirmed' => ['required', 'accepted']]);
        $days = $this->days();
        $now = Date::now('UTC');
        $id = (int) $request->user()->id;

        return DB::transaction(function () use ($storage, $application, $days, $now, $id): JsonResponse {
            $row = DB::table('job_applications')->where('id', $application)->lockForUpdate()->first();
            abort_if($row === null, 404);
            if (DB::table('resume_retention_actions')->where('job_application_id', $application)->exists()) {
                return ApiResponse::success(null, 'Resume already removed.');
            }
            if (! $this->eligible($now->copy()->subDays($days))->where('id', $application)->exists()) {
                return ApiResponse::error('This resume does not meet the retention policy.', 422);
            }

            $attachment = new ResumeAttachment($row->resume_path, $row->resume_original_name, $row->resume_mime_type, (int) $row->resume_size);
            if ($this->shared($application, $attachment->path)) {
                return ApiResponse::error('This file is referenced by another record.', 409);
            }
            $storage->delete($attachment->path);
            if ($storage->exists($attachment)) {
                return ApiResponse::error('The file could not be removed. Try again.', 503);
            }
            DB::table('job_applications')->where('id', $application)->update([
                'resume_path' => null, 'resume_original_name' => null, 'resume_mime_type' => null, 'resume_size' => null,
            ]);
            DB::table('resume_retention_actions')->insert([
                'job_application_id' => $application, 'actor_id' => $id, 'retention_days' => $days, 'removed_at' => $now,
            ]);

            return ApiResponse::success(null, 'Resume removed.');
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

    private function days(): int
    {
        return max(1, (int) config('resume-retention.days'));
    }
}
