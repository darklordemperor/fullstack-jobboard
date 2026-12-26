<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobListings\Contracts\KeywordSuggester;
use App\Application\JobListings\DTOs\KeywordSuggestion;
use App\Models\JobListing;
use App\Support\ThaiText;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Compares a keyword that found nothing with the words of the open jobs. */
final class JobKeywords implements KeywordSuggester
{
    private const int MAX_WORDS = 20000;

    public function suggest(string $keyword): ?KeywordSuggestion
    {
        // Renewed after ten minutes, by a request that does not have to wait for it.
        $known = Cache::flexible('job-keywords', [600, 86400], $this->knownWords(...));
        $words = [];
        $spelling = [];
        $corrected = false;
        foreach (self::split($keyword) as $typed) {
            $word = str_contains($known, $typed) ? $typed : self::closest($typed, $known);
            if ($word !== null) {
                $words[] = $spelling[] = $word;
                $corrected = $corrected || $word !== $typed;

                continue;
            }
            // Thai is written without spaces, so this can be several words, each with its own mistake.
            $parts = array_values(array_filter(ThaiText::words($typed), static fn (string $part): bool => mb_strlen($part) > 1));
            if (count($parts) < 2) {
                return null;
            }
            $found = [];
            foreach ($parts as $part) {
                $match = str_contains($known, $part) ? $part : self::closest($part, $known);
                if ($match === null) {
                    return null;
                }
                $corrected = $corrected || $match !== $part;
                $found[] = $match;
            }
            array_push($words, ...$found);
            $spelling[] = implode('', $found);
        }

        return $words === [] ? null : new KeywordSuggestion(implode(' ', $words), $corrected ? implode(' ', $spelling) : null);
    }

    /** All words, the most frequent first, each between line breaks. */
    private function knownWords(): string
    {
        $counts = [];
        $add = static function (string $text, int $jobs) use (&$counts): void {
            foreach (self::split($text) as $word) {
                foreach (array_unique([$word, ...ThaiText::words($word)]) as $part) {
                    if (mb_strlen($part) > 1) {
                        $counts[$part] = ($counts[$part] ?? 0) + $jobs;
                    }
                }
            }
        };
        foreach (['title', 'category', 'location'] as $column) {
            foreach (JobListing::query()->acceptingApplications()->toBase()->select($column)->selectRaw('count(*) as jobs')->groupBy($column)->cursor() as $row) {
                $add($row->{$column}, (int) $row->jobs);
            }
        }
        $names = DB::table('users')->joinSub(
            JobListing::query()->acceptingApplications()->toBase()->select('employer_id')->selectRaw('count(*) as jobs')->groupBy('employer_id'), 'open', 'open.employer_id', '=', 'users.id',
        )->select(['users.name', 'open.jobs']);
        foreach ($names->cursor() as $row) {
            $add($row->name, (int) $row->jobs);
        }
        arsort($counts);

        return "\n".implode("\n", array_slice(array_keys($counts), 0, self::MAX_WORDS))."\n";
    }

    /** @return list<string> */
    private static function split(string $text): array
    {
        return preg_split('/[\s,;:|\/()"“”]+/u', mb_strtolower($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];
    }

    /** One mistake in a word of four to seven letters, two in a longer one. Numbers are never changed. */
    private static function closest(string $typed, string $known): ?string
    {
        $length = mb_strlen($typed);
        if ($length < 4 || preg_match('/\d/', $typed)) {
            return null;
        }
        $allowed = $length < 8 ? 1 : 2;
        $code = self::oneByteLetters($typed);
        $words = explode("\n", trim($known, "\n"));
        $best = null;
        $bestScore = PHP_INT_MAX;
        foreach (explode("\n", self::oneByteLetters(trim($known, "\n"))) as $index => $word) {
            if (abs(strlen($word) - $length) > $allowed || strlen($word) < 4) {
                continue;
            }
            $mistakes = levenshtein($code, $word);
            if ($mistakes === 2 && self::swapped($code, $word)) {
                $mistakes = 1;
            }
            // People seldom get the first letter wrong. The more frequent word wins a draw.
            $score = $mistakes * 2 + (int) ($code[0] !== $word[0]);
            if ($mistakes <= $allowed && $score < $bestScore) {
                [$best, $bestScore] = [$words[$index], $score];
            }
        }

        return $best;
    }

    /** Two letters in the wrong order are one mistake. */
    private static function swapped(string $one, string $other): bool
    {
        if (strlen($one) !== strlen($other)) {
            return false;
        }
        $first = strspn($one ^ $other, "\0");

        return $first + 1 < strlen($one) && $one[$first] === $other[$first + 1] && $one[$first + 1] === $other[$first];
    }

    /** levenshtein() counts bytes, and a Thai letter has three. */
    private static function oneByteLetters(string $text): string
    {
        static $thai = null;
        $thai ??= array_combine(array_map(static fn (int $code): string => mb_chr($code, 'UTF-8'), range(0x0E01, 0x0E5B)), array_map(chr(...), range(0xA1, 0xFB)));

        return (string) preg_replace('/[\xC2-\xF4][\x80-\xBF]+/', "\x01", strtr($text, $thai));
    }
}
