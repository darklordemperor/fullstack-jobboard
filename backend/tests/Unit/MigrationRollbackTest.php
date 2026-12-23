<?php

use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

pest()->extend(TestCase::class);

test('every migration can be rolled back and applied again', function () {
    $this->artisan('migrate')->assertSuccessful();
    $tables = Schema::getTableListing();

    $this->artisan('migrate:reset')->assertSuccessful();
    expect(array_values(array_filter(Schema::getTableListing(schemaQualified: false), fn (string $table): bool => ! str_starts_with($table, 'sqlite_'))))->toBe(['migrations']);

    $this->artisan('migrate')->assertSuccessful();
    expect(Schema::getTableListing())->toEqualCanonicalizing($tables);
});
