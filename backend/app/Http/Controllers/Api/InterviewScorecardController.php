<?php

namespace App\Http\Controllers\Api;

use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Repositories\InterviewScorecards;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final readonly class InterviewScorecardController
{
    public function __construct(private InterviewRepository $interviews, private InterviewScorecards $cards) {}

    private function owned(Request $request, int $id): Interview
    {
        abort_unless($request->user()->role === 'employer', 403);
        $interview = $this->interviews->find($id);
        abort_unless($interview?->belongsToEmployer(RecruitingWorkspaceAccess::employerId($request)), 404);

        return $interview;
    }

    public function index(Request $request, int $interview): JsonResponse
    {
        $owned = $this->owned($request, $interview);

        return ApiResponse::success($this->cards->detail($owned->jobListingId, $interview))->header('Cache-Control', 'private, no-store');
    }

    public function publishRubric(Request $request, int $interview): JsonResponse
    {
        $owned = $this->owned($request, $interview);
        $data = $request->validate(['criteria' => ['required', 'array', 'list', 'min:1', 'max:12'], 'criteria.*' => ['required', 'string', 'distinct', 'max:120']]);
        $this->cards->publish($owned->jobListingId, $data['criteria']);

        return ApiResponse::success(message: 'Rubric published.');
    }

    public function score(Request $request, int $interview): JsonResponse
    {
        $owned = $this->owned($request, $interview);
        abort_unless($owned->status->value === 'completed', 409);
        $data = $request->validate(['version' => ['required', 'integer', 'min:1'], 'answers' => ['required', 'array', 'list', 'max:12'],
            'answers.*' => ['required', 'array:score,reason'], 'answers.*.score' => ['required', 'integer', 'between:1,5'], 'answers.*.reason' => ['required', 'string', 'max:1000']]);
        abort_unless($this->cards->score($owned->jobListingId, $interview, (int) $request->user()->id, $data['version'], $data['answers']), 422);

        return ApiResponse::success(message: 'Scorecard saved.');
    }
}
