<?php

namespace App\Http\Controllers\Api;

use App\Infrastructure\Persistence\Eloquent\ResumeRetention;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class AdminResumeRetentionController
{
    public function __construct(private readonly ResumeRetention $retention) {}

    public function preview(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);

        return ApiResponse::success($this->retention->preview($this->days()))->header('Cache-Control', 'private, no-store');
    }

    public function remove(Request $request, int $application): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $request->validate(['confirmed' => ['required', 'accepted']]);

        return match ($this->retention->remove($application, (int) $request->user()->id, $this->days())) {
            'removed' => ApiResponse::success(null, 'Resume removed.'),
            'already_removed' => ApiResponse::success(null, 'Resume already removed.'),
            'ineligible' => ApiResponse::error('This resume does not meet the retention policy.', 422),
            'shared' => ApiResponse::error('This file is referenced by another record.', 409),
            'failed' => ApiResponse::error('The file could not be removed. Try again.', 503),
            null => abort(404),
        };
    }

    private function days(): int
    {
        return max(1, (int) config('resume-retention.days'));
    }
}
