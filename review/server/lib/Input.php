<?php
declare(strict_types=1);

/** Something the person can put right. The message is shown on the page. */
final class Refused extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 422)
    {
        parent::__construct($message);
    }
}

/** Turns what a browser sent into a step of a known shape. Nothing else gets into the record. */
final class Input
{
    private const ROLES = [
        'child-psychologist', 'psychologist', 'counsellor', 'finance-consultant', 'cyber-expert', 'health-expert', 'language-checker',
    ];
    private const SUBJECTS = ['cyber-security', 'finances', 'relations'];
    private const AGES = ['8-12', '13-17', '18-40', '41-75'];
    private const SKILLS = ['notice', 'widen', 'weigh', 'check'];
    private const HELPLINES = ['cyber-fraud', 'child'];
    private const MAX_SWIPES = 5;
    private const NOTES = ['review', 'suggestion', 'correction'];
    private const APP_QUESTIONS = ['idea', 'good', 'worry', 'change'];

    public static function action(mixed $raw, array $state): array
    {
        if (!is_array($raw)) {
            throw new Refused('That step is not known.');
        }
        $type = $raw['type'] ?? null;
        $storyId = fn () => self::text($raw, 'storyId', 100);
        switch ($type) {
            case 'addStories':
                return ['type' => $type, 'stories' => self::stories($raw['stories'] ?? null, $state)];
            case 'sendStory':
                return ['type' => $type, 'story' => self::stories([$raw['story'] ?? null], $state)[0]];
            case 'played':
                return ['type' => $type, 'storyId' => $storyId()];
            case 'vote':
                return ['type' => $type, 'id' => self::text($raw, 'id', 100), 'on' => self::yes($raw, 'on')];
            case 'idea':
                return ['type' => $type, 'text' => self::text($raw, 'text', 2000)];
            case 'choices':
                $c = is_array($raw['choices'] ?? null) ? $raw['choices'] : [];
                return ['type' => $type, 'choices' => ['listed' => self::yes($c, 'listed'), 'credit' => self::yes($c, 'credit')]];
            case 'fee':
                return ['type' => $type, 'talk' => self::yes($raw, 'talk')];
            case 'thank':
                return ['type' => $type, 'to' => self::text($raw, 'to', 40), 'text' => self::text($raw, 'text', 2000)];
            case 'limits':
                $l = is_array($raw['limits'] ?? null) ? $raw['limits'] : [];
                foreach (['vote', 'write'] as $key) {
                    if (!is_int($l[$key] ?? null) || $l[$key] < 1 || $l[$key] > 1000) {
                        throw new Refused('Choose a number of stories.');
                    }
                }
                return ['type' => $type, 'limits' => ['vote' => $l['vote'], 'write' => $l['write']]];
            case 'review':
                $approve = ($raw['verdict'] ?? null) === 'approve';
                return [
                    'type' => $type,
                    'storyId' => $storyId(),
                    'version' => self::number($raw, 'version'),
                    'verdict' => $approve ? 'approve' : 'changes',
                ] + ($approve ? [] : ['comment' => self::text($raw, 'comment', 2000)]);
            case 'comment':
                $id = $storyId();
                $part = self::part($raw, $id, $state);
                $text = self::text($raw, 'text', 2000);
                return ['type' => $type, 'storyId' => $id, 'part' => $part, 'text' => $text, 'must' => self::yes($raw, 'must')];
            case 'notes':
                $id = $storyId();
                $notes = [];
                foreach (is_array($raw['notes'] ?? null) ? array_slice($raw['notes'], 0, 40) : [] as $note) {
                    if (!is_array($note) || !in_array($note['kind'] ?? null, self::NOTES, true)) {
                        throw new Refused('That kind of note is not known.');
                    }
                    $part = self::part($note, $id, $state);
                    $notes[] = ['kind' => $note['kind'], 'part' => $part, 'text' => self::text($note, 'text', 2000)];
                }
                return ['type' => $type, 'storyId' => $id, 'version' => self::number($raw, 'version'), 'notes' => $notes];
            case 'feedback':
                $answers = [];
                foreach (self::APP_QUESTIONS as $key) {
                    if (isset($raw['answers'][$key])) {
                        $answers[$key] = self::text($raw['answers'], $key, 5000);
                    }
                }
                return ['type' => $type, 'answers' => $answers];
            case 'solve':
                return ['type' => $type, 'id' => self::text($raw, 'id', 20), 'done' => self::yes($raw, 'done')];
            case 'edit':
                $id = $storyId();
                if (!Rules::story($state, $id)) {
                    throw new Refused('That story does not exist.');
                }
                $changes = self::changes($raw['changes'] ?? null, Rules::textOf($state, $id));
                return ['type' => $type, 'storyId' => $id, 'version' => self::number($raw, 'version'), 'changes' => $changes];
            case 'addTranslations':
                return ['type' => $type, 'language' => self::language($raw), 'translations' => self::translations($raw, $state)];
            case 'translate':
                $id = $storyId();
                $story = Rules::story($state, $id) ?? throw new Refused('That story does not exist.');
                // An empty list says that the translation still fits a new English text.
                $changes = ($raw['changes'] ?? null) === [] ? [] : self::changes($raw['changes'] ?? null, $story);
                return [
                    'type' => $type, 'language' => self::language($raw), 'storyId' => $id,
                    'version' => self::number($raw, 'version'), 'of' => self::number($raw, 'of'), 'changes' => $changes,
                ];
            case 'reviewTranslation':
                $approve = ($raw['verdict'] ?? null) === 'approve';
                return [
                    'type' => $type, 'language' => self::language($raw), 'storyId' => $storyId(),
                    'version' => self::number($raw, 'version'), 'verdict' => $approve ? 'approve' : 'changes',
                ] + ($approve ? [] : ['comment' => self::text($raw, 'comment', 2000)]);
            case 'record':
                $ids = $raw['storyIds'] ?? null;
                if (!is_array($ids) || array_filter($ids, fn ($id) => !is_string($id))) {
                    throw new Refused('Choose the stories first.');
                }
                return ['type' => $type, 'storyIds' => array_values(array_unique($ids))];
            case 'heard':
                return ['type' => $type, 'storyId' => $storyId(), 'recordedAt' => self::text($raw, 'recordedAt', 30)];
            case 'release':
                return ['type' => $type];
            case 'withdraw':
                return ['type' => $type, 'storyId' => $storyId()];
            case 'settings':
                $s = is_array($raw['settings'] ?? null) ? $raw['settings'] : [];
                foreach (['under18', 'adults'] as $key) {
                    if (!in_array($s[$key] ?? null, [1, 2], true)) {
                        throw new Refused('A story needs 1 or 2 approvals.');
                    }
                }
                return ['type' => $type, 'settings' => [
                    'under18' => $s['under18'], 'adults' => $s['adults'], 'waitForAudio' => self::yes($s, 'waitForAudio'),
                ]];
            case 'addPerson':
                $person = is_array($raw['person'] ?? null) ? $raw['person'] : [];
                if (!in_array($person['role'] ?? null, self::ROLES, true)) {
                    throw new Refused('Choose a role.');
                }
                return ['type' => $type, 'person' => [
                    'id' => 'p' . bin2hex(random_bytes(6)), 'name' => self::text($person, 'name', 80), 'role' => $person['role'],
                ]];
            case 'removePerson':
                return ['type' => $type, 'id' => self::text($raw, 'id', 40)];
            case 'closePerson':
                return ['type' => $type, 'id' => self::text($raw, 'id', 40), 'closed' => self::yes($raw, 'closed')];
        }
        throw new Refused('That step is not known.');
    }

    /** Letters as a browser counts them. */
    public static function length(string $text): int
    {
        return intdiv(strlen(mb_convert_encoding($text, 'UTF-16LE', 'UTF-8')), 2);
    }

    /** @return string[] */
    public static function partsOf(array $story): array
    {
        $ids = array_map('strval', [...array_keys($story['cards']), ...array_keys($story['endings'])]);
        return ['story', 'opening', 'takeaway', ...$ids];
    }

    /** What the voice reads, one file each. The same as `clipsOf` in `review/src/clips.ts`. */
    public static function clipsOf(array $story): array
    {
        $clips = ['opening'];
        foreach ($story['cards'] as $id => $card) {
            array_push($clips, "$id", "$id-left", "$id-right");
            if (isset($card['pause'])) {
                $clips[] = "$id-pause";
            }
        }
        return [...$clips, ...array_map('strval', array_keys($story['endings']))];
    }

    private static function text(array $from, string $key, int $max): string
    {
        $text = $from[$key] ?? null;
        if (!is_string($text) || !mb_check_encoding($text, 'UTF-8')) {
            throw new Refused('Something is missing. Reload the page and try again.');
        }
        $text = preg_replace('/^[\s\x{FEFF}]+|[\s\x{FEFF}]+$/u', '', $text);
        if ($text === '') {
            throw new Refused('Write something first.');
        }
        if (self::length($text) > $max) {
            throw new Refused("That text is too long. It can have $max letters.");
        }
        return $text;
    }

    private static function part(array $from, string $id, array $state): string
    {
        $part = self::text($from, 'part', 40);
        $story = Rules::story($state, $id);
        if (!$story || !in_array($part, self::partsOf($story), true)) {
            throw new Refused('That part of the story does not exist.');
        }
        return $part;
    }

    private static function number(array $from, string $key): int
    {
        return is_int($from[$key] ?? null) ? $from[$key] : throw new Refused('Something is missing. Reload the page and try again.');
    }

    private static function yes(array $from, string $key): bool
    {
        return ($from[$key] ?? null) === true;
    }

    /** Only texts can change. Ids, paths and which choice is safer stay as they were added. */
    private static function changes(mixed $raw, array $story): array
    {
        if (!is_array($raw) || !$raw || count($raw) > 100) {
            throw new Refused('Nothing was changed.');
        }
        $limits = self::limits($story);
        $changes = [];
        foreach ($raw as $change) {
            $path = is_array($change) ? ($change['path'] ?? null) : null;
            $key = is_array($path) && !array_filter($path, fn ($p) => !is_string($p)) ? implode('/', $path) : '';
            if (!isset($limits[$key])) {
                throw new Refused('That part of the story can’t be changed.');
            }
            $changes[] = ['path' => array_values($path), 'value' => self::text($change, 'value', $limits[$key])];
        }
        return $changes;
    }

    private static function language(array $from): string
    {
        $language = $from['language'] ?? null;
        return is_string($language) && isset(Rules::LANGUAGES[$language]) ? $language : throw new Refused('That language is not known.');
    }

    /** Only the texts are taken from the file, each at the place it has in the English story. */
    private static function translations(array $from, array $state): array
    {
        $raw = $from['translations'] ?? null;
        if (!is_array($raw) || !$raw || count($raw) > 100) {
            throw new Refused('The file has to hold 1 to 100 translations, by the id of the story.');
        }
        $all = [];
        foreach ($raw as $id => $sent) {
            $id = (string) $id;
            $story = Rules::story($state, $id) ?? throw new Refused("There is no story with the id “{$id}”.");
            $sent = is_array($sent) ? $sent : [];
            $texts = ['of' => self::number($sent, 'of')];
            if ($texts['of'] < 1 || $texts['of'] > Rules::versionOf($state, $id)) {
                throw new Refused("“{$id}” was made from an English version that does not exist.");
            }
            foreach (self::limits($story) as $key => $max) {
                $path = explode('/', $key);
                $last = array_pop($path);
                $source = $sent;
                $place = &$texts;
                foreach ($path as $step) {
                    $source = is_array($source[$step] ?? null) ? $source[$step] : [];
                    $place[$step] ??= [];
                    $place = &$place[$step];
                }
                try {
                    $place[$last] = self::text($source, $last, $max);
                } catch (Refused $e) {
                    throw new Refused("$id, $key: {$e->getMessage()}");
                }
                unset($place);
            }
            $all[$id] = $texts;
        }
        return $all;
    }

    /** Every text of a story by its path, with the letters it can have. */
    private static function limits(array $story): array
    {
        $max = Rules::LIMITS;
        $limits = ['title' => $max['title'], 'opening' => $max['opening'], 'takeaway' => $max['takeaway']];
        foreach ($story['cards'] as $id => $card) {
            $limits["cards/$id/text"] = $max['text'];
            foreach (['left', 'right'] as $side) {
                $limits["cards/$id/$side/label"] = $max['label'];
                $limits["cards/$id/$side/result"] = $max['result'];
            }
            if (isset($card['pause'])) {
                $limits["cards/$id/pause"] = $max['pause'];
            }
        }
        foreach (array_keys($story['endings']) as $id) {
            $limits["endings/$id/title"] = $max['endingTitle'];
            $limits["endings/$id/text"] = $max['endingText'];
        }
        return $limits;
    }

    /** Checks new stories as the app's own tests do, so that no release can break the app. */
    private static function stories(mixed $raw, array $state): array
    {
        if (!is_array($raw) || !array_is_list($raw) || !$raw || count($raw) > 100) {
            throw new Refused('The file has to be a list of 1 to 100 stories.');
        }
        $used = array_column($state['stories'], 'id');
        $stories = [];
        foreach ($raw as $i => $story) {
            $id = is_array($story) && is_string($story['id'] ?? null) ? $story['id'] : '';
            if (!preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/D', $id) || strlen($id) > 100) {
                throw new Refused('Story ' . ($i + 1) . ' needs an id of small letters, digits and hyphens.');
            }
            if (in_array($id, $used, true)) {
                throw new Refused("The id $id is already used. Ids are saved on players’ devices, so each one can be used once.");
            }
            $used[] = $id;
            try {
                $stories[] = self::newStory($story);
            } catch (Refused $e) {
                throw new Refused("$id: {$e->getMessage()}");
            }
        }
        return $stories;
    }

    private static function newStory(array $raw): array
    {
        $pick = fn (array $from, string $key, array $allowed) => in_array($from[$key] ?? null, $allowed, true)
            ? $from[$key]
            : throw new Refused("“{$key}” has to be one of: " . implode(', ', $allowed) . '.');
        $map = function (string $key) use ($raw): array {
            $value = $raw[$key] ?? null;
            if (!is_array($value) || !$value || count($value) > 20 || array_filter($value, fn ($v) => !is_array($v))) {
                throw new Refused("“{$key}” is missing.");
            }
            foreach (array_keys($value) as $id) {
                $form = $key === 'cards' ? '/^[a-z1-9][a-z0-9]*$/D' : '/^ending-[a-z0-9]+$/D';
                if (!preg_match($form, (string) $id) || in_array($id, ['opening', 'takeaway', 'story'], true)) {
                    throw new Refused("“{$id}” can’t be the id of a card or an ending.");
                }
            }
            return $value;
        };
        $story = ['id' => $raw['id'], 'ageSet' => $pick($raw, 'ageSet', self::AGES), 'subject' => $pick($raw, 'subject', self::SUBJECTS)];
        foreach (['title', 'opening'] as $key) {
            $story[$key] = self::text($raw, $key, Rules::LIMITS[$key]);
        }
        $endings = $map('endings');
        foreach ($map('cards') as $id => $card) {
            $story['cards'][$id] = ['skill' => $pick($card, 'skill', self::SKILLS), 'text' => self::text($card, 'text', Rules::LIMITS['text'])];
            foreach (['left', 'right'] as $side) {
                $choice = is_array($card[$side] ?? null) ? $card[$side] : throw new Refused("Card $id has no $side choice.");
                $story['cards'][$id][$side] = [
                    'label' => self::text($choice, 'label', Rules::LIMITS['label']),
                    'result' => self::text($choice, 'result', Rules::LIMITS['result']),
                    'next' => self::text($choice, 'next', 40),
                ] + (self::yes($choice, 'safer') ? ['safer' => true] : []);
            }
            if (isset($card['pause'])) {
                $story['cards'][$id]['pause'] = self::text($card, 'pause', Rules::LIMITS['pause']);
            }
        }
        foreach ($endings as $id => $ending) {
            $story['endings'][$id] = [
                'title' => self::text($ending, 'title', Rules::LIMITS['endingTitle']),
                'text' => self::text($ending, 'text', Rules::LIMITS['endingText']),
            ];
        }
        $story['takeaway'] = self::text($raw, 'takeaway', Rules::LIMITS['takeaway']);
        $seen = [];
        self::walk($story, '1', [], $seen);
        foreach ([...array_keys($story['cards']), ...array_keys($story['endings'])] as $id) {
            if (!isset($seen[$id])) {
                throw new Refused("No path leads to “{$id}”.");
            }
        }
        return $story + self::extras($raw, $story);
    }

    private static function extras(array $raw, array $story): array
    {
        $extras = [];
        if (isset($raw['source'])) {
            $source = is_array($raw['source']) ? $raw['source'] : [];
            $url = self::text($source, 'url', 500);
            if (!str_starts_with($url, 'https://') || !filter_var($url, FILTER_VALIDATE_URL)) {
                throw new Refused('The source needs an https address.');
            }
            $extras['source'] = ['title' => self::text($source, 'title', 200), 'url' => $url];
        }
        if (isset($raw['help'])) {
            if (!is_array($raw['help']) || !array_is_list($raw['help']) || !$raw['help'] || array_filter($raw['help'], fn ($h) => !in_array($h, self::HELPLINES, true))) {
                throw new Refused('“help” can only name: ' . implode(', ', self::HELPLINES) . '.');
            }
            $extras['help'] = $raw['help'];
        }
        if ($story['subject'] === 'cyber-security') {
            $choices = array_merge(...array_map(fn ($c) => [$c['left'], $c['right']], array_values($story['cards'])));
            if (!isset($extras['source'], $extras['help']) || !array_filter($choices, fn ($c) => isset($c['safer']))) {
                throw new Refused('A cyber security story needs a source, a helpline and a safer choice.');
            }
        }
        return $extras;
    }

    /** Follows every path: it has to end within five swipes, with one pause, on the last card. */
    private static function walk(array $story, string $id, array $cards, array &$seen): void
    {
        $seen[$id] = true;
        $pauses = array_map(fn ($c) => isset($story['cards'][$c]['pause']), $cards);
        if (isset($story['endings'][$id])) {
            if (array_search(true, $pauses, true) !== count($cards) - 1) {
                throw new Refused('Every path needs one pause question, on its last card.');
            }
            return;
        }
        if (!isset($story['cards'][$id])) {
            throw new Refused("“{$id}” is not a card or an ending.");
        }
        if (in_array($id, $cards, true) || count($cards) + 2 > self::MAX_SWIPES) {
            throw new Refused('A path is longer than five swipes.');
        }
        foreach (['left', 'right'] as $side) {
            self::walk($story, $story['cards'][$id][$side]['next'], [...$cards, $id], $seen);
        }
    }
}
