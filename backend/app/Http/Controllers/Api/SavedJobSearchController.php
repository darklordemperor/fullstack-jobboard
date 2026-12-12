<?php

namespace App\Http\Controllers\Api;

use App\Application\JobListings\UseCases\ManageSavedJobSearches;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobListings\SavedJobSearchRequest;
use App\Http\Resources\SavedJobSearchResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class SavedJobSearchController extends Controller
{
    public function index(SavedJobSearchRequest $request, ManageSavedJobSearches $searches): JsonResponse
    {
        $items = $searches->list((int) $request->user()->getAuthIdentifier());

        return ApiResponse::success(['items' => SavedJobSearchResource::collection($items)->resolve($request)]);
    }

    public function store(SavedJobSearchRequest $request, ManageSavedJobSearches $searches): JsonResponse
    {
        $search = $searches->save(
            (int) $request->user()->getAuthIdentifier(),
            $request->validated('name'),
            $request->validated('filters'),
            $request->boolean('digestEnabled'),
        );

        return ApiResponse::success(SavedJobSearchResource::make($search), 'Search saved.', 201);
    }

    public function update(SavedJobSearchRequest $request, int $search, ManageSavedJobSearches $searches): JsonResponse
    {
        $updated = $searches->updateDigest($search, (int) $request->user()->getAuthIdentifier(), $request->boolean('digestEnabled'), $request->validated('delivery'))
            ?? throw new NotFoundHttpException('Saved search not found.');

        return ApiResponse::success(SavedJobSearchResource::make($updated), 'Digest preference saved.');
    }

    public function destroy(SavedJobSearchRequest $request, int $search, ManageSavedJobSearches $searches): JsonResponse
    {
        if (! $searches->remove($search, (int) $request->user()->getAuthIdentifier())) {
            throw new NotFoundHttpException('Saved search not found.');
        }

        return ApiResponse::success(message: 'Saved search removed.');
    }

    public function replace(SavedJobSearchRequest $request, int $search, ManageSavedJobSearches $searches): JsonResponse
    {
        $updated = $searches->replace($search, (int) $request->user()->getAuthIdentifier(), $request->validated('name'), $request->validated('filters'))
            ?? throw new NotFoundHttpException('Saved search not found.');

        return ApiResponse::success(SavedJobSearchResource::make($updated), 'Saved search updated.');
    }
}
