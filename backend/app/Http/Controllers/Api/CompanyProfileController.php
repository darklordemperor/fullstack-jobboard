<?php

namespace App\Http\Controllers\Api;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobListings\Entities\CompanyProfile;
use App\Domain\JobListings\Repositories\CompanyProfileRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\ValueObjects\CompanyLogo;
use App\Domain\JobListings\ValueObjects\JobListingSearchCriteria;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobListings\SaveCompanyProfileRequest;
use App\Http\Resources\JobListingSummaryResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class CompanyProfileController extends Controller
{
    public function own(Request $request, CompanyProfileRepository $profiles): JsonResponse
    {
        abort_unless($request->user()?->role === UserRole::Employer->value, 403);
        $profile = $profiles->findOwned((int) $request->user()->getAuthIdentifier());

        return ApiResponse::success($profile === null ? null : $this->profileData($profile))
            ->header('Cache-Control', 'private, no-store');
    }

    public function save(SaveCompanyProfileRequest $request, CompanyProfileRepository $profiles): JsonResponse
    {
        $logo = $request->file('logo');
        $profile = $profiles->save(new CompanyProfile(
            employerId: (int) $request->user()->getAuthIdentifier(),
            name: $request->validated('name'),
            description: $request->validated('description'),
            website: $request->validated('website'),
        ), $logo === null ? null : new CompanyLogo($logo->getContent(), $logo->getMimeType()), $request->boolean('removeLogo'));

        return ApiResponse::success($this->profileData($profile), 'Company profile published.')
            ->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, int $company, CompanyProfileRepository $profiles, JobListingRepository $listings): JsonResponse
    {
        $profile = $profiles->findPublic($company);
        abort_if($profile === null, 404);

        $jobs = $listings->searchPublished(new JobListingSearchCriteria(
            keyword: null,
            location: null,
            employmentTypes: [],
            salaryCap: null,
            category: null,
            sort: 'newest',
            page: min(100000, max(1, $request->integer('page', 1))),
            perPage: 12,
            employerId: $profile->employerId,
        ));

        return ApiResponse::success([
            'profile' => $this->profileData($profile),
            'jobs' => JobListingSummaryResource::collection($jobs->items)->resolve($request),
            'pagination' => [
                'currentPage' => $jobs->currentPage,
                'perPage' => $jobs->perPage,
                'lastPage' => $jobs->lastPage,
                'total' => $jobs->total,
            ],
        ]);
    }

    public function logo(int $company, CompanyProfileRepository $profiles): Response
    {
        $logo = $profiles->readPublicLogo($company);
        abort_if($logo === null, 404);

        return response($logo->contents, 200, [
            'Content-Type' => $logo->mimeType,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'no-store',
        ]);
    }

    private function profileData(CompanyProfile $profile): array
    {
        return [
            'id' => $profile->employerId,
            'name' => $profile->name,
            'description' => $profile->description,
            'website' => $profile->website,
            'logoUrl' => $profile->logoPath === null ? null : route('companies.logo', ['company' => $profile->employerId], absolute: false),
        ];
    }
}
