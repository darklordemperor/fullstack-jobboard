<?php

namespace App\Http\Middleware;

use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Database\DetectsConcurrencyErrors;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Psr\Clock\ClockInterface;
use Symfony\Component\HttpFoundation\Response;

final readonly class RecruitingWorkspaceAccess
{
    use DetectsConcurrencyErrors;

    public const string HEADER = 'X-Recruiting-Workspace';

    public function __construct(private RecruitingTeamRepository $teams, private ClockInterface $clock) {}

    public static function employerId(Request $request): int
    {
        return (int) ($request->attributes->get('recruitingEmployerId') ?? $request->user()->getAuthIdentifier());
    }

    public function handle(Request $request, Closure $next, string $area): Response
    {
        $actor = $request->user();
        $route = $request->route();
        $selected = $request->header(self::HEADER);
        if ($selected === null && $route?->getActionMethod() === 'resume') {
            $selected = $request->query('workspace');
        }
        if ($actor?->role !== 'employer') {
            return $selected === null ? $next($request) : ApiResponse::error('Recruiting workspace access is unavailable.', 403);
        }

        $actorId = (int) $actor->getAuthIdentifier();
        $ownerId = $selected === null ? $actorId : filter_var($selected, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($ownerId === false) {
            return ApiResponse::error('Choose a valid recruiting workspace.', 422);
        }

        $write = ! $request->isMethodSafe();
        $dispatch = function () use ($request, $next, $area, $actor, $actorId, $ownerId, $write, $route): Response {
            $action = $route->getActionMethod();
            if ($ownerId !== $actorId) {
                $permissions = $this->teams->permissions($ownerId, $actorId, $write, requireVerifiedOwner: $action === 'publish');
                if (! ($permissions?->allows($area) ?? false)) {
                    return ApiResponse::error('You do not have permission for this recruiting workspace action.', 403);
                }
            }
            $request->attributes->set('recruitingEmployerId', $ownerId);
            $response = $next($request);

            // The router renders exceptions into responses, so rethrow deadlocks for the transaction to retry.
            if ($write && isset($response->exception) && $this->causedByConcurrencyError($response->exception)) {
                throw $response->exception;
            }

            if ($write && $response->isSuccessful()) {
                $id = $route?->parameter('jobApplication') ?? $route?->parameter('interview') ?? $route?->parameter('jobListing');
                if ($response instanceof JsonResponse && ($id === null || $action === 'duplicate')) {
                    $id = $response->getData(true)['data']['id'] ?? null;
                }
                $event = $action === 'resolveOffer' ? ($request->input('decision') === 'approve' ? 'approveOffer' : 'returnOffer') : $action;
                $this->teams->record($ownerId, $actorId, $actor->name, $area.'.'.$event, $id === null ? null : (int) $id, $this->clock->now());
            }

            return $response;
        };

        return $write ? $this->teams->transaction($dispatch) : $dispatch();
    }
}
