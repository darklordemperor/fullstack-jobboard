<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Infrastructure\Persistence\Eloquent\CandidatePlans;
use App\Infrastructure\Persistence\Eloquent\OfferExtensions;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class CandidatePlanningController
{
    public function offers(ManageSavedJobListingsRequest $request, CandidatePlans $plans): JsonResponse
    {
        return ApiResponse::success(['items' => $plans->pendingOffers($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function goals(ManageSavedJobListingsRequest $request, CandidatePlans $plans): JsonResponse
    {
        $id = $request->user()->id;
        if ($request->isMethod('put')) {
            $plans->saveGoal($id, $request->validate(['target' => 'required|integer|min:1|max:500', 'notify' => 'required|boolean']));
        }

        return ApiResponse::success($plans->goal($id))->header('Cache-Control', 'private, no-store');
    }

    public function extension(Request $request, string $offer, OfferExtensions $extensions): JsonResponse
    {
        $user = $request->user();
        $candidate = $user->role === 'jobseeker';
        abort_unless($candidate || $user->role === 'employer', 403);
        try {
            $extension = match (true) {
                ! $request->isMethod('post') => $extensions->show($user->id, $candidate, $offer),
                $candidate => $extensions->request($user->id, $offer, (int) $request->validate(['days' => 'required|integer|between:1,14'])['days']),
                default => $extensions->decide($user->id, $offer, $request->validate(['decision' => 'required|in:approved,rejected'])['decision']),
            };
        } catch (DomainException) {
            abort(409);
        }
        abort_if($extension === null, 404);

        return ApiResponse::success($extension)->header('Cache-Control', 'private, no-store');
    }
}
