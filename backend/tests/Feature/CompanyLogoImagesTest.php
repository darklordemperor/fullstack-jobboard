<?php

use App\Domain\JobListings\ValueObjects\CompanyLogo;
use App\Infrastructure\Storage\CompanyLogoImages;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

/** Left half red, right half transparent (or white in a JPEG). */
function logoPicture(int $width, int $height, string $type = 'png'): string
{
    $image = imagecreatetruecolor($width, $height);
    imagealphablending($image, false);
    imagesavealpha($image, true);
    imagefill($image, 0, 0, $type === 'jpeg' ? imagecolorallocate($image, 255, 255, 255) : imagecolorallocatealpha($image, 0, 0, 0, 127));
    imagefilledrectangle($image, 0, 0, intdiv($width, 2) - 1, $height, imagecolorallocate($image, 200, 0, 0));
    ob_start();
    match ($type) {
        'png' => imagepng($image),
        'jpeg' => imagejpeg($image, null, 95),
        'webp' => imagewebp($image, null, 90),
    };

    return (string) ob_get_clean();
}

/** Adds the note that phones use to say which side of a photo is up. */
function withOrientation(string $jpeg, int $orientation): string
{
    $exif = "Exif\0\0MM\0*".pack('N', 8).pack('n', 1).pack('nnNnn', 0x0112, 3, 1, $orientation, 0).pack('N', 0);

    return substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($jpeg, 2);
}

/** @return array{red: int, green: int, blue: int, alpha: int} */
function pixel(string $contents, float $x, float $y): array
{
    $image = imagecreatefromstring($contents);

    return imagecolorsforindex($image, imagecolorat($image, (int) (imagesx($image) * $x), (int) (imagesy($image) * $y)));
}

test('a large logo becomes a small WebP picture that keeps its shape and transparency', function () {
    $large = logoPicture(2000, 1000);

    $small = (new CompanyLogoImages)->shrink(new CompanyLogo($large, 'image/png'));

    expect($small->mimeType)->toBe('image/webp')
        ->and(array_slice(getimagesizefromstring($small->contents), 0, 2))->toBe([320, 160])
        ->and(strlen($small->contents))->toBeLessThan(3000)
        ->and(pixel($small->contents, .25, .5)['red'])->toBeGreaterThan(180)
        ->and(pixel($small->contents, .75, .5)['alpha'])->toBe(127);
});

test('a small logo is never enlarged, and a small WebP is kept as it is', function () {
    $images = new CompanyLogoImages;
    $converted = $images->shrink(new CompanyLogo(logoPicture(40, 20), 'image/png'));
    $webp = new CompanyLogo(logoPicture(40, 20, 'webp'), 'image/webp');

    expect(array_slice(getimagesizefromstring($converted->contents), 0, 2))->toBe([40, 20])
        ->and($images->shrink($webp))->toBe($webp)
        ->and($images->shrink(new CompanyLogo('not a picture', 'image/png')))->toBeNull();
});

test('a turned phone photo stays the right way up and loses its hidden details', function (int $orientation, array $size, array $red) {
    $photo = withOrientation(logoPicture(800, 400, 'jpeg'), $orientation);
    expect(exif_read_data('data://image/jpeg;base64,'.base64_encode($photo))['Orientation'])->toBe($orientation);

    $logo = (new CompanyLogoImages)->shrink(new CompanyLogo($photo, 'image/jpeg'));

    $colour = pixel($logo->contents, ...$red);
    expect(array_slice(getimagesizefromstring($logo->contents), 0, 2))->toBe($size)
        ->and($colour['red'])->toBeGreaterThan(170)
        ->and($colour['green'])->toBeLessThan(60)
        ->and($logo->contents)->not->toContain('Exif');
})->with([
    'upright' => [1, [320, 160], [.25, .5]],
    'mirrored' => [2, [320, 160], [.75, .5]],
    'upside down' => [3, [320, 160], [.75, .5]],
    'mirrored and upside down' => [4, [320, 160], [.25, .5]],
    'mirrored and turned left' => [5, [160, 320], [.5, .25]],
    'turned right' => [6, [160, 320], [.5, .25]],
    'mirrored and turned right' => [7, [160, 320], [.5, .75]],
    'turned left' => [8, [160, 320], [.5, .75]],
]);

test('a picture that only looks valid is refused and the old logo stays', function () {
    Storage::fake('local');
    $owner = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($owner);
    $profile = ['name' => 'Example', 'description' => 'We hire.'];
    $url = '/api/v1/employer/company-profile';
    $send = fn (string $contents) => $this->post($url, $profile + ['logo' => UploadedFile::fake()->createWithContent('logo.png', $contents)], ['Accept' => 'application/json']);
    $send(logoPicture(600, 600))->assertOk();
    $files = Storage::disk('local')->allFiles('company-logos');

    // The header is fine, so the usual upload checks pass.
    $send(substr(logoPicture(600, 600), 0, 60))->assertUnprocessable()->assertJsonValidationErrors('logo');

    expect(Storage::disk('local')->allFiles('company-logos'))->toBe($files)->toHaveCount(1)
        ->and(pathinfo($files[0], PATHINFO_EXTENSION))->toBe('webp');
});

test('browsers reuse a logo until it changes or the employer is suspended', function () {
    Storage::fake('local');
    $owner = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($owner);
    $save = fn (int $side) => $this->post('/api/v1/employer/company-profile', [
        'name' => 'Example', 'description' => 'We hire.', 'logo' => UploadedFile::fake()->createWithContent('logo.png', logoPicture($side, $side)),
    ], ['Accept' => 'application/json'])->assertOk();
    $url = "/api/v1/companies/{$owner->id}/logo";
    $save(100);

    $first = $this->get($url)->assertOk();
    $tag = $first->headers->get('ETag');
    expect($tag)->not->toBeEmpty()
        ->and($first->headers->hasCacheControlDirective('no-cache'))->toBeTrue()
        ->and($first->headers->hasCacheControlDirective('no-store'))->toBeFalse();
    $this->get($url, ['If-None-Match' => $tag])->assertStatus(304)->assertContent('');

    $save(120);
    $second = $this->get($url, ['If-None-Match' => $tag])->assertOk()->headers->get('ETag');
    expect($second)->not->toBe($tag);

    $owner->forceFill(['suspended_at' => now()])->save();
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->get($url, ['If-None-Match' => $second])->assertNotFound();
});

test('logos stored before are shrunk once and unreadable files are kept', function () {
    Storage::fake('local');
    $stored = [];
    foreach (['large.png' => logoPicture(1500, 1500), 'broken.png' => 'broken', 'small.webp' => logoPicture(50, 50, 'webp')] as $name => $contents) {
        $owner = User::factory()->create(['role' => 'employer'])->id;
        Storage::disk('local')->put("company-logos/$name", $contents);
        DB::table('company_profiles')->insert(['employer_id' => $owner, 'name' => $name, 'description' => '-', 'logo_path' => "company-logos/$name"]);
        $stored[$name] = $owner;
    }

    $this->artisan('logos:shrink')->expectsOutputToContain('Shrunk 1 logos')->assertSuccessful();

    $path = DB::table('company_profiles')->where('employer_id', $stored['large.png'])->value('logo_path');
    expect($path)->toEndWith('.webp')
        ->and(getimagesizefromstring(Storage::disk('local')->get($path))[0])->toBe(320);
    Storage::disk('local')->assertMissing('company-logos/large.png');
    Storage::disk('local')->assertExists(['company-logos/broken.png', 'company-logos/small.webp']);
    $this->artisan('logos:shrink')->expectsOutputToContain('Shrunk 0 logos')->assertSuccessful();
});
