<?php

use App\Infrastructure\Auth\TwoFactorAuthentication;
use App\Models\TwoFactorCredential;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['auth.require_admin_two_factor' => true]);
    $this->withHeader('Origin', config('app.frontend_url', 'http://localhost:3000'));
});

function turnOnTwoFactor(User $user): void
{
    app(TwoFactorAuthentication::class)->prepare($user);
    TwoFactorCredential::query()->whereKey($user->id)->update(['confirmed_at' => now()]);
}

test('an admin has to set up two-factor sign-in before using the admin area', function (string $path) {
    $admin = User::factory()->create(['role' => 'admin']);
    $this->actingAs($admin)->getJson($path)->assertForbidden()
        ->assertJsonPath('message', 'Set up two-factor sign-in to use the admin area.');

    turnOnTwoFactor($admin);
    $this->getJson($path)->assertOk();
})->with([
    '/api/v1/admin/dashboard', '/api/v1/admin/users', '/api/v1/admin/audit-entries',
    '/api/v1/admin/operations', '/api/v1/admin/moderation-triage', '/api/v1/notifications',
]);

test('the admin can still reach what the setup needs', function () {
    $admin = User::factory()->create(['role' => 'admin']);

    $this->postJson('/api/v1/auth/login', ['email' => $admin->email, 'password' => 'password'])
        ->assertOk()->assertJsonPath('data.twoFactorSetupRequired', true);
    $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.twoFactorSetupRequired', true);
    $this->getJson('/api/v1/auth/two-factor')->assertOk();
    $this->postJson('/api/v1/auth/two-factor', ['currentPassword' => 'password'])->assertOk();

    turnOnTwoFactor(User::factory()->create(['role' => 'admin']));
    TwoFactorCredential::query()->whereKey($admin->id)->update(['confirmed_at' => now()]);
    $this->getJson('/api/v1/auth/me')->assertJsonPath('data.twoFactorSetupRequired', false);
    $this->postJson('/api/v1/auth/logout')->assertOk();
});

test('other roles and public pages are not affected', function () {
    foreach (['employer', 'jobseeker'] as $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))->getJson('/api/v1/auth/me')
            ->assertOk()->assertJsonPath('data.twoFactorSetupRequired', false);
        $this->getJson('/api/v1/notifications')->assertOk();
    }
    $this->actingAs(User::factory()->create(['role' => 'admin']))->getJson('/api/v1/job-listings')->assertOk();
});

test('every admin address needs the check', function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']));
    $open = collect(app('router')->getRoutes()->getRoutes())
        ->filter(fn ($route) => str_starts_with($route->uri(), 'api/v1/admin/'))
        ->reject(fn ($route) => in_array('auth:sanctum', $route->gatherMiddleware(), true));
    expect($open->map->uri()->all())->toBe([]);
});

test('it can be switched off for local work', function () {
    config(['auth.require_admin_two_factor' => false]);
    $this->actingAs(User::factory()->create(['role' => 'admin']))->getJson('/api/v1/admin/dashboard')->assertOk();
    $this->getJson('/api/v1/auth/me')->assertJsonPath('data.twoFactorSetupRequired', false);
});
