// The pages. One shelf, one question (who are you), and what it says when something's wrong.

import { Html, html } from './html.ts';
import type { Person, Tool } from './sallimmang.ts';

export type Shelf = { tools: Tool[]; people: Person[]; me: Person | undefined };
export type Note = { text: string; refused: boolean };

// The look is a shelf beside a well: a band of deep green with the bucket's rope along it, and one list. What's here is on
// white. What's out sits back on the paper, and what you have has a bar down its side. The words say it too, colour is never
// the only sign. Fonts are the reader's own and the rope is drawn in the page, because the page loads nothing from anywhere.
// Html as it is: escaped, `li > div` would match nothing.
const CSS = new Html(`
:root { color-scheme: light dark; --well: #1f4a3d; --on-well: #fff; --on-well-soft: #cfe6dc; --paper: #f4f2eb; --card: #fff; --out: #ebe8dd; --ink: #1c2521; --muted: #4f5b54; --line: #d5d1c3; --edge: #747c75; --press: #1d6650; --on-press: #fff; --rope: #a86f2f; --no: #b3362a; }
@media (prefers-color-scheme: dark) {
:root { --well: #17392f; --on-well: #f0f6f2; --on-well-soft: #b9d6ca; --paper: #101512; --card: #1d2520; --out: #151b17; --ink: #e7ece8; --muted: #a3afa7; --line: #313b35; --edge: #728078; --press: #8ed4b6; --on-press: #06251a; --rope: #cf9c5c; --no: #ff9c8e; }
}
body { margin: 0; font: 1.0625rem/1.5 system-ui, sans-serif; background: var(--paper); color: var(--ink); overflow-wrap: anywhere; }
h1 { font-family: Georgia, "Iowan Old Style", "Times New Roman", serif; font-size: 2rem; line-height: 1.2; margin: 0; }
header { background: var(--well); color: var(--on-well); }
header div, main { max-width: 40rem; margin: 0 auto; padding: 0 1rem; }
header div { padding-top: 1.25rem; padding-bottom: .75rem; }
header p { margin: .25rem 0 0; color: var(--on-well-soft); }
.rope { display: block; width: 100%; height: 8px; background: var(--well); fill: var(--rope); }
main { padding-bottom: 2rem; }
a { color: var(--press); text-underline-offset: .2em; }
ul { list-style: none; margin: 1rem 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
li { display: flex; align-items: center; gap: .75rem; padding: .75rem 1rem; }
li + li { border-top: 1px solid var(--line); }
li:first-child { border-radius: 9px 9px 0 0; }
li:last-child { border-radius: 0 0 9px 9px; }
li:only-child { border-radius: 9px; }
li.out { background: var(--out); }
li.mine { border-left: 5px solid var(--rope); padding-left: calc(1rem - 5px); }
li > div { flex: 1; min-width: 0; }
li strong, li span { display: block; }
li strong { font-size: 1.125rem; }
li span { color: var(--muted); }
li form { flex: none; }
.pick, .said, .note { background: var(--card); border: 1px solid var(--line); border-radius: 10px; margin: 1rem 0; padding: .75rem 1rem; }
.pick p { margin: .5rem 0; }
label { display: block; font-weight: 600; }
button, select { font: inherit; min-height: 2.75rem; max-width: 100%; box-sizing: border-box; border-radius: 6px; }
select { width: 100%; padding: .4rem .6rem; background: var(--card); color: var(--ink); border: 1px solid var(--edge); }
button { min-width: 7.5rem; padding: 0 1rem; background: transparent; color: var(--ink); border: 1px solid var(--edge); cursor: pointer; }
.mine button { border: 2px solid var(--press); color: var(--press); font-weight: 600; }
button.main { background: var(--press); color: var(--on-press); border: 2px solid var(--press); font-weight: 600; }
.pick button { width: 100%; }
:focus-visible { outline: 3px solid var(--press); outline-offset: 2px; }
.note { border: 2px solid var(--press); }
.note.refused { border-color: var(--no); border-left-width: 6px; }
@media (forced-colors: active) { header { border-bottom: 2px solid; } .rope { display: none; } }
`);

// Two strands twisted, along the bottom of the band. Decoration only, so nothing reads it out.
const ROPE = new Html(
  `<svg class="rope" aria-hidden="true" focusable="false"><defs><pattern id="rope" width="12" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L5 0H11L6 8Z"/></pattern></defs><rect width="100%" height="8" fill="url(#rope)"/></svg>`,
);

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
<header>
<div>
<h1>${title}</h1>
<p><span lang="ko">두레박</span>, durebak: the bucket at a shared well.</p>
</div>
</header>
${ROPE}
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
    html`${noteBox(note)}
${me ? html`<p>You're ${me.name}. <a href="/who">Not you?</a></p>` : html`<p><a href="/who">Say who you are</a> to take something or bring it back.</p>`}
${tools.length === 0 ? html`<p class="said">No tools yet. They're added in sallimmang, under Tool.</p>` : html`<ul role="list">${tools.map((tool) => toolRow(tool, shelf, today))}</ul>`}`,
  );
}

function toolRow(tool: Tool, shelf: Shelf, today: string): Html {
  const [path, verb] = tool.borrowedBy === null ? ['take', 'Take'] : ['bring-back', 'Bring back'];
  const state = tool.borrowedBy === null ? '' : tool.borrowedBy === shelf.me?.id ? 'out mine' : 'out';
  // The version goes along, so a page that's an hour old can't take something out of somebody's hands.
  const button = html`<form method="post" action="/${path}">
<input type="hidden" name="tool" value="${tool.id}">
<input type="hidden" name="version" value="${tool.version}">
<button${state ? '' : html` class="main"`} aria-label="${verb} ${tool.name}">${verb}</button>
</form>`;
  return html`<li${state ? html` class="${state}"` : ''}>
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
    html`${noteBox(note)}
${
  people.length === 0
    ? html`<p class="said">Nobody's here yet. People are added in sallimmang, under Person.</p>`
    : html`<form class="pick" method="post" action="/who">
<p><label for="person">Your name</label>
<select id="person" name="person"><option value="">Pick your name</option>${people.map(
        (person) => html`<option value="${person.id}"${person.id === me?.id ? html` selected` : ''}>${person.name}</option>`,
      )}</select></p>
<p><button class="main">That's me</button></p>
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
    html`${noteBox({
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
  return page('Nothing here', html`<p><a href="/">Go to the shelf</a></p>`);
}
