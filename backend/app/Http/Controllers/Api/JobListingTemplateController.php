<?php

namespace App\Http\Controllers\Api;

use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Application\JobListings\UseCases\GetEmployerJobListing;
use App\Domain\JobListings\Repositories\JobListingTemplates;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final readonly class JobListingTemplateController
{
    public function __construct(private JobListingTemplates $templates) {}

    public function index(Request $request): JsonResponse
    {
        return ApiResponse::success(['items' => $this->templates->names($this->employer($request))])->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, int $template): JsonResponse
    {
        $draft = $this->templates->draft($this->employer($request), $template);
        abort_if($draft === null, 404);

        return ApiResponse::success($draft)->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request, int $jobListing, GetEmployerJobListing $getJob): JsonResponse
    {
        $employerId = $this->employer($request);
        $name = $request->validate(['name' => ['required', 'string', 'max:100']])['name'];
        try {
            $listing = $getJob->execute($jobListing, $employerId);
        } catch (JobListingAccessDenied|JobListingNotFound) {
            abort(404);
        }
        abort_if($listing->moderationHidden, 422, 'A listing hidden by moderation cannot be saved as a template.');

        $this->templates->save($employerId, $name, [
            'title' => $listing->title, 'description' => $listing->description, 'location' => $listing->location,
            'employmentType' => $listing->employmentType->value, 'workMode' => $listing->workMode, 'category' => $listing->category,
            'salaryMinimum' => $listing->salary->minimum, 'salaryMaximum' => $listing->salary->maximum,
            'hiringTarget' => $listing->hiringTarget, 'applicationDeadline' => null, 'screeningQuestions' => $listing->screeningQuestions,
        ]);

        return ApiResponse::success(null, 'Job listing template saved.');
    }

    public function rename(Request $request, int $template): JsonResponse
    {
        $employerId = $this->employer($request);
        $name = $request->validate(['name' => ['required', 'string', 'max:100']])['name'];
        try {
            $found = DB::transaction(fn () => $this->templates->rename($employerId, $template, $name));
        } catch (UniqueConstraintViolationException) {
            return ApiResponse::error('A template with this name already exists.', 409);
        }
        abort_unless($found, 404);

        return ApiResponse::success(['id' => $template, 'name' => $name]);
    }

    public function destroy(Request $request, int $template): JsonResponse
    {
        abort_unless($this->templates->delete($this->employer($request), $template), 404);

        return ApiResponse::success(null, 'Job listing template deleted.');
    }

    private function employer(Request $request): int
    {
        abort_unless($request->user()->role === 'employer', 403);

        return RecruitingWorkspaceAccess::employerId($request);
    }
}
