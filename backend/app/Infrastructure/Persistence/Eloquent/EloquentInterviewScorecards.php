<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\InterviewScorecards;
use Illuminate\Support\Facades\DB;

final class EloquentInterviewScorecards implements InterviewScorecards
{
    public function detail(int $listing, int $interview): array
    {
        $rubric = DB::table('interview_rubrics')->where('job_listing_id', $listing)->latest('id')->first();
        $cards = DB::table('interview_scorecards as c')->join('interview_rubrics as r', 'r.id', '=', 'c.rubric_id')->join('users as u', 'u.id', '=', 'c.author_id')
            ->where('c.interview_id', $interview)->latest('c.id')->get(['u.name', 'c.rubric_id', 'r.criteria', 'c.answers', 'c.revisions']);

        $templates = DB::table('interview_rubrics as r')->join('job_listings as j', 'j.id', '=', 'r.job_listing_id')
            ->where('j.employer_id', DB::table('job_listings')->where('id', $listing)->select('employer_id'))
            ->latest('r.id')->limit(100)->get(['r.id', 'j.title', 'r.criteria'])
            ->map(fn ($row) => ['id' => $row->id, 'title' => $row->title, 'criteria' => json_decode($row->criteria, true)]);
        $average = $cards->where('rubric_id', $rubric?->id)->flatMap(fn ($row) => array_column(json_decode($row->answers, true), 'score'))->avg();

        return ['templates' => $templates, 'average' => $average === null ? null : round($average, 2), 'version' => $rubric?->id, 'criteria' => $rubric ? json_decode($rubric->criteria, true) : [],
            'cards' => $cards->map(fn ($row) => ['revisions' => json_decode($row->revisions ?? '[]', true), 'author' => $row->name, 'version' => $row->rubric_id, 'criteria' => json_decode($row->criteria, true), 'answers' => json_decode($row->answers, true)])->all()];
    }

    public function publish(int $listing, array $criteria): void
    {
        DB::table('job_listings')->where('id', $listing)->lockForUpdate()->first();
        $current = DB::table('interview_rubrics')->where('job_listing_id', $listing)->latest('id')->value('criteria');
        if ($current === null || json_decode($current, true) !== $criteria) {
            DB::table('interview_rubrics')->insert(['job_listing_id' => $listing, 'criteria' => json_encode($criteria, JSON_THROW_ON_ERROR)]);
        }
    }

    public function score(int $listing, int $interview, int $actor, int $version, array $answers): bool
    {
        DB::table('job_listings')->where('id', $listing)->lockForUpdate()->first();
        $rubric = DB::table('interview_rubrics')->where('job_listing_id', $listing)->latest('id')->first();
        if (! $rubric || (int) $rubric->id !== $version || count(json_decode($rubric->criteria, true)) !== count($answers)) {
            return false;
        }
        $key = ['interview_id' => $interview, 'rubric_id' => $version, 'author_id' => $actor];
        $previous = DB::table('interview_scorecards')->where($key)->lockForUpdate()->first();
        $revisions = json_decode($previous?->revisions ?? '[]', true);
        if ($previous && json_decode($previous->answers, true) == $answers) {
            return true;
        }
        if ($previous) {
            $revisions[] = ['at' => now('UTC')->toISOString(), 'answers' => json_decode($previous->answers, true)];
        }
        $values = ['answers' => json_encode($answers, JSON_THROW_ON_ERROR), 'revisions' => json_encode($revisions, JSON_THROW_ON_ERROR)];
        if ($previous) {
            DB::table('interview_scorecards')->where('id', $previous->id)->update($values);
        } else {
            DB::table('interview_scorecards')->insert($key + $values);
        }

        return true;
    }
}
