<?php

namespace App\Http\Controllers\Api;

use App\Infrastructure\Persistence\Eloquent\ModerationTriage;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

final class ModerationTriageController
{
    public function __construct(private readonly ModerationTriage $triage) {}

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $filters = $request->validate([
            'kind' => ['sometimes', 'in:report,appeal'],
            'priority' => ['sometimes', 'in:low,normal,high,urgent'],
            'assignment' => ['sometimes', 'in:mine,unassigned'],
            'overdue' => ['sometimes', 'boolean'],
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);

        return ApiResponse::success($this->triage->page($request->user()->id, ['overdue' => $request->boolean('overdue')] + $filters));
    }

    public function update(Request $request, string $kind, int $case): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $data = $request->validate([
            'reviewerId' => ['present', 'nullable', 'integer', Rule::exists('users', 'id')->where('role', 'admin')],
            'priority' => ['required', 'in:low,normal,high,urgent'],
            'dueOn' => ['present', 'nullable', 'date_format:Y-m-d'],
        ]);
        abort_unless($this->triage->assign($kind, $case, $request->user()->id, $request->user()->name, [
            'reviewer_id' => $data['reviewerId'] === null ? null : (int) $data['reviewerId'],
            'priority' => $data['priority'], 'due_on' => $data['dueOn'],
        ]), 404);

        return ApiResponse::success(message: 'Moderation assignment saved.');
    }

    public function history(Request $request, string $kind, int $case): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        abort_unless($this->triage->exists($kind, $case), 404);
        $input = $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);

        return ApiResponse::success($this->triage->history($kind, $case, (int) ($input['page'] ?? 1)))->header('Cache-Control', 'private, no-store');
    }
}
