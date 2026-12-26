<?php
declare(strict_types=1);

/**
 * Saves working out the state from the first step on, and sending every text, at each request. All of
 * it is made from the record. Its tables can be deleted together: the next requests make them again. A version
 * of the site that does not know these tables can go on adding steps, and this catches up later.
 *
 * In a light state or step, a text has only its title and what the rules look at. `fill` puts it back.
 */
final class Kept
{
    public const TABLES = [
        "CREATE TABLE IF NOT EXISTS kept_state (
            k TINYINT PRIMARY KEY, step INT UNSIGNED NOT NULL, rules CHAR(64) NOT NULL, body MEDIUMTEXT NOT NULL)",
        "CREATE TABLE IF NOT EXISTS kept_texts (
            story VARCHAR(100) NOT NULL, language CHAR(2) NOT NULL, version INT UNSIGNED NOT NULL, body MEDIUMTEXT NOT NULL,
            PRIMARY KEY (story, language, version))",
        // The steps as `/api/steps` sends them.
        "CREATE TABLE IF NOT EXISTS kept_steps (
            id INT UNSIGNED PRIMARY KEY, at CHAR(24) NOT NULL, person VARCHAR(40) NOT NULL, action MEDIUMTEXT NOT NULL)",
    ];
    /** So many steps are worked out again at each request, before the state is kept anew. */
    private const BEHIND = 50;
    /** Rows read at a time, so that the texts of years are never in memory together. */
    private const ROWS = 200;

    public function __construct(private readonly Store $store)
    {
    }

    /** The state after the last step, light except for texts from the newest steps. */
    public function state(): array
    {
        [$last, $state] = $this->read();
        $steps = [];
        do {
            $rows = $this->store->run('SELECT * FROM events WHERE id > ? ORDER BY id LIMIT ' . self::ROWS, [$last])->fetchAll();
            foreach ($rows as $row) {
                $action = json_decode($row['action'], true, 32, JSON_THROW_ON_ERROR);
                if (in_array($action['type'], ['edit', 'translate'], true)) {
                    $state = $this->fill($state, [$action['storyId']]);
                }
                $me = Rules::person($state, $row['person']) ?? Rules::SITE;
                $state = Rules::reduce($state, $action, $me, $row['at'])
                    ?? throw new LogicException("Step {$row['id']} of the record does not follow the rules");
                $last = (int) $row['id'];
                $steps[] = ['action' => Store::json(self::light($action))] + $row;
            }
            if (count($steps) >= self::BEHIND) {
                $state = $this->keep($last, $state, $steps);
                $steps = [];
            }
        } while (count($rows) === self::ROWS);
        return $state;
    }

    /** The state with every version of the texts of these stories. */
    public function fill(array $state, array $ids): array
    {
        $ids = array_flip(array_filter($ids, is_string(...)));
        $places = [];
        foreach ($state['stories'] as $i => $story) {
            if (isset($ids[$story['id']])) {
                $places[$story['id']] = $i;
            }
        }
        foreach (array_chunk(array_map(strval(...), array_keys($places)), self::ROWS) as $some) {
            $marks = implode(',', array_fill(0, count($some), '?'));
            $rows = $this->store->run("SELECT * FROM kept_texts WHERE story IN ($marks)", $some);
            while ($row = $rows->fetch()) {
                ['story' => $id, 'language' => $language, 'version' => $version] = $row;
                $text = json_decode($row['body'], true, 32, JSON_THROW_ON_ERROR);
                // A text can come from a step after this state.
                if ($language === 'en' && $version === 1) {
                    $state['stories'][$places[$id]] = $text;
                } elseif ($language === 'en' && isset($state['edits'][$id][$version - 2])) {
                    $state['edits'][$id][$version - 2] = $text;
                } elseif (isset($state['translations'][$language][$id][$version - 1])) {
                    $state['translations'][$language][$id][$version - 1] = $text;
                }
            }
        }
        return $state;
    }

    /** The light steps after a number, for this person. */
    public function steps(int $after, array $me): array
    {
        [$last] = $this->read();
        $kept = $this->store->run('SELECT * FROM kept_steps WHERE id > ? AND id <= ? ORDER BY id', [$after, $last])->fetchAll();
        $new = $this->store->run('SELECT * FROM events WHERE id > ? ORDER BY id', [max($after, $last)])->fetchAll();
        foreach ($new as &$row) {
            $row['action'] = Store::json(self::light(json_decode($row['action'], true, 32, JSON_THROW_ON_ERROR)));
        }
        return Store::lines([...$kept, ...$new], $me);
    }

    /** A step without its texts. The pages work out the same state from it, except for the texts. */
    public static function light(array $action): array
    {
        switch ($action['type']) {
            case 'addStories':
                $action['stories'] = array_map(self::lightStory(...), $action['stories']);
                break;
            case 'sendStory':
                $action['story'] = self::lightStory($action['story']);
                break;
            case 'addTranslations':
                $action['translations'] = array_map(self::lightTranslation(...), $action['translations']);
                break;
            case 'edit':
            case 'translate':
                $title = array_values(array_filter($action['changes'], fn ($change) => $change['path'] === ['title']));
                // “No change” has a meaning of its own, so another change still shows as one.
                $action['changes'] = $title || !$action['changes'] ? $title : [['path' => ['changed'], 'value' => 'yes']];
                break;
        }
        return $action;
    }

    private static function lightStory(array $story): array
    {
        return array_intersect_key($story, ['id' => 1, 'ageSet' => 1, 'subject' => 1, 'title' => 1]);
    }

    private static function lightTranslation(array $texts): array
    {
        return array_intersect_key($texts, ['of' => 1, 'title' => 1]);
    }

    /** @return array{int, array} the number of the last step in it, and the light state */
    private function read(): array
    {
        $row = $this->store->run('SELECT * FROM kept_state WHERE k = 1')->fetch();
        return $row && $row['rules'] === self::rules()
            ? [(int) $row['step'], json_decode($row['body'], true, 32, JSON_THROW_ON_ERROR)]
            : [0, Rules::EMPTY];
    }

    /** Another rule can lead to another state, so an update of the site starts from the first step. */
    private static function rules(): string
    {
        static $hash;
        return $hash ??= hash('sha256', hash_file('sha256', __DIR__ . '/Rules.php') . hash_file('sha256', __FILE__));
    }

    private function keep(int $last, array $state, array $steps): array
    {
        $texts = [];
        $take = function (array &$text, string $id, string $language, int $version, callable $light) use (&$texts): void {
            if (isset($text['cards'])) {
                $texts[] = [$id, $language, $version, Store::json($text)];
                $text = $light($text);
            }
        };
        foreach ($state['stories'] as &$story) {
            $take($story, $story['id'], 'en', 1, self::lightStory(...));
        }
        unset($story);
        foreach ($state['edits'] as $id => &$versions) {
            foreach ($versions as $i => &$text) {
                $take($text, (string) $id, 'en', $i + 2, self::lightStory(...));
            }
            unset($text);
        }
        unset($versions);
        foreach ($state['translations'] as $language => &$all) {
            foreach ($all as $id => &$versions) {
                foreach ($versions as $i => &$text) {
                    $take($text, (string) $id, $language, $i + 1, self::lightTranslation(...));
                }
                unset($text);
            }
            unset($versions);
        }
        unset($all);
        $write = function () use ($last, $state, $steps, $texts): void {
            foreach ($texts as $row) {
                $this->store->run('REPLACE INTO kept_texts (story, language, version, body) VALUES (?, ?, ?, ?)', $row);
            }
            $add = $this->store->db->prepare('REPLACE INTO kept_steps (id, at, person, action) VALUES (?, ?, ?, ?)');
            foreach ($steps as $row) {
                $add->execute([$row['id'], $row['at'], $row['person'], $row['action']]);
            }
            $this->store->run(
                'REPLACE INTO kept_state (k, step, rules, body) VALUES (1, ?, ?, ?)',
                [$last, self::rules(), Store::json($state)],
            );
        };
        $this->store->db->inTransaction() ? $write() : $this->store->locked($write);
        return $state;
    }
}
