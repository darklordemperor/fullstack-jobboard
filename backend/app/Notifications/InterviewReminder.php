<?php

namespace App\Notifications;

use App\Domain\Interviews\Entities\Interview;
use DateTimeZone;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

final class InterviewReminder extends Notification
{
    public function __construct(private readonly Interview $interview, private readonly string $workspace)
    {
        $this->id = (string) Str::uuid();
    }

    /** @return array<string, string> */
    public function toDatabase(object $notifiable): array
    {
        $timezone = $notifiable->notification_timezone ?? $this->interview->timezone;
        $localTime = $this->interview->scheduledAt->setTimezone(new DateTimeZone($timezone))->format('M j, Y g:i A T');
        $locale = $notifiable instanceof HasLocalePreference ? $notifiable->preferredLocale() : null;

        return [
            'type' => 'interview_reminder',
            'title' => __('Interview starts soon', [], $locale),
            'message' => __('Your interview for :job starts at :time.', ['job' => $this->interview->jobTitle, 'time' => $localTime], $locale),
            'url' => "/{$this->workspace}/applications/{$this->interview->jobApplicationId}",
        ];
    }
}
