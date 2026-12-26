<?php

namespace App\Http\Controllers\Api;

use App\Application\JobListings\DTOs\SearchJobListingsData;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Application\JobListings\UseCases\GetPublishedJobListing;
use App\Application\JobListings\UseCases\ListSimilarJobListings;
use App\Application\JobListings\UseCases\SearchJobListings;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Repositories\CompanyProfileRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobListings\SearchJobListingsRequest;
use App\Http\Resources\JobListingResource;
use App\Http\Resources\JobListingSummaryResource;
use App\Support\ApiResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class JobListingController extends Controller
{
    public function sitemap(JobListingRepository $listings): JsonResponse
    {
        return ApiResponse::success($listings->publishedIds(49_998));
    }

    public function index(SearchJobListingsRequest $request, SearchJobListings $searchJobListings): JsonResponse
    {
        $employmentTypes = array_map(
            fn (string $type): EmploymentType => EmploymentType::from($type),
            $request->validated('employmentTypes', []),
        );

        $savedByUserId = null;
        if ($request->boolean('savedOnly')) {
            $user = $request->user() ?? $request->user('sanctum');
            if ($user === null) {
                throw new AuthenticationException('Unauthenticated.');
            }
            if ($user->role !== 'jobseeker') {
                throw new AccessDeniedHttpException('Only jobseekers can filter by saved jobs.');
            }
            $savedByUserId = (int) $user->getAuthIdentifier();
        }

        $result = $searchJobListings->execute(new SearchJobListingsData(
            keyword: $request->validated('keyword'),
            location: $request->validated('location'),
            employmentTypes: $employmentTypes,
            salaryCap: $request->filled('salaryCap') ? $request->integer('salaryCap') : null,
            salaryFloor: $request->filled('salaryFloor') ? $request->integer('salaryFloor') : null,
            category: $request->validated('category'),
            sort: $request->validated('sort') ?? 'newest',
            page: $request->integer('page', 1),
            perPage: $request->integer('perPage', 12),
            savedByUserId: $savedByUserId,
            postedWithinDays: $request->filled('postedWithinDays') ? $request->integer('postedWithinDays') : null,
            workMode: $request->validated('workMode'),
            closingWithinDays: $request->filled('closingWithinDays') ? $request->integer('closingWithinDays') : null,
        ));

        return ApiResponse::success([
            'items' => JobListingSummaryResource::collection($result->page->items)->resolve($request),
            'pagination' => [
                'currentPage' => $result->page->currentPage,
                'perPage' => $result->page->perPage,
                'lastPage' => $result->page->lastPage,
                'total' => $result->page->total,
            ],
            'correctedKeyword' => $result->correctedKeyword,
            'facets' => [
                'locations' => $result->facets->locations,
                'employmentTypes' => array_map(fn (EmploymentType $type): string => $type->value, $result->facets->employmentTypes),
                'categories' => $result->facets->categories,
            ],
        ]);
    }

    public function similar(Request $request, int $jobListing, ListSimilarJobListings $similar): JsonResponse
    {
        try {
            $listings = $similar->execute($jobListing);
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        }

        return ApiResponse::success(['items' => JobListingSummaryResource::collection($listings)->resolve($request)]);
    }

    public function show(Request $request, int $jobListing, GetPublishedJobListing $getPublishedJobListing, CompanyProfileRepository $companies): JsonResponse
    {
        try {
            $listing = $getPublishedJobListing->execute($jobListing);
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        }

        $data = JobListingResource::make($listing)->resolve($request);
        $company = $companies->findPublic($listing->employerId);
        if ($company !== null) {
            $data['company'] = ['id' => $company->employerId, 'name' => $company->name];
        }

        return ApiResponse::success($data);
    }
}
