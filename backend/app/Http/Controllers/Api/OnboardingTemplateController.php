<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class OnboardingTemplateController extends Controller
{
    public function show(Request $request, OnboardingChecklist $checklist): JsonResponse
    {
        $employer = $this->owner($request);

        return ApiResponse::success(['tasks' => $checklist->template($employer)])->header('Cache-Control', 'private, no-store');
    }

    public function update(Request $request, OnboardingChecklist $checklist): JsonResponse
    {
        $employer = $this->owner($request);
        $tasks = $request->validate([
            'tasks' => ['required', 'array', 'list', 'min:1', 'max:12'],
            'tasks.*' => ['required', 'array:title,responsible,daysAfterAcceptance'],
            'tasks.*.title' => ['required', 'string', 'max:255'],
            'tasks.*.responsible' => ['required', 'in:employer,jobseeker'],
            'tasks.*.daysAfterAcceptance' => ['required', 'integer:strict', 'between:0,90'],
        ])['tasks'];
        $checklist->saveTemplate($employer, $tasks);

        return ApiResponse::success(['tasks' => $tasks]);
    }

    private function owner(Request $request): int
    {
        $user = $request->user();
        $selected = $request->header(RecruitingWorkspaceAccess::HEADER);
        abort_unless($user->role === 'employer' && ($selected === null || $selected === (string) $user->id), 403);

        return (int) $user->id;
    }
}
