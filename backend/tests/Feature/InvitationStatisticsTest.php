<?php

use App\Infrastructure\Persistence\Eloquent\InvitationStatistics;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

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
