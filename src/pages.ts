// The pages. One shelf, one question (who are you), and what it says when something's wrong.

import { Html, html } from './html.ts';
import type { Person, Tool } from './sallimmang.ts';

export type Shelf = { tools: Tool[]; people: Person[]; me: Person | undefined };
export type Note = { text: string; refused: boolean };

// Html as it is: escaped, `li > div` would match nothing.
const CSS = new Html(`
:root { color-scheme: light dark; }
body { font: 1.0625rem/1.5 system-ui, sans-serif; margin: 0 auto; max-width: 40rem; padding: 1rem; overflow-wrap: anywhere; }
h1 { font-size: 1.5rem; margin: 0 0 .5rem; }
ul { list-style: none; padding: 0; }
li { border-top: 1px solid #8886; display: flex; align-items: center; gap: 1rem; padding: .5rem 0; }
li > div { flex: 1; min-width: 0; }
li strong, li span { display: block; }
li form { flex: none; }
button, select { font: inherit; min-height: 44px; padding: 0 1rem; max-width: 100%; }
.note { border: 2px solid #2a8a4a; padding: .5rem .75rem; }
.note.refused { border-color: #c8322b; }
`);

function page(title: string, body: Html): string {
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${CSS}</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`.value;
}

// It takes the focus, so a screen reader reads it when the page opens and not only when somebody finds it.
function noteBox(note: Note | undefined): Html {
  if (!note) return html``;
  return html`<p class="note${note.refused ? ' refused' : ''}" role="${note.refused ? 'alert' : 'status'}" tabindex="-1" autofocus>${note.text}</p>`;
}

export function shelfPage(shelf: Shelf, today: string, note?: Note): string {
  const { tools, me } = shelf;
  return page(
    'Tool shelf',
    html`<h1>Tool shelf</h1>
${noteBox(note)}
${me ? html`<p>You're ${me.name}. <a href="/who">Not you?</a></p>` : html`<p><a href="/who">Say who you are</a> to take something or bring it back.</p>`}
${tools.length === 0 ? html`<p>No tools yet. They're added in sallimmang, under Tool.</p>` : html`<ul>${tools.map((tool) => toolRow(tool, shelf, today))}</ul>`}`,
  );
}

function toolRow(tool: Tool, shelf: Shelf, today: string): Html {
  const [path, verb] = tool.borrowedBy === null ? ['take', 'Take'] : ['bring-back', 'Bring back'];
  // The version goes along, so a page that's an hour old can't take something out of somebody's hands.
  const button = html`<form method="post" action="/${path}">
<input type="hidden" name="tool" value="${tool.id}">
<input type="hidden" name="version" value="${tool.version}">
<button aria-label="${verb} ${tool.name}">${verb}</button>
</form>`;
  return html`<li>
<div><strong>${tool.name}</strong><span>${whereItIs(tool, shelf, today)}</span></div>
${shelf.me ? button : ''}
</li>`;
}

export function whereItIs(tool: Tool, shelf: Shelf, today: string): string {
  if (tool.borrowedBy === null) return 'On the shelf';
  const has = tool.borrowedBy === shelf.me?.id ? 'You have it' : `${nameOf(tool.borrowedBy, shelf)} has it`;
  return tool.since === null ? has : `${has}, since ${dayInWords(tool.since, today)}`;
}

export function nameOf(person: string, shelf: Shelf): string {
  return shelf.people.find((candidate) => candidate.id === person)?.name ?? 'Somebody';
}

// "today", "21 December", and the year only when it's another one.
export function dayInWords(day: string, today: string): string {
  if (day === today) return 'today';
  const [year, month, date] = day.split('-').map(Number);
  const words = new Date(Date.UTC(year!, month! - 1, date)).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' });
  return day.slice(0, 4) === today.slice(0, 4) ? words : `${words} ${day.slice(0, 4)}`;
}

export function whoPage(people: Person[], me: Person | undefined, note?: Note): string {
  return page(
    'Who are you?',
    html`<h1>Who are you?</h1>
${noteBox(note)}
${
  people.length === 0
    ? html`<p>Nobody's here yet. People are added in sallimmang, under Person.</p>`
    : html`<form method="post" action="/who">
<p><label for="person">Your name</label><br>
<select id="person" name="person"><option value="">Pick your name</option>${people.map(
        (person) => html`<option value="${person.id}"${person.id === me?.id ? html` selected` : ''}>${person.name}</option>`,
      )}</select></p>
<p><button>That's me</button></p>
</form>
<p>Not in the list? People are added in sallimmang, under Person.</p>`
}
<p><a href="/">Back to the shelf</a></p>`,
  );
}

// `saving`: a change was on its way and we don't know if it got there. A string is what we know didn't happen, like "Not taken".
export function brokenPage(saving: boolean | string): string {
  return page(
    "Can't get the shelf",
    html`<h1>Can't get the shelf</h1>
${noteBox({
  refused: true,
  text: typeof saving === 'string'
    ? `${saving}: something went wrong where the shelf is kept. Try again in a minute. If it stays like this, tell whoever runs the shelf.`
    : saving
    ? "Something went wrong where the shelf is kept, so we don't know if that went through. Open the shelf again and look before you walk off with it."
    : "Something went wrong where the shelf is kept, so we don't know what's on it. Try again in a minute. If it stays like this, tell whoever runs the shelf.",
})}
<p><a href="/">Open the shelf again</a></p>`,
  );
}

export function lostPage(): string {
  return page('Nothing here', html`<h1>Nothing here</h1>
<p><a href="/">Go to the shelf</a></p>`);
}
