import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDay } from '../src/app.ts';
import { dayInWords } from '../src/pages.ts';
import { setUp, TODAY } from './fake.ts';

const alertIn = (body: string) => /role="alert"[^>]*>([^<]*)</.exec(body)?.[1];
const statusIn = (body: string) => /role="status"[^>]*>([^<]*)</.exec(body)?.[1];

test('the shelf says what is there, who has the rest and since when, by name', async (t) => {
  const { add, see } = await setUp(t);
  add('person', 'ana', { name: 'Ana <b>' });
  add('tool', 'saw', { name: 'Saw', borrowed_by: 'ana', since: '2026-12-20' });
  add('tool', 'drill', { name: 'Drill' });
  const { status, body } = await see('/');
  assert.equal(status, 200);
  assert.match(body, /<strong>Drill<\/strong><span>On the shelf<\/span>[^]*<strong>Saw<\/strong><span>Ana &lt;b&gt; has it, since 20 December<\/span>/);
  // Nobody said who they are, so there's nothing to press.
  assert.doesNotMatch(body, /<button/);
  assert.match((await see('/', 'ana')).body, /You have it, since 20 December/);
});

test('what is out is set apart, and what you have from what somebody else has', async (t) => {
  const { add, see } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  add('tool', 'axe', { name: 'Axe' });
  add('tool', 'drill', { name: 'Drill', borrowed_by: 'ana' });
  add('tool', 'saw', { name: 'Saw', borrowed_by: 'somebody-else' });
  const { body } = await see('/', 'ana');
  const rows = [...body.matchAll(/<li(?: class="([^"]*)")?>\n<div><strong>(\w+)</g)].map((row) => `${row[2]}: ${row[1] ?? ''}`);
  assert.deepEqual(rows, ['Axe: ', 'Drill: out mine', 'Saw: out']);
});

test('everything is read, not only the first page', async (t) => {
  const { add, see } = await setUp(t, { pageSize: 2 });
  for (let i = 1; i <= 5; i++) add('tool', `t${i}`, { name: `Tool ${i}` });
  assert.equal((await see('/')).body.match(/<li>/g)?.length, 5);
});

test('say who you are, take it, bring it back', async (t) => {
  const { add, see, press } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  const drill = add('tool', 'drill', { name: 'Drill' });

  const nobody = await press('/who', { person: '' });
  assert.equal(nobody.status, 422);
  assert.equal(alertIn(nobody.body), 'Pick your name from the list first.');
  const who = await press('/who', { person: 'ana' });
  assert.equal(who.to, '/');
  assert.match(who.cookie!, /^person=ana; .*HttpOnly; SameSite=Lax/);

  const taken = await press('/take', { tool: 'drill', version: '1' }, 'ana');
  assert.equal(taken.to, '/?now=drill');
  assert.deepEqual(drill.data, { name: 'Drill', borrowed_by: 'ana', since: TODAY });
  assert.equal(statusIn((await see(taken.to!, 'ana')).body), 'You have Drill.');

  const back = await press('/bring-back', { tool: 'drill', version: '2' }, 'ana');
  assert.deepEqual(drill.data, { name: 'Drill', borrowed_by: null, since: null });
  assert.equal(statusIn((await see(back.to!, 'ana')).body), 'Drill is on the shelf.');
});

test('without saying who you are nothing is taken or brought back', async (t) => {
  const { add, press, state } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  add('tool', 'drill', { name: 'Drill' });
  for (const path of ['/take', '/bring-back']) {
    for (const me of [undefined, 'left-last-year']) {
      const refused = await press(path, { tool: 'drill', version: '1' }, me);
      assert.equal(refused.status, 422);
      assert.equal(alertIn(refused.body), 'Say who you are first, then press it again.');
    }
  }
  assert.ok(!state.requests.some((line) => line.startsWith('PATCH')));
});

test('somebody was faster: they keep it, and you are told who', async (t) => {
  const { add, press, state } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  add('person', 'ben', { name: 'Ben' });
  const drill = add('tool', 'drill', { name: 'Drill' });
  // Between our look and our save, so only the version can catch it.
  state.beforePatch = () => Object.assign(drill, { version: 2, data: { name: 'Drill', borrowed_by: 'ben', since: TODAY } });
  const late = await press('/take', { tool: 'drill', version: '1' }, 'ana');
  assert.equal(late.status, 409);
  assert.equal(alertIn(late.body), 'Not taken: somebody was faster. Drill: Ben has it, since today.');
  assert.equal(drill.data.borrowed_by, 'ben');
});

test('an old page cannot take it back out of the next hands', async (t) => {
  const { add, press } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  add('person', 'ben', { name: 'Ben' });
  const drill = add('tool', 'drill', { name: 'Drill', borrowed_by: 'ben', since: TODAY });
  drill.version = 5;
  const refused = await press('/bring-back', { tool: 'drill', version: '3' }, 'ana');
  assert.equal(refused.status, 409);
  assert.equal(alertIn(refused.body), "Not brought back: Drill was changed since you opened this page. Now it&#39;s: Ben has it, since today. If you still want to, press Bring back again.");
  assert.equal(drill.data.borrowed_by, 'ben');
});

test('pressing twice is not an error', async (t) => {
  const { add, press } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  add('tool', 'drill', { name: 'Drill' });
  await press('/take', { tool: 'drill', version: '1' }, 'ana');
  assert.equal((await press('/take', { tool: 'drill', version: '1' }, 'ana')).to, '/?now=drill');
  await press('/bring-back', { tool: 'drill', version: '2' }, 'ana');
  assert.equal((await press('/bring-back', { tool: 'drill', version: '2' }, 'ana')).to, '/?now=drill');
});

test('a tool that was deleted is said to be gone', async (t) => {
  const { add, press, store, state } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  add('tool', 'drill', { name: 'Drill' });
  state.beforePatch = () => void (store.tool = []);
  for (const tool of ['drill', 'never-was']) {
    const gone = await press('/take', { tool, version: '1' }, 'ana');
    assert.equal(gone.status, 409);
    assert.match(alertIn(gone.body)!, /^Not taken: it isn&#39;t on the shelf any more\./);
  }
});

test('when sallimmang is away or says no, the page says so and is never an empty shelf', async (t) => {
  const { add, see, press, state, logged, stopFake } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  add('tool', 'drill', { name: 'Drill' });
  for (const status of [401, 404, 500]) {
    state.status = status;
    const broken = await see('/');
    assert.equal(broken.status, 502);
    assert.match(alertIn(broken.body)!, /we don&#39;t know what&#39;s on it/);
    assert.doesNotMatch(broken.body, /No tools yet/);
    assert.equal(logged.at(-1), `sallimmang answered ${status}: Broken.`);
  }
  state.status = 0;
  // It stops while the change is on its way: nobody knows.
  state.beforePatch = stopFake;
  const lost = await press('/take', { tool: 'drill', version: '1' }, 'ana');
  assert.equal(lost.status, 502);
  assert.match(alertIn(lost.body)!, /we don&#39;t know if that went through/);
  assert.match(logged.at(-1)!, /^no answer from /);
  // It was stopped already: nothing was sent, and the page says so.
  for (const [path, words] of [['/take', 'Not taken'], ['/bring-back', 'Not brought back']] as const) {
    const never = await press(path, { tool: 'drill', version: '1' }, 'ana');
    assert.equal(never.status, 502);
    assert.ok(alertIn(never.body)!.startsWith(`${words}: something went wrong where the shelf is kept.`), never.body);
    assert.match(logged.at(-1)!, /^no answer from /);
  }
});

test('a token that only reads: not taken, and the terminal says why', async (t) => {
  const { add, press, state, logged } = await setUp(t);
  add('person', 'ana', { name: 'Ana' });
  const drill = add('tool', 'drill', { name: 'Drill' });
  state.patchStatus = 403;
  const refused = await press('/take', { tool: 'drill', version: '1' }, 'ana');
  assert.equal(refused.status, 409);
  assert.equal(alertIn(refused.body), 'Not taken: the shelf isn&#39;t allowed to change anything. Tell whoever runs it.');
  assert.equal(drill.data.borrowed_by, null);
  assert.equal(logged.at(-1), "sallimmang doesn't let this token change anything: Broken.");
});

test('a field taken off the Tool type is not a shelf with everything on it', async (t) => {
  const { add, see, logged } = await setUp(t);
  const drill = add('tool', 'drill', { name: 'Drill' });
  delete drill.data.borrowed_by;
  const broken = await see('/');
  assert.equal(broken.status, 502);
  assert.doesNotMatch(broken.body, /On the shelf/);
  assert.match(logged.at(-1)!, /^the type has no "borrowed_by" any more\./);
});

test('the styles go out as they are written', async (t) => {
  const { see } = await setUp(t);
  assert.match((await see('/')).body, /li > div \{/);
});

test('addresses that are not ours, and a form that is far too big', async (t) => {
  const { see, press } = await setUp(t);
  for (const path of ['/nope', '//', '/take']) assert.equal((await see(path)).status, 404, path);
  assert.equal((await press('/who', { person: 'x'.repeat(20_000) })).status, 413);
});

test('days in words', () => {
  assert.equal(dayInWords(TODAY, TODAY), 'today');
  assert.equal(dayInWords('2026-12-01', TODAY), '1 December');
  assert.equal(dayInWords('2025-12-31', TODAY), '31 December 2025');
  assert.equal(localDay(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});
