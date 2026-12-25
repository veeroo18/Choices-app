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
        'recordings' => [],
        'live' => [],
        'audio' => [],
        'withdrawn' => [],
        'releases' => [],
        'log' => [],
        'settings' => ['under18' => 2, 'adults' => 1, 'waitForAudio' => true],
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
            if ($review['storyId'] === $story['id'] && $review['version'] === $version) {
                $latest[$review['by']] = $review['verdict'];
            }
        }
        if (in_array('changes', $latest, true)) {
            return 'changes';
        }
        $under18 = in_array($story['ageSet'], ['8-12', '13-17'], true);
        $childExpert = false;
        foreach (array_keys($latest) as $by) {
            $childExpert = $childExpert || self::person($state, (string) $by)['role'] === 'child-psychologist';
        }
        if (count($latest) < $state['settings'][$under18 ? 'under18' : 'adults'] || ($under18 && !$childExpert)) {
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
        foreach ($state['months'] as $month) {
            $stories = array_filter($state['stories'], fn ($s) => in_array($s['id'], $month, true));
            $isNew = fn ($s) => !isset($state['live'][$s['id']]) && !isset($state['withdrawn'][$s['id']]);
            $wholeMonth = $earlierOut;
            foreach ($stories as $s) {
                $wholeMonth = $wholeMonth && (!$isNew($s) || self::canGoLive($state, $s));
            }
            $earlierOut = $wholeMonth;
            foreach ($stories as $s) {
                $id = $s['id'];
                $version = self::versionOf($state, $id);
                $audio = self::acceptedAudio($state, $id);
                $differs = ($state['live'][$id] ?? null) !== $version
                    || ($audio !== null && ($state['audio'][$id] ?? null) !== $audio);
                $goes = $isNew($s)
                    ? $wholeMonth
                    : $differs && self::canGoLive($state, $s) && ($state['withdrawn'][$id] ?? null) !== $version;
                if ($goes) {
                    $send[] = $id;
                }
            }
        }
        return $send;
    }

    /** Returns the new state, or null when the step is not allowed. */
    public static function reduce(array $state, array $action, array $me, string $at): ?array
    {
        if ($me['closed'] ?? false) {
            return null;
        }
        $expert = $me['role'] !== 'admin';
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

            case 'review':
                if (!$expert || $action['version'] !== $version) {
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
                        $text = $action['done'] ? 'Marked a comment as solved' : 'Opened a comment again';
                        return $log($state, $text, $comment['storyId']);
                    }
                }
                return null;

            case 'edit':
                if ($expert || !$action['changes'] || $action['version'] !== $version) {
                    return null;
                }
                $story = self::textOf($state, $id);
                foreach ($action['changes'] as $change) {
                    $place = &$story;
                    foreach ($change['path'] as $key) {
                        $place = &$place[$key];
                    }
                    $place = $change['value'];
                    unset($place);
                }
                $state['edits'][$id][] = $story;
                return $log($state, 'Changed the text. Version ' . ($version + 1) . ' needs review', $id);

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
                if (($recording['version'] ?? null) !== $version || $recording['at'] !== $action['recordedAt']) {
                    return null;
                }
                $state['recordings'][$id]['heardBy'] = $me['id'];
                return $log($state, "Listened to the recording of version $version and accepted it", $id);

            case 'release':
                $sent = self::toSend($state);
                if ($expert || !$sent) {
                    return null;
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
                }
                $state['releases'][] = ['at' => $at, 'by' => $me['id'], 'stories' => count($sent)];
                return $log($state, 'Signed off and released ' . self::count($sent));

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
