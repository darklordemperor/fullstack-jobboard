<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class ProfilePhoto
{
    /** Browsers ask again before each reuse, so a picture disappears as soon as its owner hides it. */
    public static function response(Request $request, ?string $contents): Response
    {
        abort_if($contents === null, 404);
        $response = response($contents, 200, ['Content-Type' => 'image/webp', 'X-Content-Type-Options' => 'nosniff'])
            ->setCache(['private' => true, 'no_cache' => true, 'etag' => self::version($contents)]);
        $response->isNotModified($request);

        return $response;
    }

    public static function version(string $contents): string
    {
        return hash('xxh64', $contents);
    }
}
