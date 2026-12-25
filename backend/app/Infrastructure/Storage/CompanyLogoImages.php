<?php

namespace App\Infrastructure\Storage;

use App\Domain\JobListings\ValueObjects\CompanyLogo;
use GdImage;

/** Makes logos small enough for a job card. Re-encoding also drops hidden data such as a photo's location. */
final class CompanyLogoImages
{
    /** Pages show logos at up to 80 pixels, and sharp screens use up to three times as many. */
    public const int MAX_SIDE = 320;

    /** @return CompanyLogo|null the same object when nothing needs to change, or null when the picture cannot be read */
    public function shrink(CompanyLogo $logo): ?CompanyLogo
    {
        $source = @imagecreatefromstring($logo->contents);
        if ($source === false) {
            return null;
        }
        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::MAX_SIDE / max($width, $height));
        if ($scale === 1 && $logo->mimeType === 'image/webp' && ! str_contains($logo->contents, 'EXIF')) {
            return $logo;
        }

        $newWidth = max(1, (int) round($width * $scale));
        $newHeight = max(1, (int) round($height * $scale));
        $small = imagecreatetruecolor($newWidth, $newHeight);
        imagealphablending($small, false);
        imagesavealpha($small, true);
        imagecopyresampled($small, $source, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);

        return new CompanyLogo($this->encode($this->upright($small, $logo)), 'image/webp');
    }

    private function encode(GdImage $image): string
    {
        // Flat drawings are smaller without loss, photos are smaller with it.
        $versions = array_map(static function (int $quality) use ($image): string {
            ob_start();
            imagewebp($image, null, $quality);

            return (string) ob_get_clean();
        }, [IMG_WEBP_LOSSLESS, 85]);

        return strlen($versions[0]) <= strlen($versions[1]) ? $versions[0] : $versions[1];
    }

    /** Phones store a turned photo with a note about its direction, and that note is lost here. */
    private function upright(GdImage $image, CompanyLogo $logo): GdImage
    {
        if ($logo->mimeType !== 'image/jpeg') {
            return $image;
        }
        $details = @exif_read_data('data://image/jpeg;base64,'.base64_encode($logo->contents));
        $direction = (int) ($details['Orientation'] ?? 1);
        if (in_array($direction, [2, 4, 5, 7], true)) {
            imageflip($image, $direction === 4 ? IMG_FLIP_VERTICAL : IMG_FLIP_HORIZONTAL);
        }
        $turn = match ($direction) {
            3 => 180,
            5, 8 => 90,
            6, 7 => 270,
            default => 0,
        };

        return $turn === 0 ? $image : imagerotate($image, $turn, 0);
    }
}
