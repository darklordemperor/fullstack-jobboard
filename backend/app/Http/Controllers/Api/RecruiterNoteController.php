<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Application\JobApplications\UseCases\ManageRecruiterNotes;
use App\Domain\Auth\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobApplications\CreateRecruiterNoteRequest;
use App\Support\ApiResponse;
use Closure;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class RecruiterNoteController extends Controller
{
    public function index(Request $request, int $jobApplication, ManageRecruiterNotes $notes): JsonResponse
    {
        abort_unless($request->user()?->role === UserRole::Employer->value, 403);
        $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:100000']]);

        return $this->respond(fn (): array => $notes->page(
            $jobApplication,
            RecruitingWorkspaceAccess::employerId($request),
            $request->integer('page', 1),
        ));
    }

    public function storeRecruiterNote(CreateRecruiterNoteRequest $request, int $jobApplication, ManageRecruiterNotes $notes): JsonResponse
    {
        return $this->respond(fn (): array => $notes->add(
            $jobApplication,
            RecruitingWorkspaceAccess::employerId($request),
            (int) $request->user()->getAuthIdentifier(),
            $request->user()->name,
            $request->validated('body'),
            $request->validated('clientKey'),
        ), 201);
    }

    private function respond(Closure $action, int $status = 200): JsonResponse
    {
        try {
            return ApiResponse::success($action(), status: $status)->header('Cache-Control', 'private, no-store');
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }
    }
}
