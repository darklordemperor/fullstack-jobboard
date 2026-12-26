<?php

// A small stand-in for S3 storage, used only by scripts/practise-release.sh.
// It checks the signature and the content hash the way real storage does.
// Start it with: php -S 0.0.0.0:9000 practice-storage.php

[$keyId, $secret, $folder] = [getenv('BACKUP_COPY_KEY_ID'), getenv('BACKUP_COPY_SECRET'), '/tmp/objects'];
$refuse = static function (int $status, string $reason): never {
    http_response_code($status);
    exit("<Error><Code>$reason</Code></Error>");
};

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$query = parse_url($_SERVER['REQUEST_URI'], PHP_URL_QUERY) ?? '';
$hash = $_SERVER['HTTP_X_AMZ_CONTENT_SHA256'] ?? '';
$time = $_SERVER['HTTP_X_AMZ_DATE'] ?? '';
if (! preg_match('#^AWS4-HMAC-SHA256 Credential=([^/]+)/(\d{8})/([a-z0-9-]+)/s3/aws4_request,SignedHeaders=host;x-amz-content-sha256;x-amz-date,Signature=([0-9a-f]{64})$#', $_SERVER['HTTP_AUTHORIZATION'] ?? '', $sent)) {
    $refuse(403, 'AccessDenied');
}
[, $sentKey, $day, $region, $signature] = $sent;
$request = implode("\n", [$_SERVER['REQUEST_METHOD'], $path, $query, "host:{$_SERVER['HTTP_HOST']}", "x-amz-content-sha256:$hash", "x-amz-date:$time", '',
    'host;x-amz-content-sha256;x-amz-date', $hash]);
$key = "AWS4$secret";
foreach ([$day, $region, 's3', 'aws4_request'] as $part) {
    $key = hash_hmac('sha256', $part, $key, true);
}
$expected = hash_hmac('sha256', "AWS4-HMAC-SHA256\n$time\n$day/$region/s3/aws4_request\n".hash('sha256', $request), $key);
if ($sentKey !== $keyId || ! hash_equals($expected, $signature) || ! str_starts_with($time, $day) || abs(time() - strtotime($time)) > 900) {
    $refuse(403, 'SignatureDoesNotMatch');
}

@mkdir($folder);
$file = $folder.'/'.rawurlencode($path);
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    $body = file_get_contents('php://input');
    if (hash('sha256', $body) !== $hash) {
        $refuse(400, 'XAmzContentSHA256Mismatch');
    }
    file_put_contents($file, $body);
} elseif ($query !== '') {
    parse_str($query, $wanted);
    echo '<ListBucketResult>';
    foreach (scandir($folder) as $name) {
        $object = substr(rawurldecode($name), strlen($path) + 1);
        if ($object !== '' && str_starts_with(rawurldecode($name), "$path/{$wanted['prefix']}")) {
            echo "<Contents><Key>$object</Key></Contents>";
        }
    }
    echo '</ListBucketResult>';
} elseif (is_file($file)) {
    readfile($file);
} else {
    $refuse(404, 'NoSuchKey');
}
