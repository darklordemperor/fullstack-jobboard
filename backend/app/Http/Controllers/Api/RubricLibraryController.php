<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class RubricLibraryController
{
    public function library(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $owner = RecruitingWorkspaceAccess::employerId($request);
        $base = DB::table('rubric_templates')->where('owner_id', $owner);
        if ($request->isMethod('get')) {
            $q = $request->validate(['search' => 'nullable|string|max:100', 'page' => 'integer|min:1']);
            $rows = $base->where('archived', false)->where('name', 'like', '%'.($q['search'] ?? '').'%')->orderBy('name')->paginate(20);
            $items = $rows->getCollection()->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'versions' => json_decode($r->versions, true)]);

            return ApiResponse::success(['items' => $items, 'page' => $rows->currentPage(), 'lastPage' => $rows->lastPage()])->header('Cache-Control', 'private, no-store');
        }
        $data = $request->validate(['name' => 'required|string|max:100', 'version' => 'required|integer|min:0', 'archive' => 'required|boolean', 'criteria' => 'required|array|list|min:1|max:12', 'criteria.*' => 'required|string|distinct:ignore_case|max:120']);

        return DB::transaction(function () use ($base, $data, $owner) {
            $row = $base->where('name', $data['name'])->lockForUpdate()->first();
            $versions = json_decode($row?->versions ?? '[]', true);
            abort_if($row?->archived || count($versions) !== (int) $data['version'], 409);
            if ($data['archive']) {
                abort_unless($row, 404);
                $base->update(['archived' => true]);
            } else {
                $versions[] = $data['criteria'];
                $json = json_encode($versions, JSON_THROW_ON_ERROR);
                if ($row) {
                    $base->update(['versions' => $json]);
                } else {
                    abort_unless(DB::table('rubric_templates')->insertOrIgnore(['owner_id' => $owner, 'name' => $data['name'], 'versions' => $json]), 409);
                }
            }

            return ApiResponse::success(['version' => count($versions)]);
        }, 3);
    }
}
