<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobApplications\Contracts\CandidateAccountClosure;
use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

final class EloquentCandidateAccountClosure implements CandidateAccountClosure
{
    public function preview(int $candidate): array
    {
        $applications = DB::table('job_applications')->where('applicant_id', $candidate);

        return [
            'openApplications' => (clone $applications)->whereIn('status', ['submitted', 'reviewing', 'shortlisted'])->count(),
            'incompleteOnboarding' => DB::table('onboarding_tasks')->whereNull('completed_at')
                ->whereIn('job_application_id', (clone $applications)->where('status', 'hired')->select('id'))->count(),
            'resumeCopies' => (clone $applications)->whereNotNull('resume_path')->count()
                + $this->drafts($candidate)->whereNotNull('resume_path')->count() + $this->resumes($candidate)->count(),
        ];
    }

    public function close(int $candidate, #[\SensitiveParameter] string $password): string
    {
        // Read the keys first so the transaction locks existing rows only and starts with a fresh snapshot.
        $existing = DB::table('job_applications')->where('applicant_id', $candidate)->orderBy('id')->pluck('id');

        return DB::transaction(function () use ($candidate, $password, $existing): string {
            DB::table('job_applications')->whereIn('id', $existing)->orderBy('id')->lockForUpdate()->get(['id']);
            $user = User::query()->lockForUpdate()->findOrFail($candidate);
            if ($user->role !== 'jobseeker' || $user->closed_at || ! Hash::check($password, $user->password)) {
                return 'password';
            }
            $applications = DB::table('job_applications')->where('applicant_id', $candidate);
            $preview = $this->preview($candidate);
            if ($preview['openApplications'] || $preview['incompleteOnboarding']) {
                return 'pending';
            }

            $this->queueResumePurges($applications, $candidate);
            $applications->update([
                'cover_letter' => '', 'career_profile' => null, 'screening_responses' => null,
                'resume_path' => null, 'resume_original_name' => null, 'resume_mime_type' => null, 'resume_size' => null,
            ]);
            DB::table('application_messages')->where('author_id', $candidate)->update([
                'author_id' => null, 'author_name' => 'Closed account', 'body' => 'Message removed',
            ]);
            DB::table('application_message_reads')->where('user_id', $candidate)->delete();
            DB::table('career_profiles')->where('jobseeker_id', $candidate)->delete();
            DB::table('saved_job_listings')->where('user_id', $candidate)->delete();
            DB::table('saved_job_searches')->where('user_id', $candidate)->delete();
            DB::table('dismissed_recommendations')->where('user_id', $candidate)->delete();
            DB::table('deadline_deliveries')->where('user_id', $candidate)->delete();
            DB::table('notification_deferrals')->where('user_id', $candidate)->delete();
            DB::table('recent_views')->where('user_id', $candidate)->delete();
            $this->drafts($candidate)->delete();
            $this->resumes($candidate)->delete();
            $user->notifications()->delete();
            DB::table('talent_memberships')->where('candidate_id', $candidate)->delete();
            DB::table('planning_preferences')->where('user_id', $candidate)->delete();
            DB::table('application_goals')->where('user_id', $candidate)->delete();
            $user->tokens()->delete();
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            if (config('session.driver') === 'database') {
                DB::connection(config('session.connection'))->table(config('session.table'))->where('user_id', $candidate)->delete();
            }
            $user->forceFill([
                'track_recent' => false, 'closed_at' => now(), 'suspended_at' => now(), 'name' => 'Closed account',
                'email' => Str::uuid().'@closed.invalid', 'password' => Str::random(64),
                'remember_token' => null, 'email_verified_at' => null,
            ])->save();

            return 'closed';
        }, 3);
    }

    public function pendingResumePurgeIds(): iterable
    {
        foreach (DB::table('candidate_resume_purges')->select('id')->lazyById(100) as $record) {
            yield (int) $record->id;
        }
    }

    public function purgeResumes(ResumeStorage $storage, ?int $only = null): int
    {
        $purged = 0;
        foreach (DB::table('candidate_resume_purges')->when($only !== null, fn ($query) => $query->where('id', $only))->lazyById(100) as $record) {
            $purged += DB::transaction(function () use ($record, $storage) {
                $pending = DB::table('candidate_resume_purges')->where('id', $record->id);
                $locked = (clone $pending)->lockForUpdate()->first();
                if (! $locked) {
                    return 0;
                }
                $references = ['job_applications' => 'resume_path', 'job_application_drafts' => 'resume_path', 'saved_resumes' => 'path'];
                if (Schema::hasTable('application_message_attachments')) {
                    $references['application_message_attachments'] = 'path';
                }
                foreach ($references as $table => $column) {
                    if (DB::table($table)->where($column, $locked->path)->lockForUpdate()->first([$column])) {
                        return 0;
                    }
                }
                $storage->delete($locked->path);
                if ($storage->exists(new ResumeAttachment($locked->path, 'resume.pdf', 'application/pdf', 1))) {
                    throw new \RuntimeException('A queued resume could not be removed.');
                }

                return $pending->delete();
            });
        }

        return $purged;
    }

    private function queueResumePurges(Builder $applications, int $candidate): void
    {
        $attachments = DB::table('application_message_attachments')->whereIn(
            'message_id',
            DB::table('application_messages')->where('author_id', $candidate)->select('id'),
        );
        $paths = (clone $applications)->whereNotNull('resume_path')->pluck('resume_path')
            ->merge($this->drafts($candidate)->whereNotNull('resume_path')->pluck('resume_path'))
            ->merge($this->resumes($candidate)->pluck('path'))
            ->merge($attachments->pluck('path'));
        $attachments->delete();
        foreach ($paths->unique()->chunk(100) as $batch) {
            DB::table('candidate_resume_purges')->insertOrIgnore($batch->map(static fn (string $path): array => ['path' => $path])->values()->all());
        }
    }

    private function drafts(int $candidate): Builder
    {
        return DB::table('job_application_drafts')->where('applicant_id', $candidate);
    }

    private function resumes(int $candidate): Builder
    {
        return DB::table('saved_resumes')->where('applicant_id', $candidate);
    }
}
