<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

final class PlanningPreferencesController
{
    public function handle(ManageSavedJobListingsRequest $request): JsonResponse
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
            $fields = [$key => json_encode($value, JSON_THROW_ON_ERROR), 'version' => $version + 1];
            $query = DB::table('planning_preferences');
            $changed = $version === 0 ? $query->insertOrIgnore(['user_id' => $user] + $fields) : $query->where(['user_id' => $user, 'version' => $version])->update($fields);
            abort_unless($changed === 1, 409);

            return ApiResponse::success(['version' => $version + 1]);
        }

        return ApiResponse::success(self::settings($user))->header('Cache-Control', 'private, no-store');
    }

    public static function settings(int $user): array
    {
        $row = DB::table('planning_preferences')->where('user_id', $user)->first();

        return ['version' => $row?->version ?? 0, 'calendar' => json_decode($row?->calendar ?? 'null', true), 'weights' => json_decode($row?->weights ?? 'null', true)];
    }
}
