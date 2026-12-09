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
            ->where('c.interview_id', $interview)->latest('c.id')->get(['u.name', 'c.rubric_id', 'r.criteria', 'c.answers']);

        return ['version' => $rubric?->id, 'criteria' => $rubric ? json_decode($rubric->criteria, true) : [],
            'cards' => $cards->map(fn ($row) => ['author' => $row->name, 'version' => $row->rubric_id, 'criteria' => json_decode($row->criteria, true), 'answers' => json_decode($row->answers, true)])->all()];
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
        DB::table('interview_scorecards')->upsert([['interview_id' => $interview, 'rubric_id' => $version, 'author_id' => $actor, 'answers' => json_encode($answers, JSON_THROW_ON_ERROR)]], ['interview_id', 'rubric_id', 'author_id'], ['answers']);

        return true;
    }
}
