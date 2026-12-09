<?php

namespace App\Http\Controllers\Api;

use App\Domain\Admin\Repositories\OperationsRepository;
use App\Http\Controllers\Controller;
use App\Infrastructure\Queue\RetrySavedSearchDigestsJob;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Bus;
use Psr\Clock\ClockInterface;
use Throwable;

final class AdminOperationsController extends Controller
{
    public function __invoke(Request $request, OperationsRepository $operations): JsonResponse
    {
        abort_unless($request->user()?->role === 'admin', 403);

        return ApiResponse::success($operations->snapshot())->header('Cache-Control', 'private, no-store');
    }

    public function retryDigest(Request $request, int $run, OperationsRepository $operations, ClockInterface $clock): JsonResponse
    {
        $actor = $request->user();
        abort_unless($actor?->role === 'admin', 403);

        try {
            $retry = $operations->requestDigestRetry($run, (int) $actor->getAuthIdentifier(), $actor->name, $clock->now());
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }

        if ($retry['status'] === 'started') {
            try {
                Bus::dispatch(new RetrySavedSearchDigestsJob($retry['id']));
            } catch (Throwable $exception) {
                report($exception);
                $operations->failDigestRetry($retry['id'], $clock->now());

                return ApiResponse::error('The retry could not be queued. Refresh Operations to see the recorded failure.', 503);
            }
        }

        return ApiResponse::success(['runId' => $retry['id']], 'Digest retry recorded.', 202)
            ->header('Cache-Control', 'private, no-store');
    }
}
