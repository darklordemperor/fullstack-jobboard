<?php

namespace App\Domain\JobApplications\Entities;

use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use DateTimeImmutable;

final readonly class SavedResume
{
    public function __construct(public int $id, public ResumeAttachment $attachment, public DateTimeImmutable $createdAt) {}
}
