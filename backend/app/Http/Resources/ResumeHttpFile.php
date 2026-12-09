<?php

namespace App\Http\Resources;

use App\Application\JobApplications\DTOs\ResumeFileData;
use App\Application\JobApplications\DTOs\ResumeUploadData;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use RuntimeException;
use Symfony\Component\HttpFoundation\HeaderUtils;

final class ResumeHttpFile
{
    public static function upload(?UploadedFile $file): ?ResumeUploadData
    {
        if ($file === null) {
            return null;
        }

        $contents = file_get_contents($file->getPathname());
        if ($contents === false) {
            throw new RuntimeException('Uploaded resume could not be read.');
        }

        return new ResumeUploadData($file->getClientOriginalName(), $file->getMimeType() ?? 'application/pdf', (int) $file->getSize(), $contents);
    }

    public static function download(ResumeFileData $file): Response
    {
        return response($file->contents, 200, [
            'Content-Type' => $file->mimeType,
            'Content-Length' => (string) $file->size,
            'Content-Disposition' => HeaderUtils::makeDisposition(HeaderUtils::DISPOSITION_ATTACHMENT, $file->originalName, 'resume.pdf'),
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
