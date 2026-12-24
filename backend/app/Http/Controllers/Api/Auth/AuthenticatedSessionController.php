<?php

namespace App\Http\Controllers\Api\Auth;

use App\Application\Auth\DTOs\LoginData;
use App\Application\Auth\DTOs\UpdateAccountProfileData;
use App\Application\Auth\Exceptions\AccountSuspended;
use App\Application\Auth\Exceptions\EmailAlreadyRegistered;
use App\Application\Auth\Exceptions\InvalidCredentials;
use App\Application\Auth\Exceptions\TwoFactorCodeRejected;
use App\Application\Auth\UseCases\GetCurrentUser;
use App\Application\Auth\UseCases\LoginUser;
use App\Application\Auth\UseCases\LogoutUser;
use App\Application\Auth\UseCases\UpdateAccountProfile;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Auth\LoginRequest;
use App\Http\Requests\Api\Auth\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Infrastructure\Auth\LaravelEmailVerification;
use App\Infrastructure\Auth\UserSessions;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthenticatedSessionController extends Controller
{
    public function store(LoginRequest $request, LoginUser $loginUser): JsonResponse
    {
        try {
            $user = $loginUser->execute(new LoginData(
                email: $request->validated('email'),
                password: $request->validated('password'),
                twoFactorCode: $request->validated('twoFactorCode'),
            ));
        } catch (InvalidCredentials $exception) {
            throw ValidationException::withMessages([
                'email' => [$exception->getMessage()],
            ]);
        } catch (TwoFactorCodeRejected $exception) {
            throw ValidationException::withMessages([
                'twoFactorCode' => [$exception->getMessage()],
            ]);
        } catch (AccountSuspended $exception) {
            return ApiResponse::error($exception->getMessage(), 403);
        }

        return ApiResponse::success(
            UserResource::make($user),
            'Signed in successfully.'
        );
    }

    public function show(GetCurrentUser $getCurrentUser): JsonResponse
    {
        return ApiResponse::success(
            UserResource::make($getCurrentUser->execute()),
            'Authenticated user retrieved.'
        );
    }

    public function updateLanguage(Request $request): JsonResponse
    {
        $data = $request->validate(['locale' => ['required', Rule::in(['en', 'th'])]]);
        $request->user()->forceFill($data)->save();

        return ApiResponse::success($data)->header('Cache-Control', 'private, no-store');
    }

    public function update(UpdateProfileRequest $request, UpdateAccountProfile $updateAccountProfile, LaravelEmailVerification $verification, UserSessions $sessions): JsonResponse
    {
        $previousEmail = $request->user()->email;

        try {
            $user = $updateAccountProfile->execute(new UpdateAccountProfileData(
                userId: (int) $request->user()?->getKey(),
                name: $request->validated('name'),
                email: $request->validated('email'),
                currentPassword: $request->validated('currentPassword'),
                newPassword: $request->validated('newPassword'),
            ));
        } catch (EmailAlreadyRegistered $exception) {
            throw ValidationException::withMessages([
                'email' => [$exception->getMessage()],
            ]);
        } catch (InvalidCredentials) {
            throw ValidationException::withMessages([
                'currentPassword' => ['The current password is incorrect.'],
            ]);
        }

        if ($request->filled('newPassword') && $request->hasSession()) {
            $sessions->endOthers($user->id, $request->session()->getId());
        }

        if ($previousEmail !== $user->email->value) {
            rescue(fn () => $verification->send($user->id));
        }

        return ApiResponse::success(
            UserResource::make($user),
            'Account profile updated.'
        );
    }

    public function destroy(LogoutUser $logoutUser): JsonResponse
    {
        $logoutUser->execute();

        return ApiResponse::success(null, 'Signed out successfully.');
    }
}
