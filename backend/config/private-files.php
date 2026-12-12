<?php

return [
    'scan_resumes' => env('PRIVATE_FILE_SCAN_RESUMES', env('APP_ENV', 'production') !== 'testing'),
    'clamd_socket' => env('PRIVATE_FILE_CLAMD_SOCKET', 'tcp://clamav:3310'),
];
