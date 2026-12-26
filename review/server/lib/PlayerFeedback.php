<?php
declare(strict_types=1);

/** What adults send about a story from the app. It is not part of the record, because it can be deleted. */
final class PlayerFeedback
{
    /** The same as `KINDS` and `NOTE_LENGTH` in `src/sharing/feedback.ts`. */
    private const KINDS = ['real', 'confusing', 'wrong'];
    private const NOTE_LENGTH = 300;
    /** Anyone can send this, so these keep the database from being filled. */
    private const MAX_A_DAY = 300;
    private const MAX_FOR_STORY_A_DAY = 60;
    private const KEPT = '1 year';

    public function __construct(private readonly Store $store)
    {
    }

    public function add(string $story, mixed $version, string $age, string $language, mixed $kinds, string $note): void
    {
        $note = trim(preg_replace('/[\p{Cc}\s]+/u', ' ', $note) ?? '');
        $known = is_array($kinds) && $kinds === array_values(array_intersect(self::KINDS, array_filter($kinds, is_string(...))));
        if (!$known || !is_int($version) || $version < 1 || $version > 9_999 || mb_strlen($note) > self::NOTE_LENGTH || (!$kinds && $note === '')) {
            throw new Refused('This could not be read.', 400);
        }
        $this->deleteOld();
        $day = Analytics::today()->format('Y-m-d');
        $today = $this->store->run('SELECT COUNT(*) AS n, COALESCE(SUM(story = ?), 0) AS here FROM player_feedback WHERE day = ?', [$story, $day])->fetch();
        if ($today['n'] >= self::MAX_A_DAY || $today['here'] >= self::MAX_FOR_STORY_A_DAY) {
            throw new Refused('Too much feedback came in today.', 429);
        }
        $this->store->run(
            'INSERT INTO player_feedback (day, story, version, age, language, kinds, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$day, $story, $version, $age, $language, implode(',', $kinds), $note],
        );
    }

    /** All of it, the newest first, and whether this person has read it. */
    public function all(array $me): array
    {
        $this->deleteOld();
        $rows = $this->store->run(
            'SELECT f.*, f.id > COALESCE(r.last, 0) AS unread FROM player_feedback f
             LEFT JOIN feedback_read r ON r.story = f.story AND r.person = ? ORDER BY f.id DESC LIMIT 2000',
            [$me['id']],
        )->fetchAll();
        return array_map(fn ($row) => [
            'id' => (int) $row['id'],
            'version' => (int) $row['version'],
            'kinds' => $row['kinds'] === '' ? [] : explode(',', $row['kinds']),
            'unread' => (bool) $row['unread'],
        ] + $row, $rows);
    }

    /** Up to the newest one that was on the screen, because more can have come in since. */
    public function markRead(array $me, string $story, int $last): void
    {
        $newest = (int) $this->store->run('SELECT MAX(id) FROM player_feedback WHERE story = ? AND id <= ?', [$story, $last])->fetchColumn();
        if ($newest) {
            $this->store->run(
                'INSERT INTO feedback_read (person, story, last) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE last = GREATEST(last, VALUES(last))',
                [$me['id'], $story, $newest],
            );
        }
    }

    public function delete(int $id): void
    {
        $this->store->run('DELETE FROM player_feedback WHERE id = ?', [$id]);
    }

    private function deleteOld(): void
    {
        $this->store->run('DELETE FROM player_feedback WHERE day < ?', [Analytics::today()->modify('-' . self::KEPT)->format('Y-m-d')]);
    }
}
