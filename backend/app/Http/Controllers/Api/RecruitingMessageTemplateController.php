<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class RecruitingMessageTemplateController
{
    public function index(Request $request): JsonResponse
    {
        return ApiResponse::success($this->templates($request)->orderBy('name')->get(['id', 'name', 'body']))
            ->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $values = $request->validate(['name' => ['required', 'string', 'max:100'], 'body' => ['required', 'string', 'max:3000']]);
        $owner = RecruitingWorkspaceAccess::employerId($request);
        DB::table('recruiting_message_templates')->upsert([$values + ['owner_id' => $owner]], ['owner_id', 'name'], ['body']);

        return ApiResponse::success($this->templates($request)->where('name', $values['name'])->first(['id', 'name', 'body']));
    }

    private function templates(Request $request): Builder
    {
        abort_unless($request->user()->role === 'employer', 403);

        return DB::table('recruiting_message_templates')->where('owner_id', RecruitingWorkspaceAccess::employerId($request));
    }
}
