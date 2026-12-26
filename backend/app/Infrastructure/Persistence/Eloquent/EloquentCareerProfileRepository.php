<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\OnlineResume;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

final class EloquentCareerProfileRepository implements CareerProfileRepository
{
    public function find(int $jobseekerId): ?CareerProfile
    {
        $details = $this->details($jobseekerId);

        return $details === null ? null : OnlineResume::fromDetails($details)->careerProfile();
    }

    public function resume(int $jobseekerId): OnlineResume
    {
        return OnlineResume::fromDetails($this->details($jobseekerId) ?? []);
    }

    public function change(int $jobseekerId, Closure $change): OnlineResume
    {
        return DB::transaction(function () use ($jobseekerId, $change): OnlineResume {
            // The profile may not exist yet, so its owner's row keeps two changes apart.
            DB::table('users')->where('id', $jobseekerId)->lockForUpdate()->first(['id']);
            $resume = $change($this->resume($jobseekerId));
            $this->write($jobseekerId, $resume);

            return $resume;
        }, 3);
    }

    public function photo(int $jobseekerId): ?string
    {
        $path = DB::table('career_profiles')->where('jobseeker_id', $jobseekerId)->value('photo_path');

        return $path === null ? null : Storage::disk('local')->get($path);
    }

    public function savePhoto(int $jobseekerId, ?string $contents): void
    {
        $disk = Storage::disk('local');
        $path = $contents === null ? null : 'profile-photos/'.Str::uuid().'.webp';
        if ($path !== null && ! $disk->put($path, $contents)) {
            throw new RuntimeException('The profile picture could not be saved.');
        }
        try {
            $old = DB::transaction(function () use ($jobseekerId, $path): ?string {
                DB::table('users')->where('id', $jobseekerId)->lockForUpdate()->first(['id']);
                $old = DB::table('career_profiles')->where('jobseeker_id', $jobseekerId)->value('photo_path');
                $this->write($jobseekerId, $this->resume($jobseekerId), ['photo_path' => $path]);

                return $old;
            }, 3);
        } catch (Throwable $exception) {
            if ($path !== null) {
                $disk->delete($path);
            }

            throw $exception;
        }
        if ($old !== null) {
            $disk->delete($old);
        }
    }

    /** @param array<string, mixed> $extra */
    private function write(int $jobseekerId, OnlineResume $resume, array $extra = []): void
    {
        $values = ['details' => json_encode($resume->details(), JSON_THROW_ON_ERROR), 'search_text' => $resume->searchText()] + $extra;
        DB::table('career_profiles')->upsert(['jobseeker_id' => $jobseekerId] + $values, ['jobseeker_id'], array_keys($values));
    }

    /** @return array<string, mixed>|null */
    private function details(int $jobseekerId): ?array
    {
        $details = DB::table('career_profiles')->where('jobseeker_id', $jobseekerId)->value('details');

        return $details === null ? null : json_decode($details, true, flags: JSON_THROW_ON_ERROR);
    }
}
