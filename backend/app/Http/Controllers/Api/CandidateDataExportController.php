<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Models\JobApplication;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class CandidateDataExportController
{
    public function __invoke(Request $request, CareerProfileRepository $careerProfiles): StreamedResponse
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

        return response()->streamJson([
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
