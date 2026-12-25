<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Infrastructure\Auth\UserSessions;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SessionController extends Controller
{
    public function __construct(private readonly UserSessions $sessions) {}

    public function index(Request $request): JsonResponse
    {
        return ApiResponse::success(['items' => $this->sessions->list((int) $request->user()->id, $this->current($request))])
            ->header('Cache-Control', 'private, no-store');
    }

    public function destroy(Request $request, string $session): JsonResponse
    {
        abort_unless($this->sessions->end((int) $request->user()->id, $session, $this->current($request)), 404);

        return ApiResponse::success(null, 'Signed out of that device.');
    }

    public function destroyOthers(Request $request): JsonResponse
    {
        $ended = $this->sessions->endOthers((int) $request->user()->id, $this->current($request));

        return ApiResponse::success(['ended' => $ended], 'Signed out everywhere else.');
    }

    private function current(Request $request): string
    {
        return $request->hasSession() ? $request->session()->getId() : '';
    }
}
