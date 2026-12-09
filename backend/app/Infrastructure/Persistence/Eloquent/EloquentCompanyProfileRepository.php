<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobListings\Entities\CompanyProfile;
use App\Domain\JobListings\Repositories\CompanyProfileRepository;
use App\Domain\JobListings\ValueObjects\CompanyLogo;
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

    public function readPublicLogo(int $employerId): ?CompanyLogo
    {
        $path = $this->findPublic($employerId)?->logoPath;
        if ($path === null) {
            return null;
        }

        $contents = Storage::disk('local')->get($path);
        $mimeType = array_search(pathinfo($path, PATHINFO_EXTENSION), self::LOGO_EXTENSIONS, true);

        return $contents !== null && $mimeType !== false ? new CompanyLogo($contents, $mimeType) : null;
    }

    private function toEntity(?stdClass $profile): ?CompanyProfile
    {
        return $profile === null ? null : new CompanyProfile(
            (int) $profile->employer_id, $profile->name, $profile->description, $profile->website, $profile->logo_path,
        );
    }
}
