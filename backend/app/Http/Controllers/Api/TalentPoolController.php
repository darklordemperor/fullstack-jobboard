<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Infrastructure\Persistence\Eloquent\TalentConsents;
use App\Infrastructure\Persistence\Eloquent\TalentPool;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class TalentPoolController
{
    public function __construct(private readonly TalentConsents $consents, private readonly TalentPool $pool) {}

    public function memberships(ManageSavedJobListingsRequest $request): JsonResponse
    {
        return ApiResponse::success(['items' => $this->consents->active($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function manage(ManageSavedJobListingsRequest $request, int $member): JsonResponse
    {
        abort_unless($this->consents->manage($request->user()->id, $member, renew: $request->isMethod('put')), 404);

        return ApiResponse::success(['id' => $member]);
    }

    public function consent(ManageSavedJobListingsRequest $request, int $jobApplication): JsonResponse
    {
        $join = match ($request->method()) {
            'POST' => true,
            'DELETE' => false,
            default => null,
        };
        $consent = $this->consents->forApplication($request->user()->id, $jobApplication, $join);
        abort_if($consent === null, 404);

        return ApiResponse::success($consent)->header('Cache-Control', 'private, no-store');
    }

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $filters = $request->validate(['search' => 'nullable|string|max:100', 'skill' => 'nullable|string|max:80', 'experience' => 'nullable|string|max:100', 'page' => 'integer|min:1']);

        return ApiResponse::success($this->pool->page(RecruitingWorkspaceAccess::employerId($request), $filters))->header('Cache-Control', 'private, no-store');
    }

    public function update(Request $request, int $member): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $owner = RecruitingWorkspaceAccess::employerId($request);
        if ($request->isMethod('put')) {
            $fields = $request->validate(['tags' => 'present|nullable|string|max:200', 'notes' => 'present|nullable|string|max:2000']);
            abort_unless($this->pool->annotate($owner, $member, $fields), 404);
        } else {
            $invited = $this->pool->invite($owner, $member, (int) $request->validate(['listing' => 'required|integer|min:1'])['listing']);
            abort_if($invited === null, 404);
            abort_unless($invited, 409);
        }

        return ApiResponse::success(['id' => $member]);
    }
}
