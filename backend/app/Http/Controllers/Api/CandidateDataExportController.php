<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Domain\JobApplications\Repositories\SharedProfileRepository;
use App\Infrastructure\Persistence\Eloquent\CandidatePlans;
use App\Infrastructure\Persistence\Eloquent\TalentConsents;
use App\Models\JobApplication;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class CandidateDataExportController
{
    public function __invoke(Request $request, CareerProfileRepository $careerProfiles, TalentConsents $consents, CandidatePlans $plans, SharedProfileRepository $shared): StreamedResponse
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

        $photo = $careerProfiles->photo((int) $user->id);

        return response()->streamJson([
            'preferences' => $plans->preferences($user->id),
            'consents' => $consents->active($user->id),
            'organizer' => [
                'tracking' => (bool) $user->refresh()->track_recent,
                ...$plans->organizerExport($user->id),
            ],
            'profile' => [
                'name' => $user->name, 'email' => $user->email, 'language' => $user->preferredLocale(), 'lastActiveOn' => $user->last_active_on,
                'career' => $careerProfiles->resume((int) $user->id)->toArray(),
                'photo' => $photo === null ? null : 'data:image/webp;base64,'.base64_encode($photo),
                'visibility' => $shared->sharing((int) $user->id)['visibility'],
            ],
            'applications' => $applications->getIterator(),
        ], 200, [
            'Cache-Control' => 'private, no-store',
            'Content-Disposition' => 'attachment; filename="jobboard-candidate-data.json"',
        ]);
    }
}
