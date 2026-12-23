<?php

namespace App\Infrastructure\Monitoring;

use Monolog\Handler\SlackWebhookHandler;
use Monolog\LogRecord;
use Monolog\Utils;

/**
 * Sends an alert to Slack with one short attempt. Monolog's own handler has no time limit,
 * tries five times and ignores Slack's reply. Alerts are sent before the visitor gets the
 * error page, so a slow Slack would hold up every failing request.
 */
final class SlackAlertHandler extends SlackWebhookHandler
{
    private const int TIMEOUT_SECONDS = 3;

    protected function write(LogRecord $record): void
    {
        $request = curl_init($this->getWebhookUrl());
        curl_setopt_array($request, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Content-type: application/json'],
            CURLOPT_POSTFIELDS => Utils::jsonEncode($this->getSlackRecord()->getSlackData($record)),
            CURLOPT_TIMEOUT => self::TIMEOUT_SECONDS,
        ]);
        curl_exec($request);
        $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);

        if ($status !== 200) {
            // The webhook address is a secret, so only the reason is written.
            error_log('Slack alert not delivered: '.($status === 0 ? curl_strerror(curl_errno($request)) : 'HTTP '.$status));
        }
    }
}
