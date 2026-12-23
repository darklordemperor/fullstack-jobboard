<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Infrastructure\Persistence\Eloquent\RecruitingWorkspaceRecords;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class RecruitingMessageTemplateController
{
    public function __construct(private readonly RecruitingWorkspaceRecords $records) {}

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);

        return ApiResponse::success($this->records->messageTemplates(RecruitingWorkspaceAccess::employerId($request)))
            ->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $values = $request->validate(['name' => ['required', 'string', 'max:100'], 'body' => ['required', 'string', 'max:3000']]);

        return ApiResponse::success($this->records->saveMessageTemplate(RecruitingWorkspaceAccess::employerId($request), $values['name'], $values['body']));
    }
}
