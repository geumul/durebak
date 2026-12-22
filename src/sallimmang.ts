// Everything we ask sallimmang, over its API and nothing else.

export type Person = { id: string; name: string };
export type Tool = { id: string; version: number; name: string; borrowedBy: string | null; since: string | null };

// `changed`: somebody saved in between. `gone`: it's been deleted. `not allowed`: the token can't change anything. `refused`: anything
// else, in sallimmang's words. Nothing was saved in any of them.
export type Saved = { ok: true } | { ok: false; why: 'changed' | 'gone' | 'not allowed' | 'refused'; message: string };

type Entry = { id: string; version: number; data: Record<string, unknown> };

// sallimmang didn't answer, or not with something we can show. The message is for whoever runs this, so it goes to the terminal.
export class Unusable extends Error {}

export class Sallimmang {
  readonly #base: string;
  readonly #token: string;

  constructor(url: string, token: string) {
    this.#base = `${url.replace(/\/+$/, '')}/api/types`;
    this.#token = token;
  }

  async people(): Promise<Person[]> {
    const entries = await this.#all('person');
    return entries.map((entry) => ({ id: entry.id, name: textIn(entry, 'name') })).sort(byName);
  }

  async tools(): Promise<Tool[]> {
    const entries = await this.#all('tool');
    return entries
      .map((entry) => ({
        id: entry.id,
        version: entry.version,
        name: textIn(entry, 'name'),
        borrowedBy: textIn(entry, 'borrowed_by') || null,
        since: textIn(entry, 'since') || null,
      }))
      .sort(byName);
  }

  take(tool: string, version: number, person: string, day: string): Promise<Saved> {
    return this.#change(tool, version, { borrowed_by: person, since: day });
  }

  bringBack(tool: string, version: number): Promise<Saved> {
    return this.#change(tool, version, { borrowed_by: null, since: null });
  }

  async #change(tool: string, version: number, data: Record<string, unknown>): Promise<Saved> {
    const { status, body } = await this.#ask(`/tool/entries/${encodeURIComponent(tool)}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ version, data }),
    });
    if (status === 200) return { ok: true };
    const message = messageIn(body);
    if (status === 409) return { ok: false, why: 'changed', message };
    if (status === 404) return { ok: false, why: 'gone', message };
    if (status === 401 || status === 403) return { ok: false, why: 'not allowed', message };
    if (status === 422) return { ok: false, why: 'refused', message };
    throw new Unusable(`sallimmang answered ${status}: ${message}`);
  }

  // Every entry of a type. An entry added while we're paging can't push another one off, sallimmang lists by when they were made.
  async #all(type: string): Promise<Entry[]> {
    const entries: Entry[] = [];
    let cursor: string | null = null;
    do {
      const { status, body } = await this.#ask(`/${type}/entries?limit=200${cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`}`);
      const page = body as { entries?: Entry[]; next?: string | null } | undefined;
      if (status !== 200 || !Array.isArray(page?.entries)) throw new Unusable(`sallimmang answered ${status}: ${messageIn(body)}`);
      entries.push(...page.entries);
      cursor = page.next ?? null;
    } while (cursor !== null);
    return entries;
  }

  async #ask(path: string, init: RequestInit = {}): Promise<{ status: number; body: unknown }> {
    try {
      const response = await fetch(this.#base + path, {
        ...init,
        headers: { ...init.headers, authorization: `Bearer ${this.#token}` },
        signal: AbortSignal.timeout(10_000),
      });
      const text = await response.text();
      return { status: response.status, body: jsonOf(text) };
    } catch (error) {
      const cause = error instanceof Error ? (error.cause ?? error) : error;
      throw new Unusable(`no answer from ${this.#base}: ${cause instanceof Error ? cause.message || cause.name : cause}`);
    }
  }
}

function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function messageIn(body: unknown): string {
  const message = (body as { error?: { message?: unknown } } | undefined)?.error?.message;
  return typeof message === 'string' ? message : 'not something sallimmang says. Is SALLIMMANG_URL right?';
}

// Nothing in a field comes as null. A field that isn't there at all was removed from the type, and without this check every tool
// would be "On the shelf".
function textIn(entry: Entry, field: string): string {
  if (!Object.hasOwn(entry.data, field)) {
    throw new Unusable(`the type has no "${field}" any more. Bring it back in sallimmang, or load types.json there again.`);
  }
  const value = entry.data[field];
  return typeof value === 'string' ? value : '';
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, undefined, { numeric: true });
}
