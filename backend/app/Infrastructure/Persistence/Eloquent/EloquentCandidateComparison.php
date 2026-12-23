<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\JobApplications\Repositories\CandidateComparison;
use App\Models\JobApplication;
use Illuminate\Support\Facades\DB;

final class EloquentCandidateComparison implements CandidateComparison
{
    public function forListing(int $ownerId, int $listingId, array $ids): array
    {
        $applications = JobApplication::with('applicant:id,name')->whereKey($ids)->where('job_listing_id', $listingId)
            ->whereHas('jobListing', fn ($query) => $query->where('employer_id', $ownerId))->get()->keyBy('id');
        if ($applications->count() !== count($ids)) {
            throw new JobApplicationNotFound;
        }
        $interviews = DB::table('interviews')->whereIn('job_application_id', $ids)->orderByDesc('scheduled_at')
            ->get(['job_application_id', 'status'])->groupBy('job_application_id');
        $latestFeedback = DB::table('interview_feedback as f')->join('interviews as i', 'i.id', '=', 'f.interview_id')
            ->whereIn('i.job_application_id', $ids)->groupBy('f.interview_id', 'f.author_id')->selectRaw('MAX(f.id) as id');
        $feedback = DB::table('interview_feedback as f')->joinSub($latestFeedback, 'latest', 'latest.id', '=', 'f.id')
            ->join('interviews as i', 'i.id', '=', 'f.interview_id')->orderByDesc('f.id')
            ->get(['i.job_application_id', 'f.author_name as reviewer', 'f.score', 'f.body as reason'])->groupBy('job_application_id');

        return array_map(function ($id) use ($applications, $interviews, $feedback): array {
            $application = $applications->get($id);

            return ['id' => (int) $id, 'name' => $application->applicant->name, 'experience' => $application->career_profile['experience'] ?? null,
                'answers' => $application->screening_responses ?? [], 'outcomes' => $interviews->get($id, collect())->pluck('status')->all(),
                'feedback' => $feedback->get($id, collect())->map(fn ($row) => ['reviewer' => $row->reviewer, 'score' => (int) $row->score, 'reason' => $row->reason])->all()];
        }, $ids);
    }
}
