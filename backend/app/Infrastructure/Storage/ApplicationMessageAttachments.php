<?php

namespace App\Infrastructure\Storage;

use App\Application\JobApplications\DTOs\ResumeFileData;
use App\Application\JobApplications\DTOs\ResumeUploadData;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use DomainException;
use Illuminate\Support\Facades\DB;

final readonly class ApplicationMessageAttachments
{
    public function __construct(private LaravelResumeStorage $storage, private PrivateFileScans $scans) {}

    public function add(int $application, int $message, ResumeUploadData $upload, bool $created, ?string &$stored): void
    {
        if (! $created) {
            $sha = DB::table('application_message_attachments as a')
                ->join('private_file_scans as s', 's.path', '=', 'a.path')
                ->where('a.message_id', $message)->value('s.sha256');
            if ($sha === null || ! hash_equals($sha, hash('sha256', $upload->contents))) {
                throw new DomainException('This message was already sent with different content.');
            }

            return;
        }

        $file = $this->storage->storePrivate("message-attachments/{$application}", $upload);
        $stored = $file->path;
        DB::table('application_message_attachments')->insert([
            'message_id' => $message, 'path' => $file->path, 'original_name' => $file->originalName, 'size' => $file->size,
        ]);
    }

    public function discard(?string $path): void
    {
        if ($path !== null) {
            $this->storage->delete($path);
        }
    }

    public function decorate(array $items): array
    {
        $files = DB::table('application_message_attachments')->whereIn('message_id', array_column($items, 'id'))->get()->keyBy('message_id');
        $statuses = $this->scans->statuses($files->pluck('path')->all());

        return array_map(function (array $item) use ($files, $statuses): array {
            $file = $files->get($item['id']);
            if ($file === null) {
                return $item;
            }

            return $item + ['attachment' => [
                'originalName' => $file->original_name, 'size' => (int) $file->size,
                'scanStatus' => $statuses[$file->path] ?? 'unavailable',
            ]];
        }, $items);
    }

    public function read(int $application, int $message): ?ResumeFileData
    {
        $row = DB::table('application_message_attachments as a')->join('application_messages as m', 'm.id', '=', 'a.message_id')
            ->where('m.job_application_id', $application)->where('a.message_id', $message)->first(['a.*']);
        if ($row === null || $this->scans->status($row->path) !== 'clean') {
            return null;
        }

        return $this->storage->read(new ResumeAttachment($row->path, $row->original_name, 'application/pdf', (int) $row->size));
    }
}
