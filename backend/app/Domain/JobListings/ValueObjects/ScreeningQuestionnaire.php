<?php

namespace App\Domain\JobListings\ValueObjects;

use App\Domain\JobListings\Exceptions\ScreeningQuestionsChanged;
use DomainException;

final readonly class ScreeningQuestionnaire
{
    /** @var list<array{prompt: string, required: bool}> */
    public array $questions;

    /** @param list<array{prompt: string, required: bool|int|string}> $questions */
    public function __construct(array $questions)
    {
        $this->questions = array_map(
            static fn (array $question): array => ['prompt' => $question['prompt'], 'required' => (bool) $question['required']],
            $questions,
        );
    }

    public function version(): ?string
    {
        return $this->questions === [] ? null : hash('sha256', json_encode($this->questions, JSON_THROW_ON_ERROR));
    }

    /**
     * @param  list<?string>  $answers
     * @return list<array{prompt: string, required: bool, answer: ?string}>
     */
    public function snapshot(?string $version, array $answers, bool $requireComplete): array
    {
        if ($version !== $this->version() || count($answers) > count($this->questions)) {
            throw new ScreeningQuestionsChanged('The screening questions have changed. Refresh the job and review the current questions.');
        }

        $responses = [];
        foreach ($this->questions as $index => $question) {
            $answer = trim($answers[$index] ?? '');
            if ($requireComplete && $question['required'] && $answer === '') {
                throw new DomainException('Answer all required screening questions before submitting.');
            }
            $responses[] = $question + ['answer' => $answer === '' ? null : $answer];
        }

        return $responses;
    }
}
