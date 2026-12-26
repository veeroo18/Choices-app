<?php
declare(strict_types=1);

/**
 * The approval rules, the same as in `review/src/rules.ts`. A test runs both on the same steps, so
 * change them together. A state is an array of the shape that rules.ts calls State.
 */
final class Rules
{
    public const SITE = ['id' => 'site', 'name' => 'The site', 'role' => 'admin'];

    public const EMPTY = [
        'people' => [],
        'stories' => [],
        'months' => [],
        'edits' => [],
        'reviews' => [],
        'comments' => [],
        'feedback' => [],
        'translations' => [],
        'translationReviews' => [],
        'liveTranslations' => [],
        'recordings' => [],
        'live' => [],
        'audio' => [],
        'withdrawn' => [],
        'releases' => [],
        'log' => [],
        'settings' => ['under18' => 2, 'adults' => 1, 'waitForAudio' => true],
        'ownField' => false,
        'authors' => [],
        'released' => [],
        'played' => [],
        'votes' => [],
        'ideas' => [],
        'thanks' => [],
        'fee' => [],
        'choices' => [],
        'limits' => ['vote' => 10, 'write' => 25],
    ];

    public const LANGUAGES = ['mr' => 'Marathi', 'hi' => 'Hindi'];

    /** Whose profession each subject is. */
    public const SUBJECT_ROLES = [
        'cyber-security' => ['cyber-expert'],
        'finances' => ['finance-consultant'],
        'relations' => ['counsellor', 'psychologist'],
    ];

    /** The letters that fit on a phone in the app. */
    public const LIMITS = [
        'title' => 40, 'opening' => 175, 'text' => 160, 'pause' => 80, 'label' => 28,
        'result' => 116, 'endingTitle' => 26, 'endingText' => 210, 'takeaway' => 80,
    ];

    public static function person(array $state, string $id): ?array
    {
        return self::find($state['people'], $id);
    }

    public static function story(array $state, string $id): ?array
    {
        return self::find($state['stories'], $id);
    }

    /** Child psychologists look after every story for under 18s. The others have their subject, for all ages. */
    public static function inField(string $role, array $story): bool
    {
        return $role === 'child-psychologist'
            ? in_array($story['ageSet'], ['8-12', '13-17'], true)
            : in_array($role, self::SUBJECT_ROLES[$story['subject']], true);
    }

    private static function isExpert(array $me): bool
    {
        return $me['role'] !== 'admin' && $me['role'] !== 'language-checker';
    }

    /** People review the stories of their own profession, and never their own story. */
    public static function canReview(array $state, array $story, array $me): bool
    {
        return self::isExpert($me) && ($state['authors'][$story['id']] ?? null) !== $me['id']
            && (!$state['ownField'] || self::inField($me['role'], $story));
    }

    /** The reviewed stories of this person that are in the app. A story counts once every ending was seen. */
    public static function liveCount(array $state, string $id): int
    {
        $mine = fn (array $list) => array_column(array_filter($list, fn ($one) => $one['by'] === $id), 'storyId', 'storyId');
        return count(array_intersect_key($state['live'], $mine($state['reviews']), $mine($state['played'])));
    }

    /** Votes are for stories and ideas outside someone's own profession. */
    public static function canVoteFor(array $state, string $id, array $me): bool
    {
        if (!self::isExpert($me) || self::liveCount($state, $me['id']) < $state['limits']['vote']) {
            return false;
        }
        $story = self::story($state, $id);
        if ($story) {
            return ($state['authors'][$id] ?? null) !== $me['id'] && !self::inField($me['role'], $story);
        }
        $idea = self::find($state['ideas'], $id);
        return $idea !== null && (self::person($state, $idea['by'])['role'] ?? null) !== $me['role'];
    }

    public static function versionOf(array $state, string $id): int
    {
        return count($state['edits'][$id] ?? []) + 1;
    }

    public static function textOf(array $state, string $id): array
    {
        $edits = $state['edits'][$id] ?? [];
        return $edits ? $edits[count($edits) - 1] : self::story($state, $id);
    }

    public static function statusOf(array $state, array $story): string
    {
        $latest = [];
        $version = self::versionOf($state, $story['id']);
        foreach ($state['reviews'] as $review) {
            $counts = !$state['ownField'] || self::inField(self::person($state, $review['by'])['role'], $story);
            if ($review['storyId'] === $story['id'] && $review['version'] === $version && $counts) {
                $latest[$review['by']] = $review['verdict'];
            }
        }
        if (in_array('changes', $latest, true)) {
            return 'changes';
        }
        $under18 = in_array($story['ageSet'], ['8-12', '13-17'], true);
        $roles = array_map(fn ($by) => self::person($state, (string) $by)['role'], array_keys($latest));
        $missing = ($under18 && !in_array('child-psychologist', $roles, true))
            || ($state['ownField'] && !array_intersect($roles, self::SUBJECT_ROLES[$story['subject']]));
        if (count($latest) < $state['settings'][$under18 ? 'under18' : 'adults'] || $missing) {
            return 'review';
        }
        $recording = $state['recordings'][$story['id']] ?? null;
        if (($recording['version'] ?? null) !== $version) {
            return 'record';
        }
        return isset($recording['heardBy']) ? 'ready' : 'listen';
    }

    public static function canGoLive(array $state, array $story): bool
    {
        $status = self::statusOf($state, $story);
        return $status === 'ready'
            || (!$state['settings']['waitForAudio'] && ($status === 'record' || $status === 'listen'));
    }

    /** The recording of the text as it is now, once someone has accepted it. */
    private static function acceptedAudio(array $state, string $id): ?string
    {
        $recording = $state['recordings'][$id] ?? null;
        $accepted = $recording && $recording['version'] === self::versionOf($state, $id) && isset($recording['heardBy']);
        return $accepted ? $recording['at'] : null;
    }

    /** The ids of the stories that the next release adds or replaces. */
    public static function toSend(array $state): array
    {
        $send = [];
        $earlierOut = true;
        $firstMonthOut = false;
        foreach ($state['months'] as $i => $month) {
            $stories = array_filter($state['stories'], fn ($s) => in_array($s['id'], $month, true));
            $isNew = fn ($s) => !isset($state['live'][$s['id']]) && !isset($state['withdrawn'][$s['id']]);
            $wholeMonth = $earlierOut;
            foreach ($stories as $s) {
                $wholeMonth = $wholeMonth && (!$isNew($s) || self::canGoLive($state, $s));
            }
            $earlierOut = $wholeMonth;
            $firstMonthOut = $i === 0 ? $wholeMonth : $firstMonthOut;
            foreach ($stories as $s) {
                $id = $s['id'];
                $version = self::versionOf($state, $id);
                $goes = $isNew($s)
                    ? $wholeMonth
                    : self::differs($state, $id) && self::canGoLive($state, $s) && ($state['withdrawn'][$id] ?? null) !== $version;
                if ($goes) {
                    $send[] = $id;
                }
            }
        }
        // A story that a reviewer wrote belongs to no month, and goes out by itself after the first month.
        foreach ($state['stories'] as $s) {
            $id = $s['id'];
            if ($firstMonthOut && isset($state['authors'][$id]) && self::canGoLive($state, $s) && self::differs($state, $id)
                && ($state['withdrawn'][$id] ?? null) !== self::versionOf($state, $id)) {
                $send[] = $id;
            }
        }
        return $send;
    }

    /** True when the app has another text or recording than the newest. */
    private static function differs(array $state, string $id): bool
    {
        $audio = self::acceptedAudio($state, $id);
        return ($state['live'][$id] ?? null) !== self::versionOf($state, $id)
            || ($audio !== null && ($state['audio'][$id] ?? null) !== $audio);
    }

    /** The newest version of a translation, with its number, or null. */
    public static function translationOf(array $state, string $language, string $id): ?array
    {
        $all = $state['translations'][$language][$id] ?? [];
        return $all ? ['version' => count($all)] + $all[count($all) - 1] : null;
    }

    public static function translationStatus(array $state, string $language, string $id): string
    {
        $now = self::translationOf($state, $language, $id);
        if (!$now) {
            return 'missing';
        }
        if ($now['of'] !== self::versionOf($state, $id)) {
            return 'old';
        }
        $latest = [];
        foreach ($state['translationReviews'] as $r) {
            if ($r['language'] === $language && $r['storyId'] === $id && $r['version'] === $now['version']) {
                $latest[$r['by']] = $r['verdict'];
            }
        }
        return in_array('changes', $latest, true) ? 'changes' : ($latest ? 'ready' : 'review');
    }

    /** The approved translations that the next release adds or replaces. */
    public static function translationsToSend(array $state): array
    {
        $going = self::toSend($state);
        $send = [];
        foreach (array_keys(self::LANGUAGES) as $language) {
            foreach (array_column($state['stories'], 'id') as $id) {
                $out = in_array($id, $going, true) || ($state['live'][$id] ?? null) === self::versionOf($state, $id);
                if (!$out || self::translationStatus($state, $language, $id) !== 'ready') {
                    continue;
                }
                $version = self::translationOf($state, $language, $id)['version'];
                if (($state['liveTranslations'][$language][$id] ?? null) !== $version) {
                    $send[] = ['language' => $language, 'id' => $id, 'version' => $version];
                }
            }
        }
        return $send;
    }

    /** Puts new texts in a story or a translation. */
    private static function withText(array $texts, array $changes): array
    {
        foreach ($changes as $change) {
            $place = &$texts;
            foreach ($change['path'] as $key) {
                $place = &$place[$key];
            }
            $place = $change['value'];
            unset($place);
        }
        return $texts;
    }

    /** Returns the new state, or null when the step is not allowed. */
    public static function reduce(array $state, array $action, array $me, string $at): ?array
    {
        if ($me['closed'] ?? false) {
            return null;
        }
        $expert = $me['role'] !== 'admin';
        $checker = $me['role'] === 'language-checker';
        $language = $action['language'] ?? '';
        $id = $action['storyId'] ?? null;
        if ($id !== null && !self::story($state, $id)) {
            return null;
        }
        $log = function (array $state, string $text, ?string $storyId = null) use ($me, $at): array {
            $state['log'][] = ['at' => $at, 'by' => $me['id'], 'text' => $text]
                + ($storyId === null ? [] : ['storyId' => $storyId]);
            return $state;
        };
        $version = $id === null ? 0 : self::versionOf($state, $id);

        switch ($action['type']) {
            case 'addStories':
                $ids = array_column($action['stories'], 'id');
                if ($expert || !$ids || array_intersect($ids, array_column($state['stories'], 'id'))) {
                    return null;
                }
                array_push($state['stories'], ...$action['stories']);
                $state['months'][] = $ids;
                return $log($state, 'Added ' . self::count($ids));

            case 'sendStory':
                $written = $action['story'];
                $opens = self::isExpert($me) && self::liveCount($state, $me['id']) >= $state['limits']['write'];
                if (!$opens || !self::inField($me['role'], $written) || self::story($state, $written['id'])) {
                    return null;
                }
                $state['stories'][] = $written;
                $state['authors'][$written['id']] = $me['id'];
                return $log($state, 'Wrote this story and sent it for review', $written['id']);

            case 'played':
                foreach ($state['played'] as $one) {
                    if ($one['by'] === $me['id'] && $one['storyId'] === $id) {
                        return null;
                    }
                }
                if (!$expert) {
                    return null;
                }
                $state['played'][] = ['by' => $me['id'], 'storyId' => $id, 'at' => $at];
                return $log($state, 'Saw every ending', $id);

            case 'vote':
                $target = $action['id'];
                $now = $state['votes'][$target] ?? [];
                if (!self::canVoteFor($state, $target, $me) || in_array($me['id'], $now, true) === $action['on']) {
                    return null;
                }
                $state['votes'][$target] = $action['on'] ? [...$now, $me['id']] : array_values(array_diff($now, [$me['id']]));
                return $log($state, $action['on'] ? 'Voted' : 'Took a vote back');

            case 'idea':
                if (!self::isExpert($me)) {
                    return null;
                }
                $number = count($state['ideas']) + 1;
                $state['ideas'][] = ['id' => "i$number", 'by' => $me['id'], 'text' => $action['text'], 'at' => $at];
                return $log($state, 'Sent a story idea');

            case 'choices':
                if (!$expert) {
                    return null;
                }
                $state['choices'][$me['id']] = $action['choices'];
                return $log($state, 'Changed the choices on their own page');

            case 'fee':
                if (!$expert) {
                    return null;
                }
                $state['fee'][$me['id']] = $action['talk'];
                return $log($state, $action['talk'] ? 'Would like to talk about a fee' : 'No longer asks to talk about a fee');

            case 'thank':
                $person = self::person($state, $action['to']);
                if ($expert || !$person || $person['role'] === 'admin') {
                    return null;
                }
                $state['thanks'][] = ['to' => $person['id'], 'text' => $action['text'], 'at' => $at];
                return $log($state, "Thanked {$person['name']}");

            case 'limits':
                if ($expert) {
                    return null;
                }
                $state['limits'] = $action['limits'];
                return $log($state, 'Changed when voting and writing open');

            case 'ownField':
                if ($me['id'] !== self::SITE['id'] || $state['ownField']) {
                    return null;
                }
                $state['ownField'] = true;
                return $log($state, 'From now on, people review the stories of their own profession');

            case 'review':
                if (!self::canReview($state, self::story($state, $id), $me) || $action['version'] !== $version) {
                    return null;
                }
                $verdict = $action['verdict'];
                $state['reviews'][] = ['storyId' => $id, 'version' => $version, 'by' => $me['id'], 'verdict' => $verdict, 'at' => $at];
                if (($action['comment'] ?? '') !== '') {
                    $state['comments'][] = self::comment($state, $id, 'story', $action['comment'], true, $me, $at);
                }
                return $log($state, ($verdict === 'approve' ? 'Approved' : 'Asked for changes to') . " version $version", $id);

            case 'comment':
                $state['comments'][] = self::comment($state, $id, $action['part'], $action['text'], $action['must'], $me, $at);
                return $log($state, 'Commented', $id);

            case 'notes':
                $played = $action['version'];
                $notes = $action['notes'];
                if (!$notes || $played < 1 || $played > $version) {
                    return null;
                }
                foreach ($notes as ['kind' => $kind, 'part' => $part, 'text' => $text]) {
                    $note = self::comment($state, $id, $part, $text, false, $me, $at);
                    $state['comments'][] = ['version' => $played, 'kind' => $kind] + $note;
                }
                return $log($state, 'Wrote ' . count($notes) . (count($notes) === 1 ? ' note' : ' notes') . " after playing version $played", $id);

            case 'feedback':
                if (!$action['answers']) {
                    return null;
                }
                $state['feedback'][] = ['by' => $me['id'], 'at' => $at, 'answers' => $action['answers']];
                return $log($state, 'Gave feedback about the app');

            case 'solve':
                foreach ($state['comments'] as $i => $comment) {
                    if ($comment['id'] === $action['id']) {
                        if ($expert && $comment['by'] !== $me['id']) {
                            return null;
                        }
                        $state['comments'][$i]['done'] = $action['done'];
                        if ($action['done'] && $comment['by'] !== $me['id']) {
                            $state['comments'][$i]['usedAt'] ??= $at;
                        }
                        $text = $action['done'] ? 'Marked a comment as solved' : 'Opened a comment again';
                        return $log($state, $text, $comment['storyId']);
                    }
                }
                return null;

            case 'edit':
                if ($expert || !$action['changes'] || $action['version'] !== $version) {
                    return null;
                }
                $state['edits'][$id][] = self::withText(self::textOf($state, $id), $action['changes']);
                return $log($state, 'Changed the text. Version ' . ($version + 1) . ' needs review', $id);

            case 'addTranslations':
                $added = $action['translations'];
                if ($expert || !$added) {
                    return null;
                }
                foreach ($added as $one => $texts) {
                    if (!self::story($state, $one) || $texts['of'] < 1 || $texts['of'] > self::versionOf($state, $one)) {
                        return null;
                    }
                }
                foreach ($added as $one => $texts) {
                    $state['translations'][$language][$one][] = $texts;
                }
                return $log($state, 'Added ' . count($added) . ' ' . self::LANGUAGES[$language] . (count($added) === 1 ? ' translation' : ' translations'));

            case 'translate':
                $now = self::translationOf($state, $language, $id);
                if (($expert && !$checker) || !$now || $action['version'] !== $now['version'] || $action['of'] !== $version) {
                    return null;
                }
                // Saving without a change says that the translation also fits the new English text.
                if (!$action['changes'] && $now['of'] === $version) {
                    return null;
                }
                $texts = $state['translations'][$language][$id][$now['version'] - 1];
                $state['translations'][$language][$id][] = ['of' => $version] + self::withText($texts, $action['changes']);
                return $log($state, 'Changed the ' . self::LANGUAGES[$language] . ' text. Version ' . ($now['version'] + 1) . ' needs a check', $id);

            case 'reviewTranslation':
                $now = self::translationOf($state, $language, $id);
                if (!$expert || !$now || $action['version'] !== $now['version'] || $now['of'] !== $version) {
                    return null;
                }
                $verdict = $action['verdict'];
                $state['translationReviews'][] = [
                    'language' => $language, 'storyId' => $id, 'version' => $now['version'],
                    'by' => $me['id'], 'verdict' => $verdict, 'at' => $at,
                ] + (($action['comment'] ?? '') === '' ? [] : ['comment' => $action['comment']]);
                $did = $verdict === 'approve' ? 'Approved' : 'Asked for changes to';
                return $log($state, "$did " . self::LANGUAGES[$language] . " version {$now['version']}", $id);

            case 'record':
                $ids = $action['storyIds'];
                if ($expert || !$ids) {
                    return null;
                }
                foreach ($ids as $one) {
                    $story = self::story($state, $one);
                    if (!$story || in_array(self::statusOf($state, $story), ['review', 'changes'], true)) {
                        return null;
                    }
                }
                foreach ($ids as $one) {
                    $state['recordings'][$one] = ['version' => self::versionOf($state, $one), 'at' => $at];
                }
                return count($ids) === 1
                    ? $log($state, 'Added the recording of version ' . self::versionOf($state, $ids[0]), $ids[0])
                    : $log($state, 'Added the recordings of ' . self::count($ids));

            case 'heard':
                $recording = $state['recordings'][$id] ?? null;
                if ($checker || ($recording['version'] ?? null) !== $version || $recording['at'] !== $action['recordedAt']) {
                    return null;
                }
                $state['recordings'][$id]['heardBy'] = $me['id'];
                return $log($state, "Listened to the recording of version $version and accepted it", $id);

            case 'release':
                $sent = self::toSend($state);
                $translated = self::translationsToSend($state);
                if ($expert || !($sent || $translated)) {
                    return null;
                }
                foreach ($translated as $one) {
                    $state['liveTranslations'][$one['language']][$one['id']] = $one['version'];
                }
                foreach ($sent as $one) {
                    $accepted = self::acceptedAudio($state, $one);
                    if ($accepted !== null) {
                        $state['audio'][$one] = $accepted;
                    } elseif (($state['live'][$one] ?? null) !== self::versionOf($state, $one)) {
                        unset($state['audio'][$one]);
                    }
                    $state['live'][$one] = self::versionOf($state, $one);
                    unset($state['withdrawn'][$one]);
                    if (!in_array($one, $state['released'], true)) {
                        $state['released'][] = $one;
                    }
                }
                $state['releases'][] = ['at' => $at, 'by' => $me['id'], 'stories' => count($sent)];
                $size = array_filter([
                    $sent ? self::count($sent) : '',
                    $translated ? count($translated) . (count($translated) === 1 ? ' translation' : ' translations') : '',
                ]);
                return $log($state, 'Signed off and released ' . implode(' and ', $size));

            case 'withdraw':
                $out = $state['live'][$id] ?? null;
                if ($expert || $out === null) {
                    return null;
                }
                unset($state['live'][$id], $state['audio'][$id]);
                $state['withdrawn'][$id] = $out;
                $state['releases'][] = ['at' => $at, 'by' => $me['id'], 'stories' => 0];
                return $log($state, "Took version $out out of the app", $id);

            case 'settings':
                if ($expert) {
                    return null;
                }
                $state['settings'] = $action['settings'];
                return $log($state, 'Changed the approval rules');

            case 'addPerson':
                $person = $action['person'];
                if ($expert || self::person($state, $person['id'])) {
                    return null;
                }
                if ($person['role'] === 'admin' && $me['id'] !== self::SITE['id']) {
                    return null;
                }
                $state['people'][] = $person;
                return $log($state, "Added {$person['name']}");

            case 'removePerson':
            case 'closePerson':
            case 'link':
                return self::changePerson($state, $action, $expert, $log);
        }
        return null;
    }

    private static function changePerson(array $state, array $action, bool $expert, callable $log): ?array
    {
        $i = array_search($action['id'], array_column($state['people'], 'id'), true);
        if ($expert || $i === false) {
            return null;
        }
        $person = $state['people'][$i];
        $closed = $person['closed'] ?? false;
        if ($action['type'] === 'link') {
            return $closed ? null : $log($state, "Made a login link for {$person['name']}");
        }
        if ($person['role'] === 'admin') {
            return null;
        }
        if ($action['type'] === 'removePerson') {
            if (in_array($person['id'], array_column($state['log'], 'by'), true)) {
                return null;
            }
            array_splice($state['people'], $i, 1);
            return $log($state, "Removed {$person['name']}");
        }
        if ($closed === $action['closed']) {
            return null;
        }
        $state['people'][$i]['closed'] = $action['closed'];
        return $log($state, ($action['closed'] ? 'Closed' : 'Opened') . " the access of {$person['name']}");
    }

    private static function comment(array $state, string $id, string $part, string $text, bool $must, array $me, string $at): array
    {
        return [
            'id' => 'c' . (count($state['comments']) + 1),
            'storyId' => $id,
            'version' => self::versionOf($state, $id),
            'part' => $part,
            'text' => $text,
            'must' => $must,
            'by' => $me['id'],
            'at' => $at,
        ];
    }

    private static function count(array $ids): string
    {
        return count($ids) . (count($ids) === 1 ? ' story' : ' stories');
    }

    private static function find(array $list, string $id): ?array
    {
        foreach ($list as $one) {
            if ($one['id'] === $id) {
                return $one;
            }
        }
        return null;
    }
}
