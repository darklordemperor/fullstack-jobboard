<?php

namespace App\Http\Controllers\Api\Auth;

use App\Application\Auth\Contracts\AuthSession;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Auth\ForgotPasswordRequest;
use App\Http\Requests\Api\Auth\ResetPasswordRequest;
use App\Infrastructure\Auth\LaravelEmailVerification;
use App\Infrastructure\Auth\LaravelPasswordRecovery;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountSecurityController extends Controller
{
    public function send(ForgotPasswordRequest $request, LaravelPasswordRecovery $recovery): JsonResponse
    {
        $recovery->send($request->validated('email'));

        return ApiResponse::success(null, 'If the account can be recovered, you will receive a reset link.');
    }

    public function reset(ResetPasswordRequest $request, LaravelPasswordRecovery $recovery, AuthSession $session): JsonResponse
    {
        $account = $recovery->reset($request->validated());

        if ($account === null) {
            return ApiResponse::error('This password reset link is invalid or has expired.', 422);
        }

        if ($session->currentUserId() === (int) $account->getKey()) {
            $session->logout();
        }

        return ApiResponse::success(null, 'Password changed. Sign in with your new password.');
    }

    public function resend(Request $request, LaravelEmailVerification $verification): JsonResponse
    {
        $verification->send((int) $request->user()->getKey());

        return ApiResponse::success(null, 'If your email is pending, a verification link will be sent.');
    }

    public function verify(int $id, string $hash, LaravelEmailVerification $verification): JsonResponse
    {
        if (! $verification->verify($id, $hash)) {
            return ApiResponse::error('This verification link is invalid or has expired.', 403);
        }

        return ApiResponse::success(null, 'Email address verified.');
    }
}
