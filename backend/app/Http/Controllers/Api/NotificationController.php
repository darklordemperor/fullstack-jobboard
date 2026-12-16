<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class NotificationController extends Controller
{
    private const CHANNEL_PREFERENCES = [
        'emailInterviews' => 'email_interviews',
        'emailDeadlines' => 'email_deadlines',
        'inAppDeadlines' => 'in_app_deadlines',
        'emailOffers' => 'email_offers',
        'emailApplicationUpdates' => 'email_application_updates',
        'emailApplicationMessages' => 'email_application_messages',
        'inAppInterviews' => 'in_app_interviews',
        'inAppOffers' => 'in_app_offers',
        'inAppApplicationUpdates' => 'in_app_application_updates',
        'inAppApplicationMessages' => 'in_app_application_messages',
    ];

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $perPage = min(50, max(1, $request->integer('perPage', 15)));
        $filters = $request->validate(['type' => ['sometimes', 'string', 'max:80', 'alpha_dash:ascii']]);

        $paginator = $user->notifications()
            ->when(isset($filters['type']), fn ($query) => DB::getDriverName() === 'pgsql' ? $query->whereRaw("data::jsonb->>'type' = ?", [$filters['type']]) : $query->where('data->type', $filters['type']))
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
                'quietStart' => ['sometimes', 'nullable', 'date_format:H:i', 'required_with:quietEnd'],
                'quietEnd' => ['sometimes', 'nullable', 'date_format:H:i', 'different:quietStart', 'required_with:quietStart'],
                'urgentOverride' => ['sometimes', 'boolean'],
                'timezone' => ['sometimes', 'nullable', 'string', 'max:64', 'timezone:all_with_bc'],
            ] + array_fill_keys(array_keys(self::CHANNEL_PREFERENCES), ['sometimes', 'boolean']));
            $updates = array_key_exists('timezone', $preferences) ? ['notification_timezone' => $preferences['timezone']] : [];
            if (array_key_exists('quietStart', $preferences) || array_key_exists('quietEnd', $preferences)) {
                $request->validate(['quietStart' => 'present|nullable|required_with:quietEnd', 'quietEnd' => 'present|nullable|required_with:quietStart']);
                $updates['quiet_start'] = $preferences['quietStart'];
                $updates['quiet_end'] = $preferences['quietEnd'];
            }
            if (isset($preferences['urgentOverride'])) {
                $updates['urgent_override'] = $preferences['urgentOverride'];
            }
            foreach (array_intersect_key($preferences, self::CHANNEL_PREFERENCES) as $name => $enabled) {
                $updates[self::CHANNEL_PREFERENCES[$name]] = (bool) $enabled;
            }
            $user->forceFill($updates)->save();
        }

        return ApiResponse::success(array_map(
            static fn (string $column): bool => (bool) $user->{$column},
            self::CHANNEL_PREFERENCES,
        ) + ['quietStart' => $user->quiet_start, 'quietEnd' => $user->quiet_end, 'urgentOverride' => (bool) $user->urgent_override, 'timezone' => $user->notification_timezone])->header('Cache-Control', 'private, no-store');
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

    public function deferred(Request $request): JsonResponse
    {
        $f = $request->validate(['outcome' => 'sometimes|in:pending,failed,processed,suppressed', 'page' => 'sometimes|integer|min:1|max:100000', 'channel' => 'sometimes|in:in_app,email', 'date' => 'sometimes|date_format:Y-m-d']);
        $query = DB::table('notification_deferrals')->where('user_id', $request->user()->id);
        foreach (['channel', 'outcome'] as $key) {
            if (isset($f[$key])) {
                $query->where($key, $f[$key]);
            }
        }
        if (isset($f['date'])) {
            $start = CarbonImmutable::parse($f['date'], 'Asia/Bangkok')->utc();
            $query->where('resume_at', '>=', $start)->where('resume_at', '<', $start->addDay());
        }
        $page = $query->latest('id')->paginate(20, ['id', 'notice', 'channel', 'resume_at', 'processed_at', 'outcome', 'failed_at']);

        return ApiResponse::success(['items' => $page->items(), 'page' => $page->currentPage(), 'lastPage' => $page->lastPage(), 'total' => $page->total()])->header('Cache-Control', 'private, no-store');
    }
}
