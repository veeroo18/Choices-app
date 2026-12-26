<?php
declare(strict_types=1);

/** Every request that needs the server comes through here. The pages themselves are plain files. */

/** The same as `PAGE` in `review/src/server.ts`. */
const PAGE = '3';

foreach (['Rules', 'Input', 'Kept', 'Store', 'Login', 'Release', 'Analytics', 'PlayerFeedback'] as $class) {
    require __DIR__ . "/server/lib/$class.php";
}

ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json');
header('Cache-Control: no-store');
// The steps and the stories are long, and shrink to a tenth.
ini_set('zlib.output_compression', '1');

try {
    // The settings with the database password stay on the server, never in the repository. They live
    // above the folder that the web can reach, so an upload of the site never touches them.
    $own = __DIR__ . '/server/config.php';
    $config = require is_file($own) ? $own : dirname(__DIR__) . '/review-config.php';
    handle($config, parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/', $_SERVER['REQUEST_METHOD']);
} catch (Refused $e) {
    http_response_code($e->status);
    echo Store::json(['error' => $e->getMessage()]);
} catch (Throwable $e) {
    error_log((string) $e);
    http_response_code(500);
    echo '{"error":"The site has a problem. Nothing was saved. Try again in a minute."}';
}

function handle(array $config, string $path, string $method): void
{
    $store = new Store($config);
    $analytics = new Analytics($store, $config);
    if ($method === 'GET' && $path === '/release/settings.json') {
        $analytics->sendSettings();
        return;
    }
    // From the app on its own address, so this comes before the check for other sites. It reads no cookie.
    if ($method === 'POST' && str_starts_with($path, '/release/')) {
        $analytics->receive($path);
        return;
    }
    if ($method === 'GET' && str_starts_with($path, '/release/')) {
        (new Release($store))->send(substr($path, 9));
        return;
    }
    if (in_array($path, ['/api/events', '/api/steps', '/api/act'], true) && ($_SERVER['HTTP_X_PAGE'] ?? '') !== PAGE) {
        throw new Refused('This site was updated, so this was not saved. Copy what you were writing, then reload the page.', 426);
    }
    $login = new Login($store, $config);
    if ($method === 'POST') {
        // Other sites, and the other sites on webio.in, can't send a step in someone's name.
        if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $config['origin']) {
            throw new Refused('This request came from another site.', 403);
        }
        post($store, $login, $analytics, $path);
        return;
    }
    if ($method !== 'GET') {
        throw new Refused('Not found', 404);
    }
    if ($path === '/api/me') {
        $id = $login->person();
        $me = $id === null ? null : Rules::person($store->state(), $id);
        echo Store::json(['me' => $me && !($me['closed'] ?? false) ? $me['id'] : null]);
        return;
    }
    $me = me($login, $store->state());
    if ($path === '/api/analytics') {
        onlyAdmin($me);
        echo Store::json($analytics->report((int) ($_GET['days'] ?? 30)));
    } elseif ($path === '/api/player-feedback') {
        echo Store::json((new PlayerFeedback($store))->all($me));
    } elseif ($path === '/api/events') {
        // For pages that were opened before `/api/steps` came.
        sendEvents($store, (int) ($_GET['after'] ?? 0), $me);
    } elseif ($path === '/api/steps') {
        sendSteps($store, (int) ($_GET['after'] ?? 0), $me);
    } elseif ($path === '/api/texts') {
        sendTexts($store, array_slice(explode(',', (string) ($_GET['stories'] ?? '')), 0, 50));
    } elseif ($path === '/api/uploads') {
        // The files of recordings that are not complete yet.
        echo Store::json($store->run("SELECT story, version, clip FROM clips WHERE made = '' ORDER BY story, clip")->fetchAll());
    } elseif (preg_match('#^/api/clip/([a-z0-9-]+)/([a-z0-9-]+)$#D', $path, $match)) {
        $body = $store->run(
            'SELECT body FROM clips WHERE story = ? AND clip = ? AND made = ? LIMIT 1',
            [$match[1], $match[2], (string) ($_GET['made'] ?? '')],
        )->fetchColumn();
        if ($body === false) {
            throw new Refused('Not found', 404);
        }
        header('Content-Type: audio/mpeg');
        header('Cache-Control: private, max-age=3600');
        echo $body;
    } else {
        throw new Refused('Not found', 404);
    }
}

function post(Store $store, Login $login, Analytics $analytics, string $path): void
{
    if (preg_match('#^/api/clip/([a-z0-9-]+)/(\d+)/([a-z0-9-]+)$#D', $path, $match)) {
        $body = (string) file_get_contents('php://input', length: 3_000_001);
        $store->locked(function () use ($store, $login, $match, $body) {
            $state = $store->state([$match[1]]);
            upload($store, $state, me($login, $state), $match[1], (int) $match[2], $match[3], $body);
        });
        echo '{}';
        return;
    }
    if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
        throw new Refused('Not found', 404);
    }
    $sent = json_decode((string) file_get_contents('php://input', length: 2_000_001), true, 32);
    if (!is_array($sent)) {
        throw new Refused('This could not be read.', 400);
    }
    $text = fn (string $key) => is_string($sent[$key] ?? null) ? $sent[$key] : '';

    switch ($path) {
        case '/api/login':
            echo Store::json(['me' => $login->logIn($text('login'), $text('password'), $text('code'))]);
            return;
        case '/api/logout':
            $login->logOut();
            echo '{}';
            return;
        case '/api/look':
            echo Store::json($login->look($text('token'), $store->state()));
            return;
        case '/api/join':
            $me = $store->locked(
                fn () => $login->join($text('token'), $text('login'), $text('password'), $text('code'), $store->state()),
            );
            echo Store::json(['me' => $me]);
            return;
        case '/api/link':
            $link = $store->locked(function () use ($store, $login, $text) {
                $state = $store->state();
                $store->add($state, ['type' => 'link', 'id' => $text('id')], me($login, $state));
                return $login->link($text('id'));
            });
            echo Store::json(['link' => $link]);
            return;
        case '/api/analytics':
            onlyAdmin(me($login, $store->state()));
            $analytics->save($sent['settings'] ?? null);
            echo '{}';
            return;
        case '/api/player-feedback/read':
            (new PlayerFeedback($store))->markRead(me($login, $store->state()), $text('story'), (int) ($sent['last'] ?? 0));
            echo '{}';
            return;
        case '/api/player-feedback/delete':
            // Someone may have written a name after all.
            onlyAdmin(me($login, $store->state()));
            (new PlayerFeedback($store))->delete((int) ($sent['id'] ?? 0));
            echo '{}';
            return;
        case '/api/act':
            $me = $store->locked(function () use ($store, $login, $sent) {
                $state = $store->state(storiesOf($sent['action'] ?? null));
                $me = me($login, $state);
                act($store, $login, $state, Input::action($sent['action'] ?? null, $state), $me);
                return $me;
            });
            $after = (int) ($sent['after'] ?? 0);
            ($sent['light'] ?? false) === true ? sendSteps($store, $after, $me) : sendEvents($store, $after, $me);
            return;
    }
    throw new Refused('Not found', 404);
}

function me(Login $login, array $state): array
{
    $id = $login->person();
    $me = $id === null ? null : Rules::person($state, $id);
    return $me && !($me['closed'] ?? false) ? $me : throw new Refused('login', 401);
}

function onlyAdmin(array $me): void
{
    if ($me['role'] !== 'admin') {
        throw new Refused('Only the admin can open this.', 403);
    }
}

function act(Store $store, Login $login, array $state, array $action, array $me): void
{
    $next = $store->add($state, $action, $me);
    switch ($action['type']) {
        case 'record':
            foreach ($action['storyIds'] as $id) {
                completeRecording($store, $state, $next, $id);
            }
            break;
        case 'release':
        case 'withdraw':
            (new Release($store))->write((new Kept($store))->fill($next, $next['released']));
            break;
        case 'removePerson':
        case 'closePerson':
            $login->shut($action['id']);
            break;
    }
}

function upload(Store $store, array $state, array $me, string $id, int $version, string $clip, string $body): void
{
    $story = Rules::story($state, $id);
    if ($me['role'] !== 'admin') {
        throw new Refused('Only the admin can add recordings.', 403);
    }
    if (!$story || !in_array($clip, Input::clipsOf(Rules::textOf($state, $id)), true)) {
        throw new Refused("“{$id}” has no part called “{$clip}”.");
    }
    if ($version !== Rules::versionOf($state, $id) || in_array(Rules::statusOf($state, $story), ['review', 'changes'], true)) {
        throw new Refused("Version $version of “{$id}” is not approved, or the text has changed since.", 409);
    }
    // An MP3 starts with a tag or straight with the marker of its first frame.
    $isMp3 = str_starts_with($body, 'ID3') || (strlen($body) > 1 && $body[0] === "\xFF" && (ord($body[1]) & 0xE6) === 0xE2);
    if (!$isMp3 || strlen($body) > 3_000_000) {
        throw new Refused("“{$clip}” of “{$id}” has to be an MP3 file of at most 3 MB.");
    }
    $row = [$id, $version, $clip, hash('sha256', $body), $body];
    $store->run("REPLACE INTO clips (story, version, clip, made, hash, body) VALUES (?, ?, ?, '', ?, ?)", $row);
}

/** Closes an upload. Parts that were not sent again are taken from the recording before it. */
function completeRecording(Store $store, array $before, array $next, string $id): void
{
    ['version' => $version, 'at' => $made] = $next['recordings'][$id];
    $key = 'story = ? AND version = ? AND made = ?';
    if (!$store->run("SELECT 1 FROM clips WHERE $key LIMIT 1", [$id, $version, ''])->fetch()) {
        throw new Refused("Add the sound files of “{$id}” first.");
    }
    $store->run("UPDATE clips SET made = ? WHERE $key", [$made, $id, $version, '']);
    $old = $before['recordings'][$id] ?? null;
    if ($old && $old['version'] === $version) {
        $store->run(
            "INSERT IGNORE INTO clips (story, version, clip, made, hash, body)
             SELECT story, version, clip, ?, hash, body FROM clips WHERE $key",
            [$made, $id, $version, $old['at']],
        );
    }
    $have = $store->run("SELECT clip FROM clips WHERE $key", [$id, $version, $made])->fetchAll(PDO::FETCH_COLUMN);
    $missing = array_diff(Input::clipsOf(Rules::textOf($next, $id)), $have);
    if ($missing) {
        throw new Refused("The recording of “{$id}” still needs: " . implode(', ', $missing) . '.');
    }
    // Uploads for versions that were never finished are of no use any more.
    $store->run("DELETE FROM clips WHERE story = ? AND made = '' AND version < ?", [$id, $version]);
}

function sendEvents(Store $store, int $after, array $me): void
{
    echo '[' . implode(',', $store->events($after, $me)) . ']';
}

/** The steps without the texts of the stories. */
function sendSteps(Store $store, int $after, array $me): void
{
    echo '[' . implode(',', (new Kept($store))->steps($after, $me)) . ']';
}

/** Every version of the texts of some stories, by language. */
function sendTexts(Store $store, array $ids): void
{
    $state = $store->state($ids);
    $texts = [];
    foreach ($state['stories'] as $story) {
        $id = $story['id'];
        if (in_array($id, $ids, true)) {
            $texts[$id] = ['en' => [$story, ...($state['edits'][$id] ?? [])]];
            foreach ($state['translations'] as $language => $all) {
                $texts[$id][$language] = $all[$id] ?? [];
            }
        }
    }
    echo Store::json((object) $texts);
}

/** The stories that a step is about, because checking the step needs their texts. */
function storiesOf(mixed $action): array
{
    $list = fn (string $key) => is_array($action) && is_array($action[$key] ?? null) ? $action[$key] : [];
    return [is_array($action) ? $action['storyId'] ?? null : null, ...array_values($list('storyIds')), ...array_map(strval(...), array_keys($list('translations')))];
}
