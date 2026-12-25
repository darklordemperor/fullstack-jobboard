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
use App\Infrastructure\Storage\CompanyLogoImages;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

final class CompanyProfileController extends Controller
{
    public function own(Request $request, CompanyProfileRepository $profiles): JsonResponse
    {
        abort_unless($request->user()?->role === UserRole::Employer->value, 403);
        $profile = $profiles->findOwned((int) $request->user()->getAuthIdentifier());

        return ApiResponse::success($profile === null ? null : $this->profileData($profile))
            ->header('Cache-Control', 'private, no-store');
    }

    public function save(SaveCompanyProfileRequest $request, CompanyProfileRepository $profiles, CompanyLogoImages $images): JsonResponse
    {
        $upload = $request->file('logo');
        $logo = $upload === null ? null : $images->shrink(new CompanyLogo($upload->getContent(), $upload->getMimeType()));
        if ($upload !== null && $logo === null) {
            throw ValidationException::withMessages(['logo' => 'This picture could not be read. Choose another PNG, JPEG or WebP file.']);
        }
        $profile = $profiles->save(new CompanyProfile(
            employerId: (int) $request->user()->getAuthIdentifier(),
            name: $request->validated('name'),
            description: $request->validated('description'),
            website: $request->validated('website'),
        ), $logo, $request->boolean('removeLogo'));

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

    /** Browsers ask again before each reuse, so the logo of a suspended employer disappears at once. */
    public function logo(Request $request, int $company, CompanyProfileRepository $profiles): Response
    {
        $profile = $profiles->findPublic($company);
        abort_if($profile?->logoPath === null, 404);

        // Every upload gets a new file name, so the name identifies the picture.
        $response = response('', 200, ['X-Content-Type-Options' => 'nosniff'])
            ->setCache(['public' => true, 'no_cache' => true, 'etag' => hash('xxh128', $profile->logoPath)]);
        if ($response->isNotModified($request)) {
            return $response;
        }
        $logo = $profiles->readLogo($profile);
        abort_if($logo === null, 404);

        return $response->setContent($logo->contents)->header('Content-Type', $logo->mimeType);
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
