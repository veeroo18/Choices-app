// Talks to the running site as a browser would, and as someone who means harm would. See run.sh.
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { REVIEW_ORIGIN: site, REVIEW_TOKEN: firstToken } = process.env;
const month = JSON.parse(readFileSync('dist-review-site/server/first-month.json', 'utf8'));
const PASSWORD = 'a long password 123';

class Browser {
  cookie = '';
  async call(path, body, { method = 'POST', headers = {} } = {}) {
    const answer = await fetch(site + path, {
      method,
      headers: { Origin: site, 'Content-Type': 'application/json', 'X-Page': '3', Cookie: this.cookie, ...headers },
      body: method === 'GET' ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body),
    });
    for (const c of answer.headers.getSetCookie()) {
      this.cookie = c.split(';')[0];
      this.flags = c;
    }
    const text = await answer.text();
    return { status: answer.status, headers: answer.headers, body: JSON.parse(text) };
  }
  get = (path) => this.call(path, null, { method: 'GET' });
  act = (action, after = 1e9) => this.call('/api/act', { action, after });
}

function code(key, step = Math.floor(Date.now() / 30_000)) {
  const bits = [...key].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const secret = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', secret).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0');
}

const admin = new Browser();
const experts = {};
const nobody = new Browser();
let key;
const approve = (storyId, version = 1) => ({ type: 'review', storyId, version, verdict: 'approve' });
const kid = month.find((s) => s.ageSet === '8-12' && s.subject === 'relations').id;
const grown = month.find((s) => s.ageSet === '18-40' && s.subject === 'relations').id;
const mp3 = (text) => Buffer.concat([Buffer.from('ID3'), Buffer.from(text)]);

test('shows nothing to someone who is not logged in', async () => {
  for (const path of ['/api/events', '/api/uploads', `/api/clip/${kid}/opening`]) {
    const { status, body } = await nobody.get(path);
    assert.deepEqual([status, body], [401, { error: 'login' }]);
  }
  assert.equal((await nobody.act(approve(kid))).status, 401);
  assert.equal((await nobody.call('/api/link', { id: 'admin' })).status, 401);
  assert.equal((await nobody.call(`/api/clip/${kid}/1/opening`, mp3('x'))).status, 401);
  assert.deepEqual((await nobody.get('/api/me')).body, { me: null });
  assert.equal((await nobody.get('/release/latest.json')).body.number, 0);
});

test('lets the admin in once with the first link, and only with a second step', async () => {
  assert.equal((await nobody.call('/api/look', { token: 'wrong' })).status, 404);
  // One step for the whole test, so that it doesn't fail when the clock moves to the next code.
  const step = Math.floor(Date.now() / 30_000);
  const look = await admin.call('/api/look', { token: firstToken });
  assert.equal(look.body.role, 'admin');
  key = look.body.key;
  const join = (password, c) => admin.call('/api/join', { token: firstToken, login: 'Boss', password, code: c });
  assert.equal((await join('short', code(key, step))).status, 422);
  assert.equal((await join(PASSWORD, '000000')).status, 403);
  assert.deepEqual((await admin.get('/api/me')).body, { me: null });
  assert.deepEqual((await join(PASSWORD, code(key, step))).body, { me: 'admin' });
  assert.match(admin.flags, /^__Host-review=[0-9a-f]{64};.*path=\/; secure; HttpOnly; SameSite=Strict/i);
  assert.equal((await join(PASSWORD, code(key, step))).status, 404);
  const again = new Browser();
  const logIn = (c) => again.call('/api/login', { login: 'boss', password: PASSWORD, code: c });
  assert.equal((await logIn('')).status, 401);
  assert.equal((await logIn(code(key, step))).status, 403, 'a code works once');
  assert.equal((await logIn(code(key, step + 1))).status, 200);
});

test('invites reviewers with links that work once', async () => {
  for (const [name, role] of [['Child', 'child-psychologist'], ['Psych', 'psychologist'], ['Money', 'finance-consultant'], ['Cyber', 'cyber-expert'], ['Lang', 'language-checker']]) {
    const [added] = (await admin.act({ type: 'addPerson', person: { id: 'admin', name, role } }, 0)).body.slice(-1);
    const id = added.action.person.id;
    assert.notEqual(id, 'admin');
    const { link } = (await admin.call('/api/link', { id })).body;
    const newer = (await admin.call('/api/link', { id })).body.link;
    const browser = new Browser();
    const join = (l) => browser.call('/api/join', { token: l.split('#join-')[1], login: name, password: PASSWORD, code: '' });
    assert.equal((await join(link)).status, 404, 'an older link stops working');
    assert.deepEqual((await join(newer)).body, { me: id });
    assert.equal((await join(newer)).status, 404);
    experts[name] = Object.assign(browser, { id });
  }
  const taken = (await admin.act({ type: 'addPerson', person: { name: 'Third', role: 'counsellor' } }, 0)).body.at(-1).action.person.id;
  const { link } = (await admin.call('/api/link', { id: taken })).body;
  const answer = await nobody.call('/api/join', { token: link.split('#join-')[1], login: 'BOSS', password: PASSWORD });
  assert.equal(answer.status, 422);
  assert.equal((await admin.act({ type: 'removePerson', id: taken })).status, 200);
  assert.equal((await nobody.call('/api/look', { token: link.split('#join-')[1] })).status, 404);
});

test('keeps every role to its own steps', async () => {
  const { Psych } = experts;
  const other = '18-40-finances-just-in-case';
  assert.equal((await admin.act(approve(kid))).status, 409);
  assert.equal((await Psych.act(approve(other))).status, 409, 'outside their profession');
  const change = { type: 'edit', storyId: kid, version: 1, changes: [{ path: ['title'], value: 'x' }] };
  for (const action of [
    change,
    { type: 'release' },
    { type: 'record', storyIds: [kid] },
    { type: 'withdraw', storyId: kid },
    { type: 'settings', settings: { under18: 1, adults: 1, waitForAudio: false } },
    { type: 'addPerson', person: { name: 'Me', role: 'psychologist' } },
    { type: 'closePerson', id: experts.Child.id, closed: true },
    { type: 'addStories', stories: [{ ...month[0], id: 'new-one' }] },
  ])
    assert.equal((await Psych.act(action)).status, 409, action.type);
  assert.equal((await Psych.call('/api/link', { id: 'admin' })).status, 409);
  assert.equal((await Psych.call(`/api/clip/${other}/1/opening`, mp3('x'))).status, 403);
  for (const action of [
    { type: 'link', id: 'admin' },
    { type: 'replace', state: {} },
    { type: 'addPerson', person: { name: 'Me', role: 'admin' } },
    { type: 'settings', settings: { under18: 0, adults: 0, waitForAudio: false } },
    { ...change, changes: [{ path: ['cards', '1', 'left', 'next'], value: 'ending-1' }] },
    { ...change, changes: [{ path: ['id'], value: 'other' }] },
    { ...change, changes: [{ path: ['title'], value: 'x'.repeat(41) }] },
    { type: 'comment', storyId: kid, part: '../x', text: 'x', must: true },
    { type: 'review', storyId: kid, version: 1, verdict: 'changes', comment: '  ' },
    null,
  ])
    assert.equal((await admin.act(action)).status, 422, JSON.stringify(action));
});

test('asks a page from before an update to reload', async () => {
  const old = { headers: { 'X-Page': '2' } };
  assert.equal((await admin.call('/api/events', null, { method: 'GET', ...old })).status, 426);
  assert.equal((await admin.call('/api/act', { action: approve(kid) }, old)).status, 426);
});

test('refuses requests that come from other sites', async () => {
  for (const Origin of ['https://webio.in', 'null', ''])
    assert.equal((await admin.call('/api/act', { action: { type: 'release' } }, { headers: { Origin } })).status, 403);
  const asForm = { headers: { 'Content-Type': 'text/plain' } };
  assert.equal((await admin.call('/api/act', { action: { type: 'release' } }, asForm)).status, 404);
});

test('checks the stories of a new month as the app’s tests do', async () => {
  const story = structuredClone(month[0]);
  story.id = 'month-2-first';
  const broken = (change) => {
    const copy = structuredClone(story);
    change(copy);
    return admin.act({ type: 'addStories', stories: [copy] });
  };
  const wrong = {
    'used id': (s) => (s.id = month[0].id),
    'odd id': (s) => (s.id = '../../x'),
    'long title': (s) => (s.title = 'x'.repeat(41)),
    'path to nowhere': (s) => (s.cards['1'].left.next = '9'),
    'path in a circle': (s) => (s.cards['3'].left.next = '1'),
    'card without a path': (s) => (s.cards['9'] = s.cards['3']),
    'no pause': (s) => delete s.cards['4a'].pause,
    'script as source': (s) => (s.source.url = 'javascript:alert(1)'),
    'unknown age': (s) => (s.ageSet = '1-99'),
    'no helpline': (s) => delete s.help,
  };
  for (const [name, change] of Object.entries(wrong)) {
    const { status, body } = await broken(change);
    assert.equal(status, 422, `${name}: ${JSON.stringify(body)}`);
  }
  assert.equal((await broken((s) => (s.extra = '<script>'))).status, 200);
  const [added] = (await admin.act({ type: 'comment', storyId: story.id, part: 'story', text: 'Hi', must: false }, 0)).body.slice(-2);
  assert.deepEqual(added.action.stories, [story], 'unknown fields are left out, the rest is untouched');
});

test('counts an approval once when it is sent many times, and only one of two edits', async () => {
  const { Child, Psych } = experts;
  const answers = await Promise.all([1, 2, 3, 4].map(() => admin.act({ type: 'edit', storyId: grown, version: 1, changes: [{ path: ['title'], value: 'Changed <b>' }] })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409, 409, 409]);
  assert.equal((await Psych.act(approve(grown, 1))).status, 409);
  await Promise.all([Psych.act(approve(kid)), Psych.act(approve(kid))]);
  const upload = () => admin.call(`/api/clip/${kid}/1/opening`, mp3('opening'));
  assert.equal((await upload()).status, 409, 'two approvals of one person are one');
  await Child.act(approve(kid));
  assert.equal((await upload()).status, 200);
});

test('keeps notes about a story and feedback about the app, from everyone', async () => {
  const notes = [
    { kind: 'review', part: 'story', text: ' Kind and clear. ' },
    { kind: 'correction', part: 'ending-2', text: 'Say <b>who</b> zebra.' },
  ];
  const write = (more) => experts.Psych.act({ type: 'notes', storyId: kid, version: 1, notes, ...more }, 0);
  const { action } = (await write()).body.at(-1);
  assert.deepEqual(action.notes, [{ ...notes[0], text: 'Kind and clear.' }, notes[1]]);
  assert.equal((await write({ version: 2 })).status, 409);
  assert.equal((await write({ notes: [] })).status, 409);
  assert.equal((await write({ notes: [{ kind: 'x', part: 'story', text: 'x' }] })).status, 422);
  assert.equal((await write({ notes: [{ kind: 'review', part: '99', text: 'x' }] })).status, 422);
  const tell = (answers) => experts.Child.act({ type: 'feedback', answers }, 0);
  assert.deepEqual((await tell({ idea: 'Good', other: 'x' })).body.at(-1).action.answers, { idea: 'Good' });
  for (const [answers, status] of [[{}, 409], [null, 409], ['text', 409], [{ idea: '' }, 422], [{ idea: ['x'] }, 422]])
    assert.equal((await tell(answers)).status, status, JSON.stringify(answers));
  assert.equal((await nobody.act({ type: 'feedback', answers: { idea: 'x' } })).status, 401);
});

const clipsOf = (s) => [
  'opening',
  ...Object.entries(s.cards).flatMap(([id, c]) => [id, `${id}-left`, `${id}-right`, ...(c.pause ? [`${id}-pause`] : [])]),
  ...Object.keys(s.endings),
];

test('takes in a recording, and lets nobody accept one that was replaced', async () => {
  const story = month.find((s) => s.id === kid);
  assert.equal((await admin.call(`/api/clip/${kid}/1/opening`, Buffer.from('<?php echo 1;'))).status, 422);
  assert.equal((await admin.call(`/api/clip/${kid}/1/nothing`, mp3('x'))).status, 422);
  assert.match((await admin.act({ type: 'record', storyIds: [kid] })).body.error, /still needs/);
  for (const clip of clipsOf(story)) assert.equal((await admin.call(`/api/clip/${kid}/1/${clip}`, mp3(clip))).status, 200);
  const first = (await admin.act({ type: 'record', storyIds: [kid] }, 0)).body.at(-1).at;
  const play = await fetch(`${site}/api/clip/${kid}/4a?made=${first}`, { headers: { Cookie: experts.Psych.cookie } });
  assert.equal(play.headers.get('content-type'), 'audio/mpeg');
  assert.equal(await play.text(), 'ID34a');
  // Only one part is sent again. The rest comes from the first recording.
  await admin.call(`/api/clip/${kid}/1/opening`, mp3('better'));
  const second = (await admin.act({ type: 'record', storyIds: [kid] }, 0)).body.at(-1).at;
  const heard = (recordedAt) => experts.Psych.act({ type: 'heard', storyId: kid, recordedAt });
  assert.equal((await heard(first)).status, 409);
  assert.equal((await heard(second)).status, 200);
});

test('checks a translation by itself, and leaves the stories to the experts', async () => {
  const { Lang, Psych } = experts;
  const seeded = (await admin.get('/api/events')).body.filter((e) => e.action.type === 'addTranslations');
  assert.deepEqual(seeded.map((e) => [e.by, e.action.language, Object.keys(e.action.translations).length]), [['site', 'mr', 12], ['site', 'hi', 12]]);
  const mr = { language: 'mr', storyId: kid };
  const yes = (version, more = mr) => ({ type: 'reviewTranslation', ...more, version, verdict: 'approve' });
  const fix = { type: 'translate', ...mr, version: 1, of: 1, changes: [{ path: ['title'], value: 'नवीन नाव' }] };
  assert.equal((await Lang.act(approve(kid))).status, 409);
  assert.equal((await Psych.act(fix)).status, 409);
  assert.equal((await admin.act(yes(1))).status, 409);
  assert.equal((await Lang.act({ ...fix, of: 2 })).status, 409, 'read beside another English text');
  assert.equal((await Lang.act(fix)).status, 200);
  assert.equal((await Lang.act(yes(1))).status, 409, 'the text has changed');
  assert.equal((await Lang.act(yes(2))).status, 200);
  assert.equal((await Lang.act(yes(1, { language: 'hi', storyId: grown }))).status, 409, 'made from an older English text');

  const file = seeded[0].action.translations[kid];
  const add = (translations, language = 'mr') => admin.act({ type: 'addTranslations', language, translations });
  const { cards, ...rest } = file;
  for (const [translations, language] of [
    [{ 'no-such-story': file }],
    [{ [kid]: { ...file, of: 9 } }],
    [{ [kid]: { ...file, title: '' } }],
    [{ [kid]: { ...file, title: 'म'.repeat(41) } }],
    [{ [kid]: rest }],
    [{ [kid]: { ...file, cards: 'x' } }],
    [{}],
    [{ [kid]: file }, 'xx'],
  ])
    assert.equal((await add(translations, language)).status, 422);
  const sent = { ...file, extra: 'x', cards: { ...cards, 1: { ...cards[1], left: { ...cards[1].left, next: 'ending-1' } } } };
  const [event] = (await admin.act({ type: 'addTranslations', language: 'hi', translations: { [kid]: sent } }, 0)).body.slice(-1);
  const { version, ...texts } = file;
  assert.deepEqual(event.action.translations[kid], texts, 'only texts are taken from a file');
});

test('releases only what is approved, without names, comments or drafts', async () => {
  const { Child, Psych } = experts;
  assert.equal((await admin.act({ type: 'release' })).status, 409);
  await admin.act({ type: 'settings', settings: { under18: 2, adults: 1, waitForAudio: false } });
  await Child.act({ type: 'comment', storyId: kid, part: '1', text: 'A private note', must: false });
  const waiting = month.filter((s) => s.id !== kid);
  for (const s of waiting) await Promise.all(Object.values(experts).map((b) => b.act(approve(s.id, s.id === grown ? 2 : 1))));
  assert.equal((await admin.act({ type: 'release' })).status, 200);

  const { body: latest, headers } = await nobody.get('/release/latest.json');
  assert.equal(headers.get('access-control-allow-origin'), '*');
  assert.equal(latest.number, 1);
  const text = await (await fetch(`${site}/release/${latest.file}`)).text();
  assert.equal(createHash('sha256').update(text).digest('hex'), latest.sha256);
  const release = JSON.parse(text);
  assert.deepEqual(release.stories.map((s) => s.id), month.map((s) => s.id), 'in play order, without month 2');
  assert.deepEqual(release.stories.find((s) => s.id === kid), { ...month.find((s) => s.id === kid), version: 1 });
  assert.equal(release.stories.find((s) => s.id === grown).title, 'Changed <b>');
  assert.deepEqual(Object.keys(release.translations), ['mr']);
  assert.deepEqual(Object.keys(release.translations.mr), [kid]);
  const { of, version, title, cards } = release.translations.mr[kid];
  assert.deepEqual([of, version, title], [1, 2, 'नवीन नाव']);
  assert.ok(cards['1'].left.label);
  assert.doesNotMatch(text, /private note|Kind and clear|zebra|Psych|Child"|Test admin/);

  // The app takes only the age set and language that is played.
  const part = async (name) => {
    const { file, sha256 } = latest.parts[name];
    const body = await (await fetch(`${site}/release/${file}`)).text();
    assert.equal(createHash('sha256').update(body).digest('hex'), sha256);
    return JSON.parse(body);
  };
  const ages = [...new Set(month.map((s) => s.ageSet))];
  const kids = month.find((s) => s.id === kid).ageSet;
  assert.deepEqual(Object.keys(latest.parts).sort(), [...ages, `${kids}-mr`].sort());
  for (const age of ages) assert.deepEqual(await part(age), { format: 1, stories: release.stories.filter((s) => s.ageSet === age) });
  assert.deepEqual(await part(`${kids}-mr`), { format: 1, translations: release.translations });
  assert.deepEqual(latest.withdrawn, []);
  const sound = `${site}/release/audio/${release.audio[kid].opening}.mp3`;
  assert.equal(await (await fetch(sound)).text(), 'ID3better');
  const replaced = createHash('sha256').update(mp3('opening')).digest('hex');
  assert.equal((await fetch(`${site}/release/audio/${replaced}.mp3`)).status, 404);

  assert.equal((await admin.act({ type: 'withdraw', storyId: kid })).status, 200);
  const after = (await nobody.get('/release/latest.json')).body;
  const next = (await nobody.get(`/release/${after.file}`)).body;
  assert.deepEqual([next.number, next.withdrawn, next.stories.length], [2, [kid], 47]);
  assert.deepEqual(next.translations, {});
  assert.deepEqual([after.withdrawn, Object.keys(after.parts).sort()], [[kid], [...ages].sort()]);
  for (const age of ages) assert.equal(after.parts[age].sha256 === latest.parts[age].sha256, age !== kids, 'unchanged parts keep their mark');
  assert.equal((await fetch(`${site}/release/${latest.parts[kids].file}`)).status, 404);
  assert.equal((await fetch(`${site}/release/${latest.file}`)).status, 404);
  assert.equal((await fetch(sound)).status, 404);
});

test('opens votes and story writing to those who have earned them', async () => {
  const { Child, Psych, Cyber } = experts;
  const seen = month.find((s) => s.ageSet === '18-40' && s.subject === 'cyber-security');
  const vote = (id, on = true) => ({ type: 'vote', id, on });
  assert.equal((await Cyber.act({ type: 'limits', limits: { vote: 1, write: 1 } })).status, 409);
  assert.equal((await admin.act({ type: 'limits', limits: { vote: 0, write: 1 } })).status, 422);
  assert.equal((await admin.act({ type: 'limits', limits: { vote: 1, write: 1 } })).status, 200);
  assert.equal((await Cyber.act(vote(grown))).status, 409, 'nothing was played to every ending yet');
  assert.equal((await Cyber.act({ type: 'played', storyId: seen.id })).status, 200);
  assert.equal((await Cyber.act({ type: 'played', storyId: seen.id })).status, 409);
  assert.equal((await Cyber.act({ type: 'played', storyId: 'no-such-story' })).status, 409);
  assert.equal((await Cyber.act(vote(grown))).status, 200);
  assert.equal((await Cyber.act(vote(grown))).status, 409);
  assert.equal((await Cyber.act(vote(seen.id))).status, 409, 'their own profession');
  assert.equal((await Psych.act({ type: 'idea', text: 'A <b>situation</b>' })).status, 200);
  assert.equal((await Cyber.act(vote('i1'))).status, 200);
  assert.equal((await Cyber.act(vote('no-such-thing'))).status, 409);

  const written = { ...seen, id: '18-40-cyber-security-r1' };
  const { source, ...without } = written;
  assert.equal((await Psych.act({ type: 'sendStory', story: { ...written, id: 'x-1' } })).status, 409);
  assert.equal((await Cyber.act({ type: 'sendStory', story: without })).status, 422);
  assert.equal((await Cyber.act({ type: 'sendStory', story: null })).status, 422);
  assert.equal((await Cyber.act({ type: 'sendStory', story: written })).status, 200);
  assert.equal((await Cyber.act(approve(written.id))).status, 409, 'nobody approves their own story');
  assert.equal((await Child.act(approve(written.id))).status, 409);
});

test('shows thanks and the wish for a fee only to the two people they are between', async () => {
  const { Child, Psych } = experts;
  assert.equal((await Child.act({ type: 'fee', talk: true })).status, 200);
  assert.equal((await Child.act({ type: 'thank', to: Psych.id, text: 'x' })).status, 409);
  assert.equal((await admin.act({ type: 'thank', to: Child.id, text: 'Thank you' })).status, 200);
  await Child.act({ type: 'choices', choices: { listed: false, credit: true, more: 'x' } });
  const kinds = async (browser) =>
    (await browser.get('/api/events')).body.map((e) => e.action.type).filter((t) => ['fee', 'thank', 'choices'].includes(t));
  assert.deepEqual(await kinds(Child), ['fee', 'thank', 'choices']);
  assert.deepEqual(await kinds(admin), ['fee', 'thank', 'choices']);
  assert.deepEqual(await kinds(Psych), ['choices']);
  const answer = (await Psych.act({ type: 'comment', storyId: grown, part: '1', text: 'x', must: false }, 0)).body;
  assert.ok(!answer.some((e) => ['fee', 'thank'].includes(e.action.type)));
});

test('lets only the admin see and change what the app measures', async () => {
  const { Psych } = experts;
  const off = { id: '', on: false };
  const settings = { google: { id: 'G-ABC1234567', on: true }, meta: { id: '1234567890123456', on: false }, counts: true, errors: true, path: true };
  const save = (browser, change = {}) => browser.call('/api/analytics', { settings: { ...settings, ...change } });
  assert.equal((await nobody.get('/api/analytics')).status, 401);
  assert.equal((await Psych.get('/api/analytics')).status, 403);
  assert.equal((await save(nobody)).status, 401);
  assert.equal((await save(Psych)).status, 403);
  const open = async () => (await nobody.get('/release/settings.json')).body;
  assert.deepEqual(await open(), { format: 1, google: null, meta: null, counts: true, errors: true, path: true });

  const wrong = [
    { google: { id: "G-1');alert(1)//", on: true } },
    { google: { id: 'UA-12345-1', on: true } },
    { google: { id: '', on: true } },
    { meta: { id: '<script>', on: false } },
    { google: 'G-ABC1234567' },
    { counts: 'yes' },
  ];
  for (const change of wrong) assert.ok([400, 422].includes((await save(admin, change)).status), JSON.stringify(change));
  assert.equal((await admin.call('/api/analytics', {})).status, 422);
  assert.equal((await open()).google, null);
  assert.equal((await save(admin)).status, 200);
  assert.deepEqual(await open(), { format: 1, google: 'G-ABC1234567', meta: null, counts: true, errors: true, path: true });
  // A page that was opened before there were paths doesn't switch them on.
  assert.equal((await save(admin, { google: off, path: undefined })).status, 200);
  assert.equal((await open()).path, false);
  assert.equal((await save(admin, { google: off })).status, 200);
  assert.equal((await open()).google, null);
});

test('adds up totals from the app, and nothing else', async () => {
  const story = month.find((s) => s.ageSet === '18-40').id;
  const send = (path, body, Origin = 'http://app.test') =>
    nobody.call(path, body, { headers: { Origin, 'Content-Type': 'text/plain' } });
  const count = (body, origin) => send('/release/count', { age: '18-40', ...body }, origin);
  const first = await count({ step: 'start', story });
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('access-control-allow-origin'), 'http://app.test');
  assert.equal(first.headers.get('set-cookie'), null);
  await Promise.all(Array.from({ length: 5 }, () => count({ step: 'start', story })));
  assert.equal((await count({ step: 'end', story })).status, 200);
  assert.equal((await count({ step: 'visit', language: 'mr' })).status, 200);

  assert.equal((await count({ step: 'end', story }, 'https://elsewhere.test')).status, 404);
  const wrong = [
    { step: 'end', story: 'no-such-story' },
    { step: 'end', story: kid },
    { step: 'end', story: kid, age: '8-12' },
    { step: 'visit', language: 'en', age: '13-17' },
    { step: 'visit', language: 'Neha' },
    { step: '9', story },
    { step: ['end'], story },
  ];
  for (const body of wrong) assert.equal((await count(body)).status, 400, JSON.stringify(body));
  assert.equal((await send('/release/count', 'x'.repeat(5000))).status, 400);

  const fault = { message: 'x is\nundefined', place: 'index.js:1:2', browser: 'Chrome 143', age: 'ignored' };
  assert.equal((await send('/release/fault', fault)).status, 200);
  assert.equal((await send('/release/fault', fault)).status, 200);
  assert.equal((await send('/release/fault', { message: ' ' })).status, 400);
  assert.equal((await send('/release/other', {})).status, 404);

  const { body } = await admin.get('/api/analytics?days=7');
  assert.deepEqual(body.visits, [{ n: 1, age: '18-40', language: 'mr' }]);
  assert.deepEqual(body.steps.map((s) => [s.step, s.n]).sort(), [['end', 1], ['start', 6]]);
  assert.deepEqual(body.faults.map((f) => [f.message, f.n]), [['x is undefined', 2]]);

  const off = { google: { id: '', on: false }, meta: { id: '', on: false }, counts: false, errors: false };
  assert.equal((await admin.call('/api/analytics', { settings: off })).status, 200);
  await count({ step: 'end', story });
  await send('/release/fault', fault);
  const after = (await admin.get('/api/analytics')).body;
  assert.deepEqual([after.steps, after.faults.map((f) => f.n)], [body.steps, [2]]);
});

test('keeps the path of an adult by pet name until it is taken back, and never shows its number', async () => {
  const story = month.find((s) => s.ageSet === '18-40').id;
  const settings = { google: { id: '', on: false }, meta: { id: '', on: false }, counts: true, errors: true, path: true };
  const saved = (change = {}) => admin.call('/api/analytics', { settings: { ...settings, ...change } });
  assert.equal((await saved()).status, 200);
  const send = (path, body, Origin = 'http://app.test') =>
    nobody.call(path, body, { headers: { Origin, 'Content-Type': 'text/plain' } });
  const [id, other] = ['a'.repeat(32), 'b'.repeat(32)];
  const path = (body, origin) => send('/release/path', { id, name: 'CalmBanyan', age: '18-40', step: 'visit', language: 'en', ...body }, origin);
  const players = async () => (await admin.get('/api/analytics')).body.players;

  for (const body of [{}, {}, { step: 'start', story }, { step: '1', story }, { id: other }]) assert.equal((await path(body)).status, 200);
  const wrong = [
    { id: 'x' }, { id: `${id}\n` }, { name: ' ' }, { name: ['x'] }, { age: '13-17' }, { age: '8-12', step: 'start', story: kid }, { step: 'start', story: kid },
  ];
  for (const body of wrong) assert.equal((await path(body)).status, 400, JSON.stringify(body));
  assert.equal((await path({}, 'https://elsewhere.test')).status, 404);

  const both = await players();
  const day = both[0].last;
  const banyan = { name: 'CalmBanyan', age: '18-40', language: 'en', last: day, days: 1 };
  assert.deepEqual(both, [{ ...banyan, stories: [{ story, step: '1' }] }, { ...banyan, stories: [] }]);
  assert.ok(!JSON.stringify(both).includes(id));

  await path({ name: `नदी ${'x'.repeat(50)}`, step: 'end', story });
  const renamed = (await players()).find((p) => p.stories.length);
  assert.deepEqual([renamed.name, renamed.stories], [`नदी ${'x'.repeat(20)}`, [{ story, step: 'end' }]]);

  // Nothing new while it is off, but a no still counts.
  await saved({ path: false });
  await path({ id: 'c'.repeat(32) });
  assert.equal((await send('/release/forget', { id })).status, 200);
  assert.equal((await send('/release/forget', { id: '%' })).status, 200);
  assert.deepEqual(await players(), [{ ...banyan, stories: [] }]);
  await saved();
  await send('/release/forget', { id: other });
  assert.deepEqual(await players(), []);
});

test('stops a person at once when their access is closed', async () => {
  const { Child } = experts;
  assert.equal((await Child.get('/api/events?after=1000000')).status, 200);
  assert.equal((await admin.act({ type: 'closePerson', id: Child.id, closed: true })).status, 200);
  assert.equal((await Child.get('/api/events')).status, 401);
  assert.equal((await Child.call('/api/login', { login: 'child', password: PASSWORD })).status, 403);
  assert.equal((await admin.call('/api/link', { id: Child.id })).status, 409);
});

test('logs out on the server too', async () => {
  const { cookie } = experts.Psych;
  await experts.Psych.call('/api/logout', {});
  const copy = Object.assign(new Browser(), { cookie });
  assert.deepEqual((await copy.get('/api/me')).body, { me: null });
});

test('slows down someone who guesses passwords', async () => {
  const guess = (login) => nobody.call('/api/login', { login, password: 'wrong wrong wrong' });
  const answers = [];
  for (let i = 0; i < 12; i++) answers.push((await guess('psych')).status);
  assert.deepEqual(answers, [...Array(10).fill(403), 429, 429]);
  assert.equal((await nobody.call('/api/login', { login: 'psych', password: PASSWORD })).status, 429);
});

test('takes in feedback on a story from adults, and shows it to everyone who is logged in', async () => {
  const { Money, Cyber } = experts;
  const send = (body, Origin = 'http://app.test') =>
    nobody.call('/release/feedback', body, { headers: { Origin, 'Content-Type': 'text/plain' } });
  const good = { age: '18-40', story: grown, version: 1, language: 'mr', kinds: ['real', 'wrong'], note: ' शेवट\n<b>नीट</b> कळला नाही ' };
  const first = await send({ ...good, name: 'CalmBanyan' });
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('access-control-allow-origin'), 'http://app.test');
  assert.equal((await send({ ...good, kinds: [], note: 'x'.repeat(300) })).status, 200);
  assert.equal((await send(good, 'https://elsewhere.test')).status, 404);
  const wrong = [
    { story: kid }, { story: kid, age: '8-12' }, { age: '13-17' }, { story: 'no-such-story' }, { language: 'xx' }, { version: '1' }, { version: 0 },
    { kinds: ['good'] }, { kinds: ['real', 'real'] }, { kinds: 'real' }, { kinds: [['real']] }, { kinds: { a: 'real' } },
    { kinds: [], note: '  ' }, { note: 'x'.repeat(301) },
  ];
  for (const change of wrong) assert.equal((await send({ ...good, ...change })).status, 400, JSON.stringify(change));

  assert.equal((await nobody.get('/api/player-feedback')).status, 401);
  const list = async (browser) => (await browser.get('/api/player-feedback')).body;
  const [newer, older] = await list(Money);
  assert.deepEqual(Object.keys(older).sort(), ['age', 'day', 'id', 'kinds', 'language', 'note', 'story', 'unread', 'version']);
  assert.deepEqual([older.kinds, older.note, older.unread], [['real', 'wrong'], 'शेवट <b>नीट</b> कळला नाही', true]);
  assert.match(older.day, /^\d{4}-\d\d-\d\d$/);

  // Read up to what was on the screen, and only for this person.
  const read = (browser, last) => browser.call('/api/player-feedback/read', { story: grown, last });
  const unread = async (browser) => (await list(browser)).map((n) => n.unread);
  assert.equal((await read(nobody, newer.id)).status, 401);
  assert.equal((await read(Money, older.id)).status, 200);
  assert.deepEqual([await unread(Money), await unread(Cyber)], [[true, false], [true, true]]);
  await read(Money, 1e9);
  await read(Money, older.id);
  assert.deepEqual(await unread(Money), [false, false]);
  await send({ ...good, note: 'one more' });
  assert.deepEqual(await unread(Money), [true, false, false]);

  const remove = (browser) => browser.call('/api/player-feedback/delete', { id: older.id });
  assert.equal((await remove(nobody)).status, 401);
  assert.equal((await remove(Money)).status, 403);
  assert.equal((await remove(admin)).status, 200);
  assert.ok(!(await list(admin)).some((n) => n.id === older.id));

  // Nobody can fill the database.
  const answers = [];
  for (let i = 0; i < 62; i++) answers.push((await send({ ...good, note: `${i}` })).status);
  assert.deepEqual([answers[0], answers.at(-1), (await list(admin)).length], [200, 429, 60]);
});
