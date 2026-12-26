<?php

namespace Database\Seeders;

use App\Domain\JobApplications\ValueObjects\OnlineResume;
use App\Models\User;
use App\Notifications\ApplicationMessageReceived;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

final class DemoSeeder extends Seeder
{
    // One admin, 100 employers, then 899 candidates. IDs are scoped to a fresh demo database.
    private const FIRST_CANDIDATE = 102;

    private const ROLES = [
        ['Data analyst', 'นักวิเคราะห์ข้อมูล', 'IT', 'SQL', 'Build dashboards for regional sales teams.', 'สร้างแดชบอร์ดสำหรับทีมขายในแต่ละภูมิภาค'],
        ['Product designer', 'นักออกแบบผลิตภัณฑ์', 'Design', 'Figma', 'Test mobile prototypes with customers.', 'ทดสอบต้นแบบแอปมือถือกับลูกค้า'],
        ['Accountant', 'นักบัญชี', 'Finance', 'Excel', 'Reconcile monthly accounts and explain spending trends.', 'กระทบยอดบัญชีรายเดือนและวิเคราะห์แนวโน้มค่าใช้จ่าย'],
        ['Backend engineer', 'วิศวกรระบบหลังบ้าน', 'IT', 'Laravel', 'Build reliable APIs and review database queries.', 'พัฒนา API และตรวจสอบประสิทธิภาพฐานข้อมูล'],
        ['Marketing specialist', 'นักการตลาด', 'Marketing', 'Analytics', 'Plan campaigns and measure conversions.', 'วางแผนแคมเปญและวัดผลการสมัครสมาชิก'],
        ['Operations planner', 'เจ้าหน้าที่วางแผนปฏิบัติการ', 'Operations', 'ERP', 'Coordinate warehouse schedules and track deliveries.', 'ประสานงานคลังสินค้าและติดตามการจัดส่ง'],
        ['Quality engineer', 'วิศวกรทดสอบซอฟต์แวร์', 'IT', 'Playwright', 'Automate tests for web and mobile products.', 'พัฒนาระบบทดสอบอัตโนมัติสำหรับเว็บไซต์และมือถือ'],
        ['Frontend developer', 'นักพัฒนาเว็บ', 'IT', 'React', 'Create accessible search and checkout pages.', 'สร้างหน้าค้นหาและชำระเงินที่ทุกคนเข้าถึงได้'],
    ];

    private const LOCATIONS = ['Bangkok', 'เชียงใหม่', 'Phuket', 'ขอนแก่น', 'Nonthaburi', 'ระยอง', 'Chiang Mai', 'กรุงเทพมหานคร'];

    private CarbonImmutable $now;

    private array $users = [];

    private array $jobs = [];

    private array $profiles = [];

    private array $pending = [];

    public function run(): void
    {
        if (! app()->environment('local', 'testing') || DB::getDriverName() !== 'sqlite' || DB::table('users')->exists()) {
            throw new RuntimeException('DemoSeeder requires an empty local or testing SQLite database.');
        }
        $this->now = CarbonImmutable::now('UTC')->startOfMinute();
        DB::transaction(function () {
            $this->accounts();
            $this->catalog();
            $this->organizer();
            $this->recruiting();
            $this->applications();
            $this->flush();
        });
    }

    private function add(string $table, array $row): void
    {
        $this->pending[$table][] = $row;
        if (count($this->pending[$table]) === 40) {
            DB::table($table)->insert($this->pending[$table]);
            $this->pending[$table] = [];
        }
    }

    private function flush(): void
    {
        foreach ($this->pending as $table => $rows) {
            if ($rows !== []) {
                DB::table($table)->insert($rows);
            }
        }
        $this->pending = [];
    }

    private function accounts(): void
    {
        $password = Hash::make('password');
        $aliases = [1 => 'admin', 2 => 'employer', 3 => 'employer.th', 102 => 'seeker', 103 => 'seeker.th'];
        $names = ['Maya Chen', 'กานต์ ศรีสุข', 'Ari Silva', 'ธารา แสงทอง', 'Robin Reed', 'ปิยะ พูนผล', 'Nina Park', 'ลลิตา สุขใจ'];
        for ($id = 1; $id <= 1000; $id++) {
            $role = match (true) {
                $id === 1 => 'admin',$id < self::FIRST_CANDIDATE => 'employer',default => 'jobseeker'
            };
            $name = $id === 1 ? 'Demo Admin' : $names[$id % 8].' '.$id;
            $email = isset($aliases[$id]) ? $aliases[$id].'@jobboard.com' : "demo$id@example.test";
            $this->users[$id] = compact('id', 'name', 'email', 'role');
            $this->add('users', $this->users[$id] + [
                'password' => $password,
                'email_verified_at' => $this->now->subDays(120),
                'locale' => $id > 1 && $id % 2 ? 'th' : 'en',
                'created_at' => $this->now->subDays(121),
                'updated_at' => $this->now,
            ]);
        }
        $this->flush();
        for ($i = 0; $i < 800; $i++) {
            $id = self::FIRST_CANDIDATE + $i;
            $role = self::ROLES[intdiv($i, 2) % 8];
            $profile = [
                'skills' => [$role[3], $i % 2 ? 'การสื่อสาร' : 'Communication'],
                'experience' => $i % 2 ? 'ทำงานร่วมกับทีมในประเทศไทยมาสามปี '.$role[5] : 'Three years working with regional teams. '.$role[4],
                'portfolioUrl' => "https://example.test/work/$id",
            ];
            $this->profiles[$id] = json_encode($profile, JSON_THROW_ON_ERROR);
            $this->add('career_profiles', ['jobseeker_id' => $id, 'details' => $i === 0 ? $this->fullResume($profile, $role) : $this->profiles[$id]]);
        }
        $this->flush();
    }

    /** The first jobseeker, who has a sign-in of their own, shows a resume with every section filled in. */
    private function fullResume(array $profile, array $role): string
    {
        $level = fn (string $name, string $level): array => compact('name', 'level');
        $job = fn (int $number, array $fields): array => ['id' => "00000000-0000-4000-8000-00000000000$number"] + $fields;
        $resume = OnlineResume::fromDetails(['sections' => [
            'personal' => ['nameTh' => 'มาลี ตัวอย่าง', 'nameEn' => 'Malee Example', 'phone' => '080-000-0000', 'lineId' => 'demo.line', 'province' => 'Bangkok', 'portfolioUrl' => $profile['portfolioUrl']],
            'about' => ['goals' => ['Become a specialist in my field'], 'text' => $profile['experience']],
            'work' => [
                $job(1, ['position' => $role[0], 'company' => 'Riverstone Digital', 'employmentType' => 'full_time', 'field' => $role[2], 'province' => 'Bangkok', 'start' => '2024-02', 'end' => null, 'duties' => $role[4], 'achievements' => 'Cut the monthly report from three days to one.']),
                $job(2, ['position' => 'Intern', 'company' => 'Lotus Hill Retail', 'employmentType' => 'internship', 'field' => $role[2], 'province' => 'Chiang Mai', 'start' => '2023-06', 'end' => '2023-11', 'duties' => 'Helped the team with weekly reports.', 'achievements' => null]),
            ],
            'education' => [$job(3, ['degree' => 'bachelor', 'school' => 'Example University', 'faculty' => 'Science', 'major' => 'Statistics', 'grade' => '3.25', 'graduationYear' => 2023, 'activities' => null])],
            'skills' => [$level($profile['skills'][0], 'advanced'), $level($profile['skills'][1], 'intermediate')],
            'languages' => [
                ['name' => 'Thai', 'listening' => 'excellent', 'speaking' => 'excellent', 'reading' => 'excellent', 'writing' => 'excellent'],
                ['name' => 'English', 'listening' => 'good', 'speaking' => 'fair', 'reading' => 'good', 'writing' => 'fair'],
            ],
            'tests' => [['name' => 'TOEIC', 'score' => '745']],
            'desiredJob' => ['category' => $role[2], 'locations' => ['Bangkok', 'Nonthaburi'], 'salaryMinimum' => 35000, 'salaryMaximum' => 50000, 'employmentTypes' => ['full_time'], 'available' => 'one_month'],
            'extras' => [$job(4, ['type' => 'certificate', 'name' => 'Data analysis basics', 'organization' => 'Example Academy', 'role' => null, 'start' => '2024-08', 'end' => null, 'details' => null])],
        ]]);

        return json_encode($resume->details(), JSON_THROW_ON_ERROR);
    }

    private function catalog(): void
    {
        $brands = ['Riverstone', 'Blue Orchid', 'North Star', 'Sunrise', 'Green Peak', 'Siam Harbor', 'Cloud Valley', 'Silver Leaf', 'Amber Bay', 'Lotus Hill'];
        $industries = ['Digital', 'Logistics', 'Retail', 'Finance', 'Health', 'Technology', 'Foods', 'Energy', 'Travel', 'Media'];
        for ($i = 0; $i < 100; $i++) {
            $owner = $i + 2;
            $brand = $brands[$i % 10].' '.$industries[intdiv($i, 10)];
            $this->add('company_profiles', [
                'employer_id' => $owner,
                'name' => $i % 2 ? "บริษัท $brand จำกัด" : $brand,
                'description' => $i % 2 ? "ทีมของ $brand พัฒนาบริการสำหรับธุรกิจไทย เราสนับสนุนการเรียนรู้และเวลาทำงานที่ยืดหยุ่น" : "$brand builds services for businesses across Thailand. We offer mentoring and flexible hours.",
                'website' => "https://company$owner.example.test",
            ]);
            foreach (['Thank you for applying.' => 'Welcome', 'ขอบคุณที่สมัครงานกับเรา' => 'ต้อนรับผู้สมัคร'] as $body => $title) {
                $this->add('recruiting_message_templates', ['owner_id' => $owner, 'name' => $title, 'body' => $body]);
            }
            $this->add('recruiter_availability', [
                'user_id' => $owner,
                'rules' => json_encode(['timezone' => 'Asia/Bangkok',
                    'weekdays' => [1, 2, 3, 4, 5],
                    'opensAt' => '09:00',
                    'closesAt' => '18:00',
                    'bufferMinutes' => 15,
                    'daysOff' => [$this->now->addDays(9)->toDateString()]], JSON_THROW_ON_ERROR),
            ]);
            if ($i % 2 === 0) {
                $this->add('recruiting_team_members', [
                    'owner_id' => $owner,
                    'member_id' => $owner + 1,
                    'invited_email' => $this->users[$owner + 1]['email'],
                    'manage_listings' => true,
                    'manage_applications' => true,
                    'status' => 'active',
                    'created_at' => $this->now->subDays(60),
                    'updated_at' => $this->now,
                ]);
            }
            for ($slot = 0; $slot < 5; $slot++) {
                $id = $i * 5 + $slot + 1;
                $th = $id % 2 === 0;
                $role = self::ROLES[($slot + $i * 2) % 8];
                $salary = 24000 + ($id % 25) * 2500;
                $status = match (true) {
                    $slot === 4 => 'draft',$slot === 3 && $i % 2 === 0 => 'closed',default => 'published'
                };
                $published = $id > 480 && $status === 'published' ? $this->now->subHours(($id - 481) * 8) : $this->now->subDays(40 + $id % 35)->subMinutes($id);
                $this->jobs[$id] = [
                    'id' => $id,
                    'employer_id' => $owner,
                    'title' => $role[(int) $th].' · '.$brand,
                    'description' => $th ? $role[5]." ต้องการผู้ที่ใช้ {$role[3]} ได้ดี มีประกันสุขภาพและงบพัฒนาทักษะ" : $role[4]." Bring experience with {$role[3]}. Benefits include health insurance and a learning allowance.",
                    'location' => self::LOCATIONS[($id + $i) % 8],
                    'category' => $role[2],
                    'salary_minimum' => $salary,
                    'salary_maximum' => $salary + 20000,
                    'currency' => 'THB',
                    'work_mode' => ['onsite', 'hybrid', 'remote'][$id % 3],
                    'employment_type' => ['full_time', 'contract', 'part_time', 'internship', 'temporary', 'full_time'][$id % 6],
                    'status' => $status,
                    'published_at' => $status === 'draft' ? null : $published,
                    'application_deadline' => $status === 'published' ? $this->now->addDays(3 + $id % 30)->toDateString() : null,
                    'created_at' => $published,
                    'updated_at' => $this->now,
                ];
            }
        }
        foreach (array_chunk($this->jobs, 40) as $chunk) {
            DB::table('job_listings')->insert($chunk);
        }
        $this->flush();
    }

    private function organizer(): void
    {
        $published = array_values(array_filter($this->jobs, fn ($job) => $job['status'] === 'published'));
        $pdfs = [];
        foreach (['en', 'th'] as $lang) {
            $pdfs[$lang] = file_get_contents(__DIR__."/samples/$lang.pdf");
        }
        for ($i = 0; $i < 800; $i++) {
            $user = self::FIRST_CANDIDATE + $i;
            foreach ($i < 400 ? ['en', 'th'] : [$i % 2 ? 'th' : 'en'] as $lang) {
                $path = "demo/$user/$lang.pdf";
                if (! Storage::disk('local')->put($path, $pdfs[$lang])) {
                    throw new RuntimeException("Cannot write $path");
                }
                $this->add('saved_resumes', [
                    'applicant_id' => $user,
                    'path' => $path,
                    'original_name' => $lang === 'th' ? 'เรซูเม่-ภาษาไทย.pdf' : 'Resume-English.pdf',
                    'mime_type' => 'application/pdf',
                    'size' => strlen($pdfs[$lang]),
                    'created_at' => $this->now->subDays(15),
                ]);
            }
            $this->add('application_goals', ['user_id' => $user, 'target' => 5 + $i % 6, 'notify' => false]);
            for ($j = 0; $j < ($i < 400 ? 3 : 2); $j++) {
                $job = $published[($i * 3 + 40 + $j) % count($published)];
                $this->add('saved_job_listings', [
                    'user_id' => $user,
                    'job_listing_id' => $job['id'],
                    'note' => ($i + $j) % 2 ? 'สอบถามเรื่องเวลาทำงาน' : 'Ask about flexible hours',
                    'priority' => 'high',
                    'created_at' => $this->now->subDays($j),
                    'updated_at' => $this->now,
                ]);
                $this->add('recent_views', ['user_id' => $user, 'job_listing_id' => $job['id'], 'seen_at' => $this->now->subHours($j + 1)]);
            }
            if ($i < 250) {
                foreach (['Bangkok', 'เชียงใหม่'] as $location) {
                    $this->add('saved_job_searches', [
                        'user_id' => $user,
                        'name' => $location === 'Bangkok' ? 'Bangkok opportunities' : 'งานในเชียงใหม่',
                        'filters' => json_encode(['location' => $location], JSON_THROW_ON_ERROR),
                    ]);
                }
            }
            if ($i < 100) {
                $this->add('job_application_drafts', [
                    'applicant_id' => $user,
                    'job_listing_id' => $published[($i + 80) % count($published)]['id'],
                    'cover_letter' => $i % 2 ? 'สนใจสมัครงานนี้เพราะมีประสบการณ์ที่ตรงกับตำแหน่ง' : 'I am interested in this position because of my experience with regional teams.',
                    'revision' => 1,
                    'updated_at' => $this->now,
                ]);
            }
        }
        $this->flush();
    }

    private function applications(): void
    {
        $listings = array_values(array_filter($this->jobs, fn ($job) => $job['status'] !== 'draft' && $job['id'] <= 480));
        $batch = [];
        $interviews = 0;
        $offers = 0;
        for ($i = 0; $i < 5000; $i++) {
            // Reserve sixteen different jobs for each featured account. Keep the newest listings free for new applications.
            $featured = $i < 32;
            $index = $featured ? $i % 16 : $i - 32;
            $candidate = self::FIRST_CANDIDATE + ($featured ? intdiv($i, 16) : 2 + $index % 798);
            $job = $listings[$index % count($listings)];
            $th = ($index + intdiv($index, count($listings))) % 2 === 1;
            $applied = $this->now->subDays(14 + $index % 20)->subMinutes($index % 600);
            $offer = $featured ? $index < 6 : $offers < 300;
            $interview = $featured ? $index < 11 : $interviews < 1000;
            $offerStatus = $offer ? ['pending', 'accepted', 'declined', 'revoked', 'expired', 'cancelled'][$offers % 6] : null;
            $status = match (true) {
                $offerStatus === 'accepted' => 'hired',
                $interview => 'shortlisted',
                default => ['submitted', 'reviewing', 'rejected', 'withdrawn'][($index + intdiv($index, count($listings))) % 4],
            };
            $changed = $status === 'hired' ? $this->now->subDays(2) : $applied->addDays(1);
            $id = $i + 1;
            $this->add('job_applications', [
                'id' => $id,
                'job_listing_id' => $job['id'],
                'applicant_id' => $candidate,
                'status' => $status,
                'status_changed_at' => $status === 'submitted' ? $applied : $changed,
                'created_at' => $applied,
                'updated_at' => $changed,
                'withdrawn_at' => $status === 'withdrawn' ? $changed : null,
                'career_profile' => $this->profiles[$candidate],
                'cover_letter' => $th ? "สนใจตำแหน่ง {$job['title']} มีประสบการณ์ทำงานร่วมกับทีมหลายสาขา พร้อมนำเสนอผลงานในการสัมภาษณ์" : "I would like to apply for {$job['title']}. I have experience coordinating across teams and can share work samples.",
                'source' => $th ? 'thai-careers' : 'open-day',
            ]);

            $batch[$id] = [$candidate, $job, $th, $applied, $status, $changed, $interview ? ++$interviews : null, $offerStatus];
            if ($offer) {
                $offers++;
            }
            if (count($batch) === 40 || $i === 4999) {
                $this->flush();
                foreach ($batch as $application => $data) {
                    $this->workflow($application, ...$data);
                }
                $this->flush();
                $batch = [];
            }
        }
    }

    private function workflow(int $id, int $candidate, array $job, bool $th, CarbonImmutable $applied, string $status, CarbonImmutable $changed, ?int $interview, ?string $offer): void
    {
        $owner = $job['employer_id'];
        $events = ['submitted' => $applied];
        if ($status === 'hired') {
            $events['shortlisted'] = $applied->addDay();
        }
        if ($status !== 'submitted') {
            $events[$status] = $changed;
        }
        foreach ($events as $stage => $date) {
            $this->add('job_application_timeline_events', ['job_application_id' => $id, 'type' => 'application_'.$stage, 'occurred_at' => $date]);
        }
        $question = $th ? 'ขอทราบขั้นตอนการคัดเลือกและกำหนดการสัมภาษณ์ได้ไหมคะ' : 'Could you share the next steps and interview schedule?';
        $reply = $th ? 'ขอบคุณที่สมัครงาน ทีมจะตรวจสอบเอกสารและแจ้งผลผ่านระบบ' : 'Thanks for applying. Our team will review your documents and follow up here.';
        foreach ([$candidate => $question, $owner => $reply] as $author => $text) {
            $this->add('application_messages', [
                'job_application_id' => $id,
                'author_id' => $author,
                'author_name' => $this->users[$author]['name'],
                'author_role' => $this->users[$author]['role'],
                'client_key' => Str::uuid()->toString(),
                'body' => $text,
                'created_at' => $applied->addHours($author === $owner ? 4 : 1),
            ]);
        }
        $recipient = $id % 3 === 0 ? $owner : $candidate;
        $user = new User(['locale' => $th ? 'th' : 'en']);
        $notice = new ApplicationMessageReceived($id, $job['title'], $this->users[$recipient]['role'], $recipient === $owner ? $owner : null);
        $this->add('notifications', [
            'id' => Str::uuid()->toString(),
            'type' => ApplicationMessageReceived::class,
            'notifiable_type' => User::class,
            'notifiable_id' => $recipient,
            'data' => json_encode($notice->toArray($user), JSON_THROW_ON_ERROR),
            'created_at' => $applied->addHours(4),
            'updated_at' => $applied->addHours(4),
            'read_at' => $id % 4 === 0 ? $applied->addHours(6) : null,
        ]);
        if ($interview !== null) {
            $this->meeting($interview, $id, $job, $candidate, $th, $offer !== null, $applied);
        }
        if ($offer !== null) {
            $this->offer($id, $offer, $th, $job['salary_minimum']);
        }
    }

    private function meeting(int $id, int $application, array $job, int $candidate, bool $th, bool $offered, CarbonImmutable $applied): void
    {
        $owner = $job['employer_id'];
        $stage = $offered ? 'completed' : ['scheduled', 'confirmed', 'declined', 'cancelled', 'no_show'][($id - 1) % 5];
        $date = in_array($stage, ['scheduled', 'confirmed'], true) ? $this->now->addDays(1 + $id % 14) : $this->now->subDays(6 + $id % 4);
        $date = $date->setTime(2 + $id % 8, 0);
        $this->add('interviews', [
            'id' => $id,
            'job_application_id' => $application,
            'employer_id' => $owner,
            'candidate_id' => $candidate,
            'scheduled_at' => $date,
            'duration_minutes' => 45,
            'timezone' => 'Asia/Bangkok',
            'location' => $th ? 'ห้องประชุม ชั้น 3' : 'Meeting room, level 3',
            'notes' => $th ? 'กรุณาเตรียมตัวอย่างผลงานหนึ่งชิ้น' : 'Please bring one example of your work.',
            'status' => $stage,
            'created_at' => $applied->addDays(2),
            'updated_at' => $this->now,
            'confirmed_at' => in_array($stage, ['confirmed', 'completed', 'no_show'], true) ? $applied->addDays(3) : null,
            'declined_at' => $stage === 'declined' ? $applied->addDays(3) : null,
            'cancelled_at' => $stage === 'cancelled' ? $applied->addDays(3) : null,
            'completed_at' => $stage === 'completed' ? $date->addHour() : null,
            'no_show_at' => $stage === 'no_show' ? $date->addHour() : null,
        ]);
        $this->add('recruiter_notes', [
            'job_application_id' => $application,
            'author_id' => $owner,
            'author_name' => $this->users[$owner]['name'],
            'body' => $th ? 'ทบทวนผลงานและสอบถามวันเริ่มงาน' : 'Review portfolio and check start date.',
            'created_at' => $applied->addDays(2),
        ]);
        if ($stage !== 'completed') {
            return;
        }
        $comment = $th ? 'อธิบายวิธีแก้ปัญหาได้ชัดเจน พร้อมยกตัวอย่างงานจริง' : 'Explained the solution clearly with a practical example.';
        $this->add('interview_feedback', [
            'interview_id' => $id,
            'author_id' => $owner,
            'author_name' => $this->users[$owner]['name'],
            'score' => 4,
            'body' => $comment,
            'created_at' => $date->addHours(2),
        ]);
        $this->add('interview_scorecards', [
            'interview_id' => $id,
            'author_id' => $owner,
            'rubric_id' => $job['id'],
            'answers' => json_encode([['score' => 4,
                'reason' => $comment]], JSON_THROW_ON_ERROR),
        ]);
    }

    private function offer(int $application, string $status, bool $th, int $salary): void
    {
        $key = bin2hex(random_bytes(16));
        $this->add('job_offers', [
            'job_application_id' => $application,
            'offer_key' => $key,
            'terms' => $th ? "เงินเดือน $salary บาท มีประกันสุขภาพและวันหยุดพักผ่อน 15 วัน" : "Monthly salary of THB $salary with health insurance and 15 days of paid leave.",
            'status' => $status,
            'sent_at' => $this->now->subDays(5),
            'resolved_at' => $status === 'pending' ? null : $this->now->subDays(2),
            'expires_at' => $status === 'expired' ? $this->now->subDays(2) : $this->now->addDays(7),
        ]);
        if ($status === 'accepted') {
            foreach (['employer' => 'Prepare laptop / เตรียมคอมพิวเตอร์', 'jobseeker' => 'Confirm start date / ยืนยันวันเริ่มงาน'] as $role => $title) {
                $this->add('onboarding_tasks', [
                    'job_application_id' => $application,
                    'offer_key' => $key,
                    'responsible' => $role,
                    'title' => $title,
                    'due_on' => $this->now->addDays(5)->toDateString(),
                    'completed_at' => $role === 'employer' ? $this->now->subDay() : null,
                    'position' => 1,
                ]);
            }
        }
    }

    private function recruiting(): void
    {
        foreach ($this->jobs as $id => $job) {
            if ($job['status'] === 'draft') {
                continue;
            }
            $th = $id % 2 === 0;
            $this->add('interview_rubrics', [
                'id' => $id,
                'job_listing_id' => $id,
                'criteria' => json_encode([$th ? 'การสื่อสาร' : 'Communication'], JSON_THROW_ON_ERROR),
            ]);
            if ($id % 5 === 1 || $id % 5 === 2) {
                $draft = [
                    'title' => $job['title'],
                    'description' => $job['description'],
                    'location' => $job['location'],
                    'employmentType' => $job['employment_type'],
                    'workMode' => $job['work_mode'],
                    'category' => $job['category'],
                    'salaryMinimum' => $job['salary_minimum'],
                    'salaryMaximum' => $job['salary_maximum'],
                    'hiringTarget' => null,
                    'applicationDeadline' => null,
                    'screeningQuestions' => [],
                ];
                $this->add('job_listing_templates', [
                    'employer_id' => $job['employer_id'],
                    'name' => $job['title'],
                    'draft' => json_encode($draft, JSON_THROW_ON_ERROR),
                ]);
            }
            if ($id > 480) {
                continue;
            }
            $visit = Str::uuid()->toString();
            foreach (['opened', 'started'] as $event) {
                $this->add('recruiting_campaign_events', [
                    'job_listing_id' => $id,
                    'campaign' => $th ? 'thai-careers' : 'open-day',
                    'visit_key' => $visit,
                    'event' => $event,
                    'occurred_at' => $this->now->subDays(36),
                ]);
            }
            if ($id < 30 && $job['status'] === 'published') {
                $this->add('job_listing_reports', [
                    'job_listing_id' => $id,
                    'reporter_id' => 998,
                    'category' => 'misleading',
                    'details' => $th ? 'กรุณาตรวจสอบช่วงเงินเดือนกับรายละเอียดงาน' : 'Please check the salary range against the job description.',
                    'reported_title' => $job['title'],
                    'reported_description' => $job['description'],
                    'created_at' => $this->now->subDay(),
                ]);
            }
        }
        foreach ([998, 999] as $target) {
            foreach (['user_suspended', 'user_reactivated'] as $i => $action) {
                $this->add('admin_audit_entries', [
                    'actor_user_id' => 1,
                    'actor_name' => $this->users[1]['name'],
                    'actor_email' => $this->users[1]['email'],
                    'target_user_id' => $target,
                    'target_name' => $this->users[$target]['name'],
                    'target_email' => $this->users[$target]['email'],
                    'action' => $action,
                    'previous_value' => $i ? 'suspended' : 'active',
                    'new_value' => $i ? 'active' : 'suspended',
                    'created_at' => $this->now->subDays(8 - $i),
                ]);
            }
        }
        $this->flush();
    }
}
