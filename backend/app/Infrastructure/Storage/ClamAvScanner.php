<?php

namespace App\Infrastructure\Storage;

class ClamAvScanner
{
    public function scan(string $contents): string
    {
        $socket = @stream_socket_client(config('private-files.clamd_socket'), timeout: 3);
        if ($socket === false) {
            return 'unavailable';
        }
        try {
            stream_set_timeout($socket, 8);
            if (! $this->write($socket, "zINSTREAM\0")) {
                return 'unavailable';
            }
            foreach (str_split($contents, 64 * 1024) as $bytes) {
                if (! $this->write($socket, pack('N', strlen($bytes)).$bytes)) {
                    return 'unavailable';
                }
            }
            if (! $this->write($socket, pack('N', 0))) {
                return 'unavailable';
            }
            $reply = stream_get_line($socket, 4096, "\0");

            return match (true) {
                $reply === 'stream: OK' => 'clean',
                is_string($reply) && str_ends_with($reply, ' FOUND') => 'rejected',
                default => 'unavailable',
            };
        } finally {
            fclose($socket);
        }
    }

    /** @param resource $socket */
    private function write($socket, string $bytes): bool
    {
        $offset = 0;
        while ($offset < strlen($bytes)) {
            $written = @fwrite($socket, substr($bytes, $offset));
            if ($written === false || $written === 0) {
                return false;
            }
            $offset += $written;
        }

        return true;
    }
}
