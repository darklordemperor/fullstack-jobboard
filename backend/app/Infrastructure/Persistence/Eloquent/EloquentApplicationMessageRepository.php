<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Repositories\ApplicationMessageRepository;
use DateTimeImmutable;
use DateTimeZone;
use DomainException;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentApplicationMessageRepository implements ApplicationMessageRepository
{
    public function inbox(int $workspaceId, int $viewerId, UserRole $role, bool $unreadOnly, int $page): array
    {
        $employer = $role === UserRole::Employer;
        $threads = DB::table('job_applications as a')
            ->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->join('users as participant', 'participant.id', '=', $employer ? 'a.applicant_id' : 'j.employer_id')
            ->join('application_messages as m', 'm.job_application_id', '=', 'a.id')
            ->leftJoin('application_message_reads as r', fn ($join) => $join->on('r.job_application_id', '=', 'a.id')->where('r.user_id', '=', $viewerId))
            ->where($employer ? 'j.employer_id' : 'a.applicant_id', $workspaceId)
            ->groupBy('a.id', 'j.title', 'participant.name')
            ->select('a.id as applicationId', 'j.title as jobTitle', 'participant.name as participant')
            ->selectRaw('MAX(m.id) as latest_id, SUM(CASE WHEN m.author_role <> ? AND m.id > COALESCE(r.read_through_id, 0) THEN 1 ELSE 0 END) as unread_count', [$role->value]);
        $results = DB::query()->fromSub($threads, 'threads')->join('application_messages as latest', 'latest.id', '=', 'threads.latest_id')
            ->when($unreadOnly, fn ($query) => $query->where('unread_count', '>', 0))
            ->orderByDesc('threads.latest_id')->paginate(20, ['threads.*', 'latest.body'], page: $page);

        return ['items' => array_map(fn ($row) => [
            'applicationId' => (int) $row->applicationId, 'jobTitle' => $row->jobTitle,
            'participant' => $row->participant, 'preview' => mb_substr($row->body, 0, 160),
            'unreadCount' => (int) $row->unread_count,
        ], $results->items()), 'lastPage' => $results->lastPage()];
    }

    public function page(int $applicationId, int $viewerId, UserRole $viewerRole, int $page): array
    {
        $readThrough = (int) ($this->reads($applicationId, $viewerId)->value('read_through_id') ?? 0);
        $messages = $this->messages($applicationId)->orderByDesc('id')->paginate(perPage: 20, page: $page);
        $unread = $this->messages($applicationId)->where('id', '>', $readThrough)->where('author_role', '<>', $viewerRole->value)->count();

        return [
            'items' => array_map(fn (stdClass $row): array => $this->format($row) + ['unread' => $row->id > $readThrough && $row->author_role !== $viewerRole->value], $messages->items()),
            'unreadCount' => $unread,
            'pagination' => [
                'currentPage' => $messages->currentPage(),
                'perPage' => $messages->perPage(),
                'lastPage' => $messages->lastPage(),
                'total' => $messages->total(),
            ],
        ];
    }

    public function send(int $applicationId, int $authorId, string $authorName, UserRole $role, string $clientKey, string $body, DateTimeImmutable $at): array
    {
        $existing = $this->messages($applicationId)->where('author_id', $authorId)->where('client_key', $clientKey)->first();
        if ($existing !== null) {
            if ($existing->body !== $body) {
                throw new DomainException('This message was already sent with different content.');
            }

            return ['message' => $this->format($existing), 'created' => false];
        }

        $fields = [
            'job_application_id' => $applicationId,
            'author_id' => $authorId,
            'author_name' => $authorName,
            'author_role' => $role->value,
            'client_key' => $clientKey,
            'body' => $body,
            'created_at' => $at->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
        ];
        $id = DB::table('application_messages')->insertGetId($fields);

        return ['message' => $this->format((object) ($fields + ['id' => $id])), 'created' => true];
    }

    public function markRead(int $applicationId, int $viewerId, int $throughId): bool
    {
        if (! $this->messages($applicationId)->where('id', $throughId)->exists()) {
            return false;
        }

        $reads = $this->reads($applicationId, $viewerId);
        $previous = $reads->value('read_through_id');
        if ($previous === null) {
            DB::table('application_message_reads')->insert([
                'job_application_id' => $applicationId,
                'user_id' => $viewerId,
                'read_through_id' => $throughId,
            ]);
        } elseif ((int) $previous < $throughId) {
            $reads->update(['read_through_id' => $throughId]);
        }

        return true;
    }

    private function messages(int $applicationId): Builder
    {
        return DB::table('application_messages')->where('job_application_id', $applicationId);
    }

    private function reads(int $applicationId, int $viewerId): Builder
    {
        return DB::table('application_message_reads')->where('job_application_id', $applicationId)->where('user_id', $viewerId);
    }

    private function format(stdClass $row): array
    {
        return [
            'id' => (int) $row->id,
            'authorName' => $row->author_name,
            'authorRole' => $row->author_role,
            'body' => $row->body,
            'createdAt' => (new DateTimeImmutable($row->created_at, new DateTimeZone('UTC')))->format(DATE_ATOM),
        ];
    }
}
