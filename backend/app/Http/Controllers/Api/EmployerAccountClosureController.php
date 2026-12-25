<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Contracts\EmployerAccountClosure;
use App\Domain\Auth\Enums\EmployerClosureReason;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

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

        $input = $request->validate(['reason' => ['nullable', 'string', Rule::enum(EmployerClosureReason::class)->except(EmployerClosureReason::Unspecified)]]);
        $reason = EmployerClosureReason::from($input['reason'] ?? EmployerClosureReason::Unspecified->value);

        return $this->closeAccount($request, fn (int $employer, #[\SensitiveParameter] string $password): string => $closure->close($employer, $password, $reason));
    }
}
