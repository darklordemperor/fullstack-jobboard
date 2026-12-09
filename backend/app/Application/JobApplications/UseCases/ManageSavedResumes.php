<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Application\JobApplications\DTOs\ResumeFileData;
use App\Application\JobApplications\DTOs\ResumeUploadData;
use App\Application\JobApplications\Exceptions\SavedResumeNotFound;
use App\Domain\JobApplications\Entities\SavedResume;
use App\Domain\JobApplications\Repositories\SavedResumeRepository;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use Psr\Clock\ClockInterface;
use Throwable;

final readonly class ManageSavedResumes
{
    public function __construct(
        private SavedResumeRepository $resumes,
        private ResumeStorage $storage,
        private ClockInterface $clock,
    ) {}

    /** @return list<SavedResume> */
    public function list(int $applicantId): array
    {
        return $this->resumes->listForApplicant($applicantId);
    }

    public function upload(int $applicantId, ResumeUploadData $upload): SavedResume
    {
        $attachment = $this->storage->store($applicantId, $upload);
        try {
            return $this->resumes->create($applicantId, $attachment, $this->clock->now());
        } catch (Throwable $exception) {
            $this->storage->delete($attachment->path);

            throw $exception;
        }
    }

    public function read(int $applicantId, int $resumeId): ResumeFileData
    {
        return $this->resumes->withLock($applicantId, $resumeId, function (?SavedResume $saved): ResumeFileData {
            if ($saved === null) {
                throw new SavedResumeNotFound;
            }

            return $this->storage->read($saved->attachment) ?? throw new SavedResumeNotFound;
        });
    }

    public function copy(int $applicantId, int $resumeId): ResumeAttachment
    {
        $file = $this->read($applicantId, $resumeId);

        return $this->storage->store($applicantId, new ResumeUploadData($file->originalName, $file->mimeType, $file->size, $file->contents));
    }

    public function delete(int $applicantId, int $resumeId): void
    {
        $attachment = $this->resumes->withLock($applicantId, $resumeId, function (?SavedResume $saved) use ($applicantId, $resumeId): ResumeAttachment {
            if ($saved === null) {
                throw new SavedResumeNotFound;
            }

            $this->resumes->delete($applicantId, $resumeId);

            return $saved->attachment;
        });
        $this->storage->delete($attachment->path);
    }
}
