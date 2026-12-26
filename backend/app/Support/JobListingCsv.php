<?php

namespace App\Support;

use InvalidArgumentException;

/** Reads the job file that employers make in Excel, Google Sheets or another program. */
final class JobListingCsv
{
    public const int MAX_ROWS = 100;

    private const array COLUMNS = [
        'title' => 'title', 'description' => 'description', 'location' => 'location', 'job type' => 'employmentType', 'work mode' => 'workMode',
        'category' => 'category', 'minimum salary' => 'salaryMinimum', 'maximum salary' => 'salaryMaximum',
        'openings' => 'hiringTarget', 'closing date' => 'applicationDeadline',
    ];

    private const array OPTIONAL = ['work mode', 'openings', 'closing date'];

    /**
     * @return array<int, array<string, string|null>> Keys are the row numbers that a spreadsheet shows.
     *
     * @throws InvalidArgumentException
     */
    public static function read(string $contents): array
    {
        $contents = self::toUtf8($contents);
        $firstLine = (string) strtok($contents, "\r\n");
        $separator = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';
        $stream = fopen('php://temp', 'r+b');
        fwrite($stream, $contents);
        rewind($stream);

        $header = array_map(static fn (?string $name): string => mb_strtolower(trim((string) $name)), fgetcsv($stream, separator: $separator, escape: '') ?: []);
        $missing = array_diff(array_keys(self::COLUMNS), self::OPTIONAL, $header);
        if ($missing !== []) {
            throw new InvalidArgumentException('The file needs these columns: '.implode(', ', $missing).'.');
        }

        $rows = [];
        for ($number = 2; ($cells = fgetcsv($stream, separator: $separator, escape: '')) !== false; $number++) {
            if (implode('', array_map(trim(...), array_map(strval(...), $cells))) === '') {
                continue;
            }
            if (count($rows) === self::MAX_ROWS) {
                throw new InvalidArgumentException('The file has more than '.self::MAX_ROWS.' jobs.');
            }
            $row = [];
            foreach (self::COLUMNS as $name => $field) {
                $position = array_search($name, $header, true);
                $value = $position === false ? '' : trim($cells[$position] ?? '');
                $row[$field] = $value === '' ? null : self::normalize($field, $value);
            }
            $rows[$number] = $row;
        }
        if ($rows === []) {
            throw new InvalidArgumentException('The file has no jobs.');
        }

        return $rows;
    }

    private static function normalize(string $field, string $value): string
    {
        return match ($field) {
            'employmentType' => str_replace([' ', '-'], '_', mb_strtolower($value)),
            'workMode' => str_replace([' ', '-'], '', mb_strtolower($value)),
            // Excel saves 20000 as "20,000" or "20000.00" when the cell has that format.
            'salaryMinimum', 'salaryMaximum', 'hiringTarget' => preg_replace('/\.0+$/', '', str_replace([',', ' ', '฿'], '', $value)),
            'applicationDeadline' => self::date($value),
            default => $value,
        };
    }

    /** Excel in Thailand turns 2027-01-31 into 31/1/2027 or, with the Thai calendar, 31/1/2570. */
    private static function date(string $value): string
    {
        if (preg_match('#^(\d{1,2})/(\d{1,2})/(\d{4})$#', $value, $parts)) {
            [, $day, $month, $year] = $parts;
        } elseif (preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $value, $parts)) {
            [, $year, $month, $day] = $parts;
        } else {
            return $value;
        }

        return sprintf('%04d-%02d-%02d', (int) $year > 2400 ? (int) $year - 543 : (int) $year, (int) $month, (int) $day);
    }

    private static function toUtf8(string $contents): string
    {
        $contents = preg_replace('/^\xEF\xBB\xBF/', '', $contents) ?? $contents;
        if (mb_check_encoding($contents, 'UTF-8')) {
            return $contents;
        }
        // Excel's plain "CSV" on a Thai computer uses Windows-874, with one byte for each Thai letter.
        $marks = ["\x80" => '€', "\x85" => '…', "\x91" => '‘', "\x92" => '’', "\x93" => '“', "\x94" => '”', "\x95" => '•', "\x96" => '–', "\x97" => '—', "\xA0" => ' '];

        return (string) preg_replace_callback('/[\x80-\xFF]/', static function (array $match) use ($marks): string {
            $byte = ord($match[0]);

            return $marks[$match[0]] ?? (($byte >= 0xA1 && $byte <= 0xDA) || ($byte >= 0xDF && $byte <= 0xFB)
                ? mb_chr(0x0E00 + $byte - 0xA0, 'UTF-8')
                : throw new InvalidArgumentException('The text in this file could not be read. Save it as "CSV UTF-8" and try again.'));
        }, $contents);
    }
}
