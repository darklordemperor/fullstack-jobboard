<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Symfony\Component\HttpFoundation\Response;

/** Recognises people who already have a session, without starting one for everybody else. */
final class ResumeExistingSession
{
    public function __construct(private readonly EnsureFrontendRequestsAreStateful $stateful) {}

    public function handle(Request $request, Closure $next): Response
    {
        return $request->hasCookie(config('session.cookie')) ? $this->stateful->handle($request, $next) : $next($request);
    }
}
