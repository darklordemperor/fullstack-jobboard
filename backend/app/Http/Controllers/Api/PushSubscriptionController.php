<?php

namespace App\Http\Controllers\Api;

use App\Infrastructure\Notifications\PushReminders;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class PushSubscriptionController
{
    public function show(PushReminders $reminders): JsonResponse
    {
        return ApiResponse::success(['publicKey' => $reminders->publicKey()]);
    }

    public function store(Request $request, PushReminders $reminders): JsonResponse
    {
        abort_if($reminders->publicKey() === null, 404);
        $reminders->subscribe((int) $request->user()->id, $this->endpoint($request));

        return ApiResponse::success(null, 'Notifications are on for this device.');
    }

    public function destroy(Request $request, PushReminders $reminders): JsonResponse
    {
        $reminders->unsubscribe((int) $request->user()->id, $this->endpoint($request));

        return ApiResponse::success(null, 'Notifications are off for this device.');
    }

    private function endpoint(Request $request): string
    {
        return $request->validate(['endpoint' => ['required', 'string', 'max:2048', static function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value) || ! PushReminders::accepts($value)) {
                $fail('This browser does not use a supported push service.');
            }
        }]])['endpoint'];
    }
}
