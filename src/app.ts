// The requests: see the shelf, say who you are, take something, bring it back.

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { brokenPage, lostPage, nameOf, shelfPage, whereItIs, whoPage, type Note, type Shelf } from './pages.ts';
import { Unusable, type Sallimmang, type Saved, type Tool } from './sallimmang.ts';

const BODY_MAX = 10_000;
const A_YEAR = 60 * 60 * 24 * 365;

export type Options = { sallimmang: Sallimmang; today?: () => string; log?: (line: string) => void };

export function buildApp({ sallimmang, today = localDay, log = console.error }: Options): Server {
  async function shelfFor(request: IncomingMessage): Promise<Shelf> {
    const [tools, people] = await Promise.all([sallimmang.tools(), sallimmang.people()]);
    const id = cookieOf(request);
    return { tools, people, me: people.find((person) => person.id === id) };
  }

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = URL.parse(request.url ?? '/', 'http://durebak');
    if (!url) return send(response, 404, lostPage());
    const asked = `${request.method === 'HEAD' ? 'GET' : request.method} ${url.pathname}`;

    if (asked === 'GET /') {
      const shelf = await shelfFor(request);
      return send(response, 200, shelfPage(shelf, today(), noteAbout(url.searchParams.get('now'), shelf)));
    }

    if (asked === 'GET /who') {
      const people = await sallimmang.people();
      return send(response, 200, whoPage(people, people.find((person) => person.id === cookieOf(request))));
    }

    if (asked === 'POST /who') {
      const picked = (await formOf(request)).get('person');
      const people = await sallimmang.people();
      const me = people.find((person) => person.id === picked);
      if (!me) return send(response, 422, whoPage(people, undefined, { refused: true, text: 'Pick your name from the list first.' }));
      // Lax: a form on another site doesn't get this cookie sent along, so it can't take anything in your name.
      response.setHeader('set-cookie', `person=${me.id}; Path=/; Max-Age=${A_YEAR}; HttpOnly; SameSite=Lax`);
      return seeOther(response, '/');
    }

    if (asked === 'POST /take' || asked === 'POST /bring-back') {
      const form = await formOf(request);
      const id = form.get('tool') ?? '';
      const version = Number(form.get('version'));
      const taking = asked === 'POST /take';
      const { people, me, tools } = await shelfFor(request).catch((error: unknown) => {
        throw new NothingSent(taking ? 'Not taken' : 'Not brought back', { cause: error });
      });
      if (!me) return send(response, 422, whoPage(people, undefined, { refused: true, text: 'Say who you are first, then press it again.' }));
      // Not on the shelf we just read: no need to ask, and an id somebody made up never gets sent.
      const saved: Saved = !tools.some((tool) => tool.id === id)
        ? { ok: false, why: 'gone', message: '' }
        : taking
          ? await sallimmang.take(id, version, me.id, today())
          : await sallimmang.bringBack(id, version);
      if (saved.ok) return seeOther(response, `/?now=${id}`);

      // Whoever runs this has to know, the page can only say to tell them.
      if (saved.why === 'not allowed') log(`sallimmang doesn't let this token change anything: ${saved.message}`);

      // Refused. Look again and say how it is now, not only that it didn't work.
      const shelf = await shelfFor(request);
      const tool = shelf.tools.find((candidate) => candidate.id === id);
      // Pressed twice, or somebody else brought it back already: it's how they wanted it.
      if (tool && tool.borrowedBy === (taking ? me.id : null)) return seeOther(response, `/?now=${id}`);
      return send(response, 409, shelfPage(shelf, today(), { refused: true, text: whyNot(saved, tool, taking, shelf) }));
    }

    return send(response, 404, lostPage());
  }

  function whyNot(saved: Exclude<Saved, { ok: true }>, tool: Tool | undefined, taking: boolean, shelf: Shelf): string {
    const nothing = taking ? 'Not taken' : 'Not brought back';
    if (!tool) return `${nothing}: it isn't on the shelf any more. Somebody removed it in sallimmang.`;
    if (saved.why === 'not allowed') return `${nothing}: the shelf isn't allowed to change anything. Tell whoever runs it.`;
    if (saved.why === 'refused') return `${nothing}: ${saved.message}`;
    const now = whereItIs(tool, shelf, today());
    if (tool.borrowedBy !== null && taking) return `${nothing}: somebody was faster. ${tool.name}: ${now}.`;
    return `${nothing}: ${tool.name} was changed since you opened this page. Now it's: ${now}. If you still want to, press ${taking ? 'Take' : 'Bring back'} again.`;
  }

  // After a save. Made from how the tool is now and not from what was pressed, so an old address can't say something untrue.
  function noteAbout(id: string | null, shelf: Shelf): Note | undefined {
    const tool = shelf.tools.find((candidate) => candidate.id === id);
    if (!tool) return undefined;
    if (tool.borrowedBy === null) return { refused: false, text: `${tool.name} is on the shelf.` };
    const who = tool.borrowedBy === shelf.me?.id ? 'You have' : `${nameOf(tool.borrowedBy, shelf)} has`;
    return { refused: false, text: `${who} ${tool.name}.` };
  }

  return createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      if (error instanceof TooBig) return send(response, 413, lostPage());
      const cause = error instanceof NothingSent ? error.cause : error;
      log(cause instanceof Unusable ? cause.message : String(cause instanceof Error ? cause.stack : cause));
      const saving = request.method === 'POST' && request.url !== '/who';
      return send(response, cause instanceof Unusable ? 502 : 500, brokenPage(error instanceof NothingSent ? error.message : saving));
    });
  });
}

class TooBig extends Error {}

// It broke before we asked for the change, so the page can say it didn't happen. The message is what didn't.
class NothingSent extends Error {}

async function formOf(request: IncomingMessage): Promise<URLSearchParams> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of request as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > BODY_MAX) throw new TooBig();
    parts.push(part);
  }
  return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
}

function cookieOf(request: IncomingMessage): string | undefined {
  return /(?:^|; )person=([^;]*)/.exec(request.headers.cookie ?? '')?.[1];
}

function send(response: ServerResponse, status: number, body: string): void {
  response.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
  });
  response.end(body);
}

function seeOther(response: ServerResponse, to: string): void {
  response.writeHead(303, { location: to, 'cache-control': 'no-store' });
  response.end();
}

// The day where the server is, as 2026-12-22.
export function localDay(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
