<?php

use App\Models\User;
use App\Infrastructure\Notifications\IdempotentApplicationMailChannel;
use App\Notifications\ApplicationMessageReceived;
use App\Notifications\JobApplicationStatusChangedNotification;
use Illuminate\Support\Str;

test('notifications endpoints require authentication', function () {
    $this->getJson('/api/v1/notifications')->assertUnauthorized();
    $this->patchJson('/api/v1/notifications/non-existent-id/read')->assertUnauthorized();
    $this->postJson('/api/v1/notifications/read-all')->assertUnauthorized();
    $this->getJson('/api/v1/notifications/preferences')->assertUnauthorized();
    $this->putJson('/api/v1/notifications/preferences')->assertUnauthorized();
});

test('notification preferences are personal and filtered history keeps the global unread count', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    foreach ([$user, $other] as $recipient) {
        foreach (['job_offer', 'interview_scheduled'] as $type) {
            $recipient->notifications()->create([
                'id' => (string) Str::uuid(),
                'type' => JobApplicationStatusChangedNotification::class,
                'data' => ['type' => $type, 'title' => $type],
            ]);
        }
    }

    $preferences = '/api/v1/notifications/preferences';
    $this->actingAs($user)->getJson($preferences)->assertOk()->assertJsonPath('data.emailOffers', false);
    $this->putJson($preferences, ['emailOffers' => true])->assertJsonValidationErrors('emailInterviews');
    $this->putJson($preferences, ['emailOffers' => true, 'emailInterviews' => false])
        ->assertOk()->assertJsonPath('data.emailOffers', true);
    $this->getJson('/api/v1/notifications?type=job_offer&perPage=1')
        ->assertOk()->assertJsonPath('data.items.0.type', 'job_offer')
        ->assertJsonPath('data.pagination.total', 1)->assertJsonPath('data.unreadCount', 2);
    $this->actingAs($other)->getJson($preferences)->assertOk()->assertJsonPath('data.emailOffers', false);
});

test('message and application channels can be configured independently', function () {
    $user = User::factory()->create();
    $url = '/api/v1/notifications/preferences';
    $this->actingAs($user)->putJson($url, [
        'emailInterviews' => false,
        'emailOffers' => false,
        'emailApplicationMessages' => true,
        'inAppApplicationMessages' => false,
        'emailApplicationUpdates' => false,
        'inAppApplicationUpdates' => true,
        'timezone' => 'Asia/Calcutta',
    ])->assertOk()->assertJsonPath('data.emailApplicationMessages', true)
        ->assertJsonPath('data.inAppApplicationMessages', false)
        ->assertJsonPath('data.timezone', 'Asia/Calcutta');

    $user->refresh();
    $message = new ApplicationMessageReceived(42, 'Engineer', 'jobseeker');
    expect($message->prefersInApp($user))->toBeFalse()
        ->and($message->via($user))->toBe([IdempotentApplicationMailChannel::class]);
    $update = new JobApplicationStatusChangedNotification('Engineer', 'shortlisted');
    expect($update->via($user))->toBe(['database']);
});

test('authenticated user can list paginated notifications and unread count', function () {
    $user = User::factory()->create();

    $user->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => JobApplicationStatusChangedNotification::class,
        'data' => [
            'type' => 'job_application_status_changed',
            'title' => 'Application Status Updated',
            'message' => 'Your application for Senior Backend Engineer is now shortlisted.',
            'url' => '/jobseeker/applications',
        ],
        'read_at' => null,
    ]);

    $user->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => JobApplicationStatusChangedNotification::class,
        'data' => [
            'type' => 'job_application_status_changed',
            'title' => 'Application Status Updated',
            'message' => 'Your application for Frontend Engineer is now reviewing.',
            'url' => '/jobseeker/applications',
        ],
        'read_at' => now(),
    ]);

    $this->actingAs($user)
        ->getJson('/api/v1/notifications')
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.unreadCount', 1)
        ->assertJsonPath('data.pagination.total', 2)
        ->assertJsonCount(2, 'data.items');
});

test('user can mark single notification as read', function () {
    $user = User::factory()->create();
    $id = (string) Str::uuid();

    $user->notifications()->create([
        'id' => $id,
        'type' => JobApplicationStatusChangedNotification::class,
        'data' => [
            'type' => 'job_application_status_changed',
            'title' => 'Application Status Updated',
            'message' => 'Your application is now shortlisted.',
            'url' => '/jobseeker/applications',
        ],
        'read_at' => null,
    ]);

    $this->actingAs($user)
        ->patchJson("/api/v1/notifications/{$id}/read")
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.id', $id);

    expect($user->unreadNotifications()->count())->toBe(0);
});

test('user cannot mark another users notification as read', function () {
    $user = User::factory()->create();
    $otherUser = User::factory()->create();
    $id = (string) Str::uuid();

    $otherUser->notifications()->create([
        'id' => $id,
        'type' => JobApplicationStatusChangedNotification::class,
        'data' => [
            'type' => 'job_application_status_changed',
            'title' => 'Secret update',
            'message' => 'Secret message',
            'url' => '/jobseeker/applications',
        ],
        'read_at' => null,
    ]);

    $this->actingAs($user)
        ->patchJson("/api/v1/notifications/{$id}/read")
        ->assertNotFound();
});

test('user can mark all notifications as read', function () {
    $user = User::factory()->create();

    for ($i = 0; $i < 3; $i++) {
        $user->notifications()->create([
            'id' => (string) Str::uuid(),
            'type' => JobApplicationStatusChangedNotification::class,
            'data' => [
                'type' => 'job_application_status_changed',
                'title' => "Notification {$i}",
                'message' => "Message {$i}",
                'url' => '/jobseeker/applications',
            ],
            'read_at' => null,
        ]);
    }

    expect($user->unreadNotifications()->count())->toBe(3);

    $this->actingAs($user)
        ->postJson('/api/v1/notifications/read-all')
        ->assertOk()
        ->assertJsonPath('success', true);

    expect($user->unreadNotifications()->count())->toBe(0);
});
