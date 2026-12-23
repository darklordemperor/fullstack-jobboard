<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Application\JobApplications\UseCases\ListJobOffers;
use App\Application\JobApplications\UseCases\RespondToJobOffer;
use App\Application\JobApplications\UseCases\RevokeJobOffer;
use App\Application\JobApplications\UseCases\SendJobOffer;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobApplications\RespondToJobOfferRequest;
use App\Http\Requests\Api\JobApplications\SendJobOfferRequest;
use App\Http\Resources\JobApplicationResource;
use App\Http\Resources\JobOfferResource;
use App\Support\ApiResponse;
use Closure;
use DateTimeImmutable;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class JobOfferController extends Controller
{
    public function sendOffer(SendJobOfferRequest $request, int $jobApplication, SendJobOffer $sendOffer): JsonResponse
    {
        abort_unless((int) $request->user()->id === RecruitingWorkspaceAccess::employerId($request), 403, 'Submit the offer to the workspace owner for review.');
        $expiresAt = $request->validated('expiresAt');

        return $this->offerResponse(
            fn () => $sendOffer->execute(
                $jobApplication,
                RecruitingWorkspaceAccess::employerId($request),
                $request->validated('terms'),
                $expiresAt === null ? null : new DateTimeImmutable($expiresAt),
            ),
            'Job offer sent.',
            201,
        );
    }

    public function revokeOffer(Request $request, int $jobApplication, string $offer, RevokeJobOffer $revokeOffer): JsonResponse
    {
        if ($request->user()?->role !== UserRole::Employer->value) {
            throw new AccessDeniedHttpException('Only employers can withdraw job offers.');
        }

        return $this->offerResponse(
            fn () => $revokeOffer->execute($jobApplication, RecruitingWorkspaceAccess::employerId($request), $offer),
            'Job offer withdrawn.',
        );
    }

    public function offerHistory(Request $request, int $jobApplication, ListJobOffers $listJobOffers): JsonResponse
    {
        $request->validate(['page' => ['sometimes', 'integer', 'min:1'], 'perPage' => ['sometimes', 'integer', 'min:1', 'max:50']]);

        try {
            $result = $listJobOffers->execute(
                $jobApplication,
                RecruitingWorkspaceAccess::employerId($request),
                UserRole::from($request->user()->role),
                $request->integer('page', 1),
                $request->integer('perPage', 10),
            );
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        }

        return ApiResponse::success([
            'items' => JobOfferResource::collection($result->items)->resolve($request),
            'pagination' => [
                'currentPage' => $result->currentPage,
                'perPage' => $result->perPage,
                'lastPage' => $result->lastPage,
                'total' => $result->total,
            ],
        ]);
    }

    public function respondToOffer(RespondToJobOfferRequest $request, int $jobApplication, string $offer, RespondToJobOffer $respondToOffer): JsonResponse
    {
        return $this->offerResponse(
            fn () => $respondToOffer->execute(
                $jobApplication,
                (int) $request->user()->getAuthIdentifier(),
                $offer,
                $request->validated('decision') === 'accept',
            ),
            'Job offer response saved.',
        );
    }

    /** @param Closure(): JobApplication $action */
    private function offerResponse(Closure $action, string $message, int $httpStatus = 200): JsonResponse
    {
        try {
            $application = $action();
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422, ['offer' => [$exception->getMessage()]]);
        }

        return ApiResponse::success(JobApplicationResource::make($application), $message, $httpStatus);
    }
}
