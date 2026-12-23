<?php

// Router for PHP's built-in web server. Stands in for Slack in AlertDeliveryTest.
match ($_SERVER['REQUEST_URI']) {
    '/revoked' => http_response_code(404),
    '/slow' => sleep(8),
    default => file_put_contents(getenv('ALERTS_FILE'), file_get_contents('php://input').PHP_EOL, FILE_APPEND),
};
