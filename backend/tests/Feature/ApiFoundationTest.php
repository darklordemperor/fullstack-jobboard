<?php

test('protected api routes return the project json envelope when unauthenticated', function () {
    $this->getJson('/api/v1/auth/me')
        ->assertUnauthorized()
        ->assertJson([
            'success' => false,
            'data' => null,
            'message' => 'Unauthenticated.',
            'errors' => null,
        ]);
});

test('protected api routes do not redirect non json clients to a missing login route', function () {
    $this->get('/api/v1/admin/dashboard')
        ->assertUnauthorized()
        ->assertJson([
            'success' => false,
            'data' => null,
            'message' => 'Unauthenticated.',
            'errors' => null,
        ]);
});

test('cors allows the next frontend origin with credentials', function () {
    $this->withHeaders([
        'Origin' => 'http://localhost:3000',
        'Access-Control-Request-Method' => 'GET',
        'Access-Control-Request-Headers' => 'Content-Type, X-CSRF-TOKEN, X-XSRF-TOKEN, Accept',
    ])->options('/api/v1/auth/me')
        ->assertNoContent()
        ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000')
        ->assertHeader('Access-Control-Allow-Credentials', 'true');
});

test('every response carries the security headers, including errors', function (string $path, int $status) {
    $this->get($path)
        ->assertStatus($status)
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
})->with([
    'health check' => ['/up', 200],
    'signed out' => ['/api/v1/auth/me', 401],
    'unknown address' => ['/api/v1/nothing-here', 404],
]);
