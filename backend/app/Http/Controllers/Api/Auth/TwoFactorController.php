<?php

namespace App\Http\Controllers\Api\Auth;

use App\Application\Auth\Exceptions\TwoFactorCodeRejected;
use App\Http\Controllers\Controller;
use App\Infrastructure\Auth\TwoFactorAuthentication;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class TwoFactorController extends Controller
{
    public function __construct(private readonly TwoFactorAuthentication $twoFactor) {}

    public function show(Request $request): JsonResponse
    {
        $user = $this->user($request);

        return $this->respond([
            'enabled' => $this->twoFactor->isEnabled($user->id),
            'recoveryCodesLeft' => $this->twoFactor->recoveryCodesLeft($user->id),
        ]);
    }

    public function prepare(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $request->validate(['currentPassword' => ['required', 'string', 'current_password:web']]);

        return $this->respond($this->twoFactor->prepare($user)
            ?? throw ValidationException::withMessages(['currentPassword' => ['Two-factor sign-in is already on.']]));
    }

    public function confirm(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $data = $request->validate(['code' => ['required', 'string', 'max:20']]);

        return $this->respond(['recoveryCodes' => $this->twoFactor->confirm($user->id, $data['code']) ?? throw $this->rejected()]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $data = $request->validate([
            'currentPassword' => ['required', 'string', 'current_password:web'],
            'code' => ['required', 'string', 'max:20'],
        ]);
        if (! $this->twoFactor->verify($user->id, $data['code'])) {
            throw $this->rejected();
        }
        $this->twoFactor->disable($user->id);

        return $this->respond(null);
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && in_array($user->role, ['admin', 'employer'], true), 403);

        return $user;
    }

    private function rejected(): ValidationException
    {
        return ValidationException::withMessages(['code' => [TwoFactorCodeRejected::invalid()->getMessage()]]);
    }

    private function respond(mixed $data): JsonResponse
    {
        return ApiResponse::success($data)->header('Cache-Control', 'private, no-store');
    }
}
