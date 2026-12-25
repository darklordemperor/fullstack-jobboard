<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobListings\Entities\CompanyProfile;
use App\Domain\JobListings\Repositories\CompanyProfileRepository;
use App\Domain\JobListings\ValueObjects\CompanyLogo;
use App\Infrastructure\Storage\CompanyLogoImages;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use stdClass;
use Throwable;

final class EloquentCompanyProfileRepository implements CompanyProfileRepository
{
    private const array LOGO_EXTENSIONS = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];

    public function findOwned(int $employerId): ?CompanyProfile
    {
        return $this->toEntity(DB::table('company_profiles')->where('employer_id', $employerId)->first());
    }

    public function findPublic(int $employerId): ?CompanyProfile
    {
        return $this->toEntity(DB::table('company_profiles')
            ->join('users', 'users.id', '=', 'company_profiles.employer_id')
            ->where('company_profiles.employer_id', $employerId)
            ->where('users.role', UserRole::Employer->value)
            ->whereNull('users.suspended_at')
            ->first(['company_profiles.*']));
    }

    public function save(CompanyProfile $profile, ?CompanyLogo $logo, bool $removeLogo): CompanyProfile
    {
        $disk = Storage::disk('local');
        $newPath = null;
        if (! $removeLogo && $logo !== null) {
            $newPath = 'company-logos/'.Str::uuid().'.'.self::LOGO_EXTENSIONS[$logo->mimeType];
            if (! $disk->put($newPath, $logo->contents)) {
                throw new RuntimeException('The company logo could not be saved.');
            }
        }

        try {
            [$saved, $oldPath] = DB::transaction(function () use ($profile, $newPath, $removeLogo): array {
                DB::table('users')->where('id', $profile->employerId)->lockForUpdate()->first(['id']);
                $oldPath = $this->findOwned($profile->employerId)?->logoPath;
                $logoPath = $removeLogo ? null : ($newPath ?? $oldPath);

                DB::table('company_profiles')->updateOrInsert(['employer_id' => $profile->employerId], [
                    'name' => $profile->name,
                    'description' => $profile->description,
                    'website' => $profile->website,
                    'logo_path' => $logoPath,
                ]);

                return [
                    new CompanyProfile($profile->employerId, $profile->name, $profile->description, $profile->website, $logoPath),
                    $oldPath === $logoPath ? null : $oldPath,
                ];
            });
        } catch (Throwable $exception) {
            if ($newPath !== null) {
                $disk->delete($newPath);
            }

            throw $exception;
        }

        if ($oldPath !== null) {
            $disk->delete($oldPath);
        }

        return $saved;
    }

    public function readLogo(CompanyProfile $profile): ?CompanyLogo
    {
        $path = $profile->logoPath;
        if ($path === null) {
            return null;
        }

        $contents = Storage::disk('local')->get($path);
        $mimeType = array_search(pathinfo($path, PATHINFO_EXTENSION), self::LOGO_EXTENSIONS, true);

        return $contents !== null && $mimeType !== false ? new CompanyLogo($contents, $mimeType) : null;
    }

    /**
     * Replaces stored logos that are larger than a new upload would be.
     *
     * @return array{shrunk: int, unchanged: int, unreadable: int, savedBytes: int}
     */
    public function shrinkStoredLogos(CompanyLogoImages $images): array
    {
        $disk = Storage::disk('local');
        $result = ['shrunk' => 0, 'unchanged' => 0, 'unreadable' => 0, 'savedBytes' => 0];
        foreach (DB::table('company_profiles')->whereNotNull('logo_path')->lazyById(50, 'employer_id') as $row) {
            $profile = $this->toEntity($row);
            $logo = $this->readLogo($profile);
            $smaller = $logo === null ? null : $images->shrink($logo);
            if ($smaller === null) {
                $result['unreadable']++;

                continue;
            }
            if ($smaller === $logo) {
                $result['unchanged']++;

                continue;
            }

            $path = 'company-logos/'.Str::uuid().'.'.self::LOGO_EXTENSIONS[$smaller->mimeType];
            if (! $disk->put($path, $smaller->contents)) {
                throw new RuntimeException('The company logo could not be saved.');
            }
            // The employer may have changed the logo since it was read.
            $replaced = DB::table('company_profiles')->where('employer_id', $profile->employerId)
                ->where('logo_path', $profile->logoPath)->update(['logo_path' => $path]) === 1;
            $disk->delete($replaced ? $profile->logoPath : $path);
            $result[$replaced ? 'shrunk' : 'unchanged']++;
            $result['savedBytes'] += $replaced ? strlen($logo->contents) - strlen($smaller->contents) : 0;
        }

        return $result;
    }

    private function toEntity(?stdClass $profile): ?CompanyProfile
    {
        return $profile === null ? null : new CompanyProfile(
            (int) $profile->employer_id, $profile->name, $profile->description, $profile->website, $profile->logo_path,
        );
    }
}
