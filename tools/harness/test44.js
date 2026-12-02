// The Monday tab by region (os-calcs-mon.js, the mon-regions drawing in os-draw.js, the paged loader and the query
// bounds in os-core.js): the region table (each manager, the director fallback, Other), Stockholm weeks (a Sunday
// 23:30 and a Monday 00:30, both clock-change weekends, rows at the bounds), empty weeks as zero, the week-on-week
// arrow and its colour, the states (loading, error, connect, no sellers), the first-line managers under a region,
// street capacity, that the queries hold no Salesforce date word or date function, that nothing is set as HTML and
// that the drawing writes only inside its own element.
// Every row here is made up: no seller's name, no figure from Salesforce. The managers' names are read from the
// region table in os-calcs-mon.js, so this file names nobody.
const { Node } = require('./fakedom.js');
const fs = require('fs'), path = require('path');
process.env.TZ = 'Europe/Stockholm';
let NOW = Date.parse('2026-12-02T10:00:00Z'); // a Wednesday
{ const RealDate = Date; global.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } static UTC(...a) { return RealDate.UTC(...a); } static parse(s) { return RealDate.parse(s); } }; }
// every write a node takes, to tell where a drawing wrote
const WROTE = [];
for (const m of ['append', 'appendChild', 'replaceChildren', 'setAttribute', 'removeAttribute']) { const f = Node.prototype[m]; Node.prototype[m] = function (...a) { WROTE.push(this); return f.apply(this, a); }; }
{ const d = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'); Object.defineProperty(Node.prototype, 'textContent', { get: d.get, set(v) { WROTE.push(this); d.set.call(this, v); } }); }
Node.prototype.addEventListener = function (type, fn) { (this._on = this._on || {})[type] = (this._on[type] || []).concat(fn); };
const fire = (el, type) => (el._on && el._on[type] || []).forEach((f) => f({ stopPropagation() {}, preventDefault() {} }));
const HTML_SET = [];
for (const k of ['innerHTML', 'outerHTML']) Object.defineProperty(Node.prototype, k, { set() { HTML_SET.push(k); throw new Error(k + ' was set'); }, get() { return ''; } });
Node.prototype.insertAdjacentHTML = function () { HTML_SET.push('insertAdjacentHTML'); throw new Error('insertAdjacentHTML was called'); };
const D = path.join(__dirname, '../../dashboard/');
const calcs = {}, draws = {}, loaders = {}, DATA = {};
let PARAMS = { region: 'All', mgr: '', person: '' };
global.dash = { loader: (id, o) => { loaders[id] = o; }, calc: (id, o) => { calcs[id] = o; }, draw: (n, fn) => { if (fn) draws[n] = fn; }, params: () => PARAMS, setParams: () => {}, onData: () => {}, colors: Array(8).fill('#111'), setLink: () => {},
  data: (id) => DATA[id] || { status: 'loading', data: [] } };
global.d3 = { utcFormat: () => (d) => d.toISOString().slice(0, 10), format: (f) => (v) => (f === '.0%' ? Math.round(v * 100) + '%' : f === ',' ? Math.round(v).toLocaleString('en') : String(v)), max: () => 0, select: () => ({ selectAll: () => ({ remove() {} }) }) };
let QSA = 0;
const NOTES = [];
document.querySelectorAll = (sel) => { QSA++; return sel === '[data-note-for]' ? NOTES : []; };
document.querySelector = () => null;
for (const f of ['os-core.js', 'os-calcs.js', 'os-calcs-leads.js', 'os-calcs-act.js', 'os-calcs-conv.js', 'os-calcs-mon.js', 'os-draw.js']) require(D + f);
let fails = 0, passes = 0; const ok = (c, l, x) => { if (!c) fails++; else passes++; console.log(c ? 'ok  ' : 'FAIL', l, c ? '' : (x === undefined ? '' : JSON.stringify(x))); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const walk = (n, f) => { f(n); for (const c of n.children || []) walk(c, f); };
const find = (el, pick) => { const out = []; walk(el, (n) => { if (pick(n)) out.push(n); }); return out; };
const cls = (el, c) => find(el, (n) => String(n.className || n.attrs.class || '').split(/\s+/).includes(c));
const tags = (el, t) => find(el, (n) => n.tagName === t);
const html = fs.readFileSync(D + 'index.html', 'utf8'), monJs = fs.readFileSync(D + 'os-calcs-mon.js', 'utf8'), drawJs = fs.readFileSync(D + 'os-draw.js', 'utf8'), core = fs.readFileSync(D + 'os-core.js', 'utf8');
const css = fs.readFileSync(D + 'os.css', 'utf8'), DS = JSON.parse(fs.readFileSync(D + 'datasets.json', 'utf8')), store = fs.readFileSync(D + 'build_store.py', 'utf8');
for (const m of html.matchAll(/<p class="os-(?:empty|warn)" data-note-for="([a-z]+)" data-note="([a-z]+)" hidden>([^<]+)<\/p>/g)) { const p = new Node('p'); p.dataset.noteFor = m[1]; p.dataset.note = m[2]; p.textContent = m[3]; p.hidden = true; NOTES.push(p); }
const note = () => { draws['monr-note'](new Node('span')); return NOTES.filter((p) => p.dataset.noteFor === 'monr' && !p.hidden).map((p) => p.dataset.note); };

// the region table, read from the file: [{ region, head, managers }]
const TABLE = [...monJs.matchAll(/\{ region: '([^']+)', head: '([^']+)', managers: \[([^\]]*)\] \}/g)].map((m) => ({ region: m[1], head: m[2], managers: [...m[3].matchAll(/'([^']+)'/g)].map((x) => x[1]) }));
const ID = (n) => '005TEST' + String(n).padStart(8, '0') + 'XYZ'; // 18 characters, made up
const DIR_NONE = 'A Director Not In The Table', MGR_NEW = 'A New Manager', MGR_FAR = 'A Manager Elsewhere';
// made-up sellers: two under each listed manager, one under a new manager whose own manager heads the first region,
// one in no region, and one who has left
let n = 0;
const PEOPLE = [];
TABLE.forEach((r) => r.managers.forEach((m) => { for (let k = 0; k < 2; k++) PEOPLE.push({ userId: ID(++n), active: true, role: r.region === 'SMB' ? 'SMB-EMEA' : 'AE-EMEA-NORDICS', manager: m, director: 'Someone' }); }));
const NEWBIE = ID(++n); PEOPLE.push({ userId: NEWBIE, active: true, role: 'AE-EMEA-CEE', manager: MGR_NEW, director: TABLE[0].head });
const OTHER = ID(++n); PEOPLE.push({ userId: OTHER, active: true, role: 'AE-EMEA-DACH', manager: MGR_FAR, director: DIR_NONE });
const GONE = ID(++n); PEOPLE.push({ userId: GONE, active: false, role: 'AE-EMEA-FR', manager: TABLE[2].managers[0], director: TABLE[2].head });
const first = PEOPLE[0].userId, inRegion = (i) => PEOPLE.find((p) => TABLE[i].managers.includes(p.manager)).userId;

let finished = false;
process.on('exit', () => { if (!finished) { console.log('FAIL the test stopped before its end (a promise that never settled?)'); process.exitCode = 1; } });
(async () => {
  // ---- 1. the page and the queries ----
  const sec = (html.match(/<section class="scr" id="monday" data-page="monday" hidden>[\s\S]*?<\/section>/) || [''])[0];
  ok(/<div class="monr" data-draw="mon-regions" data-source="mon_weeks mon_street"><\/div>/.test(sec) && /<span class="msg-slot" data-draw="monr-note"><\/span>/.test(sec), 'the regions\' drawing and its note are stored empty, the drawing marked with both calcs');
  ok(same(NOTES.filter((p) => p.dataset.noteFor === 'monr').map((p) => p.dataset.note), ['loading', 'empty', 'connect', 'error', 'slow', 'cut', 'stale']) && NOTES.filter((p) => p.dataset.noteFor === 'monr').every((p) => p.textContent.length < 90), 'seven short sentences, stored hidden: loading, no sellers, connect, error, still loading, incomplete, a new week');
  ok(sec.indexOf('data-draw="monr-note"') < sec.indexOf('data-draw="mon-regions"') && /data-note="cut" hidden>Incomplete data: reload\./.test(sec) && /data-note="stale" hidden>[^<]*Reload for this week\./.test(sec), 'the sentences stand above the regions; "Incomplete data: reload." and "Reload for this week." among them');
  ok(!/<script|<style|\son[a-z]+=|style="/.test(sec), 'no inline script, style or handler in the section');
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  ok(scripts.indexOf('os-calcs-mon.js') === scripts.indexOf('os-calcs-conv.js') + 1 && scripts.indexOf('os-calcs-mon.js') < scripts.indexOf('os-draw.js') && /'os-calcs-mon\.js'/.test(store), 'os-calcs-mon.js is loaded after the conversion calcs, before the drawings, and stored by build_store.py');
  const MON = Object.keys(DS).filter((k) => /^mon_/.test(k));
  ok(same(MON, ['mon_people', 'mon_created', 'mon_meet', 'mon_moves', 'mon_closed', 'mon_open', 'mon_firstwin']), 'seven Monday datasets', MON);
  const WORD = /\b(TODAY|YESTERDAY|TOMORROW|(LAST|NEXT|THIS)_(N_)?[A-Z_]*|N_(DAYS|WEEKS|MONTHS|QUARTERS|YEARS|FISCAL_QUARTERS|FISCAL_YEARS)_AGO(:\d+)?)\b/;
  const FUNC = /\b(DAY_ONLY|CALENDAR_[A-Z]+|FISCAL_[A-Z]+|WEEK_IN_[A-Z]+|DAY_IN_[A-Z]+|HOUR_IN_DAY|convertTimezone)\s*\(/i;
  ok(MON.every((k) => !WORD.test(DS[k].source.args.q) && !FUNC.test(DS[k].source.args.q)), 'no Salesforce date word and no date function in any of them', MON.filter((k) => WORD.test(DS[k].source.args.q) || FUNC.test(DS[k].source.args.q)));
  const sel = (k) => DS[k].source.args.q.split(/\sFROM\s/)[0];
  const bare = (k) => sel(k).replace(/(UserRole|Manager)\.Name|COUNT\(Id\)|(Opportunity\.)?OwnerId/g, '');
  ok(MON.every((k) => !/\bName\b|Account/.test(bare(k))) && MON.filter((k) => k !== 'mon_people').every((k) => !/\bId\b/.test(bare(k))) && /^SELECT Id userId,/.test(sel('mon_people')), 'no opportunity or account name and no record Id is selected: owner Ids, and the sellers\' own user Ids and managers\' names', MON.map(bare));
  const blanks = (k) => [...DS[k].source.args.q.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
  ok(MON.every((k) => blanks(k).every((b) => DS[k].source.rules && /^\^20\[0-9\]\{2\}/.test(DS[k].source.rules[b].pattern))) && blanks('mon_created').join() === 'mon_since,mon_until' && blanks('mon_open').join() === 'mon_qfrom,mon_qto', 'each bound is a {{blank}} with a date pattern for its rule');
  ok(['mon_created', 'mon_meet', 'mon_moves'].every((k) => /ORDER BY/.test(DS[k].source.args.q) && /LIMIT 2000$/.test(DS[k].source.args.q)) && ['mon_people', 'mon_closed', 'mon_open', 'mon_firstwin'].every((k) => /LIMIT 2000$/.test(DS[k].source.args.q)), 'every query ends in LIMIT 2000; the three long ones are ordered for paging');

  // ---- 2. the bounds the page sends ----
  const MD = window.OS_MON_DATES;
  ok(same(MD(Date.parse('2026-12-02T10:00:00Z')), { mon_since: '2026-08-25', mon_until: '2026-11-30', mon_qfrom: '2026-10-01', mon_qto: '2026-12-31' }), 'a Wednesday: 99 days back, this Monday, this quarter', MD(Date.parse('2026-12-02T10:00:00Z')));
  ok(MD(Date.parse('2026-12-06T22:30:00Z')).mon_until === '2026-11-30' && MD(Date.parse('2026-12-06T23:30:00Z')).mon_until === '2026-12-07', 'Sunday 23:30 in Stockholm is still that week; Monday 00:30 starts the next (in UTC both are Sunday)');
  ok(same(MD(Date.parse('2026-12-31T23:30:00Z')), { mon_since: '2026-09-24', mon_until: '2026-12-28', mon_qfrom: '2027-01-01', mon_qto: '2027-03-31' }), 'New Year\'s night in Stockholm is already the new quarter', MD(Date.parse('2026-12-31T23:30:00Z')));
  ok(/Object\.assign\(want, OS_MON_DATES\(Date\.now\(\)\)\);/.test(core) && /"mon_since": str\(t - datetime\.timedelta\(days=99\)\)/.test(store), 'the shell sets them when the page opens, and build_store.py stores the same rule as defaults');

  // ---- 3. the region table ----
  const sellers = calcs.mon_sellers.fn(PEOPLE);
  const of = (id) => sellers.find((s) => s.userId === id.slice(0, 15));
  ok(TABLE.length === 7 && TABLE.every((r) => r.managers.length >= 1), 'seven regions in the table, each with its managers', TABLE.map((r) => r.region));
  ok(TABLE.every((r, i) => PEOPLE.filter((p) => r.managers.includes(p.manager)).every((p) => of(p.userId).region === r.region && of(p.userId).via === 'manager' && of(p.userId).flm === p.manager)), 'each listed manager\'s sellers are in that manager\'s region, under that manager');
  ok(of(NEWBIE).region === TABLE[0].region && of(NEWBIE).via === 'director' && of(NEWBIE).flm === MGR_NEW, 'a manager the table does not list, whose manager heads a region: that region (the director fallback)', of(NEWBIE));
  ok(of(OTHER).region === 'Other' && of(OTHER).via === 'none', 'a manager and director the table does not know: Other', of(OTHER));
  ok(of(GONE).active === false && of(GONE).region === TABLE[2].region, 'someone who has left keeps their region, marked inactive');
  ok(same(sellers.filter((s) => !s.userId).map((s) => s.region), TABLE.map((r) => r.region)), 'the table\'s regions are listed too, in its order, also one with no seller');
  ok(calcs.mon_sellers.fn([{ userId: ID(99), active: true, role: 'SMB-EMEA', manager: TABLE[1].head, director: TABLE[0].head }])[0].region === TABLE[1].region, 'the manager comes first: a manager who heads a region keeps their sellers there, whoever they report to');

  // ---- 4. Stockholm weeks ----
  const W = (o) => calcs.mon_weeks.fn(sellers, o.created || [], o.meet || [], o.moves || [], o.closed || [], o.open || []);
  const row = (rows, key) => rows.find((r) => r.key === key);
  const R1 = 'R|' + TABLE[0].region;
  let rows = W({ created: [
    { at: '2026-11-29T22:30:00.000+0000', arr: 100, userId: first }, // Sunday 29 Nov 23:30: the last full week
    { at: '2026-11-29T23:30:00.000+0000', arr: 200, userId: first }, // Monday 30 Nov 00:30: this week, not drawn
    { at: '2026-10-25T22:30:00.000+0000', arr: 1, userId: first }, // Sunday 25 Oct 23:30, the night winter time began (CET)
    { at: '2026-10-25T23:30:00.000+0000', arr: 2, userId: first }, // Monday 26 Oct 00:30 CET: Sunday still in UTC
    { at: '2026-08-30T22:00:00.000+0000', arr: 3, userId: first }, // Monday 31 Aug 00:00 in Stockholm: the first week's first second
    { at: '2026-08-30T21:59:59.000+0000', arr: 4, userId: first }, // a second before: not drawn
    { at: '2026-08-25T00:00:00.000+0000', arr: 5, userId: first }, // at the query's bound: read, but before the 13 weeks
  ] });
  let e = row(rows, 'EMEA');
  ok(same(e.weeks, ['31 Aug', '7 Sept', '14 Sept', '21 Sept', '28 Sept', '5 Oct', '12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov', '16 Nov', '23 Nov']) || same(e.weeks, ['31 Aug', '7 Sep', '14 Sep', '21 Sep', '28 Sep', '5 Oct', '12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov', '16 Nov', '23 Nov']), 'thirteen weeks, Mondays, the last full one (from 23 Nov) last', e.weeks);
  ok(same(e.created, [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1]) && same(e.createdArr, [3, 0, 0, 0, 0, 0, 0, 1, 2, 0, 0, 0, 100]), 'Sunday 23:30 counts in its week and Monday 00:30 in the next, at the autumn change too; the first second of the window counts, the one before it and this week do not', [e.created, e.createdArr]);
  ok(e.lastWeek === '23 Nov–29 Nov' && e.createdLast === 1 && e.createdChg === 1, 'the last week, its value and its change on the week before', [e.lastWeek, e.createdLast, e.createdChg]);
  NOW = Date.parse('2027-04-14T10:00:00Z'); // spring: summer time began on Sunday 28 March 2027
  rows = W({ created: [{ at: '2027-03-28T21:30:00.000+0000', arr: 1, userId: first }, { at: '2027-03-28T22:30:00.000+0000', arr: 1, userId: first }], closed: [{ day: '2027-03-28', won: true, n: 1, arr: 5, userId: first, role: 'AE-EMEA-NORDICS' }, { day: '2027-03-29', won: true, n: 2, arr: 5, userId: first, role: 'AE-EMEA-NORDICS' }] });
  e = row(rows, 'EMEA');
  ok(e.weeks[11] === '29 Mar' && e.created[10] === 1 && e.created[11] === 1 && e.won[10] === 1 && e.won[11] === 2, 'spring: Sunday 28 March 23:30 summer time (21:30 UTC) in its week, Monday 00:30 (still Sunday in UTC) in the next; a closing date counts on its own day', [e.weeks.slice(9), e.created.slice(9), e.won.slice(9)]);
  ok(e.wonQ === 0 && e.wonQArr === 0, 'quarter to date starts on 1 April: the March wins count in their weeks, not in the quarter', [e.wonQ, e.wonQArr]);
  NOW = Date.parse('2026-12-02T10:00:00Z');

  // ---- 5. empty weeks, the rows, the regions adding up ----
  rows = W({});
  e = row(rows, 'EMEA');
  ok(['created', 'createdArr', 'meetings', 'fwd', 'back', 'won', 'wonArr', 'lost', 'lostArr'].every((k) => same(e[k], Array(13).fill(0))) && e.createdLast === 0 && e.createdChg === 0, 'with nothing in Salesforce every week is a zero, never a gap');
  ok(rows.filter((r) => r.kind === 'region').map((r) => r.region).join() === TABLE.map((r) => r.region).join() && rows[0].key === 'EMEA', 'All EMEA first, then every region of the table in its order, also with nothing in it');
  const S0 = PEOPLE[0].userId, S1 = PEOPLE[1].userId, S2 = inRegion(2), SMBER = inRegion(6);
  rows = W({
    created: [{ at: '2026-11-24T09:00:00.000+0000', arr: 10, userId: S0 }, { at: '2026-11-24T09:00:00.000+0000', arr: 20, userId: S2 }, { at: '2026-11-24T09:00:00.000+0000', arr: 40, userId: OTHER }, { at: '2026-11-17T09:00:00.000+0000', arr: 7, userId: S0 }],
    meet: [
      { userId: S0, day: '2026-11-24', meetings: 4, firstAt: '2026-11-24T08:00:00.000+0000', lastAt: '2026-11-24T15:00:00.000+0000' },
      { userId: S1, day: '2026-11-22', meetings: 2, firstAt: '2026-11-22T20:00:00.000+0000', lastAt: '2026-11-23T07:00:00.000+0000' }, // a day dated in another time zone: Sunday evening and Monday morning
      { userId: GONE, day: '2026-11-24', meetings: 9, firstAt: '2026-11-24T08:00:00.000+0000', lastAt: '2026-11-24T09:00:00.000+0000' },
    ],
    moves: [{ at: '2026-11-25T10:00:00.000+0000', oldValue: '1 - Solution agreement', newValue: '3 - Validation', userId: S0 }, { at: '2026-11-25T10:00:00.000+0000', oldValue: '4 - Commercial agreement', newValue: '2 - Scope agreement', userId: S0 },
      { at: '2026-11-25T10:00:00.000+0000', oldValue: '6 - Opt-out', newValue: 'Closed Won', userId: S0 }, { at: '2026-11-25T10:00:00.000+0000', oldValue: '2 - Scope agreement', newValue: '2 - Scope agreement', userId: S0 }],
    closed: [
      { day: '2026-11-25', won: true, n: 2, arr: 100, userId: S0, role: 'AE-EMEA-NORDICS', closedRole: 'AE-EMEA-NORDICS' },
      { day: '2026-11-25', won: false, n: 3, arr: 300, userId: S0, role: 'AE-EMEA-NORDICS', closedRole: null },
      // closed by a seller who has since moved to another role: their manager at close and that manager's region
      { day: '2026-11-26', won: true, n: 1, arr: 50, userId: ID(500), role: 'DIR-SALES-EMEA', closedRole: 'AE-EMEA-FR', closedManager: TABLE[2].managers[0] },
      // a role at close outside EMEA sales: the role today decides
      { day: '2026-11-26', won: true, n: 1, arr: 5, userId: SMBER, role: 'SMB-EMEA', closedRole: 'RevOps' },
      // closed by someone who was an Engagement Manager then: not a seller's deal
      { day: '2026-11-26', won: true, n: 9, arr: 900, userId: S0, role: 'AE-EMEA-NORDICS', closedRole: 'EM-EMEA' },
      { day: '2026-12-01', won: true, n: 1, arr: 1, userId: S0, role: 'AE-EMEA-NORDICS' }, // this week: quarter to date only
    ],
    open: [{ userId: S0, stage: '0 - Qualification', n: 2, arr: 10 }, { userId: S0, stage: '5 - Vendor assessment', n: 1, arr: 30 }, { userId: S2, stage: '3 - Validation', n: 1, arr: 5 }],
  });
  e = row(rows, 'EMEA');
  const regs = rows.filter((r) => r.kind === 'region');
  const add = (k) => regs.reduce((s, r) => s + r[k][12], 0);
  ok(['created', 'createdArr', 'meetings', 'won', 'wonArr', 'lost'].every((k) => e[k][12] === add(k)) && e.sellers === regs.reduce((s, r) => s + r.sellers, 0), 'All EMEA is the regions added up, week by week, sellers too');
  const oth = row(rows, 'Other');
  ok(oth && oth.created[12] === 1 && oth.createdArr[12] === 40 && oth.sellers === 1 && e.created[12] === 2, 'Other holds what is in no region, once, and is not in All EMEA', oth && [oth.created[12], oth.sellers]);
  const r1 = row(rows, R1), act = PEOPLE.filter((p) => p.active && of(p.userId).region === TABLE[0].region).length;
  ok(r1.meetings[12] === 6 && r1.meetings[11] === 0 && r1.meetings.reduce((a, b) => a + b) === 6 && r1.split === 1, 'meetings: by Stockholm time; a day that runs over two weeks counts in the week of its last meeting, and is counted as split', [r1.meetings.slice(10), r1.split]);
  ok(r1.sellers === act && Math.abs(r1.meetPerSeller[12] - 6 / act) < 1e-9 && row(rows, 'R|' + TABLE[2].region).meetings[12] === 0, 'per seller: today\'s active sellers only, over today\'s active sellers (someone who left counts in neither)', [r1.sellers, r1.meetPerSeller[12]]);
  ok(r1.fwd[12] === 1 && r1.back[12] === 1, 'stage moves: 1 → 3 forward, 4 → 2 back; to Closed and to the same stage are not moves', [r1.fwd[12], r1.back[12]]);
  ok(r1.won[12] === 2 && r1.wonArr[12] === 100 && r1.lost[12] === 3 && r1.lostArr[12] === 300 && r1.wonQ === 3 && r1.winRate === 3 / 6 && r1.winRateArr === 101 / 401, 'won and lost by the day closed; quarter to date includes this week; win rate by count and by ARR', [r1.won[12], r1.lost[12], r1.wonQ, r1.winRate, r1.winRateArr]);
  const r3 = row(rows, 'R|' + TABLE[2].region), f3 = row(rows, 'F|' + TABLE[2].region + '|' + TABLE[2].managers[0]);
  ok(r3.won[12] === 1 && r3.wonArr[12] === 50 && f3 && f3.won[12] === 1, 'a deal whose seller has since moved role counts for their manager at close, in that manager\'s region', [r3.won[12], f3 && f3.won[12]]);
  ok(row(rows, 'R|SMB').won[12] === 1 && e.won[12] === 4 && Math.abs(r1.wonPerSeller - 101 / act) < 1e-9, 'a role at close outside EMEA sales: the role today decides; one closed as an Engagement Manager is not a seller\'s; won ARR per seller is the quarter\'s won ARR over active sellers', [row(rows, 'R|SMB').won[12], e.won[12]]);
  ok(same(r1.open, [10, 0, 0, 0, 0, 30, 0]) && same(r1.openN, [2, 0, 0, 0, 0, 1, 0]) && r1.openArr === 40 && e.openArr === 45, 'open closing this quarter, by stage number', r1.open);
  const flm1 = rows.filter((r) => r.kind === 'flm' && r.region === TABLE[0].region);
  ok(flm1.length === TABLE[0].managers.length + 1 && flm1.some((f) => f.flm === MGR_NEW) && flm1.reduce((s, f) => s + f.sellers, 0) === r1.sellers, 'a region\'s first-line managers add up to the region; the director fallback\'s manager is one of them', flm1.map((f) => [f.flm, f.sellers]));

  // ---- 6. the change on the week before: arrow and colour ----
  const chg = OS.monr.chg;
  ok(same(chg(3, false, OS.num), { dir: 'up', good: true, text: '+3' }) && same(chg(-3, false, OS.num), { dir: 'down', good: false, text: '−3' }), 'up is good (green), down bad (red)');
  ok(same(chg(3, true, OS.num), { dir: 'up', good: false, text: '+3' }) && same(chg(-2, true, OS.num), { dir: 'down', good: true, text: '−2' }), 'for moves back and lost, up is bad (red) and down good (green)');
  ok(same(chg(0, false, OS.num), { dir: 'flat', good: null, text: 'no change' }) && chg(0.04, false, (v) => (+v).toFixed(1)).dir === 'flat' && same(chg(null, false, OS.num), { dir: 'none', good: null, text: '' }), 'no change (also one too small to show) is neither; no figure, no arrow');
  ok(chg(-120000, false, OS.usd).text === '−$120K', 'money keeps its sign and unit');
  ok(OS.monr.MONR.find((x) => x[0] === 'Stage progression')[1].find((c) => c.f === 'back').upBad && OS.monr.MONR.find((x) => x[0] === 'W/L')[1].filter((c) => c.upBad).map((c) => c.f).join() === 'lost,lostArr' && OS.monr.MONR.filter((x) => x[1].some((c) => c.upBad)).length === 2, 'up is bad for moves back, lost and lost ARR only');
  ok(/\.monr-chg\.good \{ color: var\(--color-ok\); \}/.test(css) && /\.monr-chg\.bad \{ color: var\(--color-bad\); \}/.test(css) && /\.monr-spark rect\.is-last \{ fill: var\(--acc/.test(css), 'green and red are the page\'s own tokens; the latest bar is the accent');

  // ---- 7. the states ----
  const draw = () => { const parent = new Node('div'), before = new Node('p'); before.textContent = 'untouched'; const el = new Node('div'); el.dataset.draw = 'mon-regions'; parent.append(before, el); WROTE.length = 0; QSA = 0; draws['mon-regions'](el); return { el, parent, before }; };
  const SFD = ['mon_people', 'mon_created', 'mon_meet', 'mon_moves', 'mon_closed', 'mon_open', 'mon_firstwin'];
  ok(draw().el.children.length === 0 && same(note(), ['loading']), 'loading: nothing drawn, "Loading the weeks from Salesforce."');
  DATA.mon_weeks = { status: 'error', data: null }; SFD.forEach((k) => { DATA[k] = { status: 'ok', data: [] }; }); DATA.mon_meet = { status: 'error', data: [] };
  ok(draw().el.children.length === 0 && same(note(), ['error']), 'a query failed: nothing drawn, "Couldn\'t load from Salesforce."');
  DATA.mon_meet = { status: 'connect', data: [] };
  ok(draw().el.children.length === 0 && same(note(), ['connect']), 'Salesforce not connected: "Connect Salesforce …"');
  DATA.mon_weeks = { status: 'ok', data: W({}).map((r) => ({ ...r, sellers: 0 })) }; DATA.mon_meet = { status: 'ok', data: [] };
  ok(draw().el.children.length === 0 && same(note(), ['empty']), 'no sellers at all: "No sellers found in Salesforce."');
  DATA.mon_weeks = { status: 'ok', data: rows }; DATA.mon_street = { status: 'connect', data: null };
  const d1 = draw();
  ok(d1.el.children.length > 0 && same(note(), []), 'the weeks arrive: no sentence shows');

  // ---- 8. what is drawn: All EMEA open, the overview, each region folded ----
  const kids = (d) => d.el.children;
  const folds = (d) => kids(d).filter((c) => c.tagName === 'DETAILS' && c.className === 'monr-fold');
  const openFold = (f) => { f.open = true; fire(f, 'toggle'); return f; };
  ok(kids(d1)[1].tagName === 'SECTION' && kids(d1)[1].dataset.key === 'EMEA' && kids(d1)[2].className === 'monr-cmp' && same(folds(d1).map((f) => f.dataset.key), TABLE.map((r) => 'R|' + r.region)) && kids(d1).filter((c) => c.tagName === 'SECTION').length === 1,
    'All EMEA first, as a block; under it the overview; then one folded block per region, in the table\'s order', kids(d1).map((c) => c.tagName + '.' + c.className));
  ok(folds(d1).every((f) => f.open === false && cls(f, 'monr-fold-body')[0].children.length === 0 && tags(f, 'H2')[0].textContent === TABLE.find((r) => 'R|' + r.region === f.dataset.key).region), 'every region stands closed, its name in the summary, its rows not drawn until opened');
  const blocks = [kids(d1)[1]].concat(folds(d1).map(openFold).map((f) => cls(f, 'monr-fold-body')[0]));
  const rowNames = (b) => cls(b, 'monr-k').filter((k) => k.textContent).map((k) => k.textContent);
  ok(blocks.length === 8 && blocks.every((b) => same(rowNames(b).slice(0, 5), ['PG', 'Productivity', 'Stage progression', 'W/L', 'Street capacity'])), 'opened, every region has the same five rows as All EMEA, in the meeting\'s order', rowNames(blocks[0]));
  const svgs = tags(blocks[0], 'SVG').filter((s) => s.attrs.class === 'monr-spark');
  ok(svgs.length === 9 && svgs.every((s) => tags(s, 'RECT').length === 13 && tags(s, 'RECT').every((r) => r.attrs.width === '8') && tags(s, 'LINE').length === 1), 'nine weekly charts a block, each 13 bars of one width on one baseline', svgs.length);
  ok(svgs.every((s) => tags(s, 'RECT').filter((r) => r.attrs.class === 'is-last').length === 1 && tags(s, 'RECT')[12].attrs.class === 'is-last'), 'the latest week, and only it, is marked for the accent');
  const created = svgs[0];
  ok(created.attrs.role === 'img' && /^Opps created per week, 31 Aug to 23 Nov: 31 Aug 0, .*16 Nov 1, 23 Nov 2\. Latest 2, \+1 on the week before\.$/.test(created.attrs['aria-label']), 'each chart says its weekly numbers in words (aria-label)', created.attrs['aria-label']);
  ok(tags(created, 'TITLE').length === 13 && tags(created, 'TITLE')[12].textContent === 'Week of 23 Nov: 2', 'each bar has a title with its week and value');
  const eRow = row(rows, 'EMEA');
  ok(['created', 'createdArr', 'meetPerSeller', 'fwd', 'back', 'won', 'wonArr', 'lost', 'lostArr'].every((f, j) => tags(svgs[j], 'RECT').every((r, i) => (+r.attrs.height === 0) === !(+eRow[f][i] > 0) && +r.attrs.height <= 36)), 'an empty week is a bar of no height, a week with something is seen, none taller than the chart');
  const cellOf = (b, label) => cls(b, 'monr-cell').find((c) => c.children[0].textContent === label);
  const back = cellOf(blocks[1], 'Moves back'), fwd = cellOf(blocks[1], 'Moves forward'), lost = cellOf(blocks[1], 'Lost');
  const chgEl = (c) => cls(c, 'monr-chg')[0];
  ok(chgEl(back).className === 'monr-chg up bad' && /▲/.test(chgEl(back).textContent) && /\+1$/.test(chgEl(back).textContent) && cls(back, 'monr-arr')[0].attrs['aria-hidden'] === 'true', 'one more move back than the week before: ▲ +1, red', chgEl(back).className);
  ok(chgEl(fwd).className === 'monr-chg up good' && chgEl(lost).className === 'monr-chg up bad', 'forward up: green; lost up: red', [chgEl(fwd).className, chgEl(lost).className]);
  const val = cls(cellOf(blocks[0], 'Opps created'), 'monr-val')[0];
  ok(val.textContent === '2' && val.dataset.source === 'mon_weeks' && val.dataset.field === 'createdLast' && val.dataset.where === 'key=EMEA', 'the latest value stands beside its chart, marked to its calc field');
  ok(cls(blocks[1], 'monr-val').some((v) => v.dataset.where === 'key=' + encodeURIComponent(R1)), 'a region\'s marks name its row (the key percent-encoded)');
  const wr = cellOf(blocks[1], 'Win rate, QTD');
  ok(same(cls(wr, 'monr-val').map((v) => [v.textContent, v.dataset.field]), [['50%', 'winRate'], ['25%', 'winRateArr']]) && /by count.*by ARR/.test(wr.textContent) && /3 won, 3 lost · \$101 won, \$300 lost/.test(wr.textContent), 'win rate quarter to date, by count and by ARR, with what each counts', wr.textContent);
  const stack = tags(cellOf(blocks[1], 'Open this quarter, by stage'), 'SVG')[0];
  ok(stack.attrs.class === 'monr-stack' && same(tags(stack, 'RECT').map((r) => r.attrs.class), ['s0', 's5']) && /stage 0 \$10, stage 5 \$30/.test(stack.attrs['aria-label']), 'open this quarter: one stacked bar, a part per stage with something open, said in words', stack.attrs['aria-label']);
  ok(cls(d1.el, 'monr-other').length === 1 && /^Not in a region .*1 active seller; in 13 weeks 1 opps created, 0 won, 0 lost\.$/.test(cls(d1.el, 'monr-other')[0].textContent), 'Other: its total once, small, at the end', cls(d1.el, 'monr-other')[0] && cls(d1.el, 'monr-other')[0].textContent);
  ok(/^New Business, sellers only\. Weeks run Monday to Sunday, Stockholm time: 31 Aug to the week of 23 Nov \(23 Nov–29 Nov, in colour\)/.test(kids(d1)[0].textContent), 'the line on top says what the weeks are', kids(d1)[0].textContent);

  // ---- 8b. the overview table ----
  const tbl = tags(kids(d1)[2], 'TABLE')[0], trs = tags(tags(tbl, 'TBODY')[0], 'TR');
  const heads = tags(tags(tbl, 'THEAD')[0], 'TH').map((h) => h.textContent);
  ok(same(heads, ['Region', 'Opps created', 'ARR created', 'Meetings per seller', 'Moves forward', 'Moves back', 'Won ARR', 'Lost ARR', 'Win rate QTD']), 'the overview\'s columns', heads);
  ok(trs.length === 8 && same(trs.slice(0, 7).map((t) => t.children[0].textContent), TABLE.map((r) => r.region)) && /^Otheroutside EMEA$/.test(trs[7].children[0].textContent) && trs[7].className === 'monr-out', 'a row per region in the table\'s order, then Other, marked as outside EMEA', trs.map((t) => t.children[0].textContent));
  ok(trs.every((t) => t.children[0].tagName === 'TH' && t.children[0].className === 'monr-rh' && t.children.length === 9) && /\.monr-tbl \.monr-rh \{ position: sticky; left: 0;/.test(css) && /\.monr-cmp \{[^}]*overflow-x: auto/.test(css) && /\.monr-tbl \{[^}]*min-width: 44rem/.test(css), 'on a phone it scrolls sideways in its own box, the region column sticking');
  const c1 = trs[0].children[1];
  ok(tags(c1, 'SVG')[0].attrs.class === 'monr-spark monr-mini' && tags(tags(c1, 'SVG')[0], 'RECT').length === 13 && /^EMEA North|^/.test(tags(c1, 'SVG')[0].attrs['aria-label']) && tags(c1, 'SVG')[0].attrs['aria-label'].startsWith(TABLE[0].region + ', Opps created per week,') && cls(c1, 'monr-val')[0].textContent === '1' && cls(c1, 'monr-val')[0].dataset.where === 'key=' + encodeURIComponent(R1),
    'each cell: a tiny 13-week chart that says its region and numbers, the latest week marked to its field', tags(c1, 'SVG')[0].attrs['aria-label']);
  ok(cls(trs[0].children[5], 'monr-chg')[0].className === 'monr-chg up bad' && cls(trs[0].children[4], 'monr-chg')[0].className === 'monr-chg up good' && /50%/.test(trs[0].children[8].textContent) && /3 \/ 6/.test(trs[0].children[8].textContent), 'the same arrows and colours as the blocks; win rate with won of closed', trs[0].children[8].textContent);
  const fd = folds(d1)[3]; fd.open = false; fire(fd, 'toggle');
  fire(tags(trs[3].children[0], 'BUTTON')[0], 'click');
  ok(fd.open === true, 'a region\'s name in the overview opens its block');

  // ---- 9. street capacity ----
  const street = (b) => cls(b, 'monr-row').find((r) => r.children[0].textContent === 'Street capacity');
  ok(/Active sellers now/.test(street(blocks[0]).textContent) && /Started, last 180 days—No start dates: HiBob could not be read here\./.test(street(blocks[0]).textContent) && /no weekly history yet/.test(street(blocks[0]).textContent) && tags(street(blocks[0]), 'SVG').length === 0, 'without HiBob: sellers counted, start dates said to be missing, no chart', street(blocks[0]).textContent);
  const PC = [{ sfUserId: S0, startDate: '2026-10-01' }, { sfUserId: S1, startDate: '2025-01-10' }, { sfUserId: S2, startDate: '2026-12-20' }];
  const st = calcs.mon_street.fn(sellers, [{ userId: S0, firstWin: '2026-11-20' }, { userId: S1, firstWin: '2025-03-01' }], PC);
  const s1 = st.find((r) => r.key === R1), sE = st.find((r) => r.key === 'EMEA');
  ok(s1.sellers === act && s1.started === 1 && s1.startedWon === 1 && s1.noStart === act - 2 && sE.started === 1, 'started in the last 180 days (by the HiBob start date), and of those with a first win; a start date still to come is not a start', [s1, sE.started]);
  ok(calcs.mon_street.fn(sellers, [{ userId: S0, firstWin: '2026-09-01' }], PC).find((r) => r.key === R1).startedWon === 0, 'a win before the start date is not their first win here');
  DATA.mon_street = { status: 'ok', data: st };
  const d2 = draw(), f2 = openFold(folds(d2)[0]);
  ok(/Started, last 180 days1/.test(street(f2).textContent) && /1 of them with a first win/.test(street(f2).textContent) && cls(street(f2), 'monr-val').some((v) => v.dataset.source === 'mon_street' && v.dataset.field === 'started'), 'with HiBob: how many started and how many of them have won, marked to mon_street', street(f2).textContent);
  ok(folds(draw())[0].open === true, 'a region William opened stays open when the tab is drawn again');

  // ---- 10. the first-line managers ----
  let det = cls(f2, 'monr-flms')[0], body = cls(det, 'monr-flm-body')[0];
  ok(det.open === false && body.children.length === 0 && /^First-line managers \(\d+\)$/.test(tags(det, 'SUMMARY')[0].textContent), 'a region\'s first-line managers stand folded, not drawn until opened');
  WROTE.length = 0; det.open = true; fire(det, 'toggle');
  const flms = body.children;
  ok(flms.length === TABLE[0].managers.length + 1 && flms.every((f) => same(rowNames(f).slice(0, 5), ['PG', 'Productivity', 'Stage progression', 'W/L', 'Street capacity'])) && flms.every((f) => tags(f, 'DETAILS').length === 0), 'opened: one block per first-line manager, with the same rows (and nothing folded under them)', flms.length);
  const inside = (root, nd) => { let hit = false; walk(root, (x) => { if (x === nd) hit = true; }); return hit; };
  ok(WROTE.every((nd) => inside(d2.el, nd)), 'opening writes only inside the drawing');
  det = cls(folds(draw())[0], 'monr-flms')[0];
  ok(det.open === true && cls(det, 'monr-flm-body')[0].children.length === flms.length, 'first-line managers William opened stay open, and drawn, when the tab is drawn again');
  det.open = false; fire(det, 'toggle'); ok(cls(folds(draw())[0], 'monr-flms')[0].open === false, '... and closed when he closed them');
  for (const f of folds(draw())) { if (f.open) { f.open = false; fire(f, 'toggle'); } }
  ok(folds(draw()).every((f) => !f.open), 'and every region closed again when he closed them');

  // ---- 11. it writes only inside its own element, and never sets HTML ----
  const d4 = draw();
  openFold(folds(d4)[1]);
  fire(tags(kids(d4)[2], 'BUTTON')[2], 'click');
  ok(WROTE.length > 0 && WROTE.every((nd) => inside(d4.el, nd)) && d4.before.textContent === 'untouched' && d4.parent.children.length === 2, 'the drawing, its folds and the overview\'s links write into its own element and nothing else: the element beside it is untouched', WROTE.filter((nd) => !inside(d4.el, nd)).map((x) => x.tagName));
  ok(QSA === 0, 'it looks nothing up in the document');
  ok(HTML_SET.length === 0, 'no drawing set innerHTML or outerHTML, or called insertAdjacentHTML', HTML_SET);
  const code = monJs + drawJs.slice(drawJs.indexOf('// ===================== REGION WEEKS'), drawJs.indexOf('// ===================== MONDAY (the weekly review'));
  ok(code.length > 8000 && !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser|\.href\b/.test(code), 'the Monday region code names no innerHTML, no HTML parser and no link');
  const allEls = find(d4.el, () => true);
  ok(allEls.every((x) => ['DIV', 'SECTION', 'HEADER', 'H2', 'H3', 'P', 'SPAN', 'B', 'DETAILS', 'SUMMARY', 'SVG', 'RECT', 'LINE', 'TITLE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'BUTTON', '#TEXT'].includes(x.tagName)), 'only its own plain elements', [...new Set(allEls.map((x) => x.tagName))]);

  // ---- 12. the paged loader ----
  const mk = (k, v) => ({ attributes: { type: 'AggregateResult' }, [k]: v });
  const Q = DS.mon_created.source.args.q.replace('{{mon_since}}', '2026-08-25').replace('{{mon_until}}', '2026-11-30');
  const asked = [];
  const pageA = Array.from({ length: 2000 }, (_, i) => mk('at', i < 1997 ? '2026-09-01T10:00:' + String(i % 60).padStart(2, '0') + '.000+0000' : '2026-10-01T10:00:00.000+0000'));
  const pageB = [mk('at', '2026-10-01T10:00:00.000+0000'), mk('at', '2026-10-01T10:00:00.000+0000'), mk('at', '2026-10-01T10:00:00.000+0000'), mk('at', '2026-10-01T10:00:00.000+0000'), mk('at', '2026-11-01T10:00:00.000+0000')];
  let got = await loaders.mon_created.fn({ answer: [{ type: 'text', text: JSON.stringify({ done: true, records: pageA }) }], args: { q: Q }, call: async (tool, a) => { asked.push([tool, a.q]); return JSON.stringify({ done: true, records: pageB }); } });
  ok(got.rows.length === 1997 + 5 && !got.cut && asked.length === 1 && asked[0][0] === 'soqlQuery' && asked[0][1] === Q.replace('WHERE ', 'WHERE CreatedDate >= 2026-10-01T10:00:00Z AND '), 'a full call: the rows of its last time are put aside and the same query is asked again from that time on, so each row is read once', [got.rows.length, asked[0] && asked[0][1].slice(0, 160)]);
  ok(got.rows.every((r) => !('attributes' in r)), 'rows lose their attributes');
  const QM = DS.mon_meet.source.args.q; asked.length = 0;
  got = await loaders.mon_meet.fn({ answer: { done: true, records: Array.from({ length: 2000 }, (_, i) => mk('day', i < 1990 ? '2026-09-0' + (1 + (i % 9)) : '2026-11-06')) }, args: { q: QM }, call: async (t, a) => { asked.push(a.q); return { done: true, records: [mk('day', '2026-11-06')] }; } });
  ok(got.rows.length === 1991 && /WHERE ActivityDate >= 2026-11-06 AND /.test(asked[0]), 'by day for meetings: the last day asked again whole', [got.rows.length, asked[0] && asked[0].slice(0, 60)]);
  got = await loaders.mon_meet.fn({ answer: { done: true, records: Array.from({ length: 2000 }, () => mk('day', '2026-11-06')) }, args: { q: QM }, call: async () => { throw new Error('not asked'); } });
  ok(got.truncated === true && got.rows.length === 2000, 'a day that alone fills a call is marked truncated, not asked forever');
  let calls = 0;
  got = await loaders.mon_created.fn({ answer: { done: true, records: Array.from({ length: 2000 }, (_, i) => mk('at', '2026-09-01T10:00:' + String(Math.floor(i / 40)).padStart(2, '0') + '.000+0000')) }, args: { q: Q },
    call: async () => { calls++; return { done: true, records: Array.from({ length: 2000 }, (_, i) => mk('at', '2026-09-' + String(2 + calls).padStart(2, '0') + 'T10:00:' + String(Math.floor(i / 40)).padStart(2, '0') + '.000+0000')) }; } });
  ok(calls === 11 && got.truncated === true, 'at most twelve calls a load; one that stops short is marked truncated', [calls, got.truncated]);
  got = await loaders.mon_moves.fn({ answer: { done: true, records: [{ attributes: {}, CreatedDate: '2026-11-25T10:00:00.000+0000', OldValue: '1 - Solution agreement', NewValue: 3, Opportunity: { attributes: { type: 'Opportunity' }, OwnerId: ID(1) } }] }, args: { q: DS.mon_moves.source.args.q }, call: null });
  ok(same(got.rows, [{ at: '2026-11-25T10:00:00.000+0000', oldValue: '1 - Solution agreement', newValue: '3', userId: ID(1) }]), 'a stage change becomes when, before, after and the owner\'s Id (taken out of its opportunity, whose own Id is dropped)', got.rows);
  let threw = null; try { await loaders.mon_created.fn({ answer: [{ errorCode: 'MALFORMED_QUERY', message: 'bad' }], args: { q: Q } }); } catch (x) { threw = x.message; }
  ok(threw === 'bad', 'Salesforce\'s error fails the load in its own words');

  // ---- 13. a load that fails part way fails; one that stops short says so ----
  // six calls of stage changes, the third further call failing: the whole load fails (it used to keep the oldest weeks
  // and draw the latest as quiet)
  const QV = DS.mon_moves.source.args.q;
  const hist = (day, n) => Array.from({ length: n }, (_, i) => ({ attributes: { type: 'OpportunityFieldHistory', url: '/x/017' }, CreatedDate: '2026-' + day + 'T10:' + String(Math.floor(i / 60) % 60).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0') + '.000+0000', OldValue: '1 - a', NewValue: '2 - b', Opportunity: { attributes: { url: '/x/006' }, OwnerId: S0 } }));
  const days = ['09-01', '09-10', '09-20', '10-01', '10-10', '11-20'];
  let k = 0, failAt = 3; threw = null; got = null;
  try { got = await loaders.mon_moves.fn({ answer: { done: true, records: hist(days[0], 2000) }, args: { q: QV }, call: async () => { k++; if (k === failAt) throw new Error('timeout'); return { done: true, records: hist(days[k], k < 5 ? 2000 : 30) }; } }); } catch (x) { threw = x.message; }
  ok(got === null && /^Salesforce stopped answering part way \(call 4\): timeout\. Reload to try again\.$/.test(threw || ''), 'a further call that fails fails the whole load, saying so (no oldest-weeks-only result)', [threw, got && got.rows.length]);
  k = 0; failAt = 0;
  got = await loaders.mon_moves.fn({ answer: { done: true, records: hist(days[0], 2000) }, args: { q: QV }, call: async () => { k++; return { done: true, records: hist(days[k], k < 5 ? 2000 : 30) }; } });
  ok(got.rows.length === 5 * 1999 + 30 && got.truncated === false && got.rows.every((r) => Object.keys(r).join() === 'at,oldValue,newValue,userId'), 'when every call answers: all rows, not truncated, and nothing of the record addresses kept', [got.rows.length, got.truncated]);
  { // a further call that never answers: given up after 90 seconds (the clock is made fast here)
    const realST = global.setTimeout; global.setTimeout = (f, ms, ...x) => realST(f, ms >= 60000 ? 1 : ms, ...x);
    threw = null; try { threw = await Promise.race([loaders.mon_moves.fn({ answer: { done: true, records: hist(days[0], 2000) }, args: { q: QV }, call: () => new Promise(() => {}) }), new Promise((r) => realST(() => r('still waiting after 2 seconds'), 2000))]); } catch (x) { threw = x.message; }
    global.setTimeout = realST;
    ok(/no answer within 90 seconds/.test(threw || ''), 'a further call that never answers fails the load after 90 seconds', threw);
  }
  const QC = DS.mon_closed.source.args.q;
  const closedRows = (n) => ({ done: true, records: Array.from({ length: n }, () => ({ attributes: { type: 'AggregateResult' }, day: '2026-11-25', won: true, n: 1, arr: 1, userId: S0 })) });
  ok(loaders.mon_closed.fn({ answer: closedRows(2000), args: { q: QC } }).truncated === true && loaders.mon_closed.fn({ answer: closedRows(1075), args: { q: QC } }).truncated === false && ['mon_people', 'mon_open', 'mon_firstwin'].every((id) => loaders[id].fn({ answer: closedRows(2000), args: { q: DS[id].source.args.q } }).truncated === true),
    'a one-call source whose answer fills its LIMIT is marked truncated (the type then says so on the data)');
  DATA.mon_moves = { status: 'ok', data: [], truncated: true };
  let d5 = draw();
  const rowOf = (b, k) => cls(b, 'monr-row').find((r) => r.children[0].textContent === k);
  ok(same(note(), ['cut']) && /^Incomplete data: reload\./.test(kids(d5).find((c) => c.className === 'os-warn monr-cut').textContent), 'a source that came back short: "Incomplete data: reload" above the regions and above the overview');
  ok(cls(rowOf(kids(d5)[1], 'Stage progression'), 'monr-cut').length === 1 && ['PG', 'Productivity', 'W/L', 'Street capacity'].every((k) => cls(rowOf(kids(d5)[1], k), 'monr-cut').length === 0) && cls(rowOf(cls(openFold(folds(d5)[0]), 'monr-fold-body')[0], 'Stage progression'), 'monr-cut')[0].textContent === 'Incomplete data: reload.', 'and on the rows it feeds (stage changes: Stage progression), in every block');
  DATA.mon_moves = { status: 'ok', data: [] }; DATA.mon_people = { status: 'ok', data: [], truncated: true };
  d5 = draw();
  ok(['PG', 'Productivity', 'Stage progression', 'W/L', 'Street capacity'].every((k) => cls(rowOf(kids(d5)[1], k), 'monr-cut').length === 1), 'the sellers came back short: every row says so');
  DATA.mon_people = { status: 'ok', data: [] };
  ok(same(note(), []) && cls(draw().el, 'monr-cut').length === 0, 'all whole again: nothing said');

  // ---- 14. the weeks end where the queries ended ----
  const mondayRows = () => W({ created: [{ at: '2026-11-29T21:00:00.000+0000', arr: 1, userId: S0 }, { at: '2026-12-01T09:00:00.000+0000', arr: 1, userId: S0 }] });
  NOW = Date.parse('2026-12-07T09:00:00Z'); // Monday 7 Dec; the page was opened on Sunday 6 Dec (mon_until = 30 Nov)
  PARAMS = { ...PARAMS, mon_since: '2026-08-24', mon_until: '2026-11-30', mon_qfrom: '2026-10-01', mon_qto: '2026-12-31' };
  e = row(mondayRows(), 'EMEA');
  ok(e.to === '23 Nov' && e.until === '2026-11-30' && e.created[12] === 1 && e.createdChg === 1, 'worked out again on the Monday: still the weeks it has data for, the latest 23–29 Nov (not an empty new week)', [e.to, e.created.slice(11)]);
  ok(same(note(), ['stale']), 'and the tab says a new week has begun: "Reload for this week."', note());
  PARAMS = { ...PARAMS, mon_until: '2026-12-07' };
  e = row(mondayRows(), 'EMEA');
  ok(e.to === '30 Nov' && e.created[12] === 1 && e.created[11] === 1 && same(note(), []), 'reloaded (sent with the new Monday): the new week, and nothing said', [e.to, e.created.slice(11)]);
  NOW = Date.parse('2026-12-06T22:30:00Z'); PARAMS = { ...PARAMS, mon_until: '2026-11-30' };
  ok(same(note(), []), 'on Sunday 23:30 in Stockholm the week has not turned yet');
  delete PARAMS.mon_until; delete PARAMS.mon_qfrom; NOW = Date.parse('2026-12-02T10:00:00Z');

  // ---- 15. made-up rows for what a wrong line would get wrong ----
  PARAMS = { ...PARAMS, mon_until: '2026-11-30', mon_qfrom: '2026-10-01' };
  const one = (o) => W(o);
  // the quarter's first day, a close today, a close tomorrow; open at stage 6
  rows = one({ closed: [{ day: '2026-10-01', won: true, n: 1, arr: 10, userId: S0, role: 'AE-EMEA-NORDICS' }, { day: '2026-12-02', won: true, n: 2, arr: 20, userId: S0, role: 'AE-EMEA-NORDICS' }, { day: '2026-12-03', won: true, n: 4, arr: 40, userId: S0, role: 'AE-EMEA-NORDICS' }, { day: '2026-09-30', won: true, n: 8, arr: 80, userId: S0, role: 'AE-EMEA-NORDICS' }],
    open: [{ userId: S0, stage: '6 - Opt-out', n: 1, arr: 7 }] });
  ok(row(rows, R1).wonQ === 3 && row(rows, R1).wonQArr === 30, 'quarter to date: its first day counts, today counts, tomorrow and the day before the quarter do not', [row(rows, R1).wonQ, row(rows, R1).wonQArr]);
  ok(row(rows, R1).won[4] === 9 && row(rows, R1).won.reduce((a, b) => a + b) === 9, 'in the weeks: the 30 Sep and 1 Oct wins (one week, from 28 Sep), nothing of this week or later', row(rows, R1).won);
  ok(row(rows, R1).open[6] === 7 && row(rows, R1).openN[6] === 1 && row(rows, R1).openArr === 7, 'open at stage 6 counts');
  // meetings: a seller-day within one week is not split; someone who left counts nowhere
  const S3a = inRegion(2);
  rows = one({ meet: [{ userId: S0, day: '2026-11-24', meetings: 3, firstAt: '2026-11-24T08:00:00.000+0000', lastAt: '2026-11-24T10:00:00.000+0000' }, { userId: S3a, day: '2026-11-25', meetings: 2, firstAt: '2026-11-25T08:00:00.000+0000', lastAt: '2026-11-25T09:00:00.000+0000' }, { userId: GONE, day: '2026-11-25', meetings: 5, firstAt: '2026-11-25T08:00:00.000+0000', lastAt: '2026-11-25T09:00:00.000+0000' }] });
  const r3m = row(rows, 'R|' + TABLE[2].region), act3 = PEOPLE.filter((p) => p.active && TABLE[2].managers.includes(p.manager)).length;
  ok(row(rows, R1).split === 0 && r3m.split === 0 && row(rows, 'EMEA').split === 0, 'a seller-day inside one week is not counted as split');
  ok(r3m.sellers === act3 && PEOPLE.some((p) => p.userId === GONE && TABLE[2].managers.includes(p.manager)) && r3m.meetings[12] === 2 && Math.abs(r3m.meetPerSeller[12] - 2 / act3) < 1e-9, 'someone who left is not an active seller, in the count or the divisor, and their meetings are not counted', [r3m.sellers, act3, r3m.meetPerSeller[12]]);
  // a region with no seller: meetings per seller is a dash, not 0
  const noMea = calcs.mon_sellers.fn(PEOPLE.filter((p) => !TABLE[5].managers.includes(p.manager)));
  const rMea = calcs.mon_weeks.fn(noMea, [], [], [], [], []).find((r) => r.key === 'R|' + TABLE[5].region);
  ok(rMea.sellers === 0 && rMea.meetPerSeller.every((v) => v === null) && rMea.meetPerSellerLast === null && rMea.wonPerSeller === null, 'a region with no active seller: meetings per seller and won ARR per seller are no figure, not 0', rMea.meetPerSeller.slice(11));
  ok(OS.monr.MONR[1][1][0].fmt(rMea.meetPerSellerLast) === '—', '... drawn as a dash');
  // no ARR on a row: 0, never NaN
  rows = one({ created: [{ at: '2026-11-24T09:00:00.000+0000', arr: null, userId: S0 }, { at: '2026-11-24T09:00:00.000+0000', userId: S0 }, { at: '2026-11-24T09:00:00.000+0000', arr: 5, userId: S0 }], closed: [{ day: '2026-11-25', won: true, n: 1, arr: null, userId: S0, role: 'AE-EMEA-NORDICS' }], open: [{ userId: S0, stage: '1 - x', n: 1, arr: null }] });
  ok(row(rows, R1).createdArr[12] === 5 && row(rows, R1).created[12] === 3 && row(rows, R1).wonArr[12] === 0 && row(rows, R1).openArr === 0 && !JSON.stringify(rows).includes('NaN') && rows.every((r) => r.createdArr.every(Number.isFinite)), 'a row with no ARR adds 0: no NaN anywhere');
  // stage moves of an owner the region table does not know: Other, not dropped
  rows = one({ moves: [{ at: '2026-11-25T10:00:00.000+0000', oldValue: '1 - a', newValue: '2 - b', userId: ID(777) }, { at: '2026-11-25T10:00:00.000+0000', oldValue: '3 - a', newValue: '2 - b', userId: ID(778) }], created: [{ at: '2026-11-24T09:00:00.000+0000', arr: 1, userId: ID(779) }] });
  ok(row(rows, 'Other').fwd[12] === 1 && row(rows, 'Other').back[12] === 1 && row(rows, 'Other').created[12] === 1 && row(rows, 'EMEA').fwd[12] === 0, 'a stage move or created opp of an owner not in the sellers\' list counts in Other, not dropped and not in All EMEA');
  // the manager-to-region map ignores sellers in Other: a moved deal of a manager with a seller in Other and one in a region
  const SHARED = 'A Manager In Two Places';
  const mixed = calcs.mon_sellers.fn([{ userId: ID(801), active: true, role: 'AE-EMEA-CEE', manager: SHARED, director: DIR_NONE }, { userId: ID(802), active: true, role: 'AE-EMEA-CEE', manager: SHARED, director: TABLE[0].head }].concat(PEOPLE));
  const mrows = calcs.mon_weeks.fn(mixed, [], [], [], [{ day: '2026-11-25', won: true, n: 1, arr: 9, userId: ID(900), role: 'DIR-SALES-EMEA', closedRole: 'AE-EMEA-CEE', closedManager: SHARED }], []);
  ok(mrows.find((r) => r.key === R1).won[12] === 1 && mrows.find((r) => r.key === 'Other').won[12] === 0, 'a moved deal goes to its manager\'s region, learnt from sellers in a region only (not from one in Other)');
  // street capacity: today in Stockholm, 180 days counted whole, the earliest HiBob start, active sellers only
  NOW = Date.parse('2026-12-02T23:30:00Z'); // already 3 Dec in Stockholm
  const S4 = PEOPLE[2].userId, S5 = PEOPLE[3].userId;
  const started = (pc) => calcs.mon_street.fn(sellers, [], pc).find((r) => r.key === R1).started;
  ok(started([{ sfUserId: S0, startDate: '2026-12-03' }]) === 1, 'started: someone who starts today in Stockholm counts (it is still yesterday in UTC)');
  ok(started([{ sfUserId: S1, startDate: '2026-06-06' }]) === 1 && started([{ sfUserId: S5, startDate: '2026-06-05' }]) === 0, 'exactly 180 days ago counts, 181 does not');
  ok(started([{ sfUserId: S4, startDate: '2026-11-01' }, { sfUserId: S4, startDate: '2019-01-01' }]) === 0 && started([{ sfUserId: S4, startDate: '2019-01-01' }, { sfUserId: S4, startDate: '2026-11-01' }]) === 0, 'two HiBob start dates for one seller: the earliest is theirs, whichever comes first');
  const s3 = calcs.mon_street.fn(sellers, [], [{ sfUserId: GONE, startDate: '2026-11-01' }]).find((r) => r.key === 'R|' + TABLE[2].region);
  ok(s3.started === 0 && s3.sellers === act3, 'someone who left counts neither as a seller nor as started');
  NOW = Date.parse('2026-12-02T10:00:00Z'); delete PARAMS.mon_until; delete PARAMS.mon_qfrom;

  // ---- 16. a load that never answers does not sit on "Loading" for ever ----
  DATA.mon_weeks = { status: 'loading', data: null };
  ok(same(note(), ['loading']), 'loading');
  NOW += 179000; ok(same(note(), ['loading']), 'still "Loading" at just under three minutes');
  NOW += 2000; ok(same(note(), ['slow']), 'after three minutes: "Still loading after 3 minutes. Reload to try again."');
  DATA.mon_weeks = { status: 'ok', data: W({}).map((r) => ({ ...r, sellers: 1 })) }; ok(same(note(), []), 'and gone when the weeks arrive');
  DATA.mon_weeks = { status: 'loading', data: null }; ok(same(note(), ['loading']), 'a new load starts the three minutes again');
  NOW = Date.parse('2026-12-02T10:00:00Z');
  ok(/const MON_WAIT = 90000;/.test(core) && OS.monr.SLOW === 180000, 'the loader gives a further call 90 seconds; the tab says "still loading" after three minutes');

  console.log(`\n${passes} passed, ${fails} failed`);
  finished = true;
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL crashed', e && e.stack); process.exit(1); });
