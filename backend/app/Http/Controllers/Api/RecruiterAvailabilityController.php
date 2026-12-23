<?php

namespace App\Http\Controllers\Api;

use App\Infrastructure\Persistence\Eloquent\RecruiterAvailability;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

final class RecruiterAvailabilityController
{
    public function show(Request $request, RecruiterAvailability $availability): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);

        return ApiResponse::success($availability->rules((int) $request->user()->id));
    }

    public function update(Request $request, RecruiterAvailability $availability): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $rules = $request->validate([
            'timezone' => ['required', 'timezone'],
            'weekdays' => ['required', 'array', 'list', 'max:7'],
            'weekdays.*' => ['required', 'integer', 'between:1,7', 'distinct'],
            'opensAt' => ['required', 'date_format:H:i'],
            'closesAt' => ['required', 'date_format:H:i'],
            'daysOff' => ['present', 'array', 'list', 'max:100'],
            'daysOff.*' => ['required', 'date_format:Y-m-d', 'distinct'],
            'bufferMinutes' => ['required', 'integer', 'between:0,120'],
        ]);
        if ($rules['opensAt'] >= $rules['closesAt']) {
            throw ValidationException::withMessages(['closesAt' => 'Closing time must be after opening time.']);
        }
        $rules['weekdays'] = array_map('intval', $rules['weekdays']);
        $rules['bufferMinutes'] = (int) $rules['bufferMinutes'];
        $availability->save((int) $request->user()->id, $rules);

        return ApiResponse::success($rules);
    }
}
