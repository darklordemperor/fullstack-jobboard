<?php

namespace App\Http\Controllers\Api;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobApplications\SaveCareerProfileRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class CareerProfileController extends Controller
{
    public function show(Request $request, CareerProfileRepository $profiles): JsonResponse
    {
        abort_unless($request->user()?->role === UserRole::Jobseeker->value, 403);

        return ApiResponse::success($profiles->find((int) $request->user()->getAuthIdentifier())?->toArray())
            ->header('Cache-Control', 'private, no-store');
    }

    public function update(SaveCareerProfileRequest $request, CareerProfileRepository $profiles): JsonResponse
    {
        $profile = CareerProfile::fromArray($request->validated());
        $profiles->save((int) $request->user()->getAuthIdentifier(), $profile);

        return ApiResponse::success($profile->toArray(), 'Career profile saved.')
            ->header('Cache-Control', 'private, no-store');
    }
}
