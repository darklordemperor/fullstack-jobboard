<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Entities\JobApplicationDraft;
use App\Domain\JobApplications\Repositories\JobApplicationDraftRepository;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use App\Domain\JobListings\ValueObjects\ScreeningSubmission;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class EloquentJobApplicationDraftRepository implements JobApplicationDraftRepository
{
    public function find(int $jobListingId, int $applicantId): ?JobApplicationDraft
    {
        $row = $this->ownedDraft($jobListingId, $applicantId)->first();
        if ($row === null) {
            return null;
        }

        $screening = $row->screening === null ? null : json_decode($row->screening, true, flags: JSON_THROW_ON_ERROR);

        return new JobApplicationDraft(
            jobListingId: $jobListingId,
            applicantId: $applicantId,
            coverLetter: $row->cover_letter,
            resume: $row->resume_path === null ? null : new ResumeAttachment(
                path: $row->resume_path,
                originalName: $row->resume_original_name,
                mimeType: $row->resume_mime_type,
                size: (int) $row->resume_size,
            ),
            revision: $row->revision,
            updatedAt: new DateTimeImmutable($row->updated_at, new DateTimeZone('UTC')),
            careerProfile: $row->career_profile === null ? null : CareerProfile::fromArray(json_decode($row->career_profile, true, flags: JSON_THROW_ON_ERROR)),
            screening: $screening === null ? null : new ScreeningSubmission($screening['version'], $screening['answers']),
        );
    }

    public function save(JobApplicationDraft $draft): void
    {
        DB::table('job_application_drafts')->updateOrInsert([
            'job_listing_id' => $draft->jobListingId,
            'applicant_id' => $draft->applicantId,
        ], [
            'cover_letter' => $draft->coverLetter,
            'revision' => $draft->revision,
            'resume_path' => $draft->resume?->path,
            'resume_original_name' => $draft->resume?->originalName,
            'resume_mime_type' => $draft->resume?->mimeType,
            'resume_size' => $draft->resume?->size,
            'career_profile' => $draft->careerProfile === null ? null : json_encode($draft->careerProfile->toArray(), JSON_THROW_ON_ERROR),
            'screening' => $draft->screening === null ? null : json_encode($draft->screening, JSON_THROW_ON_ERROR),
            'updated_at' => $draft->updatedAt,
        ]);
    }

    public function delete(int $jobListingId, int $applicantId): void
    {
        $this->ownedDraft($jobListingId, $applicantId)->delete();
    }

    private function ownedDraft(int $jobListingId, int $applicantId): Builder
    {
        return DB::table('job_application_drafts')->where('job_listing_id', $jobListingId)->where('applicant_id', $applicantId);
    }
}
