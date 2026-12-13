<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Application\JobApplications\UseCases\ManageApplicationMessages;
use App\Domain\Auth\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Resources\ResumeHttpFile;
use App\Infrastructure\Storage\ApplicationMessageAttachments;
use App\Support\ApiResponse;
use Closure;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Throwable;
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

    public function index(Request $request, int $jobApplication, ManageApplicationMessages $messages, ApplicationMessageAttachments $attachments): JsonResponse
    {
        $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);

        return $this->respond($request, function ($workspace, $user, $role) use ($messages, $jobApplication, $request, $attachments): JsonResponse {
            $history = $messages->page($jobApplication, $workspace, (int) $user->id, $role, $request->integer('page', 1));
            $history['items'] = $attachments->decorate($history['items']);

            return ApiResponse::success($history)->header('Cache-Control', 'private, no-store');
        });
    }

    public function sendMessage(Request $request, int $jobApplication, ManageApplicationMessages $messages, ApplicationMessageAttachments $attachments): JsonResponse
    {
        $data = $request->validate([
            'clientKey' => ['required', 'uuid'], 'body' => ['required', 'string', 'max:3000'],
            'attachment' => ['sometimes', 'required', 'file', 'mimes:pdf', 'extensions:pdf', 'max:5120'],
        ]);
        $upload = ResumeHttpFile::upload($request->file('attachment'));

        return $this->respond($request, function ($workspace, $user, $role) use ($messages, $attachments, $jobApplication, $data, $upload): JsonResponse {
            $stored = null;
            $attach = $upload === null ? null : function (int $message, bool $created) use ($attachments, $jobApplication, $upload, &$stored): void {
                $attachments->add($jobApplication, $message, $upload, $created, $stored);
            };
            try {
                $message = $messages->send($jobApplication, $workspace, (int) $user->id, $user->name, $role, $data['clientKey'], $data['body'], $attach);
            } catch (Throwable $error) {
                $attachments->discard($stored);
                throw $error;
            }

            return ApiResponse::success($attachments->decorate([$message])[0], 'Message sent.', 201);
        });
    }

    public function attachment(Request $request, int $jobApplication, int $message, ManageApplicationMessages $messages, ApplicationMessageAttachments $attachments): Response|JsonResponse
    {
        return $this->respond($request, function ($workspace, $user, $role) use ($messages, $attachments, $jobApplication, $message): Response {
            $messages->authorize($jobApplication, $workspace, $role);
            $file = $attachments->read($jobApplication, $message);
            abort_if($file === null, 404);

            return ResumeHttpFile::download($file);
        });
    }

    public function markMessagesRead(Request $request, int $jobApplication, ManageApplicationMessages $messages): JsonResponse
    {
        $request->validate(['throughId' => ['required', 'integer', 'min:1']]);

        return $this->respond($request, function ($workspace, $user, $role) use ($messages, $jobApplication, $request): JsonResponse {
            $messages->markRead($jobApplication, $workspace, (int) $user->id, $role, $request->integer('throughId'));

            return ApiResponse::success(message: 'Conversation marked as read.');
        });
    }

    private function respond(Request $request, Closure $action): Response|JsonResponse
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
