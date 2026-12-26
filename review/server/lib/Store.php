<?php
declare(strict_types=1);

/** The database. The list of allowed steps is the only truth, and the state follows from it. */
final class Store
{
    private const TABLES = [
        "CREATE TABLE IF NOT EXISTS meta (k VARCHAR(20) PRIMARY KEY)",
        // The record. The code only ever adds rows here.
        "CREATE TABLE IF NOT EXISTS events (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, at CHAR(24) NOT NULL, person VARCHAR(40) NOT NULL, action MEDIUMTEXT NOT NULL)",
        "CREATE TABLE IF NOT EXISTS accounts (
            person VARCHAR(40) PRIMARY KEY, login VARCHAR(80) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL,
            secret VARBINARY(20) NULL, last_step BIGINT NOT NULL DEFAULT 0)",
        // Links and sessions are kept as fingerprints, so a copy of the database lets nobody in.
        "CREATE TABLE IF NOT EXISTS links (
            token CHAR(64) PRIMARY KEY, person VARCHAR(40) NOT NULL, until INT UNSIGNED NOT NULL, used TINYINT NOT NULL DEFAULT 0)",
        "CREATE TABLE IF NOT EXISTS sessions (
            token CHAR(64) PRIMARY KEY, person VARCHAR(40) NOT NULL, until INT UNSIGNED NOT NULL, KEY (person))",
        "CREATE TABLE IF NOT EXISTS attempts (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, who CHAR(64) NOT NULL, at INT UNSIGNED NOT NULL, KEY (who, at))",
        // made = '' while a recording is being uploaded, then the time of its step in the record.
        "CREATE TABLE IF NOT EXISTS clips (
            story VARCHAR(100) NOT NULL, version INT UNSIGNED NOT NULL, clip VARCHAR(50) NOT NULL, made CHAR(24) NOT NULL,
            hash CHAR(64) NOT NULL, public TINYINT NOT NULL DEFAULT 0, body MEDIUMBLOB NOT NULL,
            PRIMARY KEY (story, version, clip, made), KEY (hash))",
        "CREATE TABLE IF NOT EXISTS releases (
            number INT UNSIGNED PRIMARY KEY, at CHAR(24) NOT NULL, hash CHAR(64) NOT NULL, body MEDIUMTEXT NOT NULL)",
        // Made from the newest release, see Release.php.
        "CREATE TABLE IF NOT EXISTS release_parts (
            number INT UNSIGNED NOT NULL, name VARCHAR(20) NOT NULL, body MEDIUMTEXT NOT NULL, PRIMARY KEY (number, name))",
        "CREATE TABLE IF NOT EXISTS app_settings (k VARCHAR(20) PRIMARY KEY, v TEXT NOT NULL)",
        // Totals of a day. Nothing in them points to a person or a device.
        "CREATE TABLE IF NOT EXISTS totals (
            day CHAR(10) NOT NULL, age VARCHAR(5) NOT NULL, step VARCHAR(5) NOT NULL, detail VARCHAR(100) NOT NULL,
            n INT UNSIGNED NOT NULL, PRIMARY KEY (day, age, step, detail))",
        "CREATE TABLE IF NOT EXISTS faults (
            id CHAR(64) PRIMARY KEY, message VARCHAR(200) NOT NULL, place VARCHAR(200) NOT NULL, browser VARCHAR(40) NOT NULL,
            last CHAR(20) NOT NULL, n INT UNSIGNED NOT NULL)",
        // How adults who said yes play, by pet name. The number comes from the app and is deleted with the rest.
        "CREATE TABLE IF NOT EXISTS paths (
            id CHAR(32) PRIMARY KEY, name VARCHAR(24) NOT NULL, age VARCHAR(5) NOT NULL, last CHAR(10) NOT NULL, KEY (last))",
        "CREATE TABLE IF NOT EXISTS path_steps (
            id CHAR(32) NOT NULL, day CHAR(10) NOT NULL, step VARCHAR(5) NOT NULL, detail VARCHAR(100) NOT NULL,
            PRIMARY KEY (id, day, step, detail),
            FOREIGN KEY (id) REFERENCES paths (id) ON DELETE CASCADE)",
        // What adults wrote about a story. Only the day is kept, and nothing that points to a person or a device.
        "CREATE TABLE IF NOT EXISTS player_feedback (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, day CHAR(10) NOT NULL, story VARCHAR(100) NOT NULL,
            version INT UNSIGNED NOT NULL, age VARCHAR(5) NOT NULL, language VARCHAR(2) NOT NULL,
            kinds VARCHAR(40) NOT NULL, note VARCHAR(300) NOT NULL, KEY (day))",
        // The newest feedback that each reviewer has read, so that nobody clears the mark of someone else.
        "CREATE TABLE IF NOT EXISTS feedback_read (
            person VARCHAR(40) NOT NULL, story VARCHAR(100) NOT NULL, last INT UNSIGNED NOT NULL, PRIMARY KEY (person, story))",
    ];

    public readonly PDO $db;

    public function __construct(private readonly array $config)
    {
        $this->db = new PDO($config['db']['dsn'], $config['db']['user'], $config['db']['password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        try {
            $ready = $this->db->query("SELECT 1 FROM meta WHERE k = 'parts'")->fetch();
        } catch (PDOException $e) {
            if ($e->getCode() !== '42S02') {
                throw $e;
            }
            $ready = false;
        }
        if (!$ready) {
            $this->install();
        }
    }

    public function run(string $sql, array $values = []): PDOStatement
    {
        $statement = $this->db->prepare($sql);
        $statement->execute($values);
        return $statement;
    }

    /** One change at a time: whoever comes second sees what the first one did. */
    public function locked(callable $work): mixed
    {
        $this->db->beginTransaction();
        try {
            $this->db->query("SELECT k FROM meta WHERE k = 'lock' FOR UPDATE")->fetchAll();
            $result = $work();
            $this->db->commit();
            return $result;
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    /** The steps after a number, as JSON texts, ready to send. */
    public function events(int $after, array $me): array
    {
        return self::lines($this->run('SELECT * FROM events WHERE id > ? ORDER BY id', [$after])->fetchAll(), $me);
    }

    /** Thanks and the wish for a fee go only to the admin and the person they are about. */
    public static function lines(array $rows, array $me): array
    {
        $mine = function (array $row) use ($me): bool {
            $action = $me['role'] === 'admin' || strlen($row['action']) > 20_000 ? [] : json_decode($row['action'], true);
            return match ($action['type'] ?? null) {
                'fee' => $me['id'] === $row['person'],
                'thank' => $me['id'] === $action['to'],
                default => true,
            };
        };
        return array_map(
            fn ($row) => '{"id":' . $row['id'] . ',"at":' . json_encode($row['at']) . ',"by":' . json_encode($row['person'])
                . ',"action":' . $row['action'] . '}',
            array_values(array_filter($rows, $mine)),
        );
    }

    /** The state after all steps, with the texts of these stories only. See Kept.php. */
    public function state(array $withTexts = []): array
    {
        $kept = new Kept($this);
        $state = $kept->state();
        return $withTexts ? $kept->fill($state, $withTexts) : $state;
    }

    /** Adds a step to the record. Call this inside `locked`. */
    public function add(array $state, array $action, array $me): array
    {
        $at = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.v\Z');
        $next = Rules::reduce($state, $action, $me, $at);
        if ($next === null) {
            throw new Refused('That is not possible any more. Someone may have changed the story meanwhile.', 409);
        }
        $this->run('INSERT INTO events (at, person, action) VALUES (?, ?, ?)', [$at, $me['id'], self::json($action)]);
        return $next;
    }

    public static function json(mixed $value): string
    {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    /** The first visit makes the tables, the admin and the first month. A later one adds what is new. */
    private function install(): void
    {
        foreach ([...self::TABLES, ...Kept::TABLES] as $sql) {
            $this->db->exec("$sql ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin");
        }
        $this->run("INSERT IGNORE INTO meta (k) VALUES ('lock')");
        $this->locked(function () {
            if (!$this->run('SELECT 1 FROM events LIMIT 1')->fetch()) {
                $this->addFirstMonth();
            }
            // The first translations came later than the site, so they are added to a record that is in use.
            if ($this->run("INSERT IGNORE INTO meta (k) VALUES ('translations')")->rowCount()) {
                $this->addFirstTranslations();
            }
            // A rule that came later. The steps before it stay valid.
            if ($this->run("INSERT IGNORE INTO meta (k) VALUES ('own-field')")->rowCount()) {
                $this->add($this->state(), ['type' => 'ownField'], Rules::SITE);
            }
            // The one that the constructor looks for. Give it a new name with every new table.
            $this->run("INSERT IGNORE INTO meta (k) VALUES ('parts')");
        });
    }

    private function addFirstMonth(): void
    {
        $admin = ['id' => 'admin', 'name' => $this->config['admin'], 'role' => 'admin'];
        $stories = self::file('first-month');
        $state = $this->add(Rules::EMPTY, ['type' => 'addPerson', 'person' => $admin], Rules::SITE);
        $this->add($state, Input::action(['type' => 'addStories', 'stories' => $stories], $state), Rules::SITE);
    }

    private function addFirstTranslations(): void
    {
        foreach (self::file('first-translations') as $language => $translations) {
            $state = $this->state();
            $action = ['type' => 'addTranslations', 'language' => $language, 'translations' => $translations];
            $this->add($state, Input::action($action, $state), Rules::SITE);
        }
    }

    /** A file that came with the site. */
    private static function file(string $name): array
    {
        return json_decode(file_get_contents(dirname(__DIR__) . "/$name.json"), true, 32, JSON_THROW_ON_ERROR);
    }
}
