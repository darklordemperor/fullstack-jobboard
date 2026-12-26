<?php

namespace App\Support;

use IntlBreakIterator;

final class ThaiText
{
    /** @return list<string> The words of a text that may have no spaces. Text without Thai letters stays whole. */
    public static function words(string $text): array
    {
        if (! preg_match('/\p{Thai}/u', $text)) {
            return [$text];
        }
        $iterator = IntlBreakIterator::createWordInstance('th');
        $iterator->setText($text);
        $words = [];
        foreach ($iterator->getPartsIterator() as $part) {
            if (trim($part) !== '') {
                $words[] = $part;
            }
        }

        return $words === [] ? [$text] : $words;
    }
}
