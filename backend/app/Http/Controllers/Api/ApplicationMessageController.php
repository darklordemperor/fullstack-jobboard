<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Application\JobApplications\UseCases\ManageApplicationMessages;
use App\Domain\Auth\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Closure;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class ApplicationMessageController extends Controller
{
    public function inbox(Request $request, ManageApplicationMessages $messages): JsonResponse
    {
        $request->validate(['page' => ['sometimes', 'integer', 'min:1'], 'unread' => ['sometimes', 'boolean']]);

        return $this->respond($request, fn ($workspace, $user, $role) => ApiResponse::success(
            $messages->inbox($workspace, (int) $user->id, $role, $request->boolean('unread'), $request->integer('page', 1)),
        )->header('Cache-Control', 'private, no-store'));
    }

    public function index(Request $request, int $jobApplication, ManageApplicationMessages $messages): JsonResponse
    {
        $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);

        return $this->respond($request, fn ($workspace, $user, $role) => ApiResponse::success(
            $messages->page($jobApplication, $workspace, (int) $user->id, $role, $request->integer('page', 1)),
        )->header('Cache-Control', 'private, no-store'));
    }

    public function sendMessage(Request $request, int $jobApplication, ManageApplicationMessages $messages): JsonResponse
    {
        $data = $request->validate(['clientKey' => ['required', 'uuid'], 'body' => ['required', 'string', 'max:3000']]);

        return $this->respond($request, fn ($workspace, $user, $role) => ApiResponse::success(
            $messages->send($jobApplication, $workspace, (int) $user->id, $user->name, $role, $data['clientKey'], $data['body']),
            'Message sent.',
            201,
        ));
    }

    public function markMessagesRead(Request $request, int $jobApplication, ManageApplicationMessages $messages): JsonResponse
    {
        $request->validate(['throughId' => ['required', 'integer', 'min:1']]);

        return $this->respond($request, function ($workspace, $user, $role) use ($messages, $jobApplication, $request): JsonResponse {
            $messages->markRead($jobApplication, $workspace, (int) $user->id, $role, $request->integer('throughId'));

            return ApiResponse::success(message: 'Conversation marked as read.');
        });
    }

    private function respond(Request $request, Closure $action): JsonResponse
    {
        try {
            return $action(RecruitingWorkspaceAccess::employerId($request), $request->user(), UserRole::from($request->user()->role));
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }
    }
}
