<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Message templates, campaign visits and team activity shared by one recruiting workspace. */
final class RecruitingWorkspaceRecords
{
    public function messageTemplates(int $owner): Collection
    {
        return DB::table('recruiting_message_templates')->where('owner_id', $owner)->orderBy('name')->get(['id', 'name', 'body']);
    }

    public function saveMessageTemplate(int $owner, string $name, string $body): object
    {
        DB::table('recruiting_message_templates')->upsert([['name' => $name, 'body' => $body, 'owner_id' => $owner]], ['owner_id', 'name'], ['body']);

        return DB::table('recruiting_message_templates')->where('owner_id', $owner)->where('name', $name)->first(['id', 'name', 'body']);
    }

    /** Repeated events from one visit are stored once. */
    public function recordCampaignEvent(int $listing, string $campaign, string $visitKey, string $event): void
    {
        DB::table('recruiting_campaign_events')->insertOrIgnore([
            'job_listing_id' => $listing, 'campaign' => $campaign, 'visit_key' => $visitKey,
            'event' => $event, 'occurred_at' => now(),
        ]);
    }

    public function teamActivity(int $owner, array $filters): array
    {
        $activity = DB::table('recruiting_team_activity')->where('owner_id', $owner)
            ->when($filters['type'] ?? null, fn ($query, $type) => $query->where('action', 'like', $type.'.%'))
            ->when($filters['from'] ?? null, fn ($query, $date) => $query->where('created_at', '>=', Carbon::parse($date, 'Asia/Bangkok')->startOfDay()->utc()))
            ->when($filters['to'] ?? null, fn ($query, $date) => $query->where('created_at', '<', Carbon::parse($date, 'Asia/Bangkok')->addDay()->startOfDay()->utc()))
            ->orderByDesc('id')->paginate(20, ['id', 'actor_name', 'action', 'subject_id', 'created_at'], page: $filters['page'] ?? 1);

        return [
            'items' => $activity->getCollection()->map(static fn (object $row): array => [
                'id' => (int) $row->id, 'actorName' => $row->actor_name, 'action' => $row->action,
                'subjectId' => $row->subject_id === null ? null : (int) $row->subject_id,
                'createdAt' => Carbon::parse($row->created_at, 'UTC')->toISOString(),
            ])->all(),
            'page' => $activity->currentPage(), 'lastPage' => $activity->lastPage(),
        ];
    }
}
