<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\RecruiterNoteRepository;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentRecruiterNoteRepository implements RecruiterNoteRepository
{
    public function page(int $applicationId, int $page): array
    {
        $notes = DB::table('recruiter_notes')->where('job_application_id', $applicationId)
            ->orderByDesc('id')->paginate(perPage: 10, columns: ['id', 'author_name', 'body', 'created_at'], page: $page);

        return [
            'items' => array_map(fn (stdClass $note): array => [
                'id' => (int) $note->id,
                'authorName' => $note->author_name,
                'body' => $note->body,
                'createdAt' => (new DateTimeImmutable($note->created_at, new DateTimeZone('UTC')))->format(DATE_ATOM),
            ], $notes->items()),
            'pagination' => [
                'currentPage' => $notes->currentPage(),
                'perPage' => $notes->perPage(),
                'lastPage' => $notes->lastPage(),
                'total' => $notes->total(),
            ],
        ];
    }

    public function add(int $applicationId, int $authorId, string $authorName, string $body, DateTimeImmutable $at): array
    {
        $at = $at->setTimezone(new DateTimeZone('UTC'));
        $id = DB::table('recruiter_notes')->insertGetId([
            'job_application_id' => $applicationId,
            'author_id' => $authorId,
            'author_name' => $authorName,
            'body' => $body,
            'created_at' => $at,
        ]);

        return ['id' => (int) $id, 'authorName' => $authorName, 'body' => $body, 'createdAt' => $at->format(DATE_ATOM)];
    }
}
