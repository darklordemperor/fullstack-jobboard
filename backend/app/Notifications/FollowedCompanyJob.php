<?php

namespace App\Notifications;

use App\Models\JobListing;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\DB;

final class FollowedCompanyJob extends ApplicationNotification
{
    public function __construct(
        private readonly int $employer,
        private readonly string $company,
        private readonly int $listing,
        private readonly string $jobTitle,
    ) {}

    protected function emailPreference(): string
    {
        return 'email_deadlines';
    }

    public function shouldSend(object $recipient, string $channel): bool
    {
        return parent::shouldSend($recipient, $channel)
            && DB::table('company_follows')->where(['user_id' => $recipient->id, 'employer_id' => $this->employer])->exists()
            && JobListing::query()->acceptingApplications()->whereKey($this->listing)->exists();
    }

    /** @return array<string, string> The page of the company also shows other jobs from the same day. */
    public function toArray(object $recipient): array
    {
        return [
            'type' => 'followed_company_job',
            'title' => $this->translate($recipient, 'New job at :company', ['company' => $this->company]),
            'message' => $this->jobTitle,
            'url' => "/jobs/companies/{$this->employer}",
        ];
    }

    public function toMail(object $recipient): MailMessage
    {
        $content = $this->toArray($recipient);

        return (new MailMessage)->subject($content['title'])->line($content['message'])
            ->action($this->translate($recipient, 'View details'), $this->dashboardUrl($content['url']));
    }
}
