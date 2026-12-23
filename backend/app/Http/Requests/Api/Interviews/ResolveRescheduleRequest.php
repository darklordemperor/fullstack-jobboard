<?php

namespace App\Http\Requests\Api\Interviews;

use Illuminate\Foundation\Http\FormRequest;

class ResolveRescheduleRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['decision' => ['required', 'string', 'in:accept,reject']];
    }
}
