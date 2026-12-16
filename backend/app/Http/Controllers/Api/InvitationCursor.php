<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Validation\ValidationException;

final readonly class InvitationCursor
{
    private string $scope;

    public function __construct(Request $request, array $filters)
    {
        unset($filters['page'],$filters['cursor']);
        ksort($filters);
        $this->scope = hash('sha256', json_encode([$request->path(), $request->user()->id, RecruitingWorkspaceAccess::employerId($request), $filters], JSON_THROW_ON_ERROR));
    }

    public function encode(object $row, int $page): string
    {
        return Crypt::encryptString(json_encode([$this->scope, $page, $row->invited_at, $row->member, $row->listing], JSON_THROW_ON_ERROR));
    }

    public function seek(Builder $rows, string $token, int $page): void
    {
        try {
            $entry = json_decode(Crypt::decryptString($token), true);
        } catch (DecryptException) {
            $entry = null;
        }
        if (! is_array($entry) || count($entry) !== 5 || ($entry[0] ?? null) !== $this->scope || ($entry[1] ?? null) !== $page) {
            throw ValidationException::withMessages(['cursor' => 'Invalid invitation cursor.']);
        }
        [,,$sent,$member,$listing] = $entry;
        $rows->where(function (Builder $query) use ($sent, $member, $listing) {
            $query->where(function (Builder $ties) use ($sent, $member, $listing) {
                $ties->where('invited_at', $sent)->where(fn (Builder $pair) => $pair->where('member', '<', $member)->orWhere(fn (Builder $last) => $last->where('member', $member)->where('listing', '<', $listing)));
            });
            if ($sent !== null) {
                $query->orWhere('invited_at', '<', $sent)->orWhereNull('invited_at');
            }
        });
    }
}
