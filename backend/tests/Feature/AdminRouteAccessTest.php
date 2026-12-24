<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Route as RegisteredRoute;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

/** @return list<array{string, string}> */
function adminRoutes(): array
{
    return collect(Route::getRoutes()->getRoutes())
        ->filter(fn (RegisteredRoute $route): bool => str_starts_with($route->uri(), 'api/v1/admin/'))
        ->map(fn (RegisteredRoute $route): array => [
            $route->methods()[0],
            '/'.strtr($route->uri(), collect($route->parameterNames())->mapWithKeys(fn (string $name): array => [
                '{'.$name.'}' => ['scan' => '00000000-0000-4000-8000-000000000000', 'kind' => 'report'][$name] ?? '1',
            ])->all()),
        ])->values()->all();
}

it('refuses every admin route to other roles and to guests', function (?string $role): void {
    $routes = adminRoutes();
    expect($routes)->not->toBeEmpty();

    if ($role !== null) {
        $this->actingAs(User::factory()->create(['role' => $role]));
    }

    $allowed = [];
    foreach ($routes as [$method, $uri]) {
        $status = $this->json($method, $uri)->getStatusCode();
        if ($status !== ($role === null ? 401 : 403)) {
            $allowed[] = "{$method} {$uri} returned {$status}";
        }
    }

    expect($allowed)->toBe([]);
})->with(['guest' => [null], 'jobseeker' => ['jobseeker'], 'employer' => ['employer']]);
