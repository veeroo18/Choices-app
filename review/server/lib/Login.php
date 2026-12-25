<?php
declare(strict_types=1);

/** Logins, one-time links and sessions. */
final class Login
{
    private const COOKIE = '__Host-review';
    private const HOUR = 3600;
    private const LINK_DAYS = 7;
    private const MIN_PASSWORD = 12;
    /** bcrypt ignores what comes after this many bytes. */
    private const MAX_PASSWORD = 72;
    private const WINDOW = 900;

    public function __construct(private readonly Store $store, private readonly array $config)
    {
    }

    /** The id of the person who is logged in. */
    public function person(): ?string
    {
        $token = $_COOKIE[self::COOKIE] ?? '';
        $row = $this->store->run('SELECT person FROM sessions WHERE token = ? AND until > ?', [hash('sha256', $token), time()])->fetch();
        return $row ? $row['person'] : null;
    }

    public function logIn(string $login, string $password, string $code): string
    {
        $login = self::clean($login);
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $this->slowDown(["$login $ip" => 10, "ip $ip" => 40, "name $login" => 200]);
        $account = $this->store->run('SELECT * FROM accounts WHERE login = ?', [$login])->fetch();
        // An unknown name takes as long as a wrong password, so nobody can find out which names exist.
        $hash = $account['password'] ?? '$2y$12$C6UzMDM.H6dfI/f/IKcEeO7ZBkBvIqM0c1z7YqzJmOaH1oOeC1Zqe';
        if (!password_verify($password, $hash) || !$account) {
            throw new Refused('That name and password don’t match.', 403);
        }
        if ($account['secret'] !== null) {
            if ($code === '') {
                throw new Refused('code', 401);
            }
            $this->useCode($account['person'], $account['secret'], $code);
        }
        $this->store->run('DELETE FROM attempts WHERE who = ?', [hash('sha256', "$login $ip")]);
        $this->start($account['person'], $account['secret'] !== null);
        return $account['person'];
    }

    public function logOut(): void
    {
        $this->store->run('DELETE FROM sessions WHERE token = ?', [hash('sha256', $_COOKIE[self::COOKIE] ?? '')]);
        $this->cookie('', 1);
    }

    /** Makes a link that works once. Older links of this person stop working. */
    public function link(string $person): string
    {
        $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $this->store->run('UPDATE links SET used = 1 WHERE person = ?', [$person]);
        $this->store->run(
            'INSERT INTO links (token, person, until) VALUES (?, ?, ?)',
            [hash('sha256', $token), $person, time() + self::LINK_DAYS * 24 * self::HOUR],
        );
        return $this->config['origin'] . '/#join-' . $token;
    }

    /** What the page behind a link needs to show. */
    public function look(string $token, array $state): array
    {
        $person = $this->invited($token, $state);
        $admin = $person['role'] === 'admin';
        return ['name' => $person['name'], 'role' => $person['role']]
            + ($admin ? ['key' => self::base32(self::secretFor($token))] : []);
    }

    /** Sets the login behind a link, and logs in. Call this inside `locked`. */
    public function join(string $token, string $login, string $password, string $code, array $state): string
    {
        $person = $this->invited($token, $state);
        $login = self::clean($login);
        if (!preg_match('/^[^\s\x00-\x1f]{3,80}$/u', $login)) {
            throw new Refused('The login name needs 3 letters or more, without spaces.');
        }
        if (mb_strlen($password) < self::MIN_PASSWORD) {
            throw new Refused('The password needs ' . self::MIN_PASSWORD . ' letters or more.');
        }
        if (strlen($password) > self::MAX_PASSWORD) {
            throw new Refused('The password is too long. It can have ' . self::MAX_PASSWORD . ' letters.');
        }
        if (mb_strtolower($password) === $login) {
            throw new Refused('The password has to differ from the login name.');
        }
        if ($this->store->run('SELECT 1 FROM accounts WHERE login = ? AND person <> ?', [$login, $person['id']])->fetch()) {
            throw new Refused('That login name is taken. Choose another one.');
        }
        $secret = $person['role'] === 'admin' ? self::secretFor($token) : null;
        $this->store->run(
            'REPLACE INTO accounts (person, login, password, secret) VALUES (?, ?, ?, ?)',
            [$person['id'], $login, password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]), $secret],
        );
        if ($secret !== null) {
            $this->useCode($person['id'], $secret, $code);
        }
        $this->store->run('UPDATE links SET used = 1 WHERE person = ?', [$person['id']]);
        $this->close($person['id']);
        $this->start($person['id'], $secret !== null);
        return $person['id'];
    }

    /** Ends every session of a person. */
    public function close(string $person): void
    {
        $this->store->run('DELETE FROM sessions WHERE person = ?', [$person]);
    }

    /** Takes away the login and the links as well. */
    public function shut(string $person): void
    {
        $this->close($person);
        $this->store->run('UPDATE links SET used = 1 WHERE person = ?', [$person]);
        $this->store->run('DELETE FROM accounts WHERE person = ?', [$person]);
    }

    private function invited(string $token, array $state): array
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $hash = hash('sha256', $token);
        // The first link of the admin comes with the settings on the server, because nobody can log in yet.
        $first = $this->config['first_link'] ?? null;
        if ($first && hash_equals($first['token'], $hash)) {
            $this->store->run('INSERT IGNORE INTO links (token, person, until) VALUES (?, ?, ?)', [$hash, 'admin', $first['until']]);
        }
        $row = $this->store->run('SELECT person FROM links WHERE token = ? AND used = 0 AND until > ?', [$hash, time()])->fetch();
        $person = $row ? Rules::person($state, $row['person']) : null;
        if (!$person || ($person['closed'] ?? false)) {
            $this->slowDown(["link $ip" => 40]);
            throw new Refused('This link was used already or is too old. Ask for a new one.', 404);
        }
        return $person;
    }

    private function start(string $person, bool $short): void
    {
        $token = bin2hex(random_bytes(32));
        $until = time() + ($short ? 12 : 14 * 24) * self::HOUR;
        $this->store->run('DELETE FROM sessions WHERE until < ?', [time()]);
        $this->store->run('INSERT INTO sessions (token, person, until) VALUES (?, ?, ?)', [hash('sha256', $token), $person, $until]);
        $this->cookie($token, $until);
    }

    private function cookie(string $value, int $until): void
    {
        setcookie(self::COOKIE, $value, ['expires' => $until, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
    }

    /** Counts this try, and stops when there were too many of them in 15 minutes. */
    private function slowDown(array $limits): void
    {
        $this->store->run('DELETE FROM attempts WHERE at < ?', [time() - self::WINDOW]);
        foreach ($limits as $who => $max) {
            $who = hash('sha256', (string) $who);
            $this->store->run('INSERT INTO attempts (who, at) VALUES (?, ?)', [$who, time()]);
            if ($this->store->run('SELECT COUNT(*) FROM attempts WHERE who = ?', [$who])->fetchColumn() > $max) {
                throw new Refused('Too many tries. Wait 15 minutes and try again.', 429);
            }
        }
    }

    /** Accepts a code from an authenticator app (RFC 6238), once, up to 30 seconds early or late. */
    private function useCode(string $person, string $secret, string $code): void
    {
        $code = preg_replace('/\s/', '', $code);
        $now = intdiv(time(), 30);
        foreach ([$now, $now - 1, $now + 1] as $step) {
            if (hash_equals(self::code($secret, $step), $code)) {
                $used = $this->store->run('UPDATE accounts SET last_step = ? WHERE person = ? AND last_step < ?', [$step, $person, $step]);
                if ($used->rowCount() === 1) {
                    return;
                }
            }
        }
        throw new Refused('That code is not right. Use the newest one from your authenticator app.', 403);
    }

    public static function code(string $secret, int $step): string
    {
        $hash = hash_hmac('sha1', pack('J', $step), $secret, true);
        $number = unpack('N', $hash, ord($hash[19]) & 15)[1] & 0x7fffffff;
        return str_pad((string) ($number % 1_000_000), 6, '0', STR_PAD_LEFT);
    }

    /** Comes from the link, so that the page can be opened again before the login is set. */
    private static function secretFor(string $token): string
    {
        return hash_hmac('sha1', 'authenticator', $token, true);
    }

    private static function base32(string $bytes): string
    {
        $bits = '';
        foreach (str_split($bytes) as $byte) {
            $bits .= str_pad(decbin(ord($byte)), 8, '0', STR_PAD_LEFT);
        }
        return implode('', array_map(fn ($five) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[bindec($five)], str_split($bits, 5)));
    }

    private static function clean(string $login): string
    {
        return mb_strtolower(trim($login));
    }
}
