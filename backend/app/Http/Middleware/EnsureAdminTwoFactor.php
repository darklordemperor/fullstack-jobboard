<?php

namespace App\Http\Middleware;

use App\Infrastructure\Auth\TwoFactorAuthentication;
use App\Models\User;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Admins without two-factor sign-in can only reach their own account until they set it up. */
class EnsureAdminTwoFactor
{
    public function __construct(private readonly TwoFactorAuthentication $twoFactor) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user('sanctum');

        if ($user instanceof User
            && ! $request->is('api/v1/auth/*', 'api/v1/me')
            && in_array('auth:sanctum', $request->route()?->gatherMiddleware() ?? [], true)
            && $this->twoFactor->mustSetUp($user->id, $user->role)) {
            return ApiResponse::error('Set up two-factor sign-in to use the admin area.', 403);
        }

        return $next($request);
    }
}
