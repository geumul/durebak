// A stand-in for sallimmang that does what its README says for the little we use: lists in pages, PATCH with a version.

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { TestContext } from 'node:test';
import { buildApp } from '../src/app.ts';
import { Sallimmang } from '../src/sallimmang.ts';

export const TODAY = '2026-12-22';
type Entry = { id: string; version: number; data: Record<string, unknown> };

export async function setUp(t: TestContext, options: { pageSize?: number } = {}) {
  const store: Record<string, Entry[]> = { person: [], tool: [] };
  const state = { status: 0, patchStatus: 0, requests: [] as string[], beforePatch: () => {} };
  const fake = createServer(async (request, response) => {
    const url = new URL(request.url!, 'http://x');
    const answer = (status: number, body: unknown) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    state.requests.push(`${request.method} ${url.pathname}`);
    if (request.headers.authorization !== 'Bearer secret') return answer(401, { error: { message: 'No token.', fields: [] } });
    if (state.status) return answer(state.status, { error: { message: 'Broken.', fields: [] } });
    const [, , , type, , id] = url.pathname.split('/');
    if (request.method === 'GET') {
      const size = options.pageSize ?? 200;
      const from = Number(url.searchParams.get('cursor') ?? 0);
      const all = store[type!]!;
      return answer(200, { entries: all.slice(from, from + size), next: from + size < all.length ? String(from + size) : null });
    }
    if (state.patchStatus) return answer(state.patchStatus, { error: { message: 'Broken.', fields: [] } });
    let body = '';
    for await (const part of request) body += part;
    const sent = JSON.parse(body) as Entry;
    state.beforePatch();
    const entry = store[type!]!.find((candidate) => candidate.id === decodeURIComponent(id!));
    if (!entry) return answer(404, { error: { message: 'Gone.', fields: [] } });
    if (entry.version !== sent.version) return answer(409, { error: { message: 'Changed.', fields: [] } });
    entry.version++;
    Object.assign(entry.data, sent.data);
    return answer(200, entry);
  });
  await new Promise<void>((done) => fake.listen(0, '127.0.0.1', done));
  const logged: string[] = [];
  const fakeUrl = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
  const app = buildApp({ sallimmang: new Sallimmang(fakeUrl, 'secret'), today: () => TODAY, log: (line) => logged.push(line) });
  await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
  const here = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
  const stopFake = () => {
    fake.closeAllConnections();
    fake.close();
  };
  t.after(() => {
    app.closeAllConnections();
    app.close();
    stopFake();
  });

  const add = (type: 'person' | 'tool', id: string, data: Record<string, unknown>) => {
    const empty = type === 'tool' ? { borrowed_by: null, since: null } : {};
    const entry = { id, version: 1, data: { ...empty, ...data } as Record<string, unknown> };
    store[type]!.push(entry);
    return entry;
  };
  const see = async (path: string, me?: string) => {
    const response = await fetch(here + path, { redirect: 'manual', headers: me ? { cookie: `person=${me}` } : {} });
    return { status: response.status, body: await response.text() };
  };
  const press = async (path: string, form: Record<string, string>, me?: string) => {
    const response = await fetch(here + path, { method: 'POST', redirect: 'manual', body: new URLSearchParams(form), headers: me ? { cookie: `person=${me}` } : {} });
    return { status: response.status, body: await response.text(), to: response.headers.get('location'), cookie: response.headers.get('set-cookie') };
  };
  return { add, see, press, state, store, logged, stopFake };
}
