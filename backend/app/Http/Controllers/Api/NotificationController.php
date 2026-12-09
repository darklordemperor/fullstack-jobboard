<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $perPage = min(50, max(1, $request->integer('perPage', 15)));
        $filters = $request->validate(['type' => ['sometimes', 'string', 'max:80', 'alpha_dash:ascii']]);

        $paginator = $user->notifications()
            ->when(isset($filters['type']), fn ($query) => $query->where('data->type', $filters['type']))
            ->orderByDesc('id')
            ->paginate($perPage);

        return ApiResponse::success([
            'items' => NotificationResource::collection($paginator->items())->resolve($request),
            'unreadCount' => $user->unreadNotifications()->count(),
            'pagination' => [
                'currentPage' => $paginator->currentPage(),
                'perPage' => $paginator->perPage(),
                'lastPage' => $paginator->lastPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function preferences(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($request->isMethod('PUT')) {
            $preferences = $request->validate([
                'emailInterviews' => ['required', 'boolean'],
                'emailOffers' => ['required', 'boolean'],
            ]);
            $user->forceFill([
                'email_interviews' => $preferences['emailInterviews'],
                'email_offers' => $preferences['emailOffers'],
            ])->save();
        }

        return $this->preferencesResponse($user);
    }

    private function preferencesResponse(User $user): JsonResponse
    {
        return ApiResponse::success([
            'emailInterviews' => (bool) $user->email_interviews,
            'emailOffers' => (bool) $user->email_offers,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function markAsRead(Request $request, string $notification): JsonResponse
    {
        $user = $request->user();
        $item = $user->notifications()->where('id', $notification)->first();

        if ($item === null) {
            throw new NotFoundHttpException('Notification not found.');
        }

        $item->markAsRead();

        return ApiResponse::success(
            NotificationResource::make($item)->resolve($request),
            'Notification marked as read.'
        );
    }

    public function markAllAsRead(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return ApiResponse::success(null, 'All notifications marked as read.');
    }
}
