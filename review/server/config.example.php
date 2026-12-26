<?php
// The real one is review-config.php on the server, one folder above the site. Never commit it.
return [
    'origin' => 'https://review.webio.in',
    // Only when the app is not at https://choices.webio.in. Counts are accepted from this address alone.
    // 'app' => 'https://choices.webio.in',
    'db' => ['dsn' => 'mysql:host=127.0.0.1;port=3306;dbname=NAME;charset=utf8mb4', 'user' => 'USER', 'password' => 'PASSWORD'],
    'admin' => 'NAME OF THE ADMIN',
    // The first login link of the admin is https://review.webio.in/#join-TOKEN. This holds only the
    // sha256 of TOKEN. Put a new one here if the admin ever loses their password or their phone.
    'first_link' => ['token' => 'SHA256 OF TOKEN', 'until' => 0],
];
