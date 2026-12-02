// The Monday tab (built on the Decide and For Leo harness): the weekly review that the scheduled Monday task keeps in
// hub/weekly, for William's Monday meeting with Leo. Five headings in the meeting's order: PG, Productivity, Street
// capacity (the Hiring and Ramp sections), Stage progression, W/L; Call quality is left out. Per section the "What
// moved" sentence on top, the "Watch" line marked, tables as real tables (figures to the right, a long one folded),
// the rest as paragraphs. The markdown is taken apart by OS.weekly (os-core.js) and built with textContent
// (os-draw.js): bold, tables, paragraphs and line breaks only, anything else shown as the text it is.
// One subscription to hub/weekly for the page: the cockpit's Review chip reads the same document from OS.weekly.
// Since the tab went region by region (test44.js), the written review stands folded at the bottom of the tab under
// one closed "Show the written review"; its three drawings are the same.
// The document here is made up: no real name, no real figure.
const { Node } = require('./fakedom.js');
const fs = require('fs'), path = require('path');
process.env.TZ = 'Europe/Stockholm';
let NOW = Date.parse('2026-11-30T09:00:00Z'); // a Monday, 10:00 in Stockholm
{ const RealDate = Date; global.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } static UTC(...a) { return RealDate.UTC(...a); } static parse(s) { return RealDate.parse(s); } }; }
Node.prototype.addEventListener = function (type, fn) { (this._on = this._on || {})[type] = (this._on[type] || []).concat(fn); };
const fire = (el, type) => (el._on && el._on[type] || []).forEach((f) => f({ stopPropagation() {}, preventDefault() {} }));
// a drawing that set HTML would throw here: every word has to come through textContent or a text node
const HTML_SET = [];
for (const k of ['innerHTML', 'outerHTML']) Object.defineProperty(Node.prototype, k, { set(v) { HTML_SET.push(k); throw new Error(k + ' was set'); }, get() { return ''; } });
Node.prototype.insertAdjacentHTML = function () { HTML_SET.push('insertAdjacentHTML'); throw new Error('insertAdjacentHTML was called'); };
const D = path.join(__dirname, '../../dashboard/');
const calcs = {}, draws = {}, asked = [];
global.dash = { loader: () => {}, calc: (id, o) => { calcs[id] = o; }, draw: (n, fn) => { if (fn) draws[n] = fn; else asked.push(n); }, params: () => ({ region: 'All', mgr: '', person: '' }), setParams: () => {}, onData: () => {}, colors: Array(8).fill('#111'), setLink: () => {}, data: () => null, error: () => null, pending: () => false, text: () => {}, fmt: { compact: (v) => String(v) } };
global.d3 = { utcFormat: () => (d) => d.toISOString().slice(0, 10), format: () => (v) => String(v), max: () => 0, select: () => ({ selectAll: () => ({ remove() {} }) }) };
const DB = { subs: {}, writes: 0 };
const snapOf = (p, data) => ({ id: p.split('/').pop(), exists: data != null, data: () => data, metadata: { fromCache: false } });
const docRef = (p) => ({ id: p.split('/').pop(), path: p, get: async () => snapOf(p, null),
  onSnapshot(next, error) { (DB.subs[p] = DB.subs[p] || []).push({ next, error }); return () => {}; },
  set: async () => { DB.writes++; }, update: async () => { DB.writes++; } });
const fakeDb = { doc: docRef, collection: (c) => ({ doc: (id) => docRef(c + '/' + id) }) };
const SENT = [];
const room = { canSendToClaudeSession: async () => 'available', sendToClaudeSession: async (d) => { SENT.push(d); } };
const MODE = process.env.MONDAY_MODE || '';
global.claude = MODE === 'nodb' ? { use: async () => null } : { use: async (n) => (n === 'db' ? fakeDb : n === 'user' ? { id: async () => 'u_william' } : n === 'room' ? room : null) };
if (MODE === 'noclaude') delete global.claude;
document.querySelector = (sel) => (/data-view-panel/.test(sel) ? new Node('div') : null);
for (const f of ['os-core.js', 'os-calcs.js', 'os-calcs-leads.js', 'os-calcs-act.js', 'os-calcs-conv.js', 'os-draw.js']) require(D + f);
let fails = 0, passes = 0; const ok = (c, l, x) => { if (!c) fails++; else passes++; console.log(c ? 'ok  ' : 'FAIL', l, c ? '' : (x === undefined ? '' : JSON.stringify(x))); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const walk = (n, f) => { f(n); for (const c of n.children || []) walk(c, f); };
const find = (el, pick) => { const out = []; walk(el, (n) => { if (pick(n)) out.push(n); }); return out; };
const tags = (el, t) => find(el, (n) => n.tagName === t);
const cls = (el, c) => find(el, (n) => String(n.className || '').split(/\s+/).includes(c));
const draw = (name, tag = 'div') => { const el = new Node(tag); el.dataset.draw = name; draws[name](el); return el; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const html = fs.readFileSync(D + 'index.html', 'utf8'), core = fs.readFileSync(D + 'os-core.js', 'utf8'), drawJs = fs.readFileSync(D + 'os-draw.js', 'utf8'), ck = fs.readFileSync(D + 'os-cockpit.js', 'utf8'), css = fs.readFileSync(D + 'os.css', 'utf8');
const NOTES = [...html.matchAll(/<p class="os-empty" data-note-for="([a-z]+)" data-note="([a-z]+)" hidden>([^<]+)<\/p>/g)].map((m) => { const p = new Node('p'); p.dataset.noteFor = m[1]; p.dataset.note = m[2]; p.textContent = m[3]; p.hidden = true; return p; });
document.querySelectorAll = (sel) => (sel === '[data-note-for]' ? NOTES : []);
const note = () => { draw('mon-note', 'span'); return NOTES.filter((p) => p.dataset.noteFor === 'mon' && !p.hidden).map((p) => p.dataset.note); };

// ---- a made-up review ----
const row = (...c) => '| ' + c.join(' | ') + ' |';
const LONG = Array.from({ length: 13 }, (_, i) => row('Seller ' + (i + 1), 'Team ' + (i % 3), String(i + 2), i % 2 ? 'yes' : 'no'));
const SEC = {
  Hiring: ['**Hiring**', 'What moved: 2 starters, none planned.', '', row('Team', 'Headcount'), row('---', '---'), row('North', '12'), row('South', '9'), row('**Total**', '**21**'), '', '**Leavers this week:** none.', 'Open roles are not in the people system.', '', 'Watch: no start dates set for next quarter.'],
  Ramp: ['**Ramp** (sellers in their first 180 days)', 'What moved: 13 sellers ramping.', '', row('Seller', 'Team', 'Weeks', 'First win'), row('---', '---', '---', '---'), ...LONG, '', '⚠ = flagged.', '', 'Watch: Team 2 has three sellers past twelve weeks.'],
  Productivity: ['**Productivity** (per active seller)', 'What moved: 9.5 meetings per seller.', '', row('Team', 'Sellers', 'Won / seller', 'Meetings'), row('---', '---', '---', '---'), row('North', '5', '$41K', '9.5'), row('South', '4', '$18K', '7.0'), '', 'Watch: South is under its average.'],
  PG: ['**PG (pipegen)** – new opps created', 'What moved: 40 opps / $1.2M last week.', '', row('Team', 'LW opps', 'LW ARR', '4-wk avg'), row('---', '---', '---', '---'), row('North', '25', '$0.8M', '21.5'), row('South', '15', '$0.4M', '–'), row('**Total**', '**40**', '**$1.2M**', '**39.0**'), '', 'By source this week:', row('Source', 'Opps / ARR'), row('---', '---'), row('Inbound', '22 / $0.7M'), row('Outbound', '18 / $0.5M'), '', 'Watch: South ran below its average. Check its sourcing.'],
  'Stage progression': ['**Stage progression**', 'What moved: 30 forward, 4 back.', '', row('Team', 'Fwd', 'Back', '→ Won'), row('---', '---', '---', '---'), row('North', '18', '1', '3'), row('South', '12', '3', '2'), '', 'Watch: three deals went back from stage 4.'],
  'Call quality': ['**Call quality** – coverage only', 'What moved: nothing.', '', 'Watch: CALLQUALITYWORDS'],
  'W/L': ['**W/L** – closed last week', 'What moved: 5 won, 7 lost.', '', row('Team', 'Won', 'Lost', 'Win rate'), row('---', '---', '---', '---'), row('North', '3 / $90K', '4 / $120K', '43%'), row('South', '2 / $40K', '3 / $70K', '40%'), '', 'Watch: price is the top loss reason.'],
};
const NAMES = ['Hiring', 'Ramp', 'Productivity', 'PG', 'Stage progression', 'Call quality', 'W/L'];
const DOC = { at: '2026-11-30T06:46:00Z', week: '2026-11-30', parent: '**Monday review, w/c 30 Nov** (made up)\n\n**For Leo today**\n1. PG is up.\n2. South is behind.', slack: { channel: 'D0AAAAAAAA', ts: '1.2' },
  sections: NAMES.map((name) => ({ name, text: SEC[name].join('\n') })) };
const only = (...names) => ({ ...DOC, sections: DOC.sections.filter((s) => names.includes(s.name)) });
const withText = (name, text) => ({ ...DOC, sections: [{ name, text }] });

(async () => {
  // ---- 0. a child run each: no database, and no claude at all ----
  if (MODE) { await tick(); await tick(); console.log('MODE ' + JSON.stringify([OS.weekly.state(), note(), draw('mon-body').children.length, draw('mon-at', 'p').textContent, Object.keys(DB.subs).length])); process.exit(0); }
  for (const m of ['nodb', 'noclaude']) {
    const out = require('child_process').spawnSync(process.execPath, [__filename], { env: { ...process.env, MONDAY_MODE: m }, encoding: 'utf8' }).stdout;
    const got = (out.match(/MODE (.*)/) || [])[1];
    ok(got === JSON.stringify(['nodb', ['nodb'], 0, '', 0]), (m === 'nodb' ? 'no database in this view' : 'no claude on the page') + ': "No database access in this view.", nothing drawn, nothing subscribed', got);
  }

  // ---- 1. the stored page ----
  const navs = [...html.matchAll(/data-nav="([^"]+)" data-nav-item/g)].map((m) => m[1]);
  ok(navs.indexOf('monday') === navs.indexOf('leo') + 1 && /<span>Monday<\/span>/.test(html.slice(html.indexOf('id="nav-monday"'), html.indexOf('id="nav-home"'))), 'the tab row: Monday stands right after For Leo', navs);
  const sec = (html.match(/<section class="scr" id="monday" data-page="monday" hidden>[\s\S]*?<\/section>/) || [''])[0];
  ok(sec.length > 0 && html.indexOf('id="leo" data-page="leo"') < html.indexOf(sec) && html.indexOf(sec) < html.indexOf('id="home" data-page="home"'), 'the Monday section is stored hidden, between For Leo and Home');
  const stored = [...sec.matchAll(/<(\w+) class="([^"]*)" data-draw="(mon-(?:at|body|note))">([^<]*)<\/\1>/g)].map((m) => [m[3], m[4]]);
  const written = (sec.match(/<details class="mon-written">\s*<summary>Show the written review<\/summary>([\s\S]*?)<\/details>/) || ['', ''])[1];
  ok(same(stored, [['mon-at', ''], ['mon-body', ''], ['mon-note', '']]) && (written.match(/data-draw=/g) || []).length === 3 && /data-draw="mon-at"[\s\S]*data-draw="mon-body"[\s\S]*data-draw="mon-note"/.test(written),
    'the written review\'s three drawings (mon-at, mon-body, mon-note) are stored empty, all three under one closed "Show the written review"', stored);
  ok(sec.indexOf('data-draw="mon-regions"') > 0 && sec.indexOf('data-draw="mon-regions"') < sec.indexOf('<details class="mon-written">') && sec.lastIndexOf('</details>') > sec.lastIndexOf('data-draw=') && !/<details class="mon-written" open/.test(sec) && (sec.match(/data-draw=/g) || []).length === 5,
    'the regions stand on top and the written review at the bottom, folded; the section has five drawings in all (the regions, their note, and the review\'s three)');
  ok(!/<script|<style|\son[a-z]+=|style="/.test(sec), 'no inline script, style or handler in the section');
  const mine = NOTES.filter((p) => p.dataset.noteFor === 'mon');
  ok(same(mine.map((p) => p.dataset.note), ['loading', 'empty', 'nodb', 'error']) && mine.every((p) => p.textContent.length < 60), 'four short sentences, stored hidden: loading, not written yet, no database, can\'t be read', mine.map((p) => p.textContent));
  ok(['mon-at', 'mon-body', 'mon-note'].every((n) => typeof draws[n] === 'function') && same(OS.weekly.DRAWS, ['mon-at', 'mon-body', 'mon-note']), 'the three drawings are registered, and OS.weekly asks for those three when the document changes');
  ok(/const SCREENS = \['today', 'decide', 'leo', 'monday', 'home',/.test(core), 'the shell knows the screen, in tab order');

  // ---- 2. reading: one subscription, nothing written ----
  await tick(); await tick(); await tick();
  const subs = DB.subs['hub/weekly'] || [];
  ok(subs.length === 1 && typeof subs[0].error === 'function', 'one subscription to hub/weekly, with an error callback', subs.length);
  ok((core.match(/'hub\/weekly'/g) || []).length === 1 && (ck.match(/'hub\/weekly'/g) || []).length === 1 && /if \(!weekly\(\)\) S\.subs\.push\(db\.doc\('hub\/weekly'\)\.onSnapshot/.test(ck) && /const w = window\.OS\.weekly;/.test(ck),
    'the cockpit reads the review from OS.weekly, and subscribes itself only where the page has no such module');
  ok(/'leo-at', 'mon-at', 'monr-note'\]/.test(ck), 'the cockpit\'s first tick of a new day asks for mon-at again (a page left open into Monday turns amber), and for the regions\' note (it then says a new week has begun)');
  const push = (d) => subs[0].next(snapOf('hub/weekly', d));
  let heard = 0; const off = OS.docs.on(() => { heard++; });

  // ---- 3. the states ----
  ok(OS.weekly.state() === 'loading' && same(note(), ['loading']) && draw('mon-body').children.length === 0 && draw('mon-at', 'p').textContent === '', 'before the database answers: "Loading the review.", nothing else');
  asked.length = 0; push(null);
  ok(OS.weekly.state() === 'missing' && same(note(), ['empty']) && draw('mon-body').children.length === 0 && OS.weekly.raw() === null, 'no document: "No review written yet."', [OS.weekly.state(), note()]);
  ok(same(asked, ['mon-at', 'mon-body', 'mon-note']) && heard === 1, 'a change asks for the three drawings once each, and says so on OS.docs (the cockpit listens there)', [asked, heard]);
  push({ at: DOC.at, slack: DOC.slack });
  ok(OS.weekly.state() === 'missing' && same(note(), ['empty']) && OS.weekly.raw() && OS.weekly.raw().slack.ts === '1.2' && OS.weekly.doc() === null, 'a document with no parent and no section: still "not written yet" on the tab, and there for the cockpit (raw())');
  push(only('Call quality')); push({ ...only('Call quality'), parent: '' });
  ok(OS.weekly.state() === 'missing' && draw('mon-body').children.length === 0, 'a document with Call quality only: not written yet (that section is not shown)');
  for (const bad of ['words', 7, [], { sections: 'none' }, { sections: [null, 4, { name: 7, text: 'x' }, { name: 'PG' }, { name: 'PG', text: '   ' }] }]) push(bad);
  ok(OS.weekly.state() === 'missing' && draw('mon-body').children.length === 0, 'a document of the wrong shape (words, a number, sections that are not sections): not written yet, and no throw');
  subs[0].error(new Error('permission-denied'));
  ok(OS.weekly.state() === 'error' && same(note(), ['error']) && draw('mon-body').children.length === 0 && draw('mon-at', 'p').textContent === '', 'the document can\'t be read: "Couldn\'t be read. Reload to try again."');
  push(DOC);
  ok(OS.weekly.state() === 'ok' && same(note(), []), 'the review arrives: no sentence shows');

  // ---- 4. when it was written ----
  let at = draw('mon-at', 'p');
  ok(at.textContent === 'Written Mon 30 Nov, 07:46' && !at.classList.contains('os-warn'), 'written this Monday: "Written Mon 30 Nov, 07:46", not amber', at.textContent);
  NOW = Date.parse('2026-12-06T22:30:00Z'); at = draw('mon-at', 'p'); // Sunday 23:30 in Stockholm: still that week
  ok(at.textContent === 'Written Mon 30 Nov, 07:46' && !at.classList.contains('os-warn'), 'on the Sunday of that week: still this week\'s');
  NOW = Date.parse('2026-12-06T23:30:00Z'); at = draw('mon-at', 'p'); // Monday 00:30
  ok(at.textContent === 'Written Mon 30 Nov, 07:46 · not this week\'s' && at.classList.contains('os-warn'), 'half past midnight the next Monday: amber, and it says "not this week\'s"', [at.textContent, at.className]);
  NOW = Date.parse('2026-11-30T09:00:00Z');
  push({ ...DOC, at: '2026-11-27T15:00:00Z' }); at = draw('mon-at', 'p');
  ok(at.textContent === 'Written Fri 27 Nov, 16:00 · not this week\'s' && at.classList.contains('os-warn'), 'written last Friday: amber', at.textContent);
  push({ ...DOC, at: '2026-12-01T08:00:00Z' }); at = draw('mon-at', 'p');
  ok(at.classList.contains('os-warn'), 'written on another day of this week (a late run): amber, it is not this week\'s Monday', at.textContent);
  for (const v of [undefined, 'soon', 7]) { push({ ...DOC, at: v }); at = draw('mon-at', 'p'); ok(at.textContent === 'Written at an unknown time' && at.classList.contains('os-warn'), 'no time, or one that is no time (' + String(v) + '): "Written at an unknown time", amber', at.textContent); }
  push(DOC);

  // ---- 5. the order, the headings, what is left out ----
  let body = draw('mon-body');
  const heads = (b) => find(b, (n) => n.tagName === 'H2' || n.tagName === 'H3').map((h) => h.tagName + ' ' + h.textContent);
  ok(same(heads(body), ['H2 PG', 'H2 Productivity', 'H2 Street capacity', 'H3 Hiring', 'H3 Ramp', 'H2 Stage progression', 'H2 W/L']), 'five headings in the meeting\'s order, Hiring and Ramp under Street capacity', heads(body));
  ok(!/CALLQUALITYWORDS|Call quality/.test(body.textContent), 'Call quality is left out');
  ok(body.children[0].className === 'mon-parent' && /^Monday review, w\/c 30 Nov \(made up\)For Leo today1\. PG is up\.2\. South is behind\.$/.test(body.children[0].textContent) && tags(body.children[0], 'B').length === 2 && tags(body.children[0], 'BR').length === 2, 'the parent\'s words stand first: bold as bold, a line break between its lines', body.children[0].textContent);
  const secs = cls(body, 'mon-sec');
  const pg = secs[0];
  ok(secs.length === 5 && pg.children[0].tagName === 'H2' && pg.children[1].textContent === 'new opps created' && pg.children[2].className === 'mon-moved' && pg.children[2].textContent === 'What moved 40 opps / $1.2M last week.', 'a section: its heading, the title line\'s own words, then the "What moved" sentence on top', pg.children.slice(0, 3).map((c) => c.textContent));
  const last = pg.children[pg.children.length - 1];
  ok(last.className === 'mon-watch' && last.textContent === 'Watch South ran below its average. Check its sourcing.' && cls(body, 'mon-watch').length === 6 && cls(body, 'mon-moved').length === 6, 'the "Watch" line is marked, last in its section; one of each per section shown', last.textContent);
  ok(!/\*\*|\|/.test(body.textContent) && !/What moved:|Watch:/.test(body.textContent), 'no markdown is left in the text: no stars, no pipes, no "What moved:" or "Watch:" label twice');
  push(only('PG', 'W/L', 'Hiring')); body = draw('mon-body');
  ok(same(heads(body), ['H2 PG', 'H2 Productivity', 'H2 Street capacity', 'H3 Hiring', 'H2 Stage progression', 'H2 W/L']) && same(cls(body, 'mon-sec').map((s) => /Not in this review\./.test(s.textContent)), [false, true, false, true, false]), 'sections that are missing: the heading stays and says "Not in this review."; Street capacity with Hiring only shows Hiring', heads(body));
  push({ ...DOC, parent: 7, sections: [{ name: ' pg ', text: SEC.PG.join('\r\n') }, { name: 'w/l', text: SEC['W/L'].join('\n') }] }); body = draw('mon-body');
  ok(cls(body, 'mon-parent').length === 0 && tags(cls(body, 'mon-sec')[0], 'TABLE').length === 2 && tags(cls(body, 'mon-sec')[4], 'TABLE').length === 1 && !/\r/.test(body.textContent), 'a section is found by its name whatever its case and spaces; Windows line ends are read; a parent that is not text is not shown');
  push({ ...DOC, sections: [] }); body = draw('mon-body');
  ok(OS.weekly.state() === 'ok' && cls(body, 'mon-parent').length === 1 && cls(body, 'mon-sec').every((s) => /Not in this review\./.test(s.textContent)), 'the parent alone: it shows, and each heading says it is not in this review');
  push(DOC); body = draw('mon-body');

  // ---- 6. tables ----
  const tbls = tags(pg, 'TABLE');
  const cellsOf = (t, tag) => tags(t, 'TR').map((tr) => tr.children.filter((c) => c.tagName === tag).map((c) => c.textContent));
  ok(tbls.length === 2 && same(cellsOf(tbls[0], 'TH')[0], ['Team', 'LW opps', 'LW ARR', '4-wk avg']) && same(cellsOf(tbls[0], 'TD').slice(1), [['North', '25', '$0.8M', '21.5'], ['South', '15', '$0.4M', '–'], ['Total', '40', '$1.2M', '39.0']]) && tags(tbls[0], 'THEAD').length === 1 && tags(tbls[0], 'TBODY').length === 1, 'a pipe table is a real table: a head row, body rows, the rule line gone', cellsOf(tbls[0], 'TD'));
  const numOf = (t) => tags(t, 'TR').map((tr) => tr.children.map((c) => (/\bnum\b/.test(c.className) ? 'r' : 'l')).join(''));
  ok(same(numOf(tbls[0]), ['lrrr', 'lrrr', 'lrrr', 'lrrr']) && same(numOf(tbls[1]), ['lr', 'lr', 'lr']), 'figures stand to the right, head and body: a column of numbers, money, a dash for none, "22 / $0.7M"; words stand left', [numOf(tbls[0]), numOf(tbls[1])]);
  ok(tags(tbls[0], 'B').length === 4 && tags(tbls[0], 'B').every((b) => b.children.length === 0), 'a bold cell (the total row) is bold');
  ok(tbls.every((t) => t.className === 'tbl') && cls(pg, 'mon-tbl').length === 2 && /\.mon-tbl \{[^}]*overflow-x: auto/.test(css) && /\.mon-tbl th, \.mon-tbl td \{[^}]*white-space: nowrap/.test(css) && /\.mon \{[^}]*min-width: 0/.test(css), 'each table stands in a box of its own that scrolls sideways (os.css), so a wide one does not widen the page');
  ok(pg.children[4].tagName === 'P' && pg.children[4].textContent === 'By source this week:' && pg.children[5].className === 'mon-tbl', 'a table that follows a line of text with no empty line between: the line is a paragraph, the table a table');
  const ramp = cls(body, 'mon-sec')[2], dets = tags(body, 'DETAILS');
  ok(dets.length === 1 && ramp.children.includes(dets[0]) && dets[0].children[0].tagName === 'SUMMARY' && dets[0].children[0].textContent === 'Show the table (13 rows)' && tags(dets[0], 'TR').length === 14 && dets[0].open === false, 'a table of more than twelve rows (Ramp, thirteen) is folded behind a details element, closed; the others are not', dets.map((d) => d.children[0].textContent));
  const twelve = withText('Ramp', [row('A', 'B'), row('---', '---'), ...LONG.slice(0, 12)].join('\n'));
  push(twelve); ok(tags(draw('mon-body'), 'DETAILS').length === 0 && tags(draw('mon-body'), 'TR').length === 13, 'twelve rows: not folded');
  push(DOC); body = draw('mon-body'); let det = tags(body, 'DETAILS')[0];
  det.open = true; fire(det, 'toggle'); push({ ...DOC, at: '2026-11-30T06:47:00Z' }); det = tags(draw('mon-body'), 'DETAILS')[0];
  ok(det.open === true, 'a folded table William has opened stays open when the tab is drawn again');
  det.open = false; fire(det, 'toggle'); ok(tags(draw('mon-body'), 'DETAILS')[0].open === false, '... and closed when he closed it');

  // ---- 7. the renderer's edge cases (OS.weekly.md and OS.weekly.inline, then the drawing) ----
  const md = OS.weekly.md, inl = OS.weekly.inline;
  ok(same(inl('a **b** c **d e**'), [{ b: false, s: 'a ' }, { b: true, s: 'b' }, { b: false, s: ' c ' }, { b: true, s: 'd e' }]), 'bold: two runs in a line');
  ok(same(inl('2 ** 3 and **open'), [{ b: false, s: '2 ** 3 and **open' }]) && same(inl('****'), [{ b: false, s: '****' }]) && same(inl(''), []), 'stars that close nothing, or hold nothing, stay as written');
  ok(same(inl('**a*b** *i* _u_ `c` [t](https://x.example) # h <b>x</b>'), [{ b: true, s: 'a*b' }, { b: false, s: ' *i* _u_ `c` [t](https://x.example) # h <b>x</b>' }]), 'italics, code, links, headings and HTML are not markup here: they stay the text they are');
  ok(same(md('one\ntwo\n\n\nthree'), [{ t: 'p', lines: ['one', 'two'] }, { t: 'p', lines: ['three'] }]) && same(md(''), []) && same(md('  \n \n'), []) && same(md(null), []) && same(md(42), []), 'paragraphs: lines that follow each other are one, an empty line parts them; nothing, spaces or a non-text give none');
  const ragged = md([row('A', 'B', 'C'), row('---', '---', '---'), '| 1 |', row('2', 'x', '3', 'extra'), '| 4 | y', '| | |'].join('\n'));
  ok(ragged.length === 1 && same(ragged[0].head, ['A', 'B', 'C', '']) && same(ragged[0].rows, [['1', '', '', ''], ['2', 'x', '3', 'extra'], ['4', 'y', '', ''], ['', '', '', '']]) && same(ragged[0].num, [true, false, true, false]),
    'ragged rows: every row is as long as the longest, a short one filled with empty cells, the head too', ragged);
  push(withText('PG', [row('A', 'B', 'C'), row('---', '---', '---'), '| 1 |', row('2', 'x', '3', 'extra')].join('\n')));
  ok(same(tags(draw('mon-body'), 'TR').map((tr) => tr.children.length), [4, 4, 4]), '... and drawn so: the same number of cells in every row of the table');
  push(DOC);
  ok(same(md('| 4 | y'), [{ t: 'table', head: null, rows: [['4', 'y']], num: [true, false] }]) && same(md('| only one pipe'), [{ t: 'p', lines: ['| only one pipe'] }]) && same(md('a | b | c'), [{ t: 'p', lines: ['a | b | c'] }]), 'a row may leave out its last pipe; a line with one pipe, or pipes but none in front, is text');
  ok(same(md(row('x', 'y') + '\n' + row('1', '2')), [{ t: 'table', head: null, rows: [['x', 'y'], ['1', '2']], num: [false, false] }]) && same(md(row('---', '---') + '\n' + row('1', 'b')), [{ t: 'table', head: null, rows: [['1', 'b']], num: [true, false] }]) && same(md(row('A') + '\n' + row(':--:')), [{ t: 'table', head: ['A'], rows: [], num: [false] }]),
    'a table without the rule line has no head; a rule line first is dropped; a head with no rows is still a table');
  ok(same(md('| a \\| b | c |')[0].rows, [['a | b', 'c']]), 'a pipe written \\| is the cell\'s own');
  ok(same(md(row('n') + '\n' + row('-') + '\n' + ['12', '1,204', '$3.4M', '€20K', '-5%', '+2pp', '3.4x', '12 / $1M', '7 · 8', 'n/a', '—', '**9**'].map((v) => row(v)).join('\n'))[0].num, [true]) && ['12 days', 'Q4', '1 of 2', 'yes', '12 ⚠', '$'].every((v) => same(md(row(v))[0].num, [false])), 'what counts as a figure, and what does not');
  const big = md(Array.from({ length: 500 }, (_, i) => row(String(i), ...Array(30).fill('c'))).join('\n'))[0];
  ok(big.rows.length === 400 && big.rows[0].length === 24, 'a table out of all proportion is cut at 400 rows and 24 columns', [big.rows.length, big.rows[0].length]);
  // through the drawing: whatever the text holds reaches the page as text
  const EVIL = '<img src=x onerror="alert(1)"> **<script>alert(2)</script>** [link](javascript:alert(3))';
  push({ ...DOC, parent: EVIL + '\n' + row('<b>h</b>', EVIL), sections: [{ name: 'PG', text: '**PG** <i>cap</i>\nWhat moved: ' + EVIL + '\n\n' + row('<td>', '**&amp;**') + '\n\nWatch: ' + EVIL }] });
  body = draw('mon-body');
  const all = find(body, () => true), ALLOWED = ['DIV', 'SECTION', 'H2', 'H3', 'P', 'B', 'BR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DETAILS', 'SUMMARY', '#TEXT'];
  ok(all.every((n) => ALLOWED.includes(n.tagName)) && all.every((n) => Object.keys(n.attrs).length === 0) && (body.textContent.match(/<img src=x onerror="alert\(1\)">/g) || []).length === 4 && /<script>alert\(2\)<\/script>/.test(body.textContent) && /\[link\]\(javascript:alert\(3\)\)/.test(body.textContent) && /<td>&amp;/.test(body.textContent) && /<i>cap<\/i>/.test(body.textContent),
    'HTML and links in the document are shown as the text they are: the drawing makes only its own elements, with no attribute', [...new Set(all.map((n) => n.tagName))]);
  ok(HTML_SET.length === 0, 'no drawing set innerHTML or outerHTML, or called insertAdjacentHTML', HTML_SET);
  const monCode = core.slice(core.indexOf('OS.weekly = (() => {'), core.indexOf('// ---------- App shell ----------')) + drawJs.slice(drawJs.indexOf('// ===================== MONDAY'), drawJs.indexOf('// ===================== INSTINCT AND MUSE'));
  ok(monCode.length > 4000 && !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\.href|setAttribute|createContextualFragment|DOMParser/.test(monCode), 'the Monday code names no innerHTML, no HTML parser, no link and no attribute at all');
  // a section's odd shapes
  const shape = (text) => { push(withText('PG', text)); const s = cls(draw('mon-body'), 'mon-sec')[0]; return s.children.slice(1).map((c) => (c.className || c.tagName) + ': ' + c.textContent); };
  ok(same(shape('**What moved:** up.\nplain\n**Watch:** look.'), ['mon-moved: What moved up.', 'mon-p: plain', 'mon-watch: Watch look.']), 'the two labels may be bold; with no title line the first line is not taken for one', shape('**What moved:** up.\nplain\n**Watch:** look.'));
  ok(same(shape('Just words, no labels.'), ['mon-p: Just words, no labels.']), 'a text with no title, no "What moved" and no "Watch": a paragraph');
  ok(same(shape('**PG**\n\nWatch: first.\nmiddle\nWatch: second,\nand its next line.'), ['mon-p: Watch: first.middle', 'mon-watch: Watch second, and its next line.']), 'the last "Watch:" is the marked one, with the lines that follow it; an earlier one stays in the text');
  ok(same(shape('**PG**\nWatch: early.\n' + row('a', '1')), ['mon-p: Watch: early.', 'mon-tbl: a1']), 'a "Watch:" with a table after it is not the last line: it stays where it is');
  ok(same(shape('\n\n**PG**: cap\nwhat MOVED : x'), ['lane-meta: cap', 'mon-moved: What moved x']), 'empty lines first, a colon after the title, the label in another case');
  push(DOC);

  // ---- 8. nothing is written or sent ----
  ok(DB.writes === 0 && SENT.length === 0 && (DB.subs['hub/weekly'] || []).length === 1, 'through all of this: no write to the database, nothing handed to Claude, still the one subscription', [DB.writes, SENT.length]);
  off();
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL crashed', e && e.stack); process.exit(1); });
