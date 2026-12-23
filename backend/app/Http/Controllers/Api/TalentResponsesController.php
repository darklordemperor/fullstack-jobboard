<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Infrastructure\Persistence\Eloquent\InvitationCursor;
use App\Infrastructure\Persistence\Eloquent\TalentInvitations;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class TalentResponsesController
{
    public function __construct(private readonly TalentInvitations $invitations) {}

    public function index(Request $request): JsonResponse
    {
        [$employer, $account] = $this->account($request);
        $filters = $request->validate(['name' => 'nullable|string|max:100', 'listing' => 'nullable|string|max:100', 'date' => 'nullable|date_format:Y-m-d', 'status' => 'nullable|in:pending,accepted,cancelled,declined,expired', 'page' => 'integer|min:1', 'cursor' => 'sometimes|string|max:2048']);
        $cursor = new InvitationCursor([$request->path(), $request->user()->id, RecruitingWorkspaceAccess::employerId($request)], $filters);

        return ApiResponse::success($this->invitations->page($employer, $account, $filters, $cursor))->header('Cache-Control', 'private, no-store');
    }

    public function decide(Request $request, int $member, int $listing): JsonResponse
    {
        [$employer, $account] = $this->account($request);
        $status = $request->validate(['status' => 'required|in:'.($employer ? 'cancelled' : 'accepted,declined')])['status'];
        $decided = $this->invitations->decide($employer, $account, $member, $listing, $status);
        abort_if($decided === null, 404);
        abort_unless($decided, 409);

        return ApiResponse::success(['status' => $status]);
    }

    /** @return array{bool, int} Whether the employer inbox was requested, and whose invitations to use. */
    private function account(Request $request): array
    {
        $employer = $request->is('api/v1/employer/*');
        abort_unless($request->user()->role === ($employer ? 'employer' : 'jobseeker'), 403);

        return [$employer, $employer ? RecruitingWorkspaceAccess::employerId($request) : (int) $request->user()->id];
    }
}
