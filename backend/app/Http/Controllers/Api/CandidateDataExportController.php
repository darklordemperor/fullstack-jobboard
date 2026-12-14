<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Infrastructure\Persistence\Eloquent\TalentConsents;
use App\Models\JobApplication;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class CandidateDataExportController
{
    public function __invoke(Request $request, CareerProfileRepository $careerProfiles, TalentConsents $consents): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user->role === 'jobseeker', 403);

        $applications = $user->jobApplications()->with('jobListing:id,title')->lazyById(200)->map(
            static fn (JobApplication $application): array => [
                'id' => $application->id,
                'jobTitle' => $application->jobListing?->title,
                'status' => $application->status->value,
                'coverLetter' => $application->cover_letter,
                'careerProfile' => $application->career_profile,
                'screeningResponses' => $application->screening_responses,
                'resumeName' => $application->resume_original_name,
                'submittedAt' => $application->created_at?->toISOString(),
            ],
        );

        $owned = static fn (string $table, array $columns, string $order = 'job_listing_id') => DB::table($table)->where('user_id', $user->id)->select($columns)->orderBy($order)->lazy(200)->getIterator();

        return response()->streamJson([
            'preferences' => PlanningPreferencesController::settings($user->id),
            'consents' => $consents->active($user->id),
            'organizer' => [
                'tracking' => (bool) $user->refresh()->track_recent,
                'bookmarks' => $owned('saved_job_listings', ['job_listing_id', 'note', 'priority']),
                'recent' => $owned('recent_views', ['job_listing_id', 'seen_at']),
                'dismissed' => $owned('dismissed_recommendations', ['job_listing_id']),
                'deferrals' => $owned('notification_deferrals', ['notice', 'channel', 'resume_at', 'processed_at', 'outcome'], 'id'),
            ],
            'profile' => [
                'name' => $user->name, 'email' => $user->email, 'language' => $user->preferredLocale(),
                'career' => $careerProfiles->find((int) $user->id)?->toArray(),
            ],
            'applications' => $applications->getIterator(),
        ], 200, [
            'Cache-Control' => 'private, no-store',
            'Content-Disposition' => 'attachment; filename="jobboard-candidate-data.json"',
        ]);
    }
}
