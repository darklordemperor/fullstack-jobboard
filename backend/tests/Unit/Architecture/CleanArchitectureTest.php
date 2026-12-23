<?php

function phpFilesIn(string $directory): array
{
    $files = [];
    $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($directory));

    foreach ($iterator as $file) {
        if ($file->isFile() && $file->getExtension() === 'php') {
            $files[] = $file->getPathname();
        }
    }

    return $files;
}

test('domain layer has no outward dependencies', function () {
    $forbiddenNamespaces = [
        'App\\Application\\',
        'App\\Http\\',
        'App\\Infrastructure\\',
        'App\\Models\\',
        'Illuminate\\',
        'Laravel\\',
    ];

    foreach (phpFilesIn(dirname(__DIR__, 3).'/app/Domain') as $file) {
        $contents = file_get_contents($file);

        foreach ($forbiddenNamespaces as $namespace) {
            expect($contents)->not->toContain($namespace);
        }
    }
});

test('application layer depends only on application and domain code', function () {
    $forbiddenNamespaces = [
        'App\\Http\\',
        'App\\Infrastructure\\',
        'App\\Models\\',
        'Illuminate\\',
        'Laravel\\',
    ];

    foreach (phpFilesIn(dirname(__DIR__, 3).'/app/Application') as $file) {
        $contents = file_get_contents($file);

        foreach ($forbiddenNamespaces as $namespace) {
            expect($contents)->not->toContain($namespace);
        }
    }
});

test('modules import only the modules listed here', function () {
    // Each module may use only modules above it, which also rules out cycles.
    $allowedImports = [
        'Auth' => [],
        'JobListings' => [],
        'JobApplications' => ['Auth', 'JobListings'],
        'Interviews' => ['JobApplications'],
        'Admin' => ['Auth', 'JobListings'],
    ];
    $known = [];
    foreach ($allowedImports as $module => $allowed) {
        expect(array_diff($allowed, $known))->toBe([], "{$module} must be listed after the modules it uses.");
        $known[] = $module;
    }

    $violations = [];
    foreach (['Domain', 'Application'] as $layer) {
        $root = dirname(__DIR__, 3)."/app/{$layer}";
        foreach (glob("{$root}/*", GLOB_ONLYDIR) as $directory) {
            $module = basename($directory);
            expect($allowedImports)->toHaveKey($module);
            foreach (phpFilesIn($directory) as $file) {
                preg_match_all('/App\\\\(?:Domain|Application)\\\\(\w+)\\\\/', file_get_contents($file), $imports);
                foreach (array_diff(array_unique($imports[1]), [$module, ...$allowedImports[$module]]) as $import) {
                    $violations[] = "{$layer}/{$module}/".basename($file)." imports {$import}";
                }
            }
        }
    }

    expect($violations)->toBe([]);
});

test('the HTTP layer leaves queries and transactions to persistence classes', function () {
    foreach (phpFilesIn(dirname(__DIR__, 3).'/app/Http') as $file) {
        expect(file_get_contents($file))
            ->not->toContain('Illuminate\\Support\\Facades\\DB', $file)
            ->not->toContain('Illuminate\\Database\\Query\\', $file);
    }
});
