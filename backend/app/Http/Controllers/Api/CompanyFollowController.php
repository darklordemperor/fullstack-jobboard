<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobListings\Repositories\CompanyFollowRepository;
use App\Domain\JobListings\Repositories\CompanyProfileRepository;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

final class CompanyFollowController extends Controller
{
    public function __construct(private readonly CompanyFollowRepository $follows) {}

    public function index(ManageSavedJobListingsRequest $request): JsonResponse
    {
        return $this->companies((int) $request->user()->getAuthIdentifier());
    }

    public function store(ManageSavedJobListingsRequest $request, int $company, CompanyProfileRepository $profiles): JsonResponse
    {
        abort_if($profiles->findPublic($company) === null, 404);
        $user = (int) $request->user()->getAuthIdentifier();
        $this->follows->follow($user, $company);

        return $this->companies($user);
    }

    public function destroy(ManageSavedJobListingsRequest $request, int $company): JsonResponse
    {
        $user = (int) $request->user()->getAuthIdentifier();
        $this->follows->unfollow($user, $company);

        return $this->companies($user);
    }

    private function companies(int $user): JsonResponse
    {
        return ApiResponse::success(['companies' => $this->follows->companies($user)])->header('Cache-Control', 'private, no-store');
    }
}
