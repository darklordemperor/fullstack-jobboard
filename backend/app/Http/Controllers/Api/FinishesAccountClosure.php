<?php

namespace App\Http\Controllers\Api;

use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

trait FinishesAccountClosure
{
    /** @param callable(int, string): string $close */
    private function closeAccount(Request $request, callable $close): JsonResponse
    {
        $input = $request->validate(['password' => ['required', 'string', 'max:255'], 'confirmed' => ['required', 'accepted']]);
        $result = $close((int) $request->user()->id, $input['password']);
        if ($result === 'pending') {
            return ApiResponse::error('Resolve open applications and onboarding tasks before closing the account.', 409);
        }
        if ($result === 'password') {
            return ApiResponse::error('The current password is incorrect.', 422);
        }
        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return ApiResponse::success(null, 'Account closed.')->header('Cache-Control', 'private, no-store');
    }
}
