<?php

use App\Infrastructure\Persistence\Eloquent\InvitationStatistics;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Sleep;

it('combines partial totals and reuses only valid ranges within a workspace', function () {
    DB::statement('create temporary table sample_invites (id integer, status text, application integer, expires_at text, invited_at text, application_deadline text)');
    $source = DB::table('sample_invites as m')->selectRaw('m.*,m.id as member');
    $sample = ['status' => 'pending', 'application' => null, 'expires_at' => now()->addDay(), 'invited_at' => now()->subDays(14)->addMinute(), 'application_deadline' => now()->addDay()->toDateString()];
    DB::table('sample_invites')->insert([['id' => 9999] + $sample, ['id' => 10000, 'application' => 8] + $sample]);
    $stats = new InvitationStatistics;
    $versions = ['generation', 'one', 'two'];
    $read = fn (int $owner, array $keys) => $stats->versioned($source, $owner, $keys)->keyBy('status');
    $groups = $read(1, $versions);
    expect($groups['pending']->total)->toBe(2)->and($groups['pending']->applied)->toBe(1);
    DB::table('sample_invites')->where('id', 10000)->update(['status' => 'accepted']);
    expect($read(1, $versions)['pending']->total)->toBe(2)
        ->and($read(2, $versions)['pending']->total)->toBe(1)
        ->and($read(1, [])['accepted']->total)->toBe(1)
        ->and($read(1, ['generation'])['accepted']->total)->toBe(1);
    $versions[2] = 'changed';
    expect($read(1, $versions)['accepted']->applied)->toBe(1);
    DB::table('sample_invites')->where('id', 9999)->update(['status' => 'expired']);
    $this->travel(61)->seconds();
    expect($read(1, $versions)['expired']->total)->toBe(1);
    DB::table('sample_invites')->delete();
    $versions[0] = 'reset';
    expect($read(1, $versions))->toBeEmpty();
});

it('falls back to live aggregates when the cache fails', function () {
    $source = DB::query()->selectRaw("1 as member, 'accepted' as status, NULL as application, '2030-01-01' as expires_at, NULL as invited_at, NULL as application_deadline");
    Cache::shouldReceive('many')->once()->andThrow(new RuntimeException('offline'));
    $groups = (new InvitationStatistics)->versioned($source, 1, ['generation', 'one']);
    expect($groups->first()->total)->toBe(1);
});

function largeInvitationSample(): array
{
    DB::statement('create temporary table large_invites (id integer, status text, application integer, expires_at text, invited_at text, application_deadline text)');
    foreach (range(1, 25) as $part) {
        DB::table('large_invites')->insert(['id' => ($part - 1) * 10000 + 5, 'status' => $part % 5 === 0 ? 'accepted' : 'pending', 'expires_at' => now()->addDays(30), 'invited_at' => now()]);
    }

    return [DB::table('large_invites as m')->selectRaw('m.*,m.id as member'), ['generation', ...array_fill(0, 25, 'one')]];
}

function totalsQueries(Closure $read): array
{
    DB::flushQueryLog();
    DB::enableQueryLog();
    $groups = $read()->keyBy('status');
    DB::disableQueryLog();

    return [$groups->map->total->all(), count(DB::getQueryLog())];
}

it('rebuilds a large workspace in saved batches and later refreshes only the changed range', function () {
    [$source, $versions] = largeInvitationSample();
    $stats = new InvitationStatistics;

    expect(totalsQueries(fn () => $stats->versioned($source, 1, $versions)))->toEqual([['pending' => 20, 'accepted' => 5], 3])
        ->and(totalsQueries(fn () => $stats->versioned($source, 1, $versions))[1])->toBe(0);

    $this->travel(30)->minutes();
    DB::table('large_invites')->where('id', 5)->update(['status' => 'declined']);
    $versions[1] = 'changed';
    expect(totalsQueries(fn () => $stats->versioned($source, 1, $versions)))->toEqual([['pending' => 19, 'declined' => 1, 'accepted' => 5], 1]);

    $this->travel(31)->minutes();
    expect(totalsQueries(fn () => $stats->versioned($source, 1, $versions))[1])->toBeGreaterThan(0);
});

it('keeps the batches that finished before a rebuild failed', function () {
    [$source, $versions] = largeInvitationSample();
    $stats = new InvitationStatistics;
    $queries = 0;
    DB::listen(function () use (&$queries): void {
        if (++$queries === 2) {
            throw new RuntimeException('interrupted');
        }
    });

    expect(fn () => $stats->versioned($source, 1, $versions))->toThrow(RuntimeException::class)
        ->and(totalsQueries(fn () => $stats->versioned($source, 1, $versions)))->toEqual([['pending' => 20, 'accepted' => 5], 2]);
});

it('waits for another request to rebuild a large workspace and reuses its totals', function () {
    [$source, $versions] = largeInvitationSample();
    $lock = Cache::lock('invite:rebuild:1', 120);
    $lock->get();
    Sleep::fake(syncWithCarbon: true);
    $waits = 0;
    Sleep::whenFakingSleep(function () use (&$waits, $lock, $source, $versions): void {
        if ($waits++ === 0) {
            $lock->release();
            (new InvitationStatistics)->versioned($source, 1, $versions);
        }
    });

    expect(totalsQueries(fn () => (new InvitationStatistics)->versioned($source, 1, $versions)))->toEqual([['pending' => 20, 'accepted' => 5], 3])
        ->and($waits)->toBe(1);
});

it('stops waiting for a stuck rebuild and reads the totals itself', function () {
    [$source, $versions] = largeInvitationSample();
    Cache::lock('invite:rebuild:1', 120)->get();
    Sleep::fake(syncWithCarbon: true);

    expect(totalsQueries(fn () => (new InvitationStatistics)->versioned($source, 1, $versions)))->toEqual([['pending' => 20, 'accepted' => 5], 3])
        ->and(Cache::lock('invite:rebuild:1', 120)->get())->toBeFalse();
});

it('skips warming when cached invitation totals are turned off', function () {
    $this->artisan('invitations:warm-totals')->expectsOutput('Refreshed invitation totals for 0 large workspaces.')->assertSuccessful();
});
