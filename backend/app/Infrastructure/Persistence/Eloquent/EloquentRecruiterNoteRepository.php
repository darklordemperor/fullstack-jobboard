<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\RecruiterNoteRepository;
use DateTimeImmutable;
use DateTimeZone;
use DomainException;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentRecruiterNoteRepository implements RecruiterNoteRepository
{
    public function page(int $applicationId, int $page): array
    {
        $notes = DB::table('recruiter_notes')->where('job_application_id', $applicationId)
            ->orderByDesc('id')->paginate(perPage: 10, columns: ['id', 'author_name', 'body', 'created_at'], page: $page);

        return [
            'items' => array_map($this->format(...), $notes->items()),
            'pagination' => [
                'currentPage' => $notes->currentPage(),
                'perPage' => $notes->perPage(),
                'lastPage' => $notes->lastPage(),
                'total' => $notes->total(),
            ],
        ];
    }

    public function add(int $applicationId, int $authorId, string $authorName, string $body, DateTimeImmutable $at, ?string $clientKey = null): array
    {
        if ($clientKey !== null) {
            // A locking read sees a note committed while this request waited for the application.
            $existing = DB::table('recruiter_notes')->where('job_application_id', $applicationId)
                ->where('author_id', $authorId)->where('client_key', $clientKey)->lockForUpdate()->first();
            if ($existing !== null) {
                if ($existing->body !== $body) {
                    throw new DomainException('This note was already saved with different content.');
                }

                return $this->format($existing);
            }
        }

        $at = $at->setTimezone(new DateTimeZone('UTC'));
        $id = DB::table('recruiter_notes')->insertGetId([
            'job_application_id' => $applicationId,
            'author_id' => $authorId,
            'author_name' => $authorName,
            'client_key' => $clientKey,
            'body' => $body,
            'created_at' => $at,
        ]);

        return ['id' => (int) $id, 'authorName' => $authorName, 'body' => $body, 'createdAt' => $at->format(DATE_ATOM)];
    }

    /** @return array{id: int, authorName: string, body: string, createdAt: string} */
    private function format(stdClass $note): array
    {
        return [
            'id' => (int) $note->id,
            'authorName' => $note->author_name,
            'body' => $note->body,
            'createdAt' => (new DateTimeImmutable($note->created_at, new DateTimeZone('UTC')))->format(DATE_ATOM),
        ];
    }
}
