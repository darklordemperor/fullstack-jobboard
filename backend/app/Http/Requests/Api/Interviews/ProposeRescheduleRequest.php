<?php

namespace App\Http\Requests\Api\Interviews;

use Illuminate\Foundation\Http\FormRequest;

class ProposeRescheduleRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'scheduledAt' => ['required', 'date', 'after:now'],
            'timezone' => ['required', 'string', 'max:64', 'timezone'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
