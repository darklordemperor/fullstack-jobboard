<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Infrastructure\Persistence\Eloquent\CandidatePlans;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

final class PlanningPreferencesController
{
    public function handle(ManageSavedJobListingsRequest $request, CandidatePlans $plans): JsonResponse
    {
        $user = $request->user()->id;
        if ($request->isMethod('put')) {
            $data = $request->validate([
                'version' => 'required|integer|min:0',
                'weights' => 'required_without:calendar|prohibits:calendar|array|list|size:4',
                'weights.*' => 'required|integer|between:0,5',
                'calendar' => 'required_without:weights|array:monthly,kinds',
                'calendar.monthly' => 'required_with:calendar|boolean',
                'calendar.kinds' => 'present_with:calendar|array|list|max:3',
                'calendar.kinds.*' => 'required|distinct|in:Interview,Application deadline,Response deadline',
            ]);
            $key = isset($data['weights']) ? 'weights' : 'calendar';
            $value = $key === 'weights' ? array_map('intval', $data['weights']) : ['monthly' => (bool) $data['calendar']['monthly'], 'kinds' => $data['calendar']['kinds']];
            $version = (int) $data['version'];
            abort_unless($plans->savePreference($user, $key, $value, $version), 409);

            return ApiResponse::success(['version' => $version + 1]);
        }

        return ApiResponse::success($plans->preferences($user))->header('Cache-Control', 'private, no-store');
    }
}
