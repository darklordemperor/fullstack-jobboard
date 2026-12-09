<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Interviews\Repositories\InterviewFeedbackRepository;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentInterviewFeedbackRepository implements InterviewFeedbackRepository
{
    public function page(int $interviewId, int $authorId, int $page): array
    {
        $history = $this->feedback($interviewId)->paginate(perPage: 10, page: $page);
        $personal = $this->feedback($interviewId)->where('author_id', $authorId)->first();

        return [
            'items' => array_map($this->entry(...), $history->items()),
            'myLatest' => $personal === null ? null : $this->entry($personal),
            'pagination' => [
                'currentPage' => $history->currentPage(),
                'perPage' => $history->perPage(),
                'lastPage' => $history->lastPage(),
                'total' => $history->total(),
            ],
        ];
    }

    public function add(int $interviewId, int $authorId, string $authorName, int $score, string $body, DateTimeImmutable $at): array
    {
        $latest = $this->feedback($interviewId)->where('author_id', $authorId)->first();
        if ($latest !== null && (int) $latest->score === $score && $latest->body === $body) {
            return $this->entry($latest);
        }

        $created = [
            'interview_id' => $interviewId,
            'author_id' => $authorId,
            'author_name' => $authorName,
            'score' => $score,
            'body' => $body,
            'created_at' => $at->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
        ];
        $id = DB::table('interview_feedback')->insertGetId($created);

        return $this->entry((object) ($created + ['id' => $id]));
    }

    private function feedback(int $interviewId): Builder
    {
        return DB::table('interview_feedback')->where('interview_id', $interviewId)->orderByDesc('id');
    }

    private function entry(stdClass $row): array
    {
        return [
            'id' => (int) $row->id,
            'authorName' => $row->author_name,
            'score' => (int) $row->score,
            'body' => $row->body,
            'createdAt' => (new DateTimeImmutable($row->created_at, new DateTimeZone('UTC')))->format(DATE_ATOM),
        ];
    }
}
