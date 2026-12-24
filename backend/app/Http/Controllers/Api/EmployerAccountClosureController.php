<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Contracts\EmployerAccountClosure;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class EmployerAccountClosureController
{
    use FinishesAccountClosure;

    public function show(Request $request, EmployerAccountClosure $closure): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);

        return ApiResponse::success($closure->preview((int) $request->user()->id))->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request, EmployerAccountClosure $closure): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);

        return $this->closeAccount($request, $closure->close(...));
    }
}
