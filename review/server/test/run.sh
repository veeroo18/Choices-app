#!/usr/bin/env bash
# Runs the built review site with a database of its own, tests it, and takes both down again.
# Needs PHP, MariaDB or MySQL, and `npm run review:site` before it.
set -euo pipefail
cd "$(dirname "$0")/../../.."
work=$(mktemp -d /tmp/review-test-XXXXXX)
db_pid='' php_pid=''
cleanup() {
  trap - EXIT INT TERM
  [ -n "$php_pid" ] && kill "$php_pid" 2>/dev/null || true
  [ -n "$db_pid" ] && kill "$db_pid" 2>/dev/null || true
  wait 2>/dev/null || true
  rm -rf "$work"
}
trap cleanup EXIT INT TERM

port=$(node -e "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")
socket="$work/db.sock"
cp -r dist-review-site "$work/site"
mkdir "$work/data"
as=(); [ "$(id -u)" = 0 ] && { as=(--user=mysql); chown -R mysql "$work/data"; chmod 755 "$work"; }
server=$(command -v mariadbd || command -v mysqld)
if command -v mariadb-install-db >/dev/null; then
  mariadb-install-db --no-defaults "${as[@]}" --datadir="$work/data" --auth-root-authentication-method=normal >/dev/null
else
  "$server" --no-defaults "${as[@]}" --initialize-insecure --datadir="$work/data" 2>/dev/null
fi
chmod 777 "$work"
"$server" --no-defaults "${as[@]}" --datadir="$work/data" --socket="$socket" --skip-networking --pid-file="$work/db.pid" >"$work/db.log" 2>&1 &
db_pid=$!

export REVIEW_ORIGIN="http://localhost:$port" REVIEW_TOKEN=first-link-for-the-test REVIEW_SOCKET="$socket"
cat >"$work/site/server/config.php" <<'PHP'
<?php
return [
    'origin' => getenv('REVIEW_ORIGIN'),
    'app' => 'http://app.test',
    'db' => ['dsn' => 'mysql:unix_socket=' . getenv('REVIEW_SOCKET') . ';dbname=review;charset=utf8mb4', 'user' => 'root', 'password' => ''],
    'admin' => 'Test admin',
    'first_link' => ['token' => hash('sha256', getenv('REVIEW_TOKEN')), 'until' => time() + 3600],
];
PHP
cat >"$work/router.php" <<'PHP'
<?php
if (preg_match('#^/(api|release)/#', $_SERVER['REQUEST_URI'])) {
    require $_SERVER['DOCUMENT_ROOT'] . '/api.php';
    return true;
}
return false;
PHP
client=$(command -v mariadb || command -v mysql)
for _ in $(seq 100); do "$client" --no-defaults -uroot -S "$socket" -e 'CREATE DATABASE IF NOT EXISTS review' 2>/dev/null && break; sleep 0.1; done
PHP_CLI_SERVER_WORKERS=6 php -S "localhost:$port" -t "$work/site" "$work/router.php" >"$work/php.log" 2>&1 &
php_pid=$!
for _ in $(seq 50); do curl -s -o /dev/null "$REVIEW_ORIGIN/" && break; sleep 0.1; done

[ $# = 0 ] && set -- node --test review/server/test/server.test.mjs
if ! "$@"; then
  grep -v 'Accepted\|Closing\|\[200\]' "$work/php.log" | tail -30
  exit 1
fi
if [ "$*" = 'node --test review/server/test/server.test.mjs' ]; then php review/server/test/kept.php "$work/site"; fi
