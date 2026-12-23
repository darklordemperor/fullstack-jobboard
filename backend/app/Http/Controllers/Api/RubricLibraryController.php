<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Infrastructure\Persistence\Eloquent\RubricLibrary;
use App\Support\ApiResponse;
use Closure;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class RubricLibraryController
{
    public function __construct(private readonly RubricLibrary $rubrics) {}

    public function restore(Request $request, int $template): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $owner = RecruitingWorkspaceAccess::employerId($request);
        $input = $request->validate(['version' => 'required|integer|min:1']);

        return $this->versioned(fn (): ?int => $this->rubrics->restore($owner, $template, (int) $input['version']));
    }

    public function library(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $owner = RecruitingWorkspaceAccess::employerId($request);
        if ($request->isMethod('get')) {
            $q = $request->validate(['archived' => 'sometimes|boolean', 'search' => 'nullable|string|max:100', 'page' => 'integer|min:1']);

            return ApiResponse::success($this->rubrics->page($owner, $request->boolean('archived'), $q['search'] ?? '', (int) ($q['page'] ?? 1)))->header('Cache-Control', 'private, no-store');
        }
        $data = $request->validate(['name' => 'required|string|max:100', 'version' => 'required|integer|min:0', 'archive' => 'required|boolean', 'criteria' => 'required|array|list|min:1|max:12', 'criteria.*' => 'required|string|distinct:ignore_case|max:120']);
        $version = (int) $data['version'];

        return $this->versioned(fn (): ?int => $data['archive']
            ? $this->rubrics->archive($owner, $data['name'], $version)
            : $this->rubrics->save($owner, $data['name'], $version, $data['criteria']));
    }

    /** @param Closure(): ?int $change */
    private function versioned(Closure $change): JsonResponse
    {
        try {
            $version = $change();
        } catch (DomainException) {
            abort(409);
        }
        abort_if($version === null, 404);

        return ApiResponse::success(['version' => $version]);
    }
}
