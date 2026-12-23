<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Entities\SavedResume;
use App\Domain\JobApplications\Repositories\SavedResumeRepository;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use Closure;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentSavedResumeRepository implements SavedResumeRepository
{
    public function listForApplicant(int $applicantId): array
    {
        return $this->owned($applicantId)->orderByDesc('id')->get()->map($this->toEntity(...))->all();
    }

    public function create(int $applicantId, ResumeAttachment $attachment, DateTimeImmutable $at): SavedResume
    {
        $id = DB::table('saved_resumes')->insertGetId([
            'applicant_id' => $applicantId,
            'path' => $attachment->path,
            'original_name' => $attachment->originalName,
            'mime_type' => $attachment->mimeType,
            'size' => $attachment->size,
            'created_at' => $at,
        ]);

        return new SavedResume((int) $id, $attachment, $at);
    }

    public function withLock(int $applicantId, int $id, Closure $action): mixed
    {
        return DB::transaction(function () use ($applicantId, $id, $action): mixed {
            $row = $this->owned($applicantId)->lockForUpdate()->find($id);

            return $action($row === null ? null : $this->toEntity($row));
        }, attempts: 3);
    }

    public function delete(int $applicantId, int $id): void
    {
        $this->owned($applicantId)->where('id', $id)->delete();
    }

    private function owned(int $applicantId): Builder
    {
        return DB::table('saved_resumes')->where('applicant_id', $applicantId);
    }

    private function toEntity(stdClass $row): SavedResume
    {
        return new SavedResume(
            (int) $row->id,
            new ResumeAttachment($row->path, $row->original_name, $row->mime_type, (int) $row->size),
            new DateTimeImmutable($row->created_at, new DateTimeZone('UTC')),
        );
    }
}
