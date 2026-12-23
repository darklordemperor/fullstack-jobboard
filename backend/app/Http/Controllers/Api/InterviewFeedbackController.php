<?php

namespace App\Http\Controllers\Api;

use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Application\Interviews\UseCases\ManageInterviewFeedback;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class InterviewFeedbackController extends Controller
{
    public function index(Request $request, int $interview, ManageInterviewFeedback $feedback): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);

        try {
            $data = $feedback->page($interview, RecruitingWorkspaceAccess::employerId($request), (int) $request->user()->id, $request->integer('page', 1));
        } catch (InterviewNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }

        return ApiResponse::success($data)->header('Cache-Control', 'private, no-store');
    }

    public function storeFeedback(Request $request, int $interview, ManageInterviewFeedback $feedback): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->role === 'employer', 403);
        $data = $request->validate(['score' => ['required', 'integer', 'between:1,5'], 'body' => ['required', 'string', 'max:3000']]);

        try {
            $entry = $feedback->add($interview, RecruitingWorkspaceAccess::employerId($request), (int) $user->id, $user->name, (int) $data['score'], $data['body']);
        } catch (InterviewNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }

        return ApiResponse::success($entry, 'Interview feedback saved.', 201);
    }
}
