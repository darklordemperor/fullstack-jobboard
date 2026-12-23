<?php

namespace App\Http\Controllers\Api;

use App\Domain\Admin\Repositories\OperationsRepository;
use App\Http\Controllers\Controller;
use App\Infrastructure\Persistence\Eloquent\MaintenanceOperations;
use App\Infrastructure\Queue\RetrySavedSearchDigestsJob;
use App\Infrastructure\Storage\PrivateFileScans;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Bus;
use Psr\Clock\ClockInterface;
use Throwable;

final class AdminOperationsController extends Controller
{
    public function __invoke(Request $request, OperationsRepository $operations, MaintenanceOperations $maintenance, PrivateFileScans $scans): JsonResponse
    {
        abort_unless($request->user()?->role === 'admin', 403);

        return ApiResponse::success($operations->snapshot() + [
            'maintenance' => $maintenance->snapshot(), 'fileScans' => $scans->operations(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function retryFileScan(Request $request, string $scan, PrivateFileScans $scans): JsonResponse
    {
        abort_unless($request->user()?->role === 'admin', 403);
        abort_unless($scans->retry($scan), 404);

        return ApiResponse::success(message: 'File scan queued.', status: 202);
    }

    public function retryMaintenance(Request $request, int $failure, MaintenanceOperations $maintenance): JsonResponse
    {
        abort_unless($request->user()?->role === 'admin', 403);
        $result = $maintenance->retry($failure);
        abort_if($result === null, 404);

        return $result['failed'] === 0 ? ApiResponse::success($result) : ApiResponse::error('The maintenance item could not be processed.', 503);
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
