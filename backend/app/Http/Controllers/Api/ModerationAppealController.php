<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobApplications\Repositories\ModerationAppeals;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final readonly class ModerationAppealController
{
    public function __construct(private ModerationAppeals $appeals) {}

    public function employerPage(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);

        return ApiResponse::success($this->appeals->page(RecruitingWorkspaceAccess::employerId($request), $request->integer('page', 1)));
    }

    public function adminPage(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);

        return ApiResponse::success($this->appeals->page(null, $request->integer('page', 1)));
    }

    public function submit(Request $request, int $decision): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $data = $request->validate(['statement' => ['required', 'string', 'max:2000']]);
        abort_unless($this->appeals->submit(RecruitingWorkspaceAccess::employerId($request), $decision, $data['statement']), 409);

        return ApiResponse::success(message: 'Appeal submitted.');
    }

    public function resolve(Request $request, int $decision): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $data = $request->validate(['outcome' => ['required', 'in:uphold,reopen'], 'reason' => ['required', 'string', 'max:220']]);
        abort_unless($this->appeals->resolve($decision, (int) $request->user()->id, $data['outcome'], $data['reason']), 409);

        return ApiResponse::success(message: 'Appeal resolved.');
    }
}
