<?php
// Runs steps from standard input through Rules.php, for `parity.test.ts`.
declare(strict_types=1);
require __DIR__ . '/../lib/Rules.php';
require __DIR__ . '/../lib/Input.php';
require __DIR__ . '/../lib/Kept.php';

['state' => $state, 'steps' => $steps] = json_decode(stream_get_contents(STDIN), true);
$allowed = [];
$checks = [];
foreach ($steps as ['me' => $by, 'action' => $action, 'at' => $at]) {
    $me = Rules::person($state, $by) ?? Rules::SITE;
    $next = Rules::reduce($state, $action, $me, $at);
    $allowed[] = $next !== null;
    $state = $next ?? $state;
    $checks[] = [
        'status' => array_map(fn ($s) => Rules::statusOf($state, $s), $state['stories']),
        'send' => Rules::toSend($state),
        'translations' => array_map(
            fn ($l) => array_map(fn ($s) => Rules::translationStatus($state, $l, $s['id']), $state['stories']),
            array_keys(Rules::LANGUAGES),
        ),
        'sendTranslations' => Rules::translationsToSend($state),
    ];
}
$clips = array_map(fn ($s) => Input::clipsOf($s), $state['stories']);
echo json_encode(['allowed' => $allowed, 'checks' => $checks, 'state' => $state, 'clips' => $clips,
    'light' => array_map(fn ($step) => Kept::light($step['action']), $steps)]);
