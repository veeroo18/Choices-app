<?php
declare(strict_types=1);

/** What the app downloads. Only signed-off stories get in here, never drafts, comments or names. */
final class Release
{
    public function __construct(private readonly Store $store)
    {
    }

    /** Writes the release that the last step of the record made. Call this inside `locked`. */
    public function write(array $state): void
    {
        $number = count($state['releases']);
        $at = $state['releases'][$number - 1]['at'];
        $this->store->run('UPDATE clips SET public = 0 WHERE public = 1');
        $stories = [];
        $audio = [];
        // The app plays the stories of a subject in this order, one a week, so a new one always comes last.
        foreach ($state['released'] as $id) {
            $first = Rules::story($state, $id);
            $version = $state['live'][$id] ?? null;
            if ($version === null) {
                continue;
            }
            $stories[] = ($version === 1 ? $first : $state['edits'][$id][$version - 2]) + ['version' => $version];
            $clips = isset($state['audio'][$id]) ? $this->publish($id, $version, $state['audio'][$id]) : [];
            if ($clips) {
                $audio[$id] = $clips;
            }
        }
        $translations = [];
        foreach ($state['liveTranslations'] as $language => $versions) {
            foreach ($versions as $id => $version) {
                $texts = $state['translations'][$language][$id][$version - 1];
                // One that was made from an earlier text would not be shown.
                if ($texts['of'] === ($state['live'][$id] ?? null)) {
                    $translations[$language][$id] = ['version' => $version] + $texts;
                }
            }
        }
        $body = Store::json([
            'format' => 1,
            'number' => $number,
            'at' => $at,
            'stories' => $stories,
            'withdrawn' => array_map('strval', array_keys($state['withdrawn'])),
            'audio' => (object) $audio,
            'translations' => (object) $translations,
        ]);
        $this->store->run('INSERT INTO releases (number, at, hash, body) VALUES (?, ?, ?, ?)', [$number, $at, hash('sha256', $body), $body]);
    }

    /**
     * The release cut up, so that a player downloads one age set in one language: `8-12` holds the English
     * stories and `8-12-mr` their Marathi texts. The parts are made from the whole file the first time
     * someone asks. So they can be thrown away, and an older version of this site needs to know nothing of them.
     *
     * @return array{withdrawn: list<string>, parts: array<string, array{file: string, sha256: string}>}
     */
    private function index(int $number): array
    {
        $made = $this->part($number, 'index');
        if ($made !== null) {
            return json_decode($made, true, 512, JSON_THROW_ON_ERROR);
        }
        $release = json_decode($this->whole($number), true, 512, JSON_THROW_ON_ERROR);
        $cut = [];
        $ages = [];
        foreach ($release['stories'] as $story) {
            $ages[$story['id']] = $story['ageSet'];
            $cut[$story['ageSet']]['stories'][] = $story;
        }
        foreach ($release['translations'] ?? [] as $language => $texts) {
            foreach ($texts as $id => $text) {
                if (isset($ages[$id])) {
                    $cut["{$ages[$id]}-$language"]['translations'][$language][$id] = $text;
                }
            }
        }
        // Two players can ask at the same time, and both make the same.
        $keep = fn (string $name, string $body) => $this->store
            ->run('INSERT IGNORE INTO release_parts (number, name, body) VALUES (?, ?, ?)', [$number, $name, $body]);
        $index = ['withdrawn' => $release['withdrawn'], 'parts' => []];
        foreach ($cut as $name => $part) {
            // Without the number, so that the app sees when a release left a part as it was.
            $body = Store::json(['format' => 1] + $part);
            $hash = hash('sha256', $body);
            $index['parts'][$name] = ['file' => "release-$number-$name-" . substr($hash, 0, 12) . '.json', 'sha256' => $hash];
            $keep($name, $body);
        }
        $keep('index', Store::json($index));
        $this->store->run('DELETE FROM release_parts WHERE number < ?', [$number]);
        return $index;
    }

    private function part(int $number, string $name): ?string
    {
        $body = $this->store->run('SELECT body FROM release_parts WHERE number = ? AND name = ?', [$number, $name])->fetchColumn();
        return $body === false ? null : $body;
    }

    private function whole(int $number): string
    {
        return $this->store->run('SELECT body FROM releases WHERE number = ?', [$number])->fetchColumn();
    }

    /** Opens the files of one recording to everyone, and returns their names by clip. */
    private function publish(string $id, int $version, string $made): array
    {
        $where = 'story = ? AND version = ? AND made = ?';
        $this->store->run("UPDATE clips SET public = 1 WHERE $where", [$id, $version, $made]);
        $names = [];
        foreach ($this->store->run("SELECT clip, hash FROM clips WHERE $where ORDER BY clip", [$id, $version, $made])->fetchAll() as $row) {
            $names[$row['clip']] = $row['hash'];
        }
        return $names;
    }

    /** Answers the app. Everyone can read these, and none of them says who or what it is for. */
    public function send(string $path): void
    {
        header('Access-Control-Allow-Origin: *');
        header('Cross-Origin-Resource-Policy: cross-origin');
        header('Cache-Control: no-cache');
        header('Content-Type: application/json');
        $latest = $this->store->run('SELECT number, at, hash FROM releases ORDER BY number DESC LIMIT 1')->fetch();
        // Before the first release the number is 0, and the app keeps the stories it came with.
        $file = $latest ? "release-{$latest['number']}-" . substr($latest['hash'], 0, 12) . '.json' : null;
        if ($path === 'latest.json') {
            $index = $latest ? $this->index((int) $latest['number']) : ['withdrawn' => [], 'parts' => []];
            echo Store::json([
                'format' => 1,
                'number' => $latest['number'] ?? 0,
                'at' => $latest['at'] ?? null,
                // The whole release, for apps from before there were parts.
                'file' => $file,
                'sha256' => $latest['hash'] ?? null,
                'withdrawn' => $index['withdrawn'],
                'parts' => (object) $index['parts'],
            ]);
            return;
        }
        // Only the newest release, so that a story that was taken out is gone.
        if ($file !== null && $path === $file) {
            echo $this->whole((int) $latest['number']);
            return;
        }
        if ($latest && preg_match('/^release-\d+-(\d+-\d+(?:-[a-z]{2})?)-[0-9a-f]{12}\.json$/D', $path, $match)
            && $path === ($this->index((int) $latest['number'])['parts'][$match[1]]['file'] ?? null)) {
            echo $this->part((int) $latest['number'], $match[1]);
            return;
        }
        if (preg_match('#^audio/([0-9a-f]{64})\.mp3$#D', $path, $match)) {
            $body = $this->store->run('SELECT body FROM clips WHERE hash = ? AND public = 1 LIMIT 1', [$match[1]])->fetchColumn();
            if ($body !== false) {
                header('Content-Type: audio/mpeg');
                header('Cache-Control: public, max-age=31536000, immutable');
                echo $body;
                return;
            }
        }
        http_response_code(404);
        echo '{"error":"Not found"}';
    }
}
