<?php
declare(strict_types=1);

/**
 * What the app may measure, and what it sends. The totals say nothing about who played. Only the paths
 * of adults who said yes have a pet name, and a random number to delete them by. No address or cookie is stored.
 */
final class Analytics
{
    /** The app sends nothing at all for the ages under 18, so they are not accepted here either. */
    private const AGES = ['18-40', '41-75'];
    private const LANGUAGES = ['en', 'mr', 'hi'];
    /** The start, the swipes before the last one, and the ending. The same as `STEPS` in `src/sharing/totals.ts`. */
    private const STEPS = ['start', '1', '2', '3', '4', 'end'];
    private const DEFAULTS = [
        'google' => ['id' => '', 'on' => false],
        'meta' => ['id' => '', 'on' => false],
        'counts' => true,
        'errors' => true,
        'path' => true,
    ];
    private const IDS = ['google' => '/^G-[A-Z0-9]{4,20}$/D', 'meta' => '/^[0-9]{10,20}$/D'];
    private const APP = 'https://choices.webio.in';
    private const MAX_FAULTS = 200;
    private const FAULT_DAYS = 90;
    /** Players, and rows for each of them, so that nobody can fill the database. */
    private const MAX_PATHS = 5_000;
    private const MAX_STEPS = 1_000;
    private const PATH_DAYS = 90;

    public function __construct(private readonly Store $store, private readonly array $config)
    {
    }

    public function settings(): array
    {
        $saved = $this->store->run("SELECT v FROM app_settings WHERE k = 'analytics'")->fetchColumn();
        return ($saved === false ? [] : json_decode($saved, true, 8, JSON_THROW_ON_ERROR)) + self::DEFAULTS;
    }

    /** Takes only settings of a known shape. An id is all that is stored, never code. */
    public function save(mixed $sent): void
    {
        $clean = [];
        foreach (self::IDS as $service => $pattern) {
            $id = $sent[$service]['id'] ?? null;
            $on = $sent[$service]['on'] ?? null;
            if (!is_string($id) || !is_bool($on) || ($id !== '' && !preg_match($pattern, $id))) {
                throw new Refused('One of the ids does not look right. Nothing was saved.');
            }
            if ($on && $id === '') {
                throw new Refused('Add the id before you switch it on. Nothing was saved.');
            }
            $clean[$service] = ['id' => $id, 'on' => $on];
        }
        foreach (['counts', 'errors'] as $key) {
            if (!is_bool($sent[$key] ?? null)) {
                throw new Refused('This could not be read.', 400);
            }
            $clean[$key] = $sent[$key];
        }
        // Missing in a page that was opened before this came.
        $clean['path'] = ($sent['path'] ?? null) === true;
        $this->store->run("REPLACE INTO app_settings (k, v) VALUES ('analytics', ?)", [Store::json($clean)]);
    }

    /** What the app reads. Something that is off is left out, with its id. */
    public function sendSettings(): void
    {
        $this->openToApp('*');
        header('Cache-Control: no-cache');
        $settings = $this->settings();
        $id = fn (string $service) => $settings[$service]['on'] ? $settings[$service]['id'] : null;
        echo Store::json([
            'format' => 1,
            'google' => $id('google'),
            'meta' => $id('meta'),
            'counts' => $settings['counts'],
            'errors' => $settings['errors'],
            'path' => $settings['path'],
        ]);
    }

    /** Adds one to a total, notes a fault, or adds to or deletes a path. This is open to everyone, so it accepts only known values. */
    public function receive(string $path): void
    {
        $app = $this->config['app'] ?? self::APP;
        if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $app) {
            throw new Refused('Not found', 404);
        }
        $this->openToApp($app);
        $sent = json_decode((string) file_get_contents('php://input', length: 2_001), true, 4);
        $text = fn (string $key) => is_string($sent[$key] ?? null) ? $sent[$key] : '';
        if ($path === '/release/feedback') {
            $this->feedback($text, $sent);
            echo '{}';
            return;
        }
        $settings = $this->settings();
        match ($path) {
            '/release/count' => $settings['counts'] && $this->count($text),
            '/release/fault' => $settings['errors'] && $this->fault($text),
            '/release/path' => $settings['path'] && $this->path($text),
            // Also while it is switched off: a no always counts.
            '/release/forget' => $this->store->run('DELETE FROM paths WHERE id = ?', [$text('id')]),
            default => throw new Refused('Not found', 404),
        };
        echo '{}';
    }

    /** The totals of the last days and the newest faults, for the admin. */
    public function report(int $days): array
    {
        $days = in_array($days, [7, 30, 90], true) ? $days : 30;
        $from = self::today()->modify('-' . ($days - 1) . ' days')->format('Y-m-d');
        $this->deleteOld();
        return [
            'settings' => $this->settings(),
            'days' => $days,
            'visits' => $this->totals('SELECT age, detail AS language, SUM(n) AS n FROM totals WHERE step = \'visit\' AND day >= ? GROUP BY age, detail', $from),
            'steps' => $this->totals('SELECT age, detail AS story, step, SUM(n) AS n FROM totals WHERE step <> \'visit\' AND day >= ? GROUP BY age, detail, step', $from),
            'faults' => $this->store->run('SELECT message, place, browser, last, n FROM faults ORDER BY last DESC LIMIT 30')->fetchAll(),
            'players' => $this->players($from),
        ];
    }

    private function totals(string $sql, string $from): array
    {
        return array_map(fn ($row) => ['n' => (int) $row['n']] + $row, $this->store->run($sql, [$from])->fetchAll());
    }

    /** Those who played in these days, the latest first, each with everything they did since they said yes. */
    private function players(string $from): array
    {
        $rows = $this->store->run(
            'SELECT p.id, p.name, p.age, p.last, s.day, s.step, s.detail
             FROM (SELECT * FROM paths WHERE last >= ? ORDER BY last DESC, name, id LIMIT 200) p
             JOIN path_steps s ON s.id = p.id ORDER BY p.last DESC, p.name, p.id, s.day',
            [$from],
        )->fetchAll();
        $players = [];
        foreach ($rows as $row) {
            ['id' => $id, 'step' => $step, 'detail' => $detail] = $row;
            $players[$id] ??= ['name' => $row['name'], 'age' => $row['age'], 'last' => $row['last'], 'days' => [], 'stories' => []];
            if ($step === 'visit') {
                $players[$id]['days'][$row['day']] = true;
                $players[$id]['language'] = $detail;
            } else {
                $players[$id]['stories'][$detail][] = $step;
            }
        }
        // The number stays here: whoever has it can delete the path.
        return array_values(array_map(fn ($p) => [
            'name' => $p['name'],
            'age' => $p['age'],
            'language' => $p['language'] ?? null,
            'last' => $p['last'],
            'days' => count($p['days']),
            'stories' => array_map(fn ($story, $steps) => [
                'story' => $story,
                'step' => self::STEPS[max(array_map(fn ($s) => (int) array_search((string) $s, self::STEPS, true), $steps))],
            ], array_keys($p['stories']), $p['stories']),
        ], $players));
    }

    private function deleteOld(): void
    {
        $this->store->run('DELETE FROM faults WHERE last < ?', [
            (new DateTimeImmutable('-' . self::FAULT_DAYS . ' days', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s\Z'),
        ]);
        $this->store->run('DELETE FROM paths WHERE last < ?', [
            self::today()->modify('-' . self::PATH_DAYS . ' days')->format('Y-m-d'),
        ]);
    }

    /** The age, and what was opened or played. Refuses anything that the app doesn't send. */
    private function step(callable $text): array
    {
        $step = $text('step');
        $age = $text('age');
        $detail = $step === 'visit' ? $text('language') : $text('story');
        $known = $step === 'visit'
            ? in_array($detail, self::LANGUAGES, true)
            : in_array($step, self::STEPS, true) && $this->isStory($detail, $age);
        if (!$known || !in_array($age, self::AGES, true)) {
            throw new Refused('This could not be read.', 400);
        }
        return [$age, $step, $detail];
    }

    private function count(callable $text): void
    {
        $this->store->run(
            'INSERT INTO totals (day, age, step, detail, n) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE n = n + 1',
            [self::today()->format('Y-m-d'), ...$this->step($text)],
        );
    }

    private function path(callable $text): void
    {
        [$age, $step, $detail] = $this->step($text);
        $id = $text('id');
        $name = mb_substr(trim(preg_replace('/[\p{Cc}\s]+/u', ' ', $text('name')) ?? ''), 0, 24);
        if (!preg_match('/^[a-f0-9]{32}$/D', $id) || $name === '') {
            throw new Refused('This could not be read.', 400);
        }
        $this->deleteOld();
        $today = self::today()->format('Y-m-d');
        $known = $this->store->run('SELECT 1 FROM paths WHERE id = ?', [$id])->fetch();
        if (!$known && $this->store->run('SELECT COUNT(*) FROM paths')->fetchColumn() >= self::MAX_PATHS) {
            return;
        }
        if ($this->store->run('SELECT COUNT(*) FROM path_steps WHERE id = ?', [$id])->fetchColumn() >= self::MAX_STEPS) {
            return;
        }
        $this->store->run(
            'INSERT INTO paths (id, name, age, last) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), last = VALUES(last)',
            [$id, $name, $age, $today],
        );
        $this->store->run('INSERT IGNORE INTO path_steps (id, day, step, detail) VALUES (?, ?, ?, ?)', [$id, $today, $step, $detail]);
    }

    /** Someone pressed Send, so this doesn't depend on the settings above. */
    private function feedback(callable $text, mixed $sent): void
    {
        $age = $text('age');
        $language = $text('language');
        if (!in_array($age, self::AGES, true) || !in_array($language, self::LANGUAGES, true) || !$this->isStory($text('story'), $age)) {
            throw new Refused('This could not be read.', 400);
        }
        (new PlayerFeedback($this->store))->add($text('story'), $sent['version'] ?? null, $age, $language, $sent['kinds'] ?? null, $text('note'));
    }

    /** One of the stories that the app came with, or one of the newest release. */
    private function isStory(string $id, string $age): bool
    {
        $release = $this->store->run('SELECT body FROM releases ORDER BY number DESC LIMIT 1')->fetchColumn();
        $stories = [
            ...json_decode(file_get_contents(dirname(__DIR__) . '/first-month.json'), true, 32, JSON_THROW_ON_ERROR),
            ...($release === false ? [] : json_decode($release, true, 32, JSON_THROW_ON_ERROR)['stories']),
        ];
        foreach ($stories as $story) {
            if ($story['id'] === $id) {
                return $story['ageSet'] === $age;
            }
        }
        return false;
    }

    private function fault(callable $text): void
    {
        $cut = fn (string $value, int $length) => mb_substr(trim(preg_replace('/[\p{C}\s]+/u', ' ', $value) ?? ''), 0, $length);
        $message = $cut($text('message'), 200);
        $place = $cut($text('place'), 200);
        $browser = $cut($text('browser'), 40);
        if ($message === '') {
            throw new Refused('This could not be read.', 400);
        }
        $now = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s\Z');
        $this->deleteOld();
        $key = hash('sha256', Store::json([$message, $place, $browser]));
        $again = $this->store->run('UPDATE faults SET n = n + 1, last = ? WHERE id = ?', [$now, $key])->rowCount();
        if (!$again && $this->store->run('SELECT COUNT(*) FROM faults')->fetchColumn() < self::MAX_FAULTS) {
            $this->store->run(
                'INSERT INTO faults (id, message, place, browser, last, n) VALUES (?, ?, ?, ?, ?, 1)
                 ON DUPLICATE KEY UPDATE n = n + 1',
                [$key, $message, $place, $browser, $now],
            );
        }
    }

    /** Days begin at midnight in India, where the players are. */
    public static function today(): DateTimeImmutable
    {
        return new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata'));
    }

    private function openToApp(string $origin): void
    {
        header("Access-Control-Allow-Origin: $origin");
        header('Cross-Origin-Resource-Policy: cross-origin');
    }
}
