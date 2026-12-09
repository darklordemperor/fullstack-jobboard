<?php

namespace Tests\Integration;

use App\Models\User;
use App\Notifications\JobOfferNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Tests\TestCase;

pest()->extend(TestCase::class);

test('a Redis worker delivers mail and retrying a failed mail job keeps the existing notification', function (): void {
    expect(getenv('JOBBOARD_REDIS_MAIL_SMOKE'))->toBe('1')
        ->and(config('queue.default'))->toBe('redis')
        ->and(config('queue.failed.driver'))->toBe('database-uuids')
        ->and(config('mail.default'))->toBe('smtp');

    $marker = (string) Str::uuid();
    $queue = 'notification-smoke-'.$marker;
    $recipient = User::factory()->create(['role' => 'jobseeker', 'email_offers' => true]);
    $path = '/jobseeker/applications/42';
    $runWorker = static function (array $environment = []) use ($queue): void {
        (new Process(
            [PHP_BINARY, 'artisan', 'queue:work', 'redis', "--queue=$queue", '--stop-when-empty', '--tries=1', '--force', '--no-interaction'],
            base_path(),
            $environment,
            timeout: 30,
        ))->mustRun();
    };
    $mail = static fn (string $subject) => Http::timeout(5)->get('http://mailpit:8025/view/latest.txt', [
        'query' => "to:{$recipient->email} subject:\"{$subject}\"",
    ]);

    $firstSubject = 'Offer delivery '.$marker;
    $recipient->notify((new JobOfferNotification($firstSubject, 'Offer delivered.', $path))->onQueue($queue));
    expect(Queue::connection('redis')->size($queue))->toBe(2);
    $runWorker();
    expect($mail($firstSubject)->throw()->body())->toContain($path);
    expect($recipient->notifications()->count())->toBe(1);

    $retrySubject = 'Offer retry '.$marker;
    $recipient->notify((new JobOfferNotification($retrySubject, 'Offer delivered after retry.', $path))->onQueue($queue));
    expect(Queue::connection('redis')->size($queue))->toBe(2);
    $runWorker(['MAIL_HOST' => '127.0.0.1', 'MAIL_PORT' => '1']);

    $failed = DB::table('failed_jobs')->where('connection', 'redis')->where('queue', $queue)->sole();
    $persisted = $recipient->notifications()->where('data->title', $retrySubject)->sole();
    $persisted->markAsRead();
    expect($mail($retrySubject)->body())->not->toContain($path);

    $this->artisan('queue:retry', ['id' => [$failed->uuid]])->assertSuccessful();
    expect(Queue::connection('redis')->size($queue))->toBe(1);
    $runWorker();

    expect($mail($retrySubject)->throw()->body())->toContain($path)
        ->and(DB::table('failed_jobs')->where('uuid', $failed->uuid)->exists())->toBeFalse()
        ->and($recipient->notifications()->count())->toBe(2)
        ->and($persisted->refresh()->read())->toBeTrue();
});
