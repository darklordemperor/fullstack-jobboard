<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Infrastructure\Persistence\Eloquent\CandidateOrganizer;
use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

final class DiscoveryController
{
    public function index(ManageSavedJobListingsRequest $request, JobRecommendations $jobs): JsonResponse
    {
        return ApiResponse::success(['items' => $jobs->forCandidate($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function dismiss(ManageSavedJobListingsRequest $request, int $jobListing, JobRecommendations $jobs): JsonResponse
    {
        abort_unless($jobs->dismiss($request->user()->id, $jobListing), 404);

        return ApiResponse::success(message: 'Recommendation dismissed.');
    }

    public function dismissed(ManageSavedJobListingsRequest $request, JobRecommendations $jobs): JsonResponse
    {
        return ApiResponse::success(['items' => $jobs->dismissed($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function restore(ManageSavedJobListingsRequest $request, int $jobListing, JobRecommendations $jobs): JsonResponse
    {
        $jobs->restore($request->user()->id, $jobListing);

        return ApiResponse::success(message: 'Restored');
    }

    public function recent(ManageSavedJobListingsRequest $request, CandidateOrganizer $jobs): JsonResponse
    {
        return ApiResponse::success(['items' => $jobs->recent($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function visit(ManageSavedJobListingsRequest $request, CandidateOrganizer $jobs, int $jobListing): JsonResponse
    {
        $jobs->visit($request->user()->id, $jobListing);

        return ApiResponse::success(message: 'Viewed');
    }

    public function forget(ManageSavedJobListingsRequest $request, CandidateOrganizer $jobs, ?int $jobListing = null): JsonResponse
    {
        $jobs->forget($request->user()->id, $jobListing);

        return ApiResponse::success(message: 'Removed');
    }

    public function notes(ManageSavedJobListingsRequest $request, CandidateOrganizer $jobs): JsonResponse
    {
        return ApiResponse::success(['items' => $jobs->notes($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function updateNote(ManageSavedJobListingsRequest $request, CandidateOrganizer $jobs, int $jobListing): JsonResponse
    {
        $data = $request->validate(['note' => 'present|nullable|string|max:2000', 'priority' => 'required|in:low,normal,high', 'mode' => 'sometimes|in:save,draft,discard', 'version' => 'required|string|max:60']);
        $version = $jobs->updateNote($request->user()->id, $jobListing, $data);

        return ApiResponse::success(['version' => $version]);
    }

    public function calendar(ManageSavedJobListingsRequest $request, CandidateOrganizer $jobs): JsonResponse
    {
        return ApiResponse::success(['items' => $jobs->calendar($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function historySetting(ManageSavedJobListingsRequest $request): JsonResponse
    {
        $user = $request->user();
        if ($request->isMethod('PUT')) {
            $data = $request->validate(['enabled' => 'required|boolean']);
            $user->newQuery()->whereKey($user->id)->update(['track_recent' => $data['enabled'], ...($data['enabled'] ? [] : ['last_active_on' => null])]);
        }

        return ApiResponse::success(['enabled' => (bool) $user->refresh()->track_recent])->header('Cache-Control', 'private, no-store');
    }

    public function activity(ManageSavedJobListingsRequest $request, CandidateOrganizer $jobs, int $jobApplication): JsonResponse
    {
        $data = $request->validate(['event' => ['required', 'string', 'regex:/^(activity|sent|outcome)-[1-9][0-9]{0,17}$/D']]);
        $detail = $jobs->activity($request->user()->id, $jobApplication, $data['event']);
        abort_if(! $detail, 404);

        return ApiResponse::success($detail)->header('Cache-Control', 'private, no-store');
    }
}
