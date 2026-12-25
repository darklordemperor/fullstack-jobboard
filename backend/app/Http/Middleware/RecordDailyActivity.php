<?php

namespace App\Http\Middleware;

use App\Infrastructure\Persistence\Eloquent\ActivityCounters;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Notes once a day that an account was used, after the response was sent. */
class RecordDailyActivity
{
    public function __construct(private readonly ActivityCounters $counters) {}

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(Request $request, Response $response): void
    {
        $user = $request->user();
        if ($user instanceof User) {
            rescue(fn () => $this->counters->accountUsed($user));
        }
    }
}
