<?php

namespace App\Notifications;

use App\Models\JobListing;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\DB;

final class EmployerMessage extends ApplicationNotification
{
    public function __construct(
        private readonly string $company,
        private readonly int $listing,
        private readonly string $jobTitle,
        private readonly string $text,
    ) {}

    protected function emailPreference(): string
    {
        return 'email_deadlines';
    }

    /** Making the profile private also stops messages that still wait in the queue. */
    public function shouldSend(object $recipient, string $channel): bool
    {
        return parent::shouldSend($recipient, $channel)
            && DB::table('career_profiles')->where('jobseeker_id', $recipient->id)->where('visibility', '!=', 'private')->exists()
            && JobListing::query()->acceptingApplications()->whereKey($this->listing)->exists();
    }

    /** @return array<string, string> */
    public function toArray(object $recipient): array
    {
        return [
            'type' => 'employer_message',
            'title' => $this->translate($recipient, ':company wrote to you about a job', ['company' => $this->company]),
            'message' => "{$this->jobTitle}: {$this->text}",
            'url' => "/jobseeker/browse/{$this->listing}",
        ];
    }

    public function toMail(object $recipient): MailMessage
    {
        $content = $this->toArray($recipient);

        return (new MailMessage)->subject($content['title'])->line($this->jobTitle)->line($this->text)
            ->action($this->translate($recipient, 'View details'), $this->dashboardUrl($content['url']))
            ->line($this->translate($recipient, 'You get this message because your career profile is visible to employers. You can make it private at any time.'));
    }
}
