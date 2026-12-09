<?php

namespace App\Domain\Interviews\Repositories;

use DateTimeImmutable;

interface InterviewFeedbackRepository
{
    public function page(int $interviewId, int $authorId, int $page): array;

    public function add(int $interviewId, int $authorId, string $authorName, int $score, string $body, DateTimeImmutable $at): array;
}
