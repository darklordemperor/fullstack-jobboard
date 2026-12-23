<?php

use App\Models\User;

require __DIR__.'/BenchmarkBoot.php';
$owner = User::whereEmail('large@example.test')->firstOrFail();
$owner->tokens()->where('name', 'isolated-k6')->delete();
if (($argv[1] ?? '') === 'issue') {
    echo $owner->createToken('isolated-k6', ['*'], now()->addMinutes(5))->plainTextToken;
}
