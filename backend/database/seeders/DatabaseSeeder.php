<?php

namespace Database\Seeders;

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        User::firstOrCreate([
            'email' => 'admin@jobboard.com',
        ], [
            'name' => 'Admin User',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'email_verified_at' => now(),
        ]);

        $employer = User::firstOrCreate([
            'email' => 'employer@jobboard.com',
        ], [
            'name' => 'Employer User',
            'password' => bcrypt('password'),
            'role' => 'employer',
            'email_verified_at' => now(),
        ]);

        User::firstOrCreate([
            'email' => 'seeker@jobboard.com',
        ], [
            'name' => 'Seeker User',
            'password' => bcrypt('password'),
            'role' => 'jobseeker',
            'email_verified_at' => now(),
        ]);

        if ($employer->jobListings()->doesntExist()) {
            JobListing::factory()
                ->count(12)
                ->for($employer, 'employer')
                ->published()
                ->create();
        }
    }
}
