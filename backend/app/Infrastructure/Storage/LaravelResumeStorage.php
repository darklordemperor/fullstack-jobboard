<?php

namespace App\Infrastructure\Storage;

use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Application\JobApplications\DTOs\ResumeFileData;
use App\Application\JobApplications\DTOs\ResumeUploadData;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

final class LaravelResumeStorage implements ResumeStorage
{
    public function __construct(private readonly PrivateFileScans $scans) {}

    public function store(int $applicantId, ResumeUploadData $upload): ResumeAttachment
    {
        return $this->storePrivate("resumes/{$applicantId}", $upload, (bool) config('private-files.scan_resumes'));
    }

    public function storePrivate(string $directory, ResumeUploadData $upload, bool $scan = true): ResumeAttachment
    {
        $path = $directory.'/'.Str::uuid().'.pdf';

        if (! Storage::disk('local')->put($path, $upload->contents)) {
            throw new RuntimeException('Resume could not be stored.');
        }
        try {
            if ($scan) {
                $this->scans->enqueue($path, $upload->contents);
            }
        } catch (Throwable $error) {
            Storage::disk('local')->delete($path);
            throw $error;
        }

        return new ResumeAttachment(
            path: $path,
            originalName: Str::limit(basename(str_replace('\\', '/', $upload->originalName)), 200, ''),
            mimeType: $upload->mimeType,
            size: $upload->size,
        );
    }

    public function read(ResumeAttachment $attachment): ?ResumeFileData
    {
        $disk = Storage::disk('local');

        $verdict = $this->scans->verdict($attachment->path);
        if ($verdict !== null && $verdict->status !== 'clean') {
            return null;
        }
        $contents = $disk->get($attachment->path);
        if ($contents === null || ($verdict !== null && ! hash_equals($verdict->sha256, hash('sha256', $contents)))) {
            return null;
        }

        return new ResumeFileData(
            originalName: $attachment->originalName,
            mimeType: $attachment->mimeType,
            size: $attachment->size,
            contents: $contents,
        );
    }

    public function exists(ResumeAttachment $attachment): bool
    {
        return Storage::disk('local')->exists($attachment->path);
    }

    public function delete(string $path): void
    {
        Storage::disk('local')->delete($path);
        if (! Storage::disk('local')->exists($path)) {
            $this->scans->remove($path);
        }
    }
}
