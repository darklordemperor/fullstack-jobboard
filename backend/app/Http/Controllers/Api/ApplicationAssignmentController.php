<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Application\JobApplications\UseCases\ManageApplicationAssignment;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class ApplicationAssignmentController extends Controller
{
    public function index(Request $request, ManageApplicationAssignment $assignments): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);

        return ApiResponse::success(['items' => $assignments->assignees(RecruitingWorkspaceAccess::employerId($request))])
            ->header('Cache-Control', 'private, no-store');
    }

    public function assignRecruiter(Request $request, int $jobApplication, ManageApplicationAssignment $assignments): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $validated = $request->validate(['recruiterId' => ['present', 'nullable', 'integer', 'min:1']]);
        $recruiterId = $validated['recruiterId'] === null ? null : (int) $validated['recruiterId'];

        try {
            $assignments->assign($jobApplication, RecruitingWorkspaceAccess::employerId($request), (int) $request->user()->id, $recruiterId);
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422, ['recruiterId' => [$exception->getMessage()]]);
        }

        return ApiResponse::success(['recruiterId' => $recruiterId]);
    }
}
