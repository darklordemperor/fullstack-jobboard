<?php

namespace App\Infrastructure\Persistence\Eloquent;

use DomainException;
use Illuminate\Support\Facades\DB;

/** Writes throw a DomainException when the caller's version is out of date. */
final class RubricLibrary
{
    public function page(int $owner, bool $archived, string $search, int $page): array
    {
        $rows = DB::table('rubric_templates')->where('owner_id', $owner)->where('archived', $archived)
            ->where('name', 'like', '%'.$search.'%')->orderBy('name')->paginate(20, page: $page);

        return [
            'items' => $rows->getCollection()->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'versions' => json_decode($r->versions, true)]),
            'page' => $rows->currentPage(), 'lastPage' => $rows->lastPage(),
        ];
    }

    /** Returns the restored version, or null when the template does not exist. */
    public function restore(int $owner, int $template, int $version): ?int
    {
        return DB::transaction(function () use ($owner, $template, $version): ?int {
            $query = DB::table('rubric_templates')->where('owner_id', $owner)->where('id', $template);
            $row = $query->lockForUpdate()->first();
            if ($row === null) {
                return null;
            }
            $current = count(json_decode($row->versions, true, flags: JSON_THROW_ON_ERROR));
            if (! $row->archived || $current !== $version) {
                throw new DomainException('The rubric changed.');
            }
            $query->update(['archived' => false]);

            return $current;
        }, 3);
    }

    /**
     * Append a version, creating the rubric when needed.
     *
     * @param  list<string>  $criteria
     */
    public function save(int $owner, string $name, int $version, array $criteria): int
    {
        return DB::transaction(function () use ($owner, $name, $version, $criteria): int {
            [$row, $versions] = $this->current($owner, $name, $version);
            $versions[] = $criteria;
            $json = json_encode($versions, JSON_THROW_ON_ERROR);
            if ($row) {
                DB::table('rubric_templates')->where('id', $row->id)->update(['versions' => $json]);
            } elseif (! DB::table('rubric_templates')->insertOrIgnore(['owner_id' => $owner, 'name' => $name, 'versions' => $json])) {
                throw new DomainException('The rubric changed.');
            }

            return count($versions);
        }, 3);
    }

    /** Returns the archived version, or null when the rubric does not exist. */
    public function archive(int $owner, string $name, int $version): ?int
    {
        return DB::transaction(function () use ($owner, $name, $version): ?int {
            [$row, $versions] = $this->current($owner, $name, $version);
            if ($row === null) {
                return null;
            }
            DB::table('rubric_templates')->where('id', $row->id)->update(['archived' => true]);

            return count($versions);
        }, 3);
    }

    /** @return array{?object, list<list<string>>} */
    private function current(int $owner, string $name, int $version): array
    {
        $row = DB::table('rubric_templates')->where('owner_id', $owner)->where('name', $name)->lockForUpdate()->first();
        $versions = json_decode($row?->versions ?? '[]', true);
        if ($row?->archived || count($versions) !== $version) {
            throw new DomainException('The rubric changed.');
        }

        return [$row, $versions];
    }
}
