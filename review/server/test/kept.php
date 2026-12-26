<?php
// Compares what Kept.php keeps with the record itself, in the database that server.test.mjs has filled.
declare(strict_types=1);
$site = $argv[1];
foreach (['Rules', 'Input', 'Kept', 'Store'] as $class) {
    require "$site/server/lib/$class.php";
}
$store = new Store(require "$site/server/config.php");

$replay = function () use ($store): array {
    $state = Rules::EMPTY;
    foreach ($store->run('SELECT * FROM events ORDER BY id')->fetchAll() as $row) {
        $me = Rules::person($state, $row['person']) ?? Rules::SITE;
        $state = Rules::reduce($state, json_decode($row['action'], true), $me, $row['at']);
    }
    return $state;
};
$compare = function (string $when) use ($store, $replay): void {
    $full = $replay();
    // In JSON, because a kept text can have its keys in another order only by mistake.
    if (Store::json($store->state(array_column($full['stories'], 'id'))) !== Store::json($full)) {
        fwrite(STDERR, "The kept state is not the state of the record: $when\n");
        exit(1);
    }
};
$comment = fn (int $i) => $store->locked(function () use ($store, $i) {
    // As a version of the site does that knows nothing of the kept tables.
    $id = $store->run("SELECT JSON_UNQUOTE(JSON_EXTRACT(action, '$.stories[0].id')) FROM events WHERE action LIKE '{\"type\":\"addStories%' LIMIT 1")->fetchColumn();
    $action = ['type' => 'comment', 'storyId' => $id, 'part' => 'story', 'text' => "Comment $i", 'must' => false];
    $store->run('INSERT INTO events (at, person, action) VALUES (?, ?, ?)', ['2027-01-01T00:00:00.000Z', 'admin', Store::json($action)]);
});
$step = fn () => (int) $store->run('SELECT step FROM kept_state')->fetchColumn();
$last = fn () => (int) $store->run('SELECT MAX(id) FROM events')->fetchColumn();

$compare('after the steps of the test');
$comment(0);
$compare('after one step');
for ($i = 1; $i <= 60; $i++) {
    $comment($i);
}
$compare('after steps of an older version of the site');
if ($step() !== $last()) {
    fwrite(STDERR, "The state was not kept anew\n");
    exit(1);
}
$store->db->exec('DELETE FROM kept_state');
$store->db->exec('DELETE FROM kept_texts');
$store->db->exec('DELETE FROM kept_steps');
$compare('after the kept tables were emptied');
$store->run("UPDATE kept_state SET rules = 'older'");
$compare('after an update of the rules');

$me = Rules::person($store->state(), 'admin');
$light = json_decode('[' . implode(',', (new Kept($store))->steps(0, $me)) . ']', true);
$all = json_decode('[' . implode(',', $store->events(0, $me)) . ']', true);
if (array_column($light, 'id') !== array_column($all, 'id') || strlen(json_encode($light)) * 5 > strlen(json_encode($all))) {
    fwrite(STDERR, "The light steps are not the same steps, or not light\n");
    exit(1);
}
echo "ok, the kept state follows the record\n";
