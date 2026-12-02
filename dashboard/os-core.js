// EMEA RevOps OS — loaders, shared helpers and the app shell (navigation, views, person panel, copy).
// Fixed text lives in index.html. Outside drawings this file only listens and sets
// hidden / aria-* / class / style / value / checked / disabled, and defines helpers the drawings use.

// ---------- Page-wide listeners ----------
// The dashboard runs these scripts again when a file changes while the page is open, in the same window. A listener
// added to document each time would stack up: two click handlers tick an item and untick it at once. So each one
// replaces the last one with its name.
const onDoc = (type, name, fn) => {
  const k = '__osListener_' + name;
  try { if (typeof window[k] === 'function') document.removeEventListener(type, window[k]); } catch (e) { /* none yet */ }
  window[k] = fn;
  document.addEventListener(type, fn);
};
// The same goes for the database: left open, every run's subscriptions would stay, and each document would be read
// twice after one re-run, three times after two. Each run keeps its unsubscribe functions on window and the next run
// closes them before it opens its own. A run that has been replaced opens none (the database may answer it late).
try { (window.__osSubs || []).forEach((off) => { try { off(); } catch (e) { /* closed already */ } }); } catch (e) { /* none yet */ }
const SUBS = window.__osSubs = [];
const watch = (ref, next, error) => {
  if (window.__osSubs !== SUBS) return;
  const off = ref.onSnapshot(next, error);
  if (typeof off === 'function') SUBS.push(off);
};

// ---------- Calc inputs ----------
// Kept so state() can tell a calc that failed because a connector isn't connected (show "Connect …") from a real error.
const CALC_IN = {};
try {
  const calc0 = dash.calc.bind(dash);
  dash.calc = (id, o) => { CALC_IN[id] = (o && Array.isArray(o.inputs)) ? o.inputs.slice() : []; return calc0(id, o); };
} catch (e) { /* a read-only dash: states fall back to the calc's own status */ }

// ---------- Loaders ----------
// Salesforce answers {totalSize, done, records:[{attributes, ...}]} become rows. An answer that fills the query's
// LIMIT is marked cut: Salesforce reports done for a capped result, so rows past the LIMIT would go missing silently.
const limitOf = (args) => +((String((args && args.q) || '').match(/\bLIMIT\s+(\d+)\s*$/i) || [])[1] || 0);
const sfRows = ({ answer, args }, capped = true) => {
  let a = answer;
  if (Array.isArray(a) && a.length && a[0] && a[0].type === 'text') a = a.map((c) => c.text).join('');
  if (typeof a === 'string') {
    try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 400)); }
  }
  if (!a || !Array.isArray(a.records)) {
    const first = Array.isArray(a) ? a[0] : a;
    const msg = (first && (first.message || first.error || first.errorCode)) || 'Salesforce answer had no records list';
    throw new Error(String(msg));
  }
  const rows = a.records.map((r) => {
    const o = {};
    for (const k of Object.keys(r)) if (k !== 'attributes') o[k] = r[k];
    return o;
  });
  const lim = capped ? limitOf(args) : 0;
  return { columns: rows.length ? Object.keys(rows[0]) : [], rows, cut: a.done === false || (lim > 0 && rows.length >= lim) };
};
['pipe_stage', 'pipe_rep', 'pipe_pastdue', 'pipe_stale', 'won_q', 'renew_stake', 'pipe_partner',
  'cr_daily', 'cr_monthly', 'cr_source', 'cr_owner_q', 'cr_bdr',
  'rr_members', 'rr_assign', 'roster',
  'bk_owner', 'bk_pipe', 'bk_em', 'bk_terr', 'bk_orphans', 'bk_books', 'deals', 'pipe_slips', 'pipe_edits', 'pipe_early', 'pipe_nocontact', 'closed_rep', 'cr_owner_m', 'pipe_nextstep',
  'users_all', 'mv_outcomes', 'mv_created', 'mv_close', 'age_stuck', 'cycle_team', 'coverage_base', 'bk_stale', 'bk_em_cover', 'lv_opps', 'lv_leads',
  'ld_ready', 'ld_handoffs', 'ld_inflow', 'ld_open', 'act_mail', 'act_mail_prev', 'act_meet', 'act_meet_prev',
  'cv_open', 'cv_closed', 'cv_window', 'cv_lost_month', 'cv_source', 'cv_days',
].forEach((id) => dash.loader(id, { description: 'Salesforce records as rows (the attributes key dropped); marked cut when the answer fills the query\'s LIMIT', fn: (x) => sfRows(x) }));
// the largest deals and renewals: the LIMIT is the point of the query, not a cut
['top_deals', 'top_renewals'].forEach((id) => dash.loader(id, { description: 'Salesforce records as rows (the attributes key dropped); the 300 largest by design', fn: (x) => sfRows(x, false) }));

dash.loader('hb_people', {
  description: 'HiBob employees as rows, with the slash-named fields given plain column names',
  fn: ({ answer }) => {
    let a = answer;
    if (Array.isArray(a) && a.length && a[0] && a[0].type === 'text') a = a.map((c) => c.text).join('');
    if (typeof a === 'string') {
      try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 400)); }
    }
    if (!a || !Array.isArray(a.employees)) throw new Error((a && (a.message || a.error)) || 'HiBob answer had no employees list');
    const g = (e, k) => (e[k] !== undefined ? e[k] : e['/' + k]);
    const rows = a.employees.map((e) => ({
      id: String(g(e, 'id') ?? g(e, 'root/id') ?? ''),
      name: g(e, 'displayName') ?? g(e, 'root/displayName') ?? '',
      email: String(g(e, 'email') ?? g(e, 'root/email') ?? '').trim().toLowerCase() || null,
      title: g(e, 'work/title') ?? null,
      department: g(e, 'work/department') ?? null,
      team: g(e, 'work/custom/field_1775721273768') ?? null,
      site: g(e, 'work/site') ?? null,
      manager: g(e, 'work/reportsTo') ?? null,
      secondManager: g(e, 'work/secondLevelManager') ?? null,
      startDate: g(e, 'work/startDate') ?? null,
    }));
    return { columns: ['id', 'name', 'email', 'title', 'department', 'team', 'site', 'manager', 'secondManager', 'startDate'], rows };
  },
});

// Field history comes back as API-named rows with the opportunity nested; this unwraps them.
dash.loader('mv_fields', {
  description: 'Field history as rows: the opportunity, its owner id and current ARR (unwrapped from the nested opportunity), the field, old and new value, and when',
  fn: ({ answer, args }) => {
    let a = answer;
    if (Array.isArray(a) && a.length && a[0] && a[0].type === 'text') a = a.map((c) => c.text).join('');
    if (typeof a === 'string') {
      try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 400)); }
    }
    if (!a || !Array.isArray(a.records)) {
      const first = Array.isArray(a) ? a[0] : a;
      throw new Error(String((first && (first.message || first.error || first.errorCode)) || 'Salesforce answer had no records list'));
    }
    const rows = a.records.map((r) => ({
      oppId: r.OpportunityId || null,
      ownerId: r.Opportunity ? r.Opportunity.OwnerId || null : null,
      arrUsd: r.Opportunity && r.Opportunity.Finance_ARR_USD__c != null ? +r.Opportunity.Finance_ARR_USD__c : null,
      field: r.Field || null,
      oldValue: r.OldValue == null ? null : String(r.OldValue),
      newValue: r.NewValue == null ? null : String(r.NewValue),
      at: r.CreatedDate || null,
    }));
    const lim = limitOf(args);
    return { columns: ['oppId', 'ownerId', 'arrUsd', 'field', 'oldValue', 'newValue', 'at'], rows, cut: a.done === false || (lim > 0 && rows.length >= lim) };
  },
});

// Google Calendar: list_events answers a page of events with nextPageToken; up to four pages are read.
dash.loader('cal_events', {
  description: 'Calendar events as rows (following next pages, up to four): start, end, title, whether you organise it, whether it repeats, the calendar owner, and every invitee unwrapped as email, self, room, response, optional and display name',
  fn: async ({ answer, call, args }) => {
    const parse = (a) => {
      if (Array.isArray(a) && a.length && a[0] && a[0].type === 'text') a = a.map((c) => c.text).join('');
      if (typeof a === 'string') {
        try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 400)); }
      }
      if (!a || !Array.isArray(a.events)) throw new Error(String((a && (a.message || (a.error && (a.error.message || a.error)))) || 'Google Calendar answer had no events list'));
      return a;
    };
    const columns = ['id', 'start', 'end', 'allDay', 'title', 'status', 'organizerSelf', 'recurring', 'link', 'calendar', 'attendees'];
    const rows = [];
    let page = parse(answer);
    let cut = false;
    for (let n = 0; ; n++) {
      for (const e of page.events) {
        const att = Array.isArray(e.attendees) ? e.attendees : [];
        rows.push({
          id: String(e.id || ''),
          start: (e.start && (e.start.dateTime || e.start.date)) || null,
          end: (e.end && (e.end.dateTime || e.end.date)) || null,
          allDay: !!(e.start && e.start.date && !e.start.dateTime),
          title: e.summary || '',
          status: e.status || null,
          organizerSelf: !!(e.organizer && e.organizer.self),
          recurring: !!e.recurringEventId,
          link: e.htmlLink || null,
          calendar: String(page.summary || '').toLowerCase() || null,
          // each invitee as email|self|room|response|optional|name, separated by ';'
          attendees: att.filter((x) => x && x.email).map((x) => [String(x.email).toLowerCase(), x.self ? 'self' : '', x.resource ? 'room' : '', x.responseStatus || '', x.optionalAttendee ? 'optional' : '', String(x.displayName || '').replace(/[|;]/g, ' ')].join('|')).join(';'),
        });
      }
      if (!page.nextPageToken) break;
      if (n >= 3) { cut = true; break; }
      try { page = parse(await call('list_events', { ...args, pageToken: page.nextPageToken })); } catch (e) { cut = true; break; }
    }
    return { columns, rows, cut };
  },
});

// Salesforce getUserInfo answers {identity, manager: {identity}, userTimeAndLocale}; it becomes one row.
dash.loader('sf_me', {
  description: 'Your Salesforce identity as one row: user id, name, email, role, title, manager and time zone',
  fn: ({ answer }) => {
    let a = answer;
    if (Array.isArray(a) && a.length && a[0] && a[0].type === 'text') a = a.map((c) => c.text).join('');
    if (typeof a === 'string') {
      try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 400)); }
    }
    const id = a && a.identity;
    if (!id || !id.userId) throw new Error(String((a && (a.message || a.error)) || 'Salesforce answer had no identity'));
    const mg = (a.manager && a.manager.identity) || {};
    return {
      columns: ['userId', 'name', 'email', 'role', 'title', 'manager', 'managerEmail', 'timeZone'],
      rows: [{
        userId: id.userId,
        name: id.displayName || [id.firstName, id.lastName].filter(Boolean).join(' '),
        email: String(id.email || '').toLowerCase() || null,
        role: id.roleName || null,
        title: id.title || null,
        manager: mg.displayName || null,
        managerEmail: String(mg.email || '').toLowerCase() || null,
        timeZone: (a.userTimeAndLocale && a.userTimeAndLocale.timeZoneIana) || null,
      }],
    };
  },
});

// The Monday tab's three long sources (mon_created, mon_meet, mon_moves) hold more than Salesforce's 2,000 rows a call
// over 14 weeks. Each query is ordered by a date; when a call comes back full, the rows that share its last date are
// put aside and the same query is asked again from that date on (the condition goes in after WHERE), so a date split
// across two calls is read whole, once. A further call that fails, or gives no answer within 90 seconds, fails the
// whole load (the tab then says it couldn't load: the oldest weeks alone would read as a quiet latest week). A load
// that stops short (12 calls, or one date that alone fills a call) is kept but marked truncated, and the tab says
// "Incomplete data: reload" on it. Rows lose their attributes (where Salesforce puts each record's address, with its
// Id); a stage change's owner is taken out of its opportunity, and nothing else of the opportunity is kept.
const MON_WAIT = 90000;
const monRows = (a) => {
  if (Array.isArray(a) && a.length && a[0] && a[0].type === 'text') a = a.map((c) => c.text).join('');
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 400)); } }
  if (!a || !Array.isArray(a.records)) {
    const first = Array.isArray(a) ? a[0] : a;
    throw new Error(String((first && (first.message || first.error || first.errorCode)) || 'Salesforce answer had no records list'));
  }
  return a.records.map((r) => {
    const o = {};
    for (const k of Object.keys(r)) if (k !== 'attributes') o[k] = r[k];
    if (r.Opportunity && typeof r.Opportunity === 'object') { o.userId = r.Opportunity.OwnerId || null; delete o.Opportunity; }
    return o;
  });
};
const monPaged = (field, key, day) => async ({ answer, call, args }) => {
  const MAX = 12, q0 = String((args && args.q) || '');
  const lim = limitOf(args) || 2000;
  // a key as SOQL reads it: a date as it is, a time to the second in UTC ('2026-11-30T06:52:19.000+0000' -> ...19Z)
  const lit = (v) => (day ? String(v).slice(0, 10) : String(v).slice(0, 19) + 'Z');
  const ok = (v) => (day ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/).test(String(v || '').slice(0, day ? 10 : 19));
  const ask = (q) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('Salesforce gave no answer within ' + MON_WAIT / 1000 + ' seconds')), MON_WAIT);
    Promise.resolve().then(() => call('soqlQuery', { q })).then((x) => { clearTimeout(t); res(x); }, (e) => { clearTimeout(t); rej(e); });
  });
  let rows = [], page = monRows(answer), cut = false;
  for (let n = 1; ; n++) {
    if (page.length < lim) { rows = rows.concat(page); break; }
    const last = page[page.length - 1][key];
    const keep = page.filter((r) => r[key] !== last);
    if (!ok(last) || !keep.length || n >= MAX) { rows = rows.concat(page); cut = true; break; }
    rows = rows.concat(keep);
    try { page = monRows(await ask(q0.replace(/\bWHERE\b/, 'WHERE ' + field + ' >= ' + lit(last) + ' AND'))); } catch (e) {
      throw new Error('Salesforce stopped answering part way (call ' + (n + 1) + '): ' + String((e && e.message) || e).slice(0, 300) + '. Reload to try again.');
    }
  }
  const out = rows.map((r) => (r.CreatedDate !== undefined && key === 'CreatedDate' ? { at: r.CreatedDate, oldValue: r.OldValue == null ? null : String(r.OldValue), newValue: r.NewValue == null ? null : String(r.NewValue), userId: r.userId || null } : r));
  return { columns: out.length ? Object.keys(out[0]) : [], rows: out, truncated: cut, cut };
};
// the Monday tab's one-call sources: rows as everywhere, and an answer that fills the query's LIMIT marked truncated
['mon_people', 'mon_closed', 'mon_open', 'mon_firstwin'].forEach((id) => dash.loader(id, { description: 'Salesforce records as rows (the attributes key dropped); marked truncated when the answer fills the query\'s LIMIT', fn: (x) => { const r = sfRows(x); return { ...r, truncated: r.cut }; } }));
// The bounds those queries are sent with, from the day it is in Stockholm (the queries hold no Salesforce date word,
// which would follow the connector user's Los Angeles time zone): mon_since 14 weeks and a day before today, wide
// enough for the 13 full weeks in any time zone; mon_until this week's Monday (the week under way is not drawn);
// mon_qfrom and mon_qto the calendar quarter's first and last day. The shell sets them when the page opens.
const OS_MON_DATES = (t) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  const y = +p.year, m = +p.month - 1, today = Date.UTC(y, m, +p.day) / 864e5, q = m - (m % 3);
  const iso = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
  return { mon_since: iso(today - 99), mon_until: iso(today - (new Date(today * 864e5).getUTCDay() + 6) % 7), mon_qfrom: iso(Date.UTC(y, q, 1) / 864e5), mon_qto: iso(Date.UTC(y, q + 3, 0) / 864e5) };
};
window.OS_MON_DATES = OS_MON_DATES;
dash.loader('mon_created', { description: 'New Business created as rows, one per opportunity (no Id or name), read in calls of up to 2,000 from the last creation time on', fn: monPaged('CreatedDate', 'at', false) });
dash.loader('mon_meet', { description: 'Meetings per owner and day as rows, read in calls of up to 2,000 from the last day on', fn: monPaged('ActivityDate', 'day', true) });
dash.loader('mon_moves', { description: 'Stage changes as rows (when, stage before and after, the owner\'s Id taken out of the opportunity), read in calls of up to 2,000 from the last change on', fn: monPaged('CreatedDate', 'CreatedDate', false) });

// Granola: search_meetings (no keywords) gives the meetings in the window (following next pages); get_meetings, ten at a time,
// gives each note. Every non-empty, non-heading line of a summary or private notes becomes a row, with the headings
// above it, its indent and whether a blank line came before. The rules for what counts as an action item are in gr_actions.
dash.loader('gr_notes', {
  description: 'Your Granola meetings in the window, then each note read ten at a time; every non-empty line of the summary and private notes becomes a row with the headings above it, its indent and whether a blank line came before. Each row also carries the meeting\'s attendee emails (up to four) and your Granola email and name.',
  fn: async ({ answer, call, args }) => {
    const txt = (a) => (typeof a === 'string' ? a
      : Array.isArray(a) ? a.map((c) => (c && typeof c.text === 'string' ? c.text : '')).join('')
      : a && typeof a.text === 'string' ? a.text : JSON.stringify(a ?? ''));
    const dec = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
    const attr = (s, k) => { const m = String(s).match(new RegExp('(?:^|\\s)' + k + '="([^"]*)"')); return m ? dec(m[1]) : null; };
    const columns = ['id', 'meetingId', 'meeting', 'meetingAt', 'url', 'capturedByMe', 'participants', 'emails', 'me', 'myName', 'source', 'section', 'parentSection', 'pos', 'kind', 'depth', 'gap', 'text'];
    let page = txt(answer);
    if (!/<meetings_data[\s>]/.test(page)) {
      if (/no meetings|count="0"/i.test(page)) return { columns, rows: [] };
      throw new Error(page.slice(0, 400) || 'Granola returned no meetings list');
    }
    const head0 = page.match(/<meetings_data\s([^>]*)>/);
    const me = String((head0 && attr(head0[1], 'connected_user_email')) || '').toLowerCase() || null;
    let myName = null;
    let cut = false;
    const meetings = new Map();
    for (let n = 0; ; n++) {
      if (!/<meetings_data[\s>]/.test(page)) { cut = true; break; }
      for (const block of page.split(/<meeting\s/).slice(1)) {
        const head = ' ' + block.slice(0, block.indexOf('>'));
        const id = attr(head, 'id');
        if (!id) continue;
        const kp = block.match(/<known_participants(\s[^>]*)?>([\s\S]*?)<\/known_participants>/);
        const total = kp && kp[1] ? attr(kp[1], 'total') : null;
        const emails = kp ? [...kp[2].matchAll(/\(([^()\s]+@[^()\s]+)\)/g)].map((m) => dec(m[1]).toLowerCase()) : [];
        const listed = kp ? kp[2].split(/,(?![^()]*\))/).map((t) => t.trim()).filter(Boolean).length : 0;
        meetings.set(id, { id, meeting: attr(head, 'title'), meetingAt: attr(head, 'meeting_at'), url: attr(head, 'url'), capturedByMe: attr(head, 'captured_by_me') === 'true', participants: total != null ? +total : listed || emails.length || null, emails: emails.join(', ') });
        if (!myName && me) {
          const end = block.indexOf('</meeting>');
          for (const m of block.slice(0, end < 0 ? block.length : end).matchAll(/([^\n<>()]+?)\s*\(note creator\)[^\n]*?\(([^()\s]+@[^()\s]+)\)/g)) {
            if (dec(m[2]).toLowerCase() === me) { myName = dec(m[1]).replace(/^[\s,]+/, '').trim(); break; }
          }
        }
      }
      const pg = page.match(/<pagination\s([^>]*)>/);
      const cursor = pg && attr(pg[1], 'has_more') === 'true' ? attr(pg[1], 'next_cursor') : null;
      if (!cursor) break;
      if (n >= 9) { cut = true; break; }
      try { page = txt(await call('search_meetings', { ...args, cursor })); } catch (e) { cut = true; break; }
    }
    const rows = [];
    const parse = (md, source, meta) => {
      const stack = [];
      let section = source === 'private' ? 'Private notes' : '';
      let parentSection = '';
      let pos = 0;
      let gap = false;
      for (const raw of String(md).split(/\r?\n/)) {
        const line = raw.replace(/\s+$/, '');
        if (!line.trim()) { gap = true; continue; }
        const indent = line.match(/^ */)[0].length;
        let h = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/);
        if (!h && indent === 0) h = line.match(/^()\*\*([^*]{2,80})\*\*:?$/) || line.match(/^()(\p{Lu}[^.!?:]{1,40}):$/u);
        if (h) {
          const top = stack[stack.length - 1];
          const lv = h[1] ? h[1].length : top && top.lv >= 7 ? (top.has ? top.lv : top.lv + 1) : 7;
          const text = h[2].replace(/[*_`#]/g, '').replace(/:\s*$/, '').trim();
          while (stack.length && stack[stack.length - 1].lv >= lv) stack.pop();
          parentSection = stack.map((s) => s.text).join(' > ');
          stack.push({ lv, text, has: false });
          section = text;
          gap = false;
          continue;
        }
        const b = line.match(/^( *)(?:[-*+•]|\d+[.)])\s+(.*)$/);
        if (stack.length) stack[stack.length - 1].has = true;
        rows.push({ id: meta.id + ':' + source[0] + pos, meetingId: meta.id, meeting: meta.meeting, meetingAt: meta.meetingAt, url: meta.url, capturedByMe: meta.capturedByMe, participants: meta.participants ?? null, emails: meta.emails || '', me, myName, source, section, parentSection, pos, kind: b ? 'bullet' : 'text', depth: Math.min(3, Math.floor(indent / 2)), gap, text: (b ? b[2] : line).trim() });
        pos += 1;
        gap = false;
      }
    };
    const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
    const ids = [...meetings.keys()];
    let ok = 0;
    let lastError = '';
    for (let i = 0; i < ids.length; i += 10) {
      const q = { meeting_ids: ids.slice(i, i + 10), attachments: 'none', max_participants: 0 };
      let out = '';
      for (let attempt = 0; attempt < 2; attempt++) {
        try { out = txt(await call('get_meetings', q)); } catch (e) { out = String((e && e.message) || e); }
        if (/<meetings_data[\s>]/.test(out)) break;
        const s = +((out.match(/retry_after_seconds\D{0,4}(\d+)/) || [])[1] || 0);
        if (attempt === 0 && s > 0 && s <= 20 && !/retryable\D{0,4}false/.test(out)) { await wait(s); continue; }
        break;
      }
      if (!/<meetings_data[\s>]/.test(out)) { cut = true; lastError = out; continue; }
      ok += 1;
      for (const block of out.split(/<meeting\s/).slice(1)) {
        const head = ' ' + block.slice(0, block.indexOf('>'));
        const id = attr(head, 'id');
        if (!id) continue;
        const meta = meetings.get(id) || { id, meeting: attr(head, 'title'), meetingAt: attr(head, 'meeting_at'), url: attr(head, 'url'), capturedByMe: null, participants: null, emails: '' };
        const sum = (block.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1];
        const priv = (block.match(/<private_notes(?:\s[^>]*)?>([\s\S]*?)<\/private_notes>/) || [])[1];
        if (sum) parse(dec(sum), 'summary', meta);
        if (priv) parse(dec(priv), 'private', meta);
      }
    }
    if (ids.length && !ok) throw new Error('Granola could not read your notes: ' + String(lastError).slice(0, 300));
    return { columns, rows, cut };
  },
});

// ---------- Helpers for drawings ----------
window.OS = (() => {
  const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  // a negative that formats as 0 (a few cents left over when sums cancel) shows as $0, not −$0
  const usd = (v) => { if (v == null || Number.isNaN(+v)) return '—'; const s = compact.format(Math.abs(+v)); return (v < 0 && s !== '0' ? '−$' : '$') + s; };
  const num = (v) => (v == null || Number.isNaN(+v) ? '—' : d3.format(',')(Math.round(+v)));
  const pct = (v) => (v == null || Number.isNaN(+v) ? '—' : d3.format('.0%')(+v));
  // a change in whole percent with its sign, rounded as OS.pct rounds (halves away from zero); one that rounds to 0
  // shows as 0%, not −0% or +0%
  const signedPct = (v) => { if (v == null || Number.isNaN(+v)) return '—'; const a = Math.round(Math.abs(+v) * 100); return (a === 0 ? '' : v < 0 ? '−' : '+') + a + '%'; };
  const day = (v) => (v ? d3.utcFormat('%-d %b %Y')(new Date(String(v).slice(0, 10) + 'T00:00:00Z')) : '—');
  const shortDay = (v) => (v ? d3.utcFormat('%-d %b')(new Date(String(v).slice(0, 10) + 'T00:00:00Z')) : '—');
  const region = () => (dash.params().region || 'All');
  const sorts = {};
  const queries = {};
  const tables = {};
  const reg = {};

  // status of several sources: 'ok' | 'loading' | 'connect' | 'error'. A calc fails whenever an input fails, so a
  // failed calc is traced down to its datasets: one that needs connecting makes it 'connect', not 'error'.
  const needsConnect = (id, seen = new Set()) => {
    if (seen.has(id)) return false;
    seen.add(id);
    const ins = CALC_IN[id];
    if (!ins) { const st = dash.data(id).status; return st === 'connect' || st === 'declined'; }
    return ins.some((x) => needsConnect(x, seen));
  };
  // which connectors a set of sources is waiting for, traced through calcs: { names: [...], declined: bool }
  const CONNECTOR = (id) => (id === 'cal_events' ? 'Google Calendar' : id === 'hb_people' ? 'HiBob' : /^gr_/.test(id) ? 'Granola' : 'Salesforce');
  const connectInfo = (ids) => {
    const names = new Set(); let declined = true;
    const walk = (id, seen) => {
      if (seen.has(id)) return; seen.add(id);
      const ins = CALC_IN[id];
      if (ins) { ins.forEach((x) => walk(x, seen)); return; }
      const st = dash.data(id).status;
      if (st === 'connect' || st === 'declined') { names.add(CONNECTOR(id)); if (st === 'connect') declined = false; }
    };
    const seen = new Set();
    ids.forEach((id) => walk(id, seen));
    return { names: [...names], declined: names.size > 0 && declined };
  };
  const state = (...ids) => {
    let s = 'ok', failed = false;
    for (const id of ids) {
      const st = dash.data(id).status;
      if (st === 'connect' || st === 'declined') return 'connect';
      if (st === 'error' || st === 'missing') { if (CALC_IN[id] && needsConnect(id)) return 'connect'; failed = true; continue; }
      if (st !== 'ok') s = 'loading';
    }
    return failed ? 'error' : s;
  };

  // a single value element
  const value = (el, ids, text) => {
    const s = state(...ids);
    el.classList.toggle('dash-skeleton', s === 'loading');
    el.textContent = s === 'ok' ? text() : '—';
  };

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const initials = (name) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const hue = (name) => { let h = 0; for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return dash.colors[h % dash.colors.length]; };
  const personBtn = (name, label) => {
    const b = el('button', 'lnk', label == null ? name : label);
    b.type = 'button';
    b.dataset.person = name;
    b.dataset.initials = initials(name);
    b.style.setProperty('--av', hue(name));
    return b;
  };
  const icon = (paths) => {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', 'ic');
    s.setAttribute('aria-hidden', 'true');
    for (const d of paths) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.appendChild(p); }
    return s;
  };
  const ICON = {
    copy: ['M9 9h11v11H9z', 'M5 15V6a2 2 0 0 1 2-2h9'],
    open: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
    go: ['m9 6 6 6-6 6'],
    check: ['m5.5 12.5 4 4 9-9.5'],
    agenda: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4.5 6h.01', 'M4.5 12h.01', 'M4.5 18h.01'],
    spark: ['M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z', 'M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'],
    mail: ['M4 6h16v12H4z', 'm4 7 8 6 8-6'],
    ext: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  };

  const searchFilter = (name, list, fields) => {
    const q = (queries[name] || '').trim().toLowerCase();
    return q ? list.filter((r) => fields.some((f) => String(r[f] ?? '').toLowerCase().includes(q))) : list;
  };

  // ----- tables: the tbody holds only data rows; messages go in the table's tfoot drawing -----
  // cols: [{f, fmt?, num?, bar?: (list)=>max, chip?: (v,row)=>cls (no chip when fmt gives ''), cls?, wrap?, person?: (row)=>name (none: plain text), tip?: (row)=>title, after?: (row)=>node}]
  const tableRows = (name) => {
    const t = tables[name];
    const s = state(...t.ids());
    if (s !== 'ok') return { s, list: [] };
    let list = searchFilter(name, t.rows(), t.cols.map((c) => c.f).concat(t.opts.also || []));
    const st = sorts[name];
    if (st) {
      list = list.slice().sort((a, b) => {
        const x = a[st.f], y = b[st.f];
        const bx = x == null || x === '', by = y == null || y === '';
        if (bx || by) return bx === by ? 0 : bx ? 1 : -1; // blanks last whichever way
        const r = (typeof x === 'number' || typeof y === 'number') ? (+x || 0) - (+y || 0) : String(x ?? '').localeCompare(String(y ?? ''));
        return st.dir === 'ascending' ? r : -r;
      });
    }
    return { s, list };
  };
  // ids: the sources (or a function returning them, for a table that falls back to another source)
  const defTable = (name, ids, rows, cols, opts = {}) => {
    const getIds = typeof ids === 'function' ? ids : () => ids;
    tables[name] = { ids: getIds, rows, cols, opts };
    reg[name] = { kind: 'table', ids: getIds, rows, fields: cols.map((c) => c.f).concat(opts.also || []), limit: opts.limit || 400, msg: opts.msg || null };
    dash.draw(name, (tbody) => {
      const { s, list } = tableRows(name);
      if (s !== 'ok' || !list.length) { tbody.replaceChildren(); return; }
      const max = opts.limit || 400;
      const maxes = cols.map((c) => (c.bar ? c.bar(list) : 0));
      const frag = document.createDocumentFragment();
      for (const r of list.slice(0, max)) {
        const tr = el('tr', r._cls || null);
        tr.dataset.key = r[opts.key];
        cols.forEach((c, i) => {
          const td = el('td', c.num ? 'num' : c.wrap ? 'wrap' : null);
          const v = r[c.f];
          const txt = c.fmt ? c.fmt(v, r) : (v == null || v === '' ? '—' : String(v));
          const pn = c.person && v && !/^\(/.test(String(v)) ? c.person(r) : null;
          if (pn) {
            td.appendChild(personBtn(pn, txt));
          } else if (c.chips) {
            String(v || '').split(', ').filter(Boolean).forEach((x, i) => { if (i) td.appendChild(el('span', 'chip-sep', ', ')); td.appendChild(el('span', 'chip ' + c.chips(x), x)); });
            if (!v) td.textContent = '—';
          } else if (c.chip) {
            if (txt !== '') td.appendChild(el('span', 'chip ' + c.chip(v, r), txt)); // a blank status (fmt gives '') shows no chip
          } else if (c.bar) {
            const wrap = el('div', 'os-bar-cell');
            const bar = el('i');
            bar.style.width = (maxes[i] > 0 ? Math.max(0, Math.min(1, (+v || 0) / maxes[i])) * 48 : 0) + 'px';
            bar.style.setProperty('--os-accent', dash.colors[0]);
            wrap.append(bar, el('span', null, txt));
            td.appendChild(wrap);
          } else {
            td.textContent = txt;
            if (c.cls) { const k = c.cls(v, r); if (k) td.classList.add(k); }
          }
          if (c.after) { const x = c.after(r); if (x) td.appendChild(x); }
          if (c.tip) { const tt = c.tip(r); if (tt) td.title = tt; }
          tr.appendChild(td);
        });
        frag.appendChild(tr);
      }
      tbody.replaceChildren(frag);
    });
  };
  // which fixed sentence (in the HTML, [data-msg-for]) a table, list or chart needs now
  const msgOf = (name) => {
    const r = reg[name];
    if (!r) return null;
    const s = state(...r.ids());
    if (s !== 'ok') return s;
    if (r.msg) return r.msg();
    const all = r.rows();
    if (!all.length) return 'empty';
    const vis = r.fields ? searchFilter(name, all, r.fields) : all;
    if (!vis.length) return 'nomatch';
    if (r.limit && vis.length > r.limit) return 'limit';
    return null;
  };
  const drawMsg = (slot) => {
    const name = slot.dataset.for;
    let k = msgOf(name);
    if (reg[name] && reg[name].kind === 'chart' && (k === 'loading' || k === 'error')) k = null;
    slot.className = 'msg-slot' + (k === 'loading' ? ' dash-skeleton' : k === 'error' ? ' os-fail' : '');
    slot.textContent = k === 'error' ? 'Failed to load' : '';
    // 'connect': the element's own sentence when it names a connector that is missing; otherwise say which one is
    let own = true;
    if (k === 'connect' && reg[name]) {
      const info = connectInfo(reg[name].ids());
      const paras = [...document.querySelectorAll('[data-msg-for]')].filter((p) => p.dataset.msgFor === name && p.dataset.msg === 'connect');
      own = !info.declined && info.names.length > 0 && paras.some((p) => info.names.some((n) => p.textContent.includes(n)));
      if (!own && info.names.length) slot.textContent = info.declined ? info.names.join(' and ') + (info.names.length > 1 ? ' are' : ' is') + ' turned off for this dashboard, so this can\'t load.' : 'Connect ' + info.names.join(' and ') + ' in your claude.ai connectors to see this.';
    }
    document.querySelectorAll('[data-msg-for]').forEach((p) => { if (p.dataset.msgFor === name) p.hidden = p.dataset.msg !== k || (k === 'connect' && !own); });
  };
  const redraw = (name) => { dash.draw(name); dash.draw('msg'); };
  const tableText = (name) => {
    const t = tables[name];
    if (!t) return '';
    const { s, list } = tableRows(name);
    if (s !== 'ok' || !list.length) return '';
    let heads = t.cols.map((c) => c.f);
    document.querySelectorAll('tbody[data-draw]').forEach((tb) => {
      if (tb.dataset.draw !== name) return;
      const tbl = tb.closest('table');
      const ths = tbl ? [...tbl.querySelectorAll('thead th')] : [];
      if (ths.length === t.cols.length) heads = ths.map((th) => th.textContent.trim());
    });
    const cell = (v) => (v == null ? '' : String(v).replace(/[\t\r\n]+/g, ' '));
    const shown = (c, r) => (c.fmt ? c.fmt(r[c.f], r) : r[c.f] == null || r[c.f] === '' ? '' : r[c.f]);
    return [heads.join('\t')].concat(list.map((r) => t.cols.map((c) => cell(shown(c, r))).join('\t'))).join('\n');
  };

  // lists: the drawing holds only items; sentences come from the message slot beside it
  const defList = (name, ids, rows, render, opts = {}) => {
    reg[name] = { kind: 'list', ids: typeof ids === 'function' ? ids : () => ids, rows, fields: opts.fields || null, limit: 0, msg: opts.msg || null };
    dash.draw(name, (ul) => {
      if (msgOf(name) !== null && msgOf(name) !== 'limit') { ul.replaceChildren(); return; }
      const items = opts.fields ? searchFilter(name, rows(), opts.fields) : rows();
      ul.replaceChildren(...render(items));
    });
  };

  // tooltips are built while drawing; hover only shows, hides and places them
  const makeTip = (box, head, lines) => {
    const t = el('div', 'os-tip');
    t.hidden = true;
    t.appendChild(el('div', 'os-tip-h', head));
    for (const [color, label, val] of lines) {
      const row = el('div', 'os-tip-row');
      if (color) { const sw = el('i', 'os-sw'); sw.style.background = color; row.appendChild(sw); }
      row.appendChild(el('span', null, `${label}: ${val}`));
      t.appendChild(row);
    }
    box.appendChild(t);
    return t;
  };
  const showTip = (box, t, ev) => {
    t.hidden = false;
    const b = box.getBoundingClientRect();
    let x = ev.clientX - b.left + 12, y = ev.clientY - b.top + 12;
    const w = t.offsetWidth, hgt = t.offsetHeight;
    if (x + w > b.width) x = Math.max(0, ev.clientX - b.left - w - 12);
    if (y + hgt > b.height) y = Math.max(0, ev.clientY - b.top - hgt - 12);
    t.style.left = x + 'px';
    t.style.top = y + 'px';
  };

  const textWidth = (svg, strings) => {
    const g = svg.append('g').attr('opacity', 0);
    let w = 0;
    for (const s of strings) {
      const t = g.append('text').attr('font-size', 'var(--cds-font-size-caption)').text(s);
      w = Math.max(w, t.node().getComputedTextLength());
    }
    g.remove();
    return w;
  };

  // vertical stacked bars: rows [{key, label, tip, ...keys}], keys [{k, name, color}]
  const vbars = (box, rows, keys, fmt, opts = {}) => {
    const W = Math.max(260, box.clientWidth || 600), H = opts.height || 240;
    d3.select(box).selectAll('svg, .os-tip').remove();
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const key = (r) => r.key ?? r.label;
    const totals = rows.map((r) => keys.reduce((s, k) => s + Math.max(0, +r[k.k] || 0), 0));
    const y = d3.scaleLinear([0, d3.max(totals) || 1], [H - 24, 8]).nice();
    const ticks = y.ticks(4);
    const lw = textWidth(svg, ticks.map(fmt)) + 8;
    const x = d3.scaleBand(rows.map(key), [lw, W - 4]).padding(0.25);
    svg.append('g').selectAll('line').data(ticks).join('line')
      .attr('x1', lw).attr('x2', W - 4).attr('y1', (d) => y(d)).attr('y2', (d) => y(d))
      .attr('stroke', 'var(--cds-chart-grid)').attr('stroke-width', 1);
    svg.append('g').selectAll('text').data(ticks).join('text')
      .attr('x', lw - 6).attr('y', (d) => y(d)).attr('dy', '0.32em').attr('text-anchor', 'end')
      .attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)').text(fmt);
    const labelW = textWidth(svg, rows.map((r) => r.label)) + 10;
    const every = Math.max(1, Math.ceil(labelW / Math.max(1, x.step())));
    svg.append('g').selectAll('text').data(rows).join('text')
      .attr('x', (d) => x(key(d)) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle')
      .attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)')
      .text((d, i) => ((rows.length - 1 - i) % every === 0 ? d.label : ''));
    const bw = Math.min(32, x.bandwidth());
    const g = svg.append('g');
    rows.forEach((r) => {
      let acc = 0;
      const gx = x(key(r)) + (x.bandwidth() - bw) / 2;
      keys.forEach((k) => {
        const v = Math.max(0, +r[k.k] || 0);
        if (!v) return;
        g.append('rect').attr('x', gx).attr('width', bw).attr('y', y(acc + v)).attr('height', Math.max(0, y(acc) - y(acc + v)))
          .attr('fill', k.color).attr('rx', 2);
        acc += v;
      });
      const tipEl = makeTip(box, r.tip || r.label, keys.map((k) => [k.color, k.name, fmt(+r[k.k] || 0)]));
      g.append('rect').attr('x', x(key(r))).attr('width', x.bandwidth()).attr('y', 0).attr('height', H - 24).attr('fill', 'transparent')
        .on('mousemove', (ev) => showTip(box, tipEl, ev))
        .on('mouseleave', () => { tipEl.hidden = true; });
    });
    svg.append('line').attr('x1', lw).attr('x2', W - 4).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', 'var(--cds-chart-axis)');
  };

  // horizontal stacked bars: rows [{label, ...keys}]
  const hbars = (box, rows, keys, fmt) => {
    const W = Math.max(260, box.clientWidth || 600);
    const rowH = 26, top = 4, bottom = 22;
    const H = top + bottom + Math.max(1, rows.length) * rowH;
    d3.select(box).selectAll('svg, .os-tip').remove();
    box.style.minHeight = H + 'px';
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const lw = Math.min(W * 0.38, textWidth(svg, rows.map((r) => r.label)) + 10);
    const totals = rows.map((r) => keys.reduce((s, k) => s + Math.max(0, +r[k.k] || 0), 0));
    const endW = textWidth(svg, totals.map(fmt)) + 8;
    const x = d3.scaleLinear([0, d3.max(totals) || 1], [lw, W - endW]).nice();
    const y = d3.scaleBand(rows.map((r, i) => i), [top, H - bottom]).padding(0.25);
    const ticks = x.ticks(Math.max(2, Math.floor((W - lw) / 110)));
    svg.append('g').selectAll('line').data(ticks).join('line')
      .attr('x1', (d) => x(d)).attr('x2', (d) => x(d)).attr('y1', top).attr('y2', H - bottom)
      .attr('stroke', 'var(--cds-chart-grid)');
    svg.append('g').selectAll('text').data(ticks).join('text')
      .attr('x', (d) => x(d)).attr('y', H - 6).attr('text-anchor', 'middle')
      .attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)').text(fmt);
    const bh = Math.min(18, y.bandwidth());
    rows.forEach((r, i) => {
      const gy = y(i) + (y.bandwidth() - bh) / 2;
      const label = svg.append('text').attr('x', lw - 8).attr('y', gy + bh / 2).attr('dy', '0.32em').attr('text-anchor', 'end')
        .attr('fill', 'var(--color-fg)').attr('font-size', 'var(--cds-font-size-caption)').text(r.label);
      const node = label.node();
      let s = String(r.label);
      while (node.getComputedTextLength() > lw - 10 && s.length > 1) { s = s.slice(0, -1); node.textContent = s + '…'; }
      let acc = 0;
      keys.forEach((k) => {
        const v = Math.max(0, +r[k.k] || 0);
        if (!v) return;
        svg.append('rect').attr('x', x(acc)).attr('width', Math.max(0, x(acc + v) - x(acc))).attr('y', gy).attr('height', bh)
          .attr('fill', k.color).attr('rx', 2);
        acc += v;
      });
      svg.append('text').attr('x', x(acc) + 6).attr('y', gy + bh / 2).attr('dy', '0.32em')
        .attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)').text(fmt(totals[i]));
      const tipEl = makeTip(box, r.label, keys.map((k) => [k.color, k.name, fmt(+r[k.k] || 0)]).concat([[null, 'Total', fmt(totals[i])]]));
      svg.append('rect').attr('x', 0).attr('width', W).attr('y', y(i)).attr('height', y.bandwidth()).attr('fill', 'transparent')
        .on('mousemove', (ev) => showTip(box, tipEl, ev))
        .on('mouseleave', () => { tipEl.hidden = true; });
    });
    svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', top).attr('y2', H - bottom).attr('stroke', 'var(--cds-chart-axis)');
  };

  // charts: draw(box, rows); an empty or unconnected chart leaves its box empty and the slot beside it speaks
  const defChart = (name, ids, rows, draw) => {
    const getIds = typeof ids === 'function' ? ids : () => ids;
    reg[name] = { kind: 'chart', ids: getIds, rows, fields: null, limit: 0 };
    dash.draw(name, (box) => {
      const s = state(...getIds());
      box.classList.toggle('dash-skeleton', s === 'loading');
      if (s === 'error') { box.style.minHeight = ''; box.replaceChildren(el('div', 'os-fail', 'Failed to load')); return; }
      box.querySelectorAll('.os-fail').forEach((n) => n.remove());
      const list = s === 'ok' ? rows() : [];
      if (!list.length) { d3.select(box).selectAll('svg, .os-tip').remove(); box.style.minHeight = s === 'ok' ? '0' : ''; return; }
      box.style.minHeight = '';
      draw(box, list);
    });
  };

  return { usd, num, pct, signedPct, day, shortDay, region, sorts, queries, state, value, el, personBtn, initials, hue, icon, ICON, defTable, defList, defChart, drawMsg, redraw, tableText, vbars, hbars, searchFilter };
})();

// ---------- Acting on things ----------
// "Ask Claude" hands a request to the viewer's own Claude beside this page (room.sendToClaudeSession, from their
// click; the platform asks them to confirm). The page itself never writes to Salesforce, LeanData, mail or calendars.
OS.ask = (() => {
  let room = null, mode = 'off';
  const DRAWS = ['sense', 'hub-top', 'dec-list', 'leo-list', 'act-list', 'home-actions', 'check-list', 'home-checks', 'oo-follow', 'oo-talk', 'deal-table', 'pd-deals', 'renew-table', 'home-next', 'pd-act', 'lv-table', 'ld-team-table', 'ld-rep-table', 'ld-backlog-table', 'ld-prob-table', 'ld-src-table', 'act-table', 'act-monday', 'act-trust-list', 'act-bdr-table', 'act-bdr-plan', 'conv-step-table', 'conv-monday', 'conv-cohort-table', 'conv-smb', 'conv-reason-table', 'conv-src-ask', 'conv-trust-list'];
  const refresh = async () => {
    if (!room || typeof room.canSendToClaudeSession !== 'function') return;
    let m = 'off';
    try { m = await room.canSendToClaudeSession(); } catch (e) { m = 'off'; }
    if (m !== mode) {
      mode = m;
      DRAWS.forEach((n) => dash.draw(n));
      if (OS.lanes) OS.lanes.redraw(); // the For Leo pack button follows whether Claude is beside the page
      document.querySelectorAll('[data-ask-agenda]').forEach((b) => { b.hidden = !(mode === 'available' || mode === 'available_if_summoned'); });
    }
  };
  (async () => {
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') return;
      room = await c.use('room');
      await refresh();
    } catch (e) { room = null; }
  })();
  const LIMIT = 3900;
  const RULES = 'Sent from a button on the EMEA RevOps OS dashboard, as the viewer asking for help with this item. Before changing anything in Salesforce, LeanData, Slack, email or calendars, show exactly what you would change or send and wait for their OK; for Salesforce writes use the salesforce-ai-crud skill.';
  const clip = (t, n) => {
    let x = '';
    for (const ch of String(t == null ? '' : t)) {
      const c = ch.codePointAt(0);
      const bad = (c < 32 && c !== 9 && c !== 10 && c !== 13) || (c >= 127 && c < 160) || c === 173 || (c >= 0x200b && c <= 0x200f)
        || (c >= 0x2028 && c <= 0x202e) || (c >= 0x2060 && c <= 0x206f) || c === 0xfeff || (c >= 0xe000 && c <= 0xf8ff);
      if (!bad) x += ch;
    }
    return x.length > n ? x.slice(0, n - 1) + '\u2026' : x;
  };
  return {
    can: () => !!room && (mode === 'available' || mode === 'available_if_summoned'),
    refresh,
    // the whole request must stay under the platform's 4 KB: a long ask is cut at a line end, and says so
    data: (label, ask, extra, more) => {
      const d = { label: clip(label, 120), source: 'EMEA RevOps OS', ask: clip(ask, 20000), rules: RULES };
      for (const [k, v] of Object.entries(extra || {})) if (v != null && v !== '' && !['label', 'source', 'ask', 'rules'].includes(k)) d[k] = typeof v === 'string' ? clip(v, 300) : v;
      const size = (o) => new TextEncoder().encode(JSON.stringify(o)).length;
      if (size(d) > LIMIT) {
        const full = d.ask, tail = '\n… (' + (more || 'cut to fit; the rest is in the dashboard') + ')';
        let lo = 0, hi = full.length;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; d.ask = full.slice(0, mid) + tail; if (size(d) <= LIMIT) lo = mid; else hi = mid - 1; }
        let cut = full.slice(0, lo);
        const nl = cut.lastIndexOf('\n');
        if (nl > lo * 0.5) cut = cut.slice(0, nl);
        d.ask = cut + tail;
      }
      return d;
    },
    // call straight from the click handler, nothing awaited before it
    send: (data) => (room && typeof room.sendToClaudeSession === 'function' ? room.sendToClaudeSession(data, { deliver: 'send' }) : Promise.reject(new Error('unavailable'))),
  };
})();
OS.links = (() => {
  const SF = 'https://legora.lightning.force.com/lightning/r/';
  const a = (href, label, icon, cls) => {
    const x = OS.el('a', 'ibtn' + (cls ? ' ' + cls : ''));
    x.href = href;
    if (!/^mailto:/.test(href)) { x.target = '_blank'; x.rel = 'noopener'; }
    x.setAttribute('aria-label', label);
    x.title = label;
    x.appendChild(OS.icon(icon));
    return x;
  };
  return {
    sf: (object, id) => (id && /^[A-Za-z0-9]{15,18}$/.test(String(id)) ? a(SF + object + '/' + id + '/view', 'Open in Salesforce', OS.ICON.ext) : null),
    mail: (email, subject, body) => {
      if (!(email && /^[^\s@]+@[^\s@]+$/.test(email))) return null;
      let b = String(body || '');
      if (b.length > 1800) { const cut = b.slice(0, 1760); const nl = cut.lastIndexOf('\n'); b = (nl > 900 ? cut.slice(0, nl) : cut) + '\n…'; }
      return a('mailto:' + encodeURIComponent(email).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(subject || '') + '&body=' + encodeURIComponent(b), 'Email ' + email, OS.ICON.mail);
    },
    ask: (data) => {
      if (!OS.ask.can()) return null;
      const b = OS.el('button', 'ibtn ask');
      b.type = 'button';
      b.dataset.ask = JSON.stringify(data);
      b.setAttribute('aria-label', 'Ask Claude: ' + data.label);
      b.title = 'Ask Claude to help with this';
      b.appendChild(OS.icon(OS.ICON.spark));
      return b;
    },
  };
})();

// ---------- Data checks ----------
// Every check source that has loaded, in the scope picked: Salesforce (checks), LeanData routing (checks_rr), HiBob
// (checks_hb), leavers' leads (checks_lv), leads (checks_ld, checks_ld_rt, checks_ld_cap), activity capture (checks_act),
// Salesforce values the pipeline logic depends on (checks_cfg) and conversion (checks_conv, checks_conv_lost, checks_conv_days).
// Each is its own calc, so one failing leaves the rest.
OS.CHECKS = ['checks', 'checks_rr', 'checks_hb', 'checks_lv', 'checks_ld', 'checks_ld_rt', 'checks_ld_cap', 'checks_act', 'checks_cfg', 'checks_closed', 'checks_conv', 'checks_conv_lost', 'checks_conv_days'];
OS.checkRows = (sc, ids) => {
  // sc: { mgr, region } to read another scope than the scope pill's (the 1:1 agendas read all EMEA); ids: the check
  // sources to read, OS.CHECKS unless given (the 1:1 agendas' RevOps work leaves the conversion checks out)
  const p = sc || dash.params();
  const rank = { high: 0, medium: 1, low: 2 };
  return (ids || OS.CHECKS).filter((id) => OS.state(id) === 'ok').flatMap((id) => dash.data(id).data || [])
    .filter((c) => (p.mgr ? c.manager === p.mgr : !p.region || p.region === 'All' || c.region === p.region))
    .sort((a, b) => rank[a.severity] - rank[b.severity] || String(a.area).localeCompare(String(b.area)) || String(a.title).localeCompare(String(b.title)));
};

// ---------- People who left ----------
// Deals, renewals and accounts always (leavers_core); open leads (leavers_leads) and LeanData pool seats
// (leavers_pools) join when they load, each on its own, and are unknown (null) when they can't be read.
OS.leavers = () => {
  const ok = (id) => OS.state(id) === 'ok';
  if (!ok('leavers_core')) return null;
  const leadsKnown = ok('leavers_leads'), poolsKnown = ok('leavers_pools');
  const base = (leadsKnown ? dash.data('leavers_leads').data : dash.data('leavers_core').data) || [];
  const pools = poolsKnown ? new Map((dash.data('leavers_pools').data || []).map((p) => [p.key, p])) : null;
  const rows = base.map((o) => {
    const p = pools ? pools.get(o.key) : null;
    return { ...o, leads: leadsKnown ? o.leads || 0 : null, ready: leadsKnown ? o.ready || 0 : null, fresh: leadsKnown ? o.fresh || 0 : null, pools: pools ? (p ? p.pools : 0) : null, poolNames: p ? p.poolNames : '' };
  })
    .filter((o) => o.deals || o.renewals || o.leads || o.accounts || o.customers || o.emCustomers || o.pools)
    .map((o) => ({ ...o, status: o.renewals || o.deals || o.customers || o.emCustomers ? 'Hand over revenue' : o.leads ? 'Reassign leads' : o.accounts ? 'Reassign accounts' : 'Remove from routing' }))
    .sort((a, b) => (b.renewalArr + b.dealArr + b.customerArr) - (a.renewalArr + a.dealArr + a.customerArr) || (b.leads || 0) - (a.leads || 0) || String(a.name).localeCompare(String(b.name)));
  return { rows, leadsKnown, poolsKnown, sources: ['leavers_core'].concat(leadsKnown ? ['leavers_leads'] : [], poolsKnown ? ['leavers_pools'] : []) };
};
// the leavers headline for a scope key ('All', a team, or 'M|manager')
OS.leaversIn = (scope) => {
  const lv = OS.leavers();
  if (!lv) return null;
  const rows = lv.rows.filter((r) => (String(scope).startsWith('M|') ? r.manager === scope.slice(2) : scope === 'All' || r.region === scope));
  const sum = (f) => rows.reduce((s, r) => s + (+r[f] || 0), 0);
  return { people: rows.length, deals: sum('deals'), dealArr: sum('dealArr'), renewals: sum('renewals'), renewalArr: sum('renewalArr'),
    leads: lv.leadsKnown ? sum('leads') : null, ready: lv.leadsKnown ? sum('ready') : null, accounts: sum('accounts'), customers: sum('customers'),
    customerArr: sum('customerArr'), emCustomers: sum('emCustomers'), pools: lv.poolsKnown ? sum('pools') : null, leadsKnown: lv.leadsKnown, poolsKnown: lv.poolsKnown, sources: lv.sources };
};
// what the leavers drawings wait for: the core, plus a layer only while it is still loading
OS.leaversIds = () => ['leavers_core'].concat(['leavers_leads', 'leavers_pools'].filter((id) => OS.state(id) === 'loading'));

// ----- activity: the note above the activity tables -----
// minutes east of UTC for a time zone at time t (t on a whole minute)
const tzOffset = (zone, t) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t) / 6e4);
};
// Activity counts days up to yesterday in Paris or the browser's zone, whichever is earlier, while the queries stop at
// midnight in the viewer's Salesforce time zone. A Salesforce zone behind both means that each morning, until its
// midnight, a day the queries haven't read counts: { sf, until } (until = that midnight on the browser's clock), or null.
// sf_me is optional here: without it there is no note, and nothing else changes.
OS.tzLag = () => {
  const me = OS.state('sf_me') === 'ok' ? (dash.data('sf_me').data || [])[0] : null;
  if (!me || !me.timeZone) return null;
  try {
    const t = Math.floor(Date.now() / 6e4) * 6e4, here = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    const sf = tzOffset(me.timeZone, t), loc = tzOffset(here, t);
    if (Math.min(tzOffset('Europe/Paris', t), loc) - sf <= 0) return null;
    const m = (((loc - sf) % 1440) + 1440) % 1440;
    return { sf: me.timeZone, until: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  } catch (e) { return null; }
};
// The sentence above the activity tables, or '' when there is nothing to say: what the viewer's Salesforce access hides
// and, where days since the last activity show (ctx 'activity' and 'bdrs', not 'team'), the time-zone lag. apply()
// shows the note when this isn't empty and its drawing writes it, so the two always agree.
OS.actNote = (ctx) => {
  const g = OS.state('act_reps') === 'ok' ? (dash.data('act_reps').data || [])[0] || null : null;
  if (!g) return '';
  const team = ctx === 'team', out = [];
  const ch = g.mailHidden ? 'shows meetings but almost no captured emails, so ' + (team ? 'no one is flagged Quiet.' : 'emails show — and no one is flagged Quiet.')
    : g.meetHidden ? 'shows emails but almost no meetings, so meetings show — and ' + (team ? 'so do the activity flags.' : 'only email-based flags remain.') : '';
  if (g.limited) out.push('Your Salesforce access shows activity for ' + OS.num(g.visibleSellers) + ' of ' + OS.num(g.sellers) + ' sellers; '
    + (team ? 'a team with anyone it shows nothing for has blank activity columns.' : 'the rest show Not visible, with blank numbers, and the totals above count only what it shows.') + (ch ? ' For those it shows, it ' + ch : ''));
  else if (ch) out.push('Your access ' + ch);
  const z = team ? null : OS.tzLag();
  if (z) out.push('Your Salesforce time zone is ' + z.sf.replace(/_/g, ' ') + ', behind yours: the activity queries stop at midnight there, so until ' + z.until + ' your time, days since the last activity can read one high. Set your Salesforce time zone to where you work.');
  return out.join(' ');
};

// ---------- Completed next steps ----------
// Each viewer's ticks live in their own private part of this dashboard's database (data/users/<their id>/os-done),
// keyed by the meeting and the item's wording. Without a database or an id here, nothing can be ticked.
OS.done = (() => {
  // what the database last said, plus toggles not yet confirmed by a write; ticking waits for the stored list.
  // The document holds { done: { key: 'YYYY-MM-DD' | null } }; each write sends only the keys it changes (a merge),
  // so two tabs or devices ticking at once don't overwrite each other.
  const stored = new Map();
  const pending = new Map();
  let ref = null, can = false, ready = false, exists = false, docKeys = 0, writing = Promise.resolve(), cur = new Map();
  const today = () => new Date().toISOString().slice(0, 10);
  // a stable key that keeps no note text: the meeting, plus a hash of the owner and the item's wording
  const norm = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const hash = (t) => { let h = 2166136261 >>> 0; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
  const safe = (k) => String(k).replace(/[^A-Za-z0-9_-]/g, '_');
  const keyOf = (r) => (r && r.meetingId && r.item ? safe(r.meetingId + '|' + hash(norm(r.owner || '') + '|' + norm(r.item))) : '');
  const merged = () => { const m = new Map(stored); for (const [k, on] of pending) { if (on) m.set(k, m.get(k) || today()); else m.delete(k); } return m; };
  const DRAWS = ['act-list', 'home-actions', 'oo-follow', 'kpi-gr', 'nav-badge'];
  const redraw = () => {
    cur = merged();
    DRAWS.forEach((n) => dash.draw(n));
    dash.draw('msg');
    document.querySelectorAll('[data-gr-done]').forEach((b) => { b.hidden = !(can && ready); });
  };
  let failTimer = null;
  // kind: 'tickfail' (try again) or 'tickro' (this viewer can't save ticks)
  const failed = (kind) => {
    document.querySelectorAll('[data-toast="tickfail"], [data-toast="tickro"]').forEach((t) => { t.hidden = t.dataset.toast !== kind; });
    clearTimeout(failTimer);
    failTimer = setTimeout(() => document.querySelectorAll('[data-toast="tickfail"], [data-toast="tickro"]').forEach((t) => { t.hidden = true; }), 4200);
  };
  (async () => {
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') return;
      const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
      const uid = db && user ? await user.id() : null;
      if (!uid) return;
      // ticks live in the viewer's own subtree, which has its own write rule (contributors may write there), so
      // can('data.write') (shared documents) is not the signal: write, and a refusal turns ticks off for the visit
      ref = db.doc('data/users/' + uid + '/os-done');
      can = true;
      watch(ref, (snap) => {
        stored.clear();
        const d = snap && snap.exists ? snap.data() : null;
        exists = !!(snap && snap.exists);
        docKeys = (d && Array.isArray(d.items) ? d.items.length : 0) + (d && d.done && typeof d.done === 'object' ? Object.keys(d.done).length : 0);
        // earlier versions kept a list of { k, at }
        for (const x of (d && Array.isArray(d.items) ? d.items : [])) if (x && typeof x.k === 'string') stored.set(safe(x.k), typeof x.at === 'string' ? x.at : '');
        const map = d && d.done && typeof d.done === 'object' ? d.done : {};
        for (const [k, at] of Object.entries(map)) { if (at == null || at === false) stored.delete(k); else stored.set(k, typeof at === 'string' ? at : ''); }
        if (!snap || !snap.metadata || snap.metadata.fromCache !== true) ready = true;
        redraw();
      }, () => { can = false; redraw(); });
    } catch (e) { can = false; ref = null; }
  })();
  const FATAL = ['invalid_argument', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error', 'revoked', 'quota_exceeded'];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // one write at a time; each sends the keys toggled since the last one. Merges only add keys (an untick is
  // stored as null), so past 1,000 keys the document is rewritten with the last 200 days' ticks instead.
  const MAX_KEYS = 1000;
  const write = () => {
    writing = writing.then(async () => {
      const sent = new Map(pending);
      if (!sent.size) return;
      const change = {};
      for (const [k, on] of sent) change[k] = on ? stored.get(k) || today() : null;
      const cut = new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10);
      const compact = () => ({ done: Object.fromEntries([...merged()].filter(([, at]) => !at || at >= cut).map(([k, at]) => [k, at || today()])) });
      const send = async () => {
        // before this viewer's first saved tick, another tab may have created the document: merge into it, don't replace it
        if (!exists) { const snap = await ref.get(); exists = !!(snap && snap.exists); }
        if (exists && docKeys + sent.size <= MAX_KEYS) { await ref.update({ done: change }); docKeys += sent.size; }
        else { const body = compact(); await ref.set(body); exists = true; docKeys = Object.keys(body.done).length; }
      };
      let err = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try { await send(); err = null; break; } catch (e) {
          err = e;
          const code = e && e.code;
          // a full document is refused like a write the viewer can't make: compact once before giving up
          if (code === 'invalid_argument' && exists && attempt === 0 && docKeys > 200) { docKeys = MAX_KEYS + 1; continue; }
          if (FATAL.includes(code)) break;
          await wait(code === 'resource_exhausted' ? 4000 + Math.random() * 2000 : 800 + Math.random() * 1200);
        }
      }
      if (!err) {
        exists = true;
        for (const [k, on] of sent) {
          if (on) stored.set(k, stored.get(k) || today()); else stored.delete(k);
          if (pending.get(k) === on) pending.delete(k);
        }
      } else {
        // not saved: undo these toggles; stop offering ticks only when writing can't work for this viewer
        for (const [k, on] of sent) if (pending.get(k) === on) pending.delete(k);
        const fatal = FATAL.includes(err && err.code);
        if (fatal) can = false;
        failed(fatal ? 'tickro' : 'tickfail');
      }
      redraw();
    });
  };
  return {
    keyOf,
    has: (r) => cur.has(keyOf(r)),
    can: () => can && ready && !!ref,
    toggle: (k) => {
      if (!ref || !can || !ready || !k) return;
      pending.set(k, !cur.has(k));
      redraw();
      write();
    },
  };
})();

// ---------- 1:1s ----------
// The person whose agenda shows: the one picked (an email, or "n:" + a Salesforce name), else the next 1:1.
// Only drawings and handlers on the 1:1s screen call these, so its datasets load only there.
OS.oo = (() => {
  const rowsOf = (id) => (OS.state(id) === 'ok' ? dash.data(id).data || [] : []);
  // the Salesforce user behind an email, by the rule oo_upcoming uses: of the active users with it, never one whose
  // name says it isn't a person (integration, API, sync, bot); prefer a name matching the email or the calendar name,
  // then one with a role or a manager; null when there is none
  const fold = (x) => String(x || '').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/ß/g, 'ss').replace(/[łŁ]/g, 'l').replace(/[đĐ]/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const toks = (x) => fold(x).split(/[^a-z]+/).filter(Boolean);
  const SYSTEM = /\b(integration|api|sync|bot|automation|service|system)\b/i;
  const userOf = (email, display) => {
    const rows = rowsOf('users_all').filter((u) => String(u.email || '').toLowerCase() === email && !SYSTEM.test(u.name || ''));
    if (rows.length <= 1) return rows[0] || null;
    const next = rowsOf('oo_upcoming').find((r) => r.email === email);
    const known = toks(email.split('@')[0]).concat(toks(display || (next && next.name)));
    const score = (u) => (toks(u.name).some((w) => known.includes(w)) ? 2 : 0) + (u.role || u.manager ? 1 : 0);
    return rows.slice().sort((a, b) => score(b) - score(a) || String(a.userId || '').localeCompare(String(b.userId || '')))[0];
  };
  // you: getUserInfo; when it couldn't be read, your own user found by your calendar's or Granola's email.
  // null while getUserInfo loads (then who is your manager or report is unknown, not "no one")
  const me = () => {
    const st = OS.state('sf_me');
    if (st === 'ok') return rowsOf('sf_me')[0] || null;
    if (st === 'loading') return null;
    const cal = rowsOf('cal_events').find((r) => r.calendar);
    const gr = rowsOf('gr_notes').find((r) => r.me);
    const email = (cal && cal.calendar) || (gr && gr.me) || '';
    const u = email ? userOf(String(email).toLowerCase()) : null;
    if (!u) return null;
    const m = u.manager ? rowsOf('users_all').find((x) => x.name === u.manager) : null;
    return { name: u.name, email: String(u.email || '').toLowerCase(), role: u.role || null, manager: u.manager || null, managerEmail: m ? String(m.email || '').toLowerCase() : null };
  };
  const who = () => {
    const p = String(dash.params().ooWho || '');
    if (p.startsWith('n:')) {
      const n = p.slice(2);
      const t = rowsOf('team_tree').find((r) => r.name === n);
      if (t && t.email) return t.email;
      const u = rowsOf('users_all').find((r) => r.name === n);
      return u && u.email ? String(u.email).toLowerCase() : p;
    }
    if (p) return p.toLowerCase();
    const up = rowsOf('oo_upcoming');
    return up.length ? up[0].email : '';
  };
  const nextFor = (email) => rowsOf('oo_upcoming').find((r) => r.email === email) || null;
  const nameOf = (email) => {
    if (!email) return '';
    if (email.startsWith('n:')) return email.slice(2);
    const t = rowsOf('team_tree').find((r) => r.email === email);
    if (t) return t.name;
    const n = nextFor(email);
    if (n && n.name) return n.name;
    const u = userOf(email);
    if (u) return u.name;
    return email.split('@')[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  };
  const when = (r) => {
    if (!r || !r.start) return '';
    const d = new Date(r.start);
    if (Number.isNaN(+d)) return '';
    const day0 = new Date(); day0.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - day0) / 864e5);
    const dayTxt = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return dayTxt + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  };
  // an agenda's numbers and talking points: the core ones, plus routing (oo_points_rr), selling activity (oo_points_act)
  // and a leader's conversion lines (oo_points_conv) once each has loaded; each orders after the ones before it within a severity
  const RANK = { high: 0, medium: 1, low: 2, '': 3 };
  const points = (email) => rowsOf('oo_points').concat(rowsOf('oo_points_rr'), rowsOf('oo_points_act'), rowsOf('oo_points_conv')).filter((r) => r.email === email)
    .sort((a, b) => (a.section === b.section ? 0 : a.section === 'numbers' ? -1 : 1) || (RANK[a.sev] ?? 3) - (RANK[b.sev] ?? 3) || a.order - b.order);
  // Who they are to you: your manager, someone who reports to you, RevOps (by role), EMEA sales (they have Salesforce
  // numbers), or none of these. ops: their agenda gets the EMEA update and RevOps work: RevOps colleagues always, your
  // manager and your reports when you are in RevOps. sales: true or false once oo_points has loaded, null while it
  // loads or when it couldn't load (the sales sections then show their own message). manager and report are null while
  // you aren't known yet (getUserInfo loading, or not readable and no fallback), so nothing claims "neither".
  const kind = (email) => {
    if (!email || email.startsWith('n:')) return null;
    const i = me();
    const u = userOf(email);
    const manager = i ? !!(i.managerEmail && i.managerEmail === email) : null;
    const report = i ? !!(i.name && u && u.manager === i.name) : null;
    const revops = !!(u && /REVOPS/i.test(u.role || ''));
    const youOps = !!(i && /REVOPS/i.test(i.role || ''));
    const sales = OS.state('oo_points') === 'ok' ? points(email).length > 0 : null;
    const known = manager !== null && report !== null;
    const label = [manager ? 'Your manager' : report ? 'Reports to you' : '', revops ? 'RevOps' : '', sales ? 'EMEA sales' : '',
      !u && sales === false && OS.state('users_all') === 'ok' ? 'Not in Salesforce' : u && known && !manager && !report && !revops && sales === false ? 'Not in EMEA sales or RevOps' : ''].filter(Boolean).join(' · ');
    return { manager, report, revops, sales, ops: revops || (youOps && !!(manager || report)), known, user: !!u, label };
  };
  // the agenda is built from what has loaded, so Copy, Send and Email all wait for the same sources: the points,
  // follow-ups, you and the users, and for a RevOps agenda the weekly summary's sources too
  const loading = (email) => {
    if (['oo_points', 'oo_points_rr', 'oo_followups', 'sf_me', 'users_all'].some((id) => OS.state(id) === 'loading')) return true;
    const k = kind(email);
    return !!(k && k.ops && OS.summary && OS.summary.NUM.concat(OS.summary.OPS).some((id) => OS.state(id) === 'loading'));
  };
  // the EMEA update and RevOps work of an agenda: the weekly summary for all EMEA, without your own action items
  const OPS = {
    pipe: ['numbers', 'pipeline', 'teams'], cover: ['numbers', 'pipeline', 'coverage'], moves: ['numbers', 'pipeline', 'moves'],
    created: ['numbers', 'created', 'trend'], stuck: ['talk', 'pipeline', 'deals'], routing: ['talk', 'routing', 'people'],
    checks: ['talk', 'actions', 'checks'], leavers: ['talk', 'hiring', 'leavers'], leads: ['talk', 'leads', 'speed'],
    activity: ['talk', 'oneonone', 'activity'], books: ['talk', 'books', 'orphans'], engage: ['talk', 'books', 'engage'],
  };
  const ops = (sec) => (OS.summary ? OS.summary.lines({ region: 'All', mine: false }).lines : []).filter((l) => OPS[l.key] && OPS[l.key][0] === sec && (sec === 'numbers' || l.sev))
    .map((l) => ({ key: l.key, text: l.text, sev: l.sev || '', screen: OPS[l.key][1], view: OPS[l.key][2], na: / not available \(couldn't load\)$/.test(l.text) }));
  const lastOf = (email) => rowsOf('oo_followups').find((r) => r.email === email && r.kind === 'last') || null;
  const text = () => {
    const email = who();
    if (!email || email.startsWith('n:')) return '';
    const next = nextFor(email);
    const lines = ['1:1 with ' + nameOf(email) + (next ? ', ' + when(next) : '')];
    // follow-ups from the viewer's private Granola notes stay on their screen: the agenda is copied, emailed or sent to the colleague
    const fu = rowsOf('oo_followups').filter((r) => r.email === email && r.kind === 'item' && !r.priv && !OS.done.has(r));
    if (fu.length) {
      lines.push('', 'Follow-ups');
      for (const r of fu) lines.push(`- [ ] ${r.item}${r.owner ? ' (' + r.owner + ')' : ''}${r.due ? ', due ' + OS.shortDay(r.due) : ''}: ${r.meeting}, ${OS.shortDay(r.date)}`);
    }
    const last = lastOf(email);
    if (last && last.topics) {
      lines.push('', 'From last time (' + last.item + ', ' + OS.shortDay(last.date) + ')');
      for (const t of last.topics.split('\n')) lines.push('- ' + t);
    }
    const pts = points(email);
    const num = pts.filter((r) => r.section === 'numbers');
    const talk = pts.filter((r) => r.section === 'talk');
    // a leader's conversion lines join when they load: the copy, email and Send to Claude say so until then, or when they couldn't
    const cs = rowsOf('team_tree').some((t) => t.email === email && t.isLeader) ? OS.state('oo_points_conv') : 'ok';
    const conv = cs === 'loading' ? '- Conversion: still loading' : cs === 'error' || cs === 'connect' ? "- Conversion: not available (couldn't load)" : '';
    if (num.length || conv) { lines.push('', 'Numbers'); for (const r of num) lines.push('- ' + r.text); if (conv) lines.push(conv); }
    if (talk.length) { lines.push('', 'Talking points'); for (const r of talk) lines.push('- ' + r.text); }
    const k = kind(email);
    if (k && k.ops) {
      const en = ops('numbers'), et = ops('talk');
      if (en.length) { lines.push('', 'EMEA update'); for (const r of en) lines.push('- ' + r.text); }
      if (et.length) { lines.push('', 'RevOps work'); for (const r of et) lines.push('- ' + r.text); }
    }
    lines.push('', 'Anything else');
    return lines.join('\n');
  };
  return { rowsOf, who, nextFor, nameOf, when, text, points, kind, ops, lastOf, loading, userOf };
})();

// ---------- The agents' documents changed ----------
// A tiny bus. OS.hub, OS.sense and OS.lanes call changed() where they redraw, after one of the agents' documents or
// William's own reactions to it changed; the cockpit (os-cockpit.js) listens and redraws. on(fn) returns its own off().
OS.docs = (() => {
  const fns = new Set();
  return { on: (fn) => { fns.add(fn); return () => { fns.delete(fn); }; }, changed: () => { [...fns].forEach((fn) => { try { fn(); } catch (e) { /* a listener's own fault */ } }); } };
})();

// ---------- The Hub's summary (Today tab) ----------
// The RevOps Hub's worker writes one small document, hub/today, into this dashboard's database: counts, the top items,
// the brief's headline, its last run and the Hub's URL (docs/hub-spec.md §3). Read here only, with one subscription for
// the page's life: no connector call, nothing written, nothing asked of Claude. Without a database the tab says so.
OS.hub = (() => {
  let doc = null, state = 'loading'; // loading | nodb | missing | ok | error
  // William's own actions have answered once, or never will (no database, no user): until then a count may still drop
  let answered = false;
  const DRAWS = ['hub-count', 'hub-badge', 'hub-top', 'hub-brief', 'hub-run', 'hub-links', 'hub-note'];
  // the drawings read the state when they draw; a redraw before they are registered is skipped, not an error
  const redraw = () => { DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not registered yet */ } }); OS.docs.changed(); };
  // a document holding only the Hub's URL (seeded before the first run) still reads as "has not run yet"
  const summarised = (d) => !!d && typeof d === 'object' && (!!d.counts || !!d.lastRun || Array.isArray(d.top) || !!d.brief);
  const set = (s, d) => { state = s; doc = d && typeof d === 'object' ? d : null; redraw(); };
  (async () => {
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') { state = 'nodb'; answered = true; return; }
      const db = await c.use('db');
      if (!db) { answered = true; set('nodb', null); return; }
      watch(db.doc('hub/today'), (snap) => {
        const d = snap && snap.exists ? snap.data() : null;
        set(summarised(d) ? 'ok' : 'missing', d);
      }, () => set('error', null));
      // William's own Done / Snooze / Dismiss from this tab live in his private part of this database until the Hub's
      // worker applies them to the Hub at its next run and clears them (hub/worker-prompt.md, step 0)
      const user = await c.use('user');
      const uid = user ? await user.id() : null;
      if (uid) {
        actRef = db.doc('data/users/' + uid + '/hub-actions');
        watch(actRef, (snap) => {
          const d = snap && snap.exists ? snap.data() : null;
          acts = d && d.actions && typeof d.actions === 'object' ? { ...d.actions } : {};
          canAct = true; answered = true; redraw();
        }, () => { canAct = false; answered = true; redraw(); });
      } else { answered = true; redraw(); }
    } catch (e) { answered = true; if (state === 'loading') set('nodb', null); else redraw(); }
  })();
  let actRef = null, acts = {}, canAct = false, actWriting = Promise.resolve();
  // one write at a time; the whole small document each time (only William writes it, the worker clears applied entries)
  const act = (id, action, title) => {
    if (!actRef || !canAct || !id) return;
    const next = { ...acts };
    if (action) {
      const e = { action, at: new Date().toISOString(), title: String(title || '').slice(0, 90) };
      if (action === 'snoozed') e.until = new Date(Date.now() + 864e5).toISOString();
      next[id] = e;
    } else delete next[id];
    acts = next; redraw();
    actWriting = actWriting.then(() => actRef.set({ actions: next, updatedAt: new Date().toISOString() })).catch(() => { canAct = false; redraw(); });
  };
  // a time as the viewer reads it: "07:13" today, "yesterday 07:13", else "Tue 4 Nov, 07:13"
  const when = (iso) => {
    const t = Date.parse(iso || '');
    if (!Number.isFinite(t)) return '';
    const d = new Date(t), now = new Date();
    const key = (x) => x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate();
    const hm = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (key(d) === key(now)) return hm;
    if (key(d) === key(new Date(now.getTime() - 864e5))) return 'yesterday ' + hm;
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + hm;
  };
  const counts = () => (doc && doc.counts && typeof doc.counts === 'object' ? doc.counts : null);
  const top12 = () => (doc && Array.isArray(doc.top) ? doc.top.filter((x) => x && typeof x === 'object' && typeof x.id === 'string').slice(0, 12) : []);
  return { state: () => state, doc: () => doc, counts, top: top12, when, DRAWS, act, acted: (id) => acts[id] || null, acts: () => acts, canAct: () => canAct, ready: () => answered };
})();

// ---------- Instinct and Muse (top of Today) ----------
// Prepared by the Hub's sense task (hub/sense-worker.md) into hub/instinct (what changed and needs a look: alerts,
// watches and good news, each with evidence and a prepared action) and hub/muse (two or three ideas a morning, with the
// numbers, a first step and a challenge). William's reactions (got it, not useful, keep, sent) live in his private
// data/users/<id>/sense-acts; the task reads "not useful" to learn what to stop raising. Nothing here sends anything.
// The departments' agents (the cockpit's other rooms) each write one document of the same kind, hub/<agent's id>:
// { at, status: ok|partial|error, trial, run, scope, items: up to 4 like Instinct's }. They are read here too, and
// William's reactions to their items are kept in the same sense-acts. The cockpit shows them (os-cockpit.js, and the
// ck-lane drawing); the Instinct and Muse pane does not.
OS.sense = (() => {
  const PANE = ['instinct', 'muse'], DEPT = ['sweeper', 'accounts', 'forecast', 'renewals', 'prep'];
  const docs = {}, state = {};
  for (const k of PANE.concat(DEPT)) { docs[k] = null; state[k] = 'loading'; }
  const nodb = () => { for (const k of Object.keys(state)) state[k] = 'nodb'; };
  let acts = {}, ref = null, canWrite = false, writing = Promise.resolve();
  let answered = false; // William's reactions have answered once, or never will (no database, no user)
  // the pane, and the cockpit's lane at once: a card William has just handled goes without waiting for the cockpit
  const redraw = () => { ['sense', 'ck-lane'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not registered yet */ } }); OS.docs.changed(); };
  // A department's document is a run's result when it says when or how the run ended, or lists items. A run that
  // failed may leave no items and must read "failed"; a document with none of the three is a placeholder, and its
  // agent has not run yet.
  const ran = (d) => Array.isArray(d.items) || [d.at, d.status].some((v) => typeof v === 'string' && !!v);
  (async () => {
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') { nodb(); answered = true; return; }
      const db = await c.use('db');
      if (!db) { nodb(); answered = true; redraw(); return; }
      for (const k of PANE.concat(DEPT)) {
        watch(db.doc('hub/' + k), (snap) => {
          const d = snap && snap.exists ? snap.data() : null;
          docs[k] = d && typeof d === 'object' && (DEPT.includes(k) ? ran(d) : Array.isArray(d.items)) ? d : null;
          state[k] = docs[k] ? 'ok' : 'missing';
          if (DEPT.includes(k)) OS.docs.changed(); else redraw(); // the pane shows none of a department's document
        }, () => { state[k] = 'error'; if (DEPT.includes(k)) OS.docs.changed(); else redraw(); });
      }
      const user = await c.use('user');
      const uid = user ? await user.id() : null;
      if (!uid) { answered = true; redraw(); return; }
      ref = db.doc('data/users/' + uid + '/sense-acts');
      watch(ref, (snap) => {
        const d = snap && snap.exists ? snap.data() : null;
        acts = d && d.acts && typeof d.acts === 'object' ? { ...d.acts } : {};
        canWrite = true; answered = true; redraw();
      }, () => { canWrite = false; answered = true; redraw(); });
    } catch (e) { nodb(); answered = true; redraw(); }
  })();
  const act = (id, a) => {
    if (!ref || !canWrite || !id) return;
    const next = { ...acts };
    if (a) next[id] = { action: a, at: new Date().toISOString() }; else delete next[id];
    acts = next; redraw();
    writing = writing.then(() => ref.set({ acts: next, updatedAt: new Date().toISOString() })).catch(() => { canWrite = false; redraw(); });
  };
  // the first 12 of Instinct's and Muse's; the first 4 of a department agent's, so that what the cockpit counts is what it shows.
  // A department agent's item needs an id that is not empty: William's reactions are kept by id, so one without could
  // never be handled, and its count would never drop.
  const items = (k) => (docs[k] && Array.isArray(docs[k].items) ? docs[k].items.filter((x) => x && typeof x === 'object' && typeof x.id === 'string' && (!!x.id || !DEPT.includes(k))).slice(0, DEPT.includes(k) ? 4 : 12) : []);
  // What the cockpit's lane shows of a department agent's document, and what its chip leads to: the items William has
  // not handled, and those he sent on. None before his reactions have answered (one he had handled would show and
  // go), nor while the document can't be read (its chip says "no data", and counts nothing).
  const cards = (k) => (answered && DEPT.includes(k) && state[k] === 'ok' ? items(k).filter((x) => { const did = acts[x.id]; return !did || did.action === 'sent'; }) : []);
  return { state: (k) => state[k], doc: (k) => docs[k], items, cards, act, acted: (id) => acts[id] || null, canWrite: () => canWrite, ready: () => answered, redraw };
})();

// ---------- Decide and For Leo ----------
// Both lists are prepared by the Hub's decisions task (hub/decisions-worker.md) into two documents of this dashboard's
// database: hub/decisions (yes/no decisions, each with a recommendation, the evidence and what each answer does) and
// hub/leo (recommendations for Leonard, with their numbers). William's answers and Leo actions are kept in his private
// part of the database (data/users/<id>/decisions, data/users/<id>/leo-acts) until the task applies them. Nothing here
// sends anything: a message goes through Claude beside the page, which shows it and waits for his OK.
OS.lanes = (() => {
  const docs = { decisions: null, leo: null }, state = { decisions: 'loading', leo: 'loading' };
  let answers = {}, leoActs = {}, canWrite = false, writing = Promise.resolve();
  // William's answers and his Leo actions have each answered once, or never will (no database, no user)
  const known = { answers: false, leo: false };
  const refs = {}, pack = new Set();
  const DRAWS = ['dec-list', 'dec-done', 'dec-badge', 'dec-note', 'dec-at', 'leo-list', 'leo-badge', 'leo-note', 'leo-at', 'leo-pack-n'];
  const redraw = () => {
    DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not registered yet */ } });
    document.querySelectorAll('[data-leo-pack]').forEach((b) => { b.disabled = !pack.size || !OS.ask.can(); });
    OS.docs.changed();
  };
  (async () => {
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') { state.decisions = state.leo = 'nodb'; known.answers = known.leo = true; return; }
      const db = await c.use('db');
      if (!db) { state.decisions = state.leo = 'nodb'; known.answers = known.leo = true; redraw(); return; }
      for (const k of ['decisions', 'leo']) {
        watch(db.doc('hub/' + k), (snap) => {
          const d = snap && snap.exists ? snap.data() : null;
          docs[k] = d && typeof d === 'object' && Array.isArray(d.items) ? d : null;
          state[k] = docs[k] ? 'ok' : 'missing'; redraw();
        }, () => { state[k] = 'error'; redraw(); });
      }
      const user = await c.use('user');
      const uid = user ? await user.id() : null;
      if (!uid) { known.answers = known.leo = true; redraw(); return; }
      refs.answers = db.doc('data/users/' + uid + '/decisions');
      refs.leo = db.doc('data/users/' + uid + '/leo-acts');
      watch(refs.answers, (snap) => {
        const d = snap && snap.exists ? snap.data() : null;
        answers = d && d.answers && typeof d.answers === 'object' ? { ...d.answers } : {};
        canWrite = true; known.answers = true; redraw();
      }, () => { canWrite = false; known.answers = true; redraw(); });
      watch(refs.leo, (snap) => {
        const d = snap && snap.exists ? snap.data() : null;
        leoActs = d && d.acts && typeof d.acts === 'object' ? { ...d.acts } : {};
        known.leo = true; redraw();
      }, () => { known.leo = true; redraw(); });
    } catch (e) { state.decisions = state.leo = 'nodb'; known.answers = known.leo = true; redraw(); }
  })();
  // one write at a time; the whole small document each time (only William writes it; the task clears what it applied)
  const save = (ref, key, map) => { writing = writing.then(() => ref.set({ [key]: map, updatedAt: new Date().toISOString() })).catch(() => { canWrite = false; redraw(); }); };
  const answer = (id, a) => {
    if (!refs.answers || !canWrite || !id) return;
    const next = { ...answers };
    if (a === 'yes' || a === 'no') next[id] = { answer: a, at: new Date().toISOString() }; else delete next[id];
    answers = next; redraw(); save(refs.answers, 'answers', next);
  };
  const leoAct = (id, a) => {
    if (!refs.leo || !canWrite || !id) return;
    const next = { ...leoActs };
    if (a) next[id] = { action: a, at: new Date().toISOString() }; else delete next[id];
    leoActs = next; pack.delete(id); redraw(); save(refs.leo, 'acts', next);
  };
  const items = (k) => (docs[k] ? docs[k].items.filter((x) => x && typeof x === 'object' && typeof x.id === 'string').slice(0, 40) : []);
  // the For Leo pack: the ticked recommendations as one direct message to Leo, through Claude beside the page
  const leoTo = () => { const t = docs.leo && docs.leo.to; return t && typeof t.slackId === 'string' && /^[UW][A-Z0-9]{6,}$/.test(t.slackId) ? t : null; };
  // Swedish for Leo; English (each item's `en`) for a wider group, sent where William says
  const enOf = (x, f) => (x && x.en && typeof x.en[f] === 'string' && x.en[f] ? x.en[f] : '');
  const packText = (lang) => {
    const list = items('leo').filter((x) => pack.has(x.id));
    const d = docs.leo || {};
    const intro = lang === 'en' ? (typeof d.packIntroEn === 'string' ? d.packIntroEn : 'A few things from EMEA RevOps:')
      : (typeof d.packIntro === 'string' ? d.packIntro : 'Hej Leo, några saker från RevOps:');
    return intro + '\n\n' + list.map((x, i) => (i + 1) + '. ' + String((lang === 'en' ? enOf(x, 'pack') || enOf(x, 'headline') : '') || x.pack || x.headline || '')).join('\n');
  };
  const sendPack = (lang) => {
    const to = leoTo(); const ids = [...pack];
    if (!ids.length || !OS.ask.can() || (lang !== 'en' && !to)) return;
    if (lang === 'en') {
      OS.ask.send(OS.ask.data('In English: ' + ids.length + ' recommendation' + (ids.length === 1 ? '' : 's'),
        'Here is an English version of these RevOps recommendations for a wider group. Ask me which channel or people to send it to, then show me the message and the recipients and send only after my OK.\n\n' + packText('en'),
        { kind: 'leo_pack_en', items: ids.join(',') }, 'cut to fit; the full pack is in the For Leo tab')).then(() => {}, () => {});
      return;
    }
    const data = OS.ask.data('Till Leo: ' + ids.length + (ids.length === 1 ? ' rekommendation' : ' rekommendationer'),
      'Send this Slack message as me, exactly as written, as a direct message to ' + (to.name || 'Leo') + ' (' + to.slackId + '). Show me the message and the recipient first and send only after my OK. When it has gone, tell me so I can mark these sent.\n\n' + packText('sv'),
      { kind: 'leo_pack', items: ids.join(',') }, 'cut to fit; the full pack is in the For Leo tab');
    OS.ask.send(data).then(() => { ids.forEach((id) => leoAct(id, 'sent')); }, () => {});
  };
  onDoc('click', 'leoPack', (e) => { const b = e.target && e.target.closest ? e.target.closest('[data-leo-pack]') : null; if (b && !b.disabled) sendPack(b.dataset.leoPack === 'en' ? 'en' : 'sv'); });
  return { state: (k) => state[k], doc: (k) => docs[k], items, answer, answered: (id) => answers[id] || null, leoAct, leoActed: (id) => leoActs[id] || null,
    canWrite: () => canWrite, ready: () => known.answers && known.leo, inPack: (id) => pack.has(id), togglePack: (id) => { if (pack.has(id)) pack.delete(id); else pack.add(id); redraw(); }, packSize: () => pack.size, packText, sendPack, leoTo, enOf, redraw };
})();

// ---------- Monday (the weekly review, for the Monday meeting with Leo) ----------
// The scheduled Monday review (hub/weekly-review-worker.md) keeps a copy of what it posted in hub/weekly of this
// dashboard's database: { at, week, parent, sections: [{ name, text }], slack }. The Monday tab shows five of its
// sections in the meeting's order; Hiring and Ramp stand together as Street capacity, Call quality is left out.
// Read here only, with one subscription for the page's life: nothing written, nothing sent, nothing asked of Claude.
// The cockpit's Review chip reads the same document from here (raw(), and OS.docs says when it changed), so the page
// holds one subscription to hub/weekly, not two.
// Each text is the task's markdown. It is taken apart here into plain values (md) and built with textContent in
// os-draw.js: bold, tables, paragraphs and line breaks only. Whatever else it holds is shown as the text it is.
OS.weekly = (() => {
  // raw: the document as it is, whatever it holds (the cockpit asks only whether it is there, when, and if it was posted)
  let doc = null, raw = null, state = 'loading'; // loading | nodb | missing | ok | error
  const DRAWS = ['mon-at', 'mon-body', 'mon-note'];
  const ORDER = [['PG', ['PG']], ['Productivity', ['Productivity']], ['Street capacity', ['Hiring', 'Ramp']], ['Stage progression', ['Stage progression']], ['W/L', ['W/L']]];
  const redraw = () => { DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not registered yet */ } }); OS.docs.changed(); };
  const text = (v) => (typeof v === 'string' ? v.slice(0, 60000) : '');
  const secs = (d) => (d && Array.isArray(d.sections) ? d.sections.filter((x) => x && typeof x === 'object' && typeof x.name === 'string' && text(x.text).trim()) : []);
  const mine = (d, name) => secs(d).find((x) => x.name.trim().toLowerCase() === name.toLowerCase()) || null;
  // written: it holds the parent's words or one of the five sections. A document with neither reads "not written yet".
  const written = (d) => !!d && typeof d === 'object' && (!!text(d.parent).trim() || ORDER.some((g) => g[1].some((n) => mine(d, n))));
  const set = (s, d) => { state = s; raw = d && typeof d === 'object' ? d : null; doc = s === 'ok' ? raw : null; redraw(); };
  (async () => {
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') { state = 'nodb'; return; }
      const db = await c.use('db');
      if (!db) { set('nodb', null); return; }
      watch(db.doc('hub/weekly'), (snap) => {
        const d = snap && snap.exists ? snap.data() : null;
        set(written(d) ? 'ok' : 'missing', d);
      }, () => set('error', null));
    } catch (e) { if (state === 'loading') set('nodb', null); }
  })();
  // **bold** and nothing else: [{ b, s }]. A pair of stars that closes nothing stays as it is written.
  const inline = (s) => {
    const out = [], re = /\*\*(\S(?:.*?\S)??)\*\*/g; let at = 0, m;
    while ((m = re.exec(s))) { if (m.index > at) out.push({ b: false, s: s.slice(at, m.index) }); out.push({ b: true, s: m[1] }); at = m.index + m[0].length; }
    if (at < s.length) out.push({ b: false, s: s.slice(at) });
    return out;
  };
  const plain = (s) => inline(s).map((x) => x.s).join('').trim();
  // a figure, or figures joined by " / " or " · " ("41 / $1.2M", "12%", "3.4x"); a cell that is one is set to the right
  const figure = (v) => v.split(/\s*[\/·]\s*/).every((p) => /^[-+−]?[$€£]?\d[\d.,]*\s?(?:[KMBkmx]|bn|pp)?%?$/.test(p));
  const blank = (v) => /^(?:|[-–—]|n\/a)$/i.test(v);
  const isRow = (l) => /^\|.*\|/.test(l.trim());
  // the cells of a row; a pipe written \| is a cell's own
  const cells = (l) => (l.trim().replace(/^\|/, '').replace(/(^|[^\\])\|$/, '$1').match(/(?:\\.|[^|\\])*(?:\||$)/g) || []).slice(0, -1).map((c) => c.replace(/\|$/, '').replace(/\\\|/g, '|').trim());
  const rule = (r) => r.length > 0 && r.every((c) => /^:?-+:?$/.test(c));
  // a run of lines that open and close with a pipe is a table. Its second line, when it is the rule (|---|---|), makes
  // the first the head. Rows are as long as the longest: a short one is filled out with empty cells.
  const table = (lines) => {
    let rows = lines.slice(0, 400).map(cells), head = null;
    if (rows.length > 1 && rule(rows[1])) { head = rows[0]; rows = rows.slice(2); } else if (rule(rows[0])) rows = rows.slice(1);
    const n = Math.min(24, Math.max(head ? head.length : 0, ...rows.map((r) => r.length)));
    const fill = (r) => Array.from({ length: n }, (_, i) => (i < r.length ? r[i] : ''));
    rows = rows.map(fill);
    const num = Array.from({ length: n }, (_, i) => { const col = rows.map((r) => plain(r[i])).filter((v) => !blank(v)); return col.length > 0 && col.every(figure); });
    return { t: 'table', head: head ? fill(head) : null, rows, num };
  };
  // the text as blocks: { t: 'p', lines } for lines that follow each other, { t: 'table', head, rows, num }
  const md = (src) => {
    const out = []; let para = null, tbl = null;
    const end = () => { if (para) out.push({ t: 'p', lines: para }); if (tbl) out.push(table(tbl)); para = tbl = null; };
    for (const raw of text(src).split(/\r?\n/)) {
      const l = raw.trim();
      if (!l) end();
      else if (isRow(l)) { if (para) end(); (tbl = tbl || []).push(l); }
      else { if (tbl) end(); (para = para || []).push(l); }
    }
    end();
    return out;
  };
  // one section: its title line's own words (after the bold title), the "What moved:" line, the last "Watch:" line
  // and whatever follows it, and the rest as blocks
  const part = (x) => {
    let lines = text(x.text).split(/\r?\n/), cap = '', moved = '', watch = '';
    while (lines.length && !lines[0].trim()) lines.shift();
    const title = lines.length ? /^\*\*(.+?)\*\*(.*)$/.exec(lines[0].trim()) : null;
    if (title && !isRow(lines[0]) && !/^\*\*(?:what moved|watch)\s*:/i.test(lines[0].trim())) { cap = title[2].replace(/^[\s:–—-]+/, '').trim(); lines.shift(); }
    const label = (w) => new RegExp('^(?:\\*\\*)?' + w + '\\s*:(?:\\*\\*)?\\s*', 'i');
    const mi = lines.findIndex((l) => label('what moved').test(l.trim()));
    if (mi >= 0) moved = lines.splice(mi, 1)[0].trim().replace(label('what moved'), '');
    let wi = -1; lines.forEach((l, i) => { if (label('watch').test(l.trim())) wi = i; });
    if (wi >= 0 && !lines.slice(wi).some(isRow)) watch = lines.splice(wi).map((l) => l.trim()).filter(Boolean).join(' ').replace(label('watch'), '');
    return { name: x.name.trim(), cap, moved, watch, blocks: md(lines.join('\n')) };
  };
  // the tab's five headings in order, each with the sections the document has for it (none: the heading says so)
  const groups = () => ORDER.map(([label, names]) => ({ label, sub: names.length > 1, parts: names.map((n) => mine(doc, n)).filter(Boolean).map(part) }));
  // "Mon 30 Nov, 07:46" as the viewer's clock has it; this: it was written on the Monday of the week that is now
  const stamp = () => {
    const t = Date.parse((doc && typeof doc.at === 'string' && doc.at) || '');
    if (!Number.isFinite(t)) return { text: '', this: false };
    const d = new Date(t), mon = new Date();
    mon.setDate(mon.getDate() - (mon.getDay() + 6) % 7);
    const key = (x) => x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate();
    return { text: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), this: key(d) === key(mon) };
  };
  return { state: () => state, doc: () => doc, raw: () => raw, md, inline, groups, parent: () => md(doc ? doc.parent : ''), stamp, DRAWS, ORDER };
})();

// ---------- App shell ----------
(() => {
  // Today first: the Hub's summary and the greeting hero; a link with no screen opens it
  const SCREENS = ['today', 'decide', 'leo', 'monday', 'home', 'actions', 'oneonone', 'pipeline', 'created', 'hiring', 'routing', 'books', 'leads'];
  const view = { actions: 'meetings', oneonone: 'upcoming', pipeline: 'teams', created: 'trend', hiring: 'joiners', routing: 'people', books: 'reps', leads: 'speed' };
  // a link ends in #screen or #screen-view
  const [hashScreen, hashView] = location.hash.slice(1).split('-');
  let screen = SCREENS.includes(hashScreen) ? hashScreen : 'today';
  if (hashView && view[screen] && document.querySelector('[data-view-panel="' + screen + ':' + hashView + '"]')) view[screen] = hashView;
  const link = () => dash.setLink(view[screen] ? screen + '-' + view[screen] : screen);
  let lastPerson = null;

  // 1:1s › Agendas: which fixed sentences and sections show, and whether Copy and Send wait. From apply(), so a screen
  // or view switch with the data already loaded gets it right too (reading the 1:1 data loads it, on that screen only)
  const syncAgenda = () => {
    if (!(screen === 'oneonone' && view.oneonone === 'upcoming')) return;
    const who = OS.oo.who();
    const ready = OS.state('oo_upcoming') !== 'loading';
    const booked = who && !who.startsWith('n:') ? OS.oo.nextFor(who) : null;
    const hasLast = !!who && OS.oo.rowsOf('oo_followups').some((r) => r.email === who && r.kind === 'last');
    const hasTopics = !!who && OS.oo.rowsOf('oo_followups').some((r) => r.email === who && r.kind === 'last' && r.topics);
    const hasPriv = !!who && OS.oo.rowsOf('oo_followups').some((r) => r.email === who && r.kind === 'item' && r.priv && !OS.done.has(r));
    document.querySelectorAll('[data-oo-note]').forEach((n) => {
      const k = n.dataset.ooNote;
      n.hidden = !((k === 'pick' && ready && !who) || (k === 'nobooking' && who && ready && !booked && OS.state('oo_upcoming') === 'ok') || (k === 'last' && hasLast) || (k === 'topics' && hasTopics) || (k === 'private' && hasPriv));
    });
    // which sections the agenda has: the Salesforce numbers and talking points of EMEA sales, the EMEA update and
    // RevOps work for RevOps colleagues (and your manager and reports when you are in RevOps), or a note that it has
    // your notes only
    const rel = who ? OS.oo.kind(who) : null;
    document.querySelectorAll('[data-oo-sec]').forEach((n) => {
      const sec = n.dataset.ooSec;
      n.hidden = sec === 'sales' ? !!(rel && rel.sales === false) : sec === 'ops' ? !(rel && rel.ops)
        : sec === 'none' ? !(rel && rel.user && rel.known && !rel.ops && rel.sales === false)
          : sec === 'nosf' ? !(rel && !rel.user && rel.sales === false && OS.state('users_all') === 'ok') : n.hidden;
    });
    // the agenda is built from what has loaded, so Copy, Send and Email wait for the same sources (OS.oo.loading)
    const agendaLoading = OS.oo.loading(who);
    document.querySelectorAll('[data-copy-agenda], [data-ask-agenda]').forEach((b) => { b.disabled = !who || who.startsWith('n:') || agendaLoading; });
  };
  const apply = () => {
    const person = dash.params().person || '';
    document.querySelectorAll('[data-page]').forEach((s) => { s.hidden = s.dataset.page !== screen; });
    document.querySelectorAll('[data-nav-item]').forEach((b) => {
      if (b.dataset.nav === screen) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-view-panel]').forEach((p) => {
      const [s, v] = p.dataset.viewPanel.split(':');
      p.hidden = view[s] !== v;
    });
    document.querySelectorAll('[data-view-tab]').forEach((t) => {
      const [s, v] = t.dataset.viewTab.split(':');
      t.setAttribute('aria-selected', String(view[s] === v));
    });
    document.querySelectorAll('[data-seg-views]').forEach((g) => { g.hidden = !g.dataset.segViews.split(' ').includes(screen + ':' + view[screen]); });
    convApply();
    // figures that stay all EMEA say so whenever a scope is picked: on the scope pill, or with Created opps › Conversion's
    // Field · SMB switch, which sits above the Created figures (all EMEA on every view). Here, so a view switch updates it
    const sp = dash.params(), seg = screen === 'created' && view.created === 'conversion' && (sp.cvSeg || 'all') !== 'all';
    document.querySelectorAll('[data-scope-tag]').forEach((n) => { n.hidden = !(sp.mgr || (sp.region && sp.region !== 'All') || seg); });
    document.querySelectorAll('[data-detail]').forEach((d) => { d.hidden = !person; });
    document.querySelectorAll('.app').forEach((a) => a.classList.toggle('has-detail', !!person && !!a.querySelector('[data-detail]')));
    // the note above the activity tables of the view on screen, only when there is something to say: here rather than in
    // onData, so a screen or view switch with the data already loaded gets it right too
    document.querySelectorAll('[data-act-access]').forEach((n) => { if (n.dataset.actAccess === screen + ':' + view[screen]) n.hidden = !OS.actNote(n.dataset.ctx || 'activity'); });
    syncAgenda();
  };

  // Created opps › Conversion: the Field · SMB switch only at All EMEA, the scope note's sentence for the scope picked, and the
  // clean-up chip only when there is a clean-up quarter. conv_mgr, conv_cohorts and conv_closeout are read only while the
  // view is open (reading them loads them); apply() and onData both run this, since they can load after the pick.
  const convApply = () => {
    const p = dash.params(), mgr = p.mgr || '', reg = p.region || 'All', open = screen === 'created' && view.created === 'conversion';
    document.querySelectorAll('[data-cv-segs]').forEach((g) => { if (mgr || reg !== 'All') g.hidden = true; });
    const row = (id, pick) => (open && OS.state(id) === 'ok' ? (dash.data(id).data || []).find(pick) || null : null);
    const mt = mgr ? row('conv_mgr', (r) => r.manager === mgr) : null;
    // a team or a segment: compared with its peers ('team'), or, with no fair peers (the segments, SMB, Engagement,
    // Leadership), with its own earlier quarters only ('self')
    const scope = reg !== 'All' ? reg : p.cvSeg === 'field' ? 'S|Field' : p.cvSeg === 'smb' ? 'S|SMB' : 'All';
    const sr = scope === 'All' ? null : row('conv_cohorts', (r) => r.key === scope + '|New Business');
    const peers = sr ? !!sr.peerLabel : !scope.startsWith('S|');
    const k = mgr ? 'mgr' : reg === 'BDR' ? 'bdr' : scope !== 'All' ? (peers ? 'team' : 'self') : 'all';
    document.querySelectorAll('[data-cv-note-k]').forEach((n) => { const x = n.dataset.cvNoteK; n.hidden = !(x === k || (x === 'bdr' && mt && mt.team === 'BDR')); });
    const co = row('conv_closeout', (r) => r.key === 'All');
    document.querySelectorAll('[data-cv-clean]').forEach((b) => { b.hidden = !(co && co.closeoutQs && co.closeoutQs.length); });
  };

  const toTop = () => document.querySelectorAll('.app-main').forEach((m) => { const t = m.getBoundingClientRect().top; if (t < 0 || t > innerHeight / 2) m.scrollIntoView({ block: 'start' }); });
  const go = (s, v) => {
    if (!SCREENS.includes(s)) return;
    screen = s;
    if (v && view[s]) view[s] = v;
    apply();
    link();
    toTop();
  };

  // Granola window: dates relative to today, in local time
  const isoLocal = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const windowParams = (n) => {
    const now = new Date();
    return { grWindow: n, gr_since: isoLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n)), gr_until: isoLocal(now) };
  };
  (() => {
    const p = dash.params();
    const n = [7, 30, 90].includes(+p.grWindow) ? +p.grWindow : 30;
    const want = windowParams(n);
    const now = new Date();
    want.cal_from = isoLocal(now) + 'T00:00:00';
    want.cal_to = isoLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14)) + 'T00:00:00';
    Object.assign(want, OS_MON_DATES(Date.now()));
    if (Object.keys(want).some((k) => String(p[k]) !== String(want[k]))) dash.setParams(want);
  })();

  // copy to clipboard with a short status
  let toastTimer = null;
  const toast = (ok, from) => {
    const scope = (from && from.closest('.app-detail')) ? '.app-detail' : '.app-main';
    const kind = typeof ok === 'string' ? ok : ok ? 'ok' : 'fail';
    document.querySelectorAll('[data-toast]').forEach((t) => { t.hidden = !(t.closest(scope) && t.dataset.toast === kind); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => document.querySelectorAll('[data-toast]').forEach((t) => { t.hidden = true; }), 2200);
  };
  const copy = (text, btn) => {
    const done = (ok) => {
      toast(ok, btn);
      if (btn && ok) { btn.classList.add('is-copied'); setTimeout(() => btn.classList.remove('is-copied'), 1500); }
    };
    try {
      navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    } catch (e) { done(false); }
  };
  const actionRows = () => {
    if (OS.state('gr_actions') !== 'ok') return [];
    const own = dash.params().grOwner || 'all';
    const one = !!dash.params().gr11;
    const late = !!dash.params().grDue;
    return OS.searchFilter('act-list', (dash.data('gr_actions').data || [])
      .filter((r) => !r.done && !OS.done.has(r) && (!one || r.oneOnOne) && (!late || r.dueStatus) && (own === 'all' || (own === 'foryou' ? r.forYou : r.bucket === own))), ['item', 'detail', 'owner', 'meeting']);
  };
  const checklist = () => actionRows().map((r) => `- [ ] ${r.item}${r.owner ? ' (' + r.owner + ')' : ''}${r.due ? ', due ' + OS.shortDay(r.due) : ''}: ${r.meeting}, ${OS.shortDay(r.date)}`).join('\n');
  const personRowNow = () => {
    const p = dash.params().person;
    if (!p || OS.state('person') !== 'ok') return null;
    return (dash.data('person').data || []).find((r) => r.name === p) || null;
  };

  const focusPanel = () => requestAnimationFrame(() => document.querySelectorAll('[data-detail]').forEach((d) => {
    if (d.hidden) return;
    if (matchMedia('(max-width: 1180px)').matches) d.scrollIntoView({ block: 'start' });
    d.querySelectorAll('[data-close-person]').forEach((b) => b.focus({ preventScroll: true }));
  }));
  const closePanel = () => {
    dash.setParams({ person: '' });
    const last = lastPerson;
    requestAnimationFrame(() => {
      if (!last) return;
      const hit = [...document.querySelectorAll('[data-person]')].find((b) => b.dataset.person === last.name && (!last.draw || (b.closest('[data-draw]') || {}).dataset?.draw === last.draw));
      if (hit) hit.focus();
    });
  };
  const openPalette = () => {
    document.querySelectorAll('[data-palette]').forEach((p) => { p.hidden = false; });
    document.querySelectorAll('input[data-search="palette-list"]').forEach((inp) => { inp.value = ''; OS.queries['palette-list'] = ''; inp.focus(); });
    filterGos('');
    OS.redraw('palette-list');
  };
  const closePalette = () => document.querySelectorAll('[data-palette]').forEach((p) => { p.hidden = true; });
  // plain-text summaries for Slack: built from the data already loaded on screen
  const rowOf = (id, pick) => (OS.state(id) === 'ok' ? (dash.data(id).data || []).find(pick) || null : null);
  // the sources the weekly summary reads; Home loads them while it is open, and the copy button waits for them
  const SUMMARY = ['pipe_team', 'pipe_cover', 'conv_cohorts', 'conv_steps', 'conv_close', 'moves_kpi', 'cr_kpi', 'risk_kpi', 'rr_kpi', ...OS.CHECKS, 'leavers_core', 'leavers_leads', 'leavers_pools', 'ld_kpi', 'ld_kpi_rt', 'act_kpi', 'orphan_kpi', 'engagement_kpi', 'gr_actions'];
  // the checks a 1:1 agenda's RevOps work counts: all but the conversion ones, so it neither waits for nor loads them
  const OPS_CHECKS = OS.CHECKS.filter((id) => !/^checks_conv/.test(id));
  const failedSrc = (id) => ['error', 'connect'].includes(OS.state(id));
  // The weekly summary as lines, each with what it is about. Home's Copy summary reads it for the scope pill; the 1:1
  // agendas with an EMEA update (RevOps colleagues, and your manager and reports when you are in RevOps) read it for all
  // EMEA, without the conversion line and checks.
  const summaryLines = (sc) => {
    const p = dash.params();
    const mgr = sc ? sc.mgr || '' : p.mgr || '';
    const reg = sc ? sc.region || 'All' : p.region || 'All';
    const scope = mgr ? 'M|' + mgr : reg;
    const label = mgr ? mgr + "'s team" : (reg !== 'All' ? reg : 'EMEA');
    const pipeKey = mgr ? 'M|' + mgr : reg === 'All' ? 'All|All' : reg + '|All';
    const pipe = rowOf('pipe_team', (r) => r.key === pipeKey);
    const cr = rowOf('cr_kpi', () => true);
    const rr = rowOf('rr_kpi', (r) => r.region === scope);
    const orph = rowOf('orphan_kpi', () => true);
    const cov = rowOf('pipe_cover', (r) => r.key === pipeKey);
    const mv = rowOf('moves_kpi', (r) => r.region === scope);
    const rk = rowOf('risk_kpi', (r) => r.region === scope);
    // leavers: deals, renewals and accounts, plus leads and pool seats when those could be read
    const lv = OS.leaversIn(scope);
    const eng = rowOf('engagement_kpi', (r) => r.region === scope);
    const ld = rowOf('ld_kpi', (r) => r.region === scope);
    const ldRt = rowOf('ld_kpi_rt', (r) => r.region === scope);
    const act = rowOf('act_kpi', (r) => r.region === scope);
    const x = (v) => (v == null ? '—' : (Math.round(v * 10) / 10).toFixed(1) + '×');
    const signed = (v) => { const a = OS.usd(Math.abs(v)); return (a === '$0' ? '' : v < 0 ? '−' : '+') + a; };
    const n = (v, one, many) => OS.num(v) + ' ' + (v === 1 ? one : many);
    const na = (what, id) => (failedSrc(id) ? `• ${what}: not available (couldn't load)` : null);
    const lines = [];
    // sev: how much a line asks for (high, medium, low), from its counts; null when there is nothing to raise
    const add = (key, line, sev) => { if (line) lines.push({ key, text: line.replace(/^• /, ''), sev: / not available \(couldn't load\)$/.test(line) ? 'low' : sev || null }); };
    if (pipe) add('pipe', `• Pipeline this quarter: ${OS.usd(pipe.thisPipe)} open (commit ${OS.usd(pipe.thisCommit)}, best case ${OS.usd(pipe.thisBest)}), ${OS.usd(pipe.won)} closed won`);
    else add('pipe', na('Pipeline', 'pipe_team'));
    if (cov && cov.avgBookings > 0) add('cover', cov.aheadOfUsual
      ? `• Coverage: past a usual quarter already (${OS.usd(cov.wonSoFar)} won, ${OS.usd(cov.avgBookings)} usual); next quarter ${x(cov.coverageNext)}`
      : `• Coverage: ${OS.usd(cov.openThis)} open against ${OS.usd(cov.toGo)} still to win for a usual quarter (${x(cov.coverageThis)}); next quarter ${x(cov.coverageNext)}${cov.projectedThis != null ? `; expected ${OS.usd(cov.projectedThis)} at a ${OS.pct(cov.winRate)} win rate by ARR` : ''}`);
    else if (!cov) add('cover', na('Coverage', 'pipe_cover'));
    // conversion, New Business by count for the team that closed each deal; the 1:1 agendas' EMEA update leaves it out,
    // so they don't load it. With a manager picked the win rate is left out (it is per team); the rest covers their reports.
    if (!(sc && sc.mine === false)) {
      const cvh = rowOf('conv_cohorts', (r) => r.key === scope + '|New Business');
      if (cvh) {
        const cvc = mgr ? null : rowOf('conv_close', (r) => r.key === scope), cvs = rowOf('conv_steps', (r) => r.key === scope);
        const parts = [];
        if (cvc && cvc.winRate != null) parts.push(`New Business win rate by count ${OS.pct(cvc.winRate)} over the last 4 quarters (${OS.num(cvc.won4)} won, ${OS.num(cvc.lost4)} lost, by who closed them)`);
        if (cvh.y2q != null) {
          const prev = cvh.prevY2q != null ? `${cvh.prevCohort} ${OS.pct(cvh.prevY2q)}` : '';
          if (scope === 'All') parts.push(`of deals created in ${cvh.y2qCohort}, SMB won ${OS.pct(cvh.smbY2q)} within 2 quarters${cvh.smbPrevY2q != null ? ` (${cvh.prevCohort} ${OS.pct(cvh.smbPrevY2q)})` : ''} and Field ${OS.pct(cvh.fieldY2q)}${cvh.fieldPrevY2q != null ? ` (${cvh.prevCohort} ${OS.pct(cvh.fieldPrevY2q)})` : ''}, ${OS.pct(cvh.smbY2qOpen)} and ${OS.pct(cvh.fieldY2qOpen)} still open at 2 quarters (Field deals take longer: compare each segment with its own earlier quarters)`);
          else if (cvh.trendNote === 'mix') parts.push(`${OS.pct(cvh.y2q)} of deals created in ${cvh.y2qCohort} won within 2 quarters (motions mixed: not compared)`);
          else if (cvh.trendNote === 'few') parts.push(`${OS.pct(cvh.y2q)} of deals created in ${cvh.y2qCohort} won within 2 quarters (too few ${cvh.fewWhat} to compare: ${OS.num(cvh.fewN)} of ${OS.num(cvh.y2qN)})`);
          // a manager compared within one motion: the share of the deals compared, as their 1:1 agenda gives it
          else parts.push(`${OS.pct(cvh.y2q)} of the team's ${cvh.cmpWhat ? `${cvh.cmpWhat} created in ${cvh.y2qCohort} (${OS.num(cvh.y2qN)} of the ${OS.num(cvh.y2qAllN)} created)` : `deals created in ${cvh.y2qCohort}`} won within 2 quarters${prev || cvh.peerY2q != null ? ` (${[prev, cvh.peerLabel && cvh.peerY2q != null ? `${cvh.peerLabel} ${OS.pct(cvh.peerY2q)}` : ''].filter(Boolean).join('; ')})` : ''}`);
        }
        if (cvs && cvs.leakBand) parts.push(`leaks most at ${cvs.leakLabel.replace(/^S/, 's')} (${cvs.cmpWhat ? `${cvs.cmpWhat}: ` : ''}${OS.pct(cvs.leakRate)} vs ${OS.pct(cvs.leakExp)}, about ${n(cvs.leakBehind, 'deal', 'deals')} behind)`);
        if (cvh.staleOpen) parts.push(`${n(cvh.staleOpen, 'deal', 'deals')} created 3+ quarters ago still at stage 0–1`);
        const miss = [!mgr && failedSrc('conv_close') ? 'win rate' : '', failedSrc('conv_steps') ? 'leaks' : ''].filter(Boolean).join(' and ');
        if (parts.length || miss) add('conv', `• Conversion: ${parts.join('; ') || 'nothing to compare yet'}${miss ? ` (${miss} not available)` : ''}`);
      } else add('conv', na('Conversion', 'conv_cohorts'));
    }
    if (mv) add('moves', `• Last 7 days: ${OS.num(mv.won)} won (${OS.usd(mv.wonArr)}), ${OS.num(mv.lost)} lost (${OS.usd(mv.lostArr)}); ${n(mv.pushed, 'deal', 'deals')} (${OS.usd(mv.pushedArr)}) pushed out of this quarter, ${OS.num(mv.pulled)} pulled in; Commit ${signed(mv.netCommitArr)} net`);
    else add('moves', na('Last 7 days', 'moves_kpi'));
    if (cr) add('created', `• Created: ${OS.num(cr.thisWeekOpps)} opps this week (${OS.num(cr.lastWeekOpps)} last week), ${OS.num(cr.thisQOpps)} this quarter (all EMEA)`);
    else add('created', na('Created', 'cr_kpi'));
    if (rk) { if (rk.stuck) add('stuck', `• Stuck in stage: ${n(rk.stuck, 'deal', 'deals')} (${OS.usd(rk.stuckArr)}) closing this or next quarter, past twice the usual time in their stage`, 'medium'); }
    else add('stuck', na('Stuck in stage', 'risk_kpi'));
    if (rr) add('routing', `• Routing: ${n(rr.missing, 'rep', 'reps')} missing from a pool, ${n(rr.weekOne, 'joiner', 'joiners')} to add next week`, rr.missing ? 'high' : rr.weekOne ? 'low' : null);
    else add('routing', na('Routing', 'rr_kpi'));
    // a 1:1 agenda's RevOps work counts every check but the conversion ones, and says so: its link opens every area
    const chk = sc && sc.mine === false ? OPS_CHECKS : OS.CHECKS, chkName = sc && sc.mine === false ? 'Data checks outside Conversion' : 'Data checks';
    if (chk.some((id) => OS.state(id) === 'ok')) {
      const cs = OS.checkRows({ mgr, region: reg }, chk);
      const partial = chk.some((id) => failedSrc(id));
      add('checks', `• ${chkName}: ${OS.num(cs.length)} open, ${OS.num(cs.filter((c) => c.severity === 'high').length)} urgent${partial ? ' (some checks couldn\'t load)' : ''}`, cs.some((c) => c.severity === 'high') ? 'high' : cs.length ? 'medium' : partial ? 'low' : null);
    } else add('checks', na(chkName, 'checks'));
    if (lv) {
      const held = [lv.renewals ? n(lv.renewals, 'renewal', 'renewals') + ' (' + OS.usd(lv.renewalArr) + ' contract ARR)' : '', lv.deals ? n(lv.deals, 'open deal', 'open deals') : '',
        lv.leads ? n(lv.leads, 'open lead', 'open leads') : '', lv.accounts ? n(lv.accounts, 'active account', 'active accounts') : '',
        lv.emCustomers ? 'Engagement Manager on ' + n(lv.emCustomers, 'customer', 'customers') : '', lv.pools ? n(lv.pools, 'LeanData pool seat', 'LeanData pool seats') : ''].filter(Boolean);
      const unknown = [lv.leads === null ? 'leads' : '', lv.pools === null ? 'pool seats' : ''].filter(Boolean).join(' and ');
      if (lv.people && held.length) add('leavers', `• Leavers: ${n(lv.people, 'person who left still holds', 'people who left still hold')} ${held.join(', ')}${unknown ? ` (${unknown} not available)` : ''}`, 'medium');
      else if (unknown) add('leavers', `• Leavers: ${unknown} of people who left not available (couldn't load)`, 'low');
    } else add('leavers', na('Leavers', 'leavers_core'));
    const ldSpeed = !ld ? '' : ld.hRate != null ? `${OS.pct(ld.hRate)} of demo requests worked within 1 business day (${OS.num(ld.hWithin)} of ${OS.num(ld.hEligible)}, last 30 days)`
      : ld.hEligible ? `${OS.num(ld.hWithin)} of ${OS.num(ld.hEligible)} demo requests worked within 1 business day (too few to rate)` : !ld.lEligible && ld.notScored > 0 ? 'speed not timed for SMB-owned leads (automation moves them out of Ready)' : 'no timed demo requests in the last 30 days';
    // routing (LeanData fields) can fail while the rest loads: the line says so rather than dropping that part
    const rtNa = !ldRt && failedSrc('ld_kpi_rt');
    if (ld) { if (ld.handoffs || ld.readyNow) add('leads', `• Leads: ${ldSpeed}; ${n(ld.demoWaiting, 'demo request', 'demo requests')} waiting 2+ business days; ${OS.num(ld.readyNow)} in Ready, ${OS.num(ld.stale)} of them over 20 business days or since before 19 May${ldRt && ldRt.routingIssues ? `; ${n(ldRt.routingIssues, 'lead', 'leads')} stuck in routing` : ''}${rtNa ? ' (routing not available)' : ''}`, ld.demoWaiting || ld.stale || (ldRt && ldRt.routingIssues) ? 'medium' : rtNa ? 'low' : null); }
    else add('leads', na('Leads', 'ld_kpi'));
    if (act) {
      if (act.blind || act.meetings || act.emails || act.sellers) {
        const sg = OS.signedPct;
        // a channel the viewer's access hides is named, not dropped or counted as zero, and so are the flags it switches off
        const meet = act.meetings == null ? 'meetings not visible with your access' : `${n(act.meetings, 'external meeting', 'external meetings')} (${OS.num(act.meetCust)} with customers), ${OS.num(act.booked)} booked for the next 2 weeks`;
        const flags = [act.mailHidden || act.meetHidden ? '' : `${OS.num(act.quiet)} quiet`, `${OS.num(act.slowing)} slowing`, act.meetHidden ? '' : `${OS.num(act.nothingBooked)} with nothing booked`, `${OS.num(act.noCapture)} with ${act.mailHidden ? 'no meeting captured' : act.meetHidden ? 'no sent email captured' : 'nothing captured'}`].filter(Boolean).join(', ');
        if (act.blind) add('activity', `• Activity, last 4 weeks: not visible with your Salesforce access${act.sellers ? ` (it shows no activity for any of the ${n(act.sellers, 'seller', 'sellers')})` : ''}`, 'low');
        else add('activity', `• Activity, last 4 weeks: ${meet}, ${act.emails != null ? `${n(act.emails, 'email', 'emails')} sent` : 'emails not visible with your access'}`
          + `${act.meetChg != null ? `; meetings ${sg(act.meetChg)} like-for-like (${n(act.lflMeetReps, 'person', 'people')} compared)` : ''}`
          + `; ${flags}`
          + `${act.notVisible ? ` (your Salesforce access shows no activity for ${OS.num(act.notVisible)} of the ${n(act.sellers, 'seller', 'sellers')}, so these may be partial)` : ''}`, act.quiet || act.slowing || act.nothingBooked || act.noCapture ? 'medium' : act.notVisible ? 'low' : null);
      }
    } else add('activity', na('Activity', 'act_kpi'));
    if (!mgr && reg === 'All') {
      if (orph) add('books', `• Account books: ${OS.num(orph.accounts)} orphan active accounts (${OS.usd(orph.arr)} ARR), ${OS.num(orph.splitBooks)} split books`, orph.accounts || orph.splitBooks ? 'medium' : null);
      else add('books', na('Account books', 'orphan_kpi'));
    }
    if (eng) { if (eng.untouched) add('engage', `• Engagement: ${n(eng.untouched, 'active account', 'active accounts')} untouched in 90 days${eng.share != null ? ' (' + OS.pct(eng.share) + ' of the active book)' : ''}, ${n(eng.noEm, 'customer', 'customers')} without an Engagement Manager`, 'medium'); }
    else add('engage', na('Engagement', 'engagement_kpi'));
    if (sc && sc.mine === false) return { label, lines };
    const gr = rowOf('gr_kpi', () => true);
    const mine = OS.state('gr_actions') === 'ok' ? (dash.data('gr_actions').data || []).filter((r) => r.forYou && !r.done && !OS.done.has(r)) : null;
    if (mine) add('mine', `• My action items: ${OS.num(mine.length)} for me from ${OS.num(new Set(mine.map((r) => r.meetingId)).size)} meetings`);
    else if (gr) add('mine', `• My action items: ${OS.num(gr.forYou)} for me`);
    else add('mine', na('My action items', 'gr_actions'));
    return { label, lines };
  };
  const weeklySummary = () => {
    const s = summaryLines();
    return s.lines.length ? [`RevOps update, ${s.label}, ${OS.day(new Date().toISOString().slice(0, 10))}`].concat(s.lines.map((l) => '• ' + l.text)).join('\n') : '';
  };
  // what each part of a 1:1 agenda's RevOps sections reads (the summary without your own action items)
  OS.summary = { lines: summaryLines, SOURCES: SUMMARY, NUM: ['pipe_team', 'pipe_cover', 'moves_kpi', 'cr_kpi'],
    OPS: ['risk_kpi', 'rr_kpi', ...OPS_CHECKS, 'leavers_core', 'leavers_leads', 'leavers_pools', 'ld_kpi', 'ld_kpi_rt', 'act_kpi', 'orphan_kpi', 'engagement_kpi'] };
  const checksChecklist = () => {
    const area = dash.params().checkArea || 'All';
    return OS.checkRows().filter((c) => area === 'All' || c.area === area)
      .map((c) => `- [ ] ${c.title}: ${c.what}${c.meta ? ' (' + c.meta + ')' : ''}`).join('\n');
  };
  const scopeOpen = (open) => {
    document.querySelectorAll('[data-scope-pop]').forEach((p) => { p.hidden = !open; });
    document.querySelectorAll('[data-scope-toggle]').forEach((b) => b.setAttribute('aria-expanded', String(!!open)));
    if (open) requestAnimationFrame(() => document.querySelectorAll('[data-scope-pop] .schip[aria-pressed="true"]').forEach((c) => c.focus({ preventScroll: true })));
  };
  const syncCopyList = () => document.querySelectorAll('[data-copy-list]').forEach((b) => { b.disabled = !actionRows().length; });

  onDoc('click', 'shell', (e) => {
    if (!e.target.closest('.scope')) scopeOpen(false);
    const t = e.target.closest('[data-ask], [data-ask-agenda], [data-scope-toggle], [data-region], [data-mgr], [data-scope-reset], [data-done-key], [data-oo-who], [data-prep-oo], [data-copy-agenda], [data-gr-done], [data-nav], [data-open-palette], [data-clear-mgr], [data-gr-group], [data-gr-11], [data-gr-due], [data-view-tab], [data-person], [data-close-person], [data-copy-text], [data-copy-list], [data-copy-summary], [data-copy-checks], [data-copy-table], [data-copy-person-id], [data-pq], [data-crm], [data-gr-window], [data-gr-owner], [data-check-area], [data-deal-flag], [data-renew-flag], [data-ld-ready], [data-ld-prob], [data-act-role], [data-act-look], [data-act-left], [data-cv-seg], [data-cv-rt], [data-cv-clean], th[data-sort]');
    if (!t) return;
    if (t.matches('[data-ask]')) {
      let data = null;
      try { data = JSON.parse(t.dataset.ask); } catch (err) { data = null; }
      if (!data) return;
      OS.ask.send(data).then(() => toast('asked', t), () => toast('askfail', t));
      return;
    }
    if (t.matches('[data-ask-agenda]')) {
      const text = OS.oo.text();
      if (!text) { toast(false, t); return; }
      const who = OS.oo.who();
      OS.ask.send(OS.ask.data('1:1 agenda for ' + OS.oo.nameOf(who), 'Here is my agenda for the 1:1 with ' + OS.oo.nameOf(who) + '. Offer to add it to the calendar invite or to send it to them on Slack, and ask me which before doing either.\n\n' + text, { person: OS.oo.nameOf(who), email: who }, 'cut to fit; Copy agenda in the dashboard has the full list'))
        .then(() => toast('asked', t), () => toast('askfail', t));
      return;
    }
    if (t.matches('[data-scope-toggle]')) { scopeOpen(t.getAttribute('aria-expanded') !== 'true'); return; }
    if (t.matches('[data-region]')) { dash.setParams({ region: t.dataset.region || 'All', mgr: '' }); return; }
    if (t.matches('[data-mgr]')) { dash.setParams({ mgr: t.dataset.mgr || '' }); scopeOpen(false); return; }
    if (t.matches('[data-scope-reset]')) { dash.setParams({ region: 'All', mgr: '' }); scopeOpen(false); return; }
    if (t.matches('[data-done-key]')) {
      const list = t.closest('ul');
      const i = list ? [...list.querySelectorAll('[data-done-key]')].indexOf(t) : -1;
      OS.done.toggle(t.dataset.doneKey);
      if (screen === 'actions') syncCopyList();
      if (list && i >= 0) requestAnimationFrame(() => { const b = list.querySelectorAll('[data-done-key]'); const nx = b[Math.min(i, b.length - 1)]; if (nx) nx.focus(); });
      return;
    }
    if (t.matches('[data-oo-who]')) { dash.setParams({ ooWho: t.dataset.ooWho }); if (screen !== 'oneonone' || view.oneonone !== 'upcoming') go('oneonone', 'upcoming'); return; }
    if (t.matches('[data-prep-oo]')) { const n = dash.params().person; if (n) { dash.setParams({ ooWho: 'n:' + n, person: '' }); go('oneonone', 'upcoming'); } return; }
    if (t.matches('[data-copy-agenda]')) { const text = OS.oo.text(); if (text) copy(text, t); else toast(false, t); return; }
    if (t.matches('[data-gr-done]')) { dash.setParams({ grShowDone: !dash.params().grShowDone }); return; }
    if (t.matches('[data-nav]')) {
      if (t.dataset.grOwner) dash.setParams({ grOwner: t.dataset.grOwner });
      if (t.dataset.navArea) dash.setParams({ checkArea: t.dataset.navArea });
      if (t.dataset.fill) {
        document.querySelectorAll('input[data-search]').forEach((inp) => {
          if (inp.dataset.search === t.dataset.fill) { inp.value = t.dataset.fillValue || ''; OS.queries[t.dataset.fill] = inp.value; }
        });
      }
      closePalette();
      if ((t.dataset.fill && t.closest('[data-palette]')) || t.dataset.navScope === 'All') dash.setParams({ region: 'All', mgr: '' });
      go(t.dataset.nav, t.dataset.navView);
      if (t.dataset.fill) OS.redraw(t.dataset.fill);
      return;
    }
    if (t.matches('[data-open-palette]')) { openPalette(); return; }
    if (t.matches('[data-clear-mgr]')) { dash.setParams({ mgr: '' }); return; }
    if (t.matches('[data-gr-group]')) { dash.setParams({ grGroup: t.dataset.grGroup }); return; }
    if (t.matches('[data-gr-11]')) { dash.setParams({ gr11: !dash.params().gr11 }); return; }
    if (t.matches('[data-gr-due]')) { dash.setParams({ grDue: !dash.params().grDue }); return; }
    if (t.matches('[data-view-tab]')) { const [s, v] = t.dataset.viewTab.split(':'); view[s] = v; apply(); link(); return; }
    if (t.matches('[data-person]')) { lastPerson = { name: t.dataset.person, draw: (t.closest('[data-draw]') || {}).dataset?.draw || null }; closePalette(); dash.setParams({ person: t.dataset.person }); focusPanel(); return; }
    if (t.matches('[data-close-person]')) { closePanel(); return; }
    if (t.matches('[data-copy-text]')) { copy(t.dataset.copyText, t); return; }
    if (t.matches('[data-copy-list]')) { const text = checklist(); if (text) copy(text, t); return; }
    if (t.matches('[data-copy-summary]')) { const text = weeklySummary(); if (text) copy(text, t); else toast(false, t); return; }
    if (t.matches('[data-copy-checks]')) { const text = checksChecklist(); if (text) copy(text, t); else toast(false, t); return; }
    if (t.matches('[data-copy-table]')) { const text = OS.tableText(t.dataset.copyTable); if (text) copy(text, t); else toast(false, t); return; }
    if (t.matches('[data-copy-person-id]')) { const row = personRowNow(); if (row && row.userId) copy(row.userId, t); return; }
    if (t.matches('[data-pq]')) { dash.setParams({ pq: t.dataset.pq }); return; }
    if (t.matches('[data-crm]')) { dash.setParams({ crm: t.dataset.crm }); return; }
    if (t.matches('[data-gr-window]')) { dash.setParams(windowParams(+t.dataset.grWindow)); return; }
    if (t.matches('[data-gr-owner]')) { dash.setParams({ grOwner: t.dataset.grOwner }); return; }
    if (t.matches('[data-check-area]')) { dash.setParams({ checkArea: t.dataset.checkArea }); return; }
    if (t.matches('[data-deal-flag]')) { dash.setParams({ dealFlag: t.dataset.dealFlag }); return; }
    if (t.matches('[data-renew-flag]')) { dash.setParams({ renewFlag: t.dataset.renewFlag }); return; }
    if (t.matches('[data-ld-ready]')) { dash.setParams({ ldReady: t.dataset.ldReady }); return; }
    if (t.matches('[data-ld-prob]')) { dash.setParams({ ldProb: t.dataset.ldProb }); return; }
    if (t.matches('[data-act-role]')) { dash.setParams({ actRole: t.dataset.actRole }); return; }
    // the Need a look tile turns the filter on; the chip toggles it
    if (t.matches('[data-act-look]')) { dash.setParams({ actLook: t.dataset.actLook === 'on' ? true : !dash.params().actLook }); return; }
    if (t.matches('[data-act-left]')) { dash.setParams({ actLeft: !dash.params().actLeft }); return; }
    if (t.matches('[data-cv-seg]')) { dash.setParams({ cvSeg: t.dataset.cvSeg }); return; }
    if (t.matches('[data-cv-rt]')) { dash.setParams({ cvRt: t.dataset.cvRt }); return; }
    if (t.matches('[data-cv-clean]')) { dash.setParams({ cvClean: !dash.params().cvClean }); return; }
    if (t.matches('th[data-sort]')) {
      const tbl = t.closest('table[data-sortable]');
      if (!tbl) return;
      const name = tbl.dataset.sortable;
      const cur = OS.sorts[name];
      const dir = cur && cur.f === t.dataset.sort && cur.dir === 'descending' ? 'ascending' : 'descending';
      OS.sorts[name] = { f: t.dataset.sort, dir };
      tbl.querySelectorAll('th[data-sort]').forEach((h) => h.removeAttribute('aria-sort'));
      t.setAttribute('aria-sort', dir);
      OS.redraw(name);
    }
  });
  onDoc('keydown', 'keys', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '');
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openPalette(); return; }
    if (!typing && e.key === '/' ) { e.preventDefault(); openPalette(); return; }
    const pal = [...document.querySelectorAll('[data-palette]')].find((p) => !p.hidden);
    if (pal) {
      if (e.key === 'Escape') { closePalette(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = [...pal.querySelectorAll('.pal-item')].filter((b) => !b.closest('[hidden]'));
        if (!items.length) return;
        e.preventDefault();
        const i = items.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown' ? (i < 0 ? 0 : Math.min(items.length - 1, i + 1)) : (i <= 0 ? -1 : i - 1);
        if (next < 0) pal.querySelectorAll('input[data-search]').forEach((inp) => inp.focus());
        else items[next].focus();
        return;
      }
      if (e.key === 'Enter' && e.target.matches('input[data-search="palette-list"]')) {
        const first = [...pal.querySelectorAll('.pal-item')].find((b) => !b.closest('[hidden]'));
        if (first) { e.preventDefault(); first.click(); }
        return;
      }
    }
    // 1–9 are the first nine screens in tab order, 0 the tenth
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && /^[0-9]$/.test(e.key)) { go(SCREENS[e.key === '0' ? 9 : +e.key - 1]); return; }
    if (e.key === 'Escape' && [...document.querySelectorAll('[data-scope-pop]')].some((p) => !p.hidden)) { scopeOpen(false); document.querySelectorAll('[data-scope-toggle]').forEach((b) => b.focus()); return; }
    if (e.key === 'Escape' && dash.params().person) closePanel();
  });
  document.querySelectorAll('.os-region').forEach((sel) => sel.addEventListener('change', () => dash.setParams({ region: sel.value || 'All', mgr: '' })));
  document.querySelectorAll('.os-mgr').forEach((sel) => sel.addEventListener('change', () => dash.setParams({ mgr: sel.value || '' })));
  document.querySelectorAll('.os-only-missing').forEach((c) => c.addEventListener('change', () => dash.setParams({ onlyMissing: c.checked })));
  document.querySelectorAll('.os-orphan-reason').forEach((s) => s.addEventListener('change', () => dash.setParams({ orphanReason: s.value })));
  document.querySelectorAll('.os-oo-pick').forEach((s) => s.addEventListener('change', () => { if (s.value) dash.setParams({ ooWho: s.value }); }));
  document.querySelectorAll('.os-oo-root').forEach((s) => s.addEventListener('change', () => dash.setParams({ ooRoot: s.value || '' })));
  const filterGos = (q) => {
    const words = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    document.querySelectorAll('.pal-go').forEach((b) => {
      const label = b.textContent.toLowerCase();
      const li = b.closest('li') || b;
      li.hidden = words.length ? !words.every((w) => label.includes(w)) : false;
    });
  };
  document.querySelectorAll('input[data-search]').forEach((inp) => inp.addEventListener('input', () => {
    if (inp.dataset.search === 'palette-list') filterGos(inp.value);
    OS.queries[inp.dataset.search] = inp.value;
    OS.redraw(inp.dataset.search);
    if (inp.dataset.search === 'act-list') syncCopyList();
  }));
  document.querySelectorAll('table[data-sortable]').forEach((tbl) => {
    const init = tbl.querySelector('th[aria-sort]');
    if (init) OS.sorts[tbl.dataset.sortable] = { f: init.dataset.sort, dir: init.getAttribute('aria-sort') };
  });

  apply();
  dash.onData(() => {
    apply();
    const p = dash.params();
    const pressed = (sel, attr, val) => document.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === String(val))));
    pressed('[data-pq]', 'pq', p.pq || 'this');
    pressed('[data-crm]', 'crm', p.crm || 'opps');
    pressed('[data-gr-window]', 'grWindow', p.grWindow || 30);
    pressed('.fchip[data-gr-owner]', 'grOwner', p.grOwner || 'all');
    pressed('[data-check-area]', 'checkArea', p.checkArea || 'All');
    pressed('[data-deal-flag]', 'dealFlag', p.dealFlag || '');
    pressed('[data-renew-flag]', 'renewFlag', p.renewFlag || '');
    pressed('[data-ld-ready]', 'ldReady', p.ldReady || '');
    pressed('[data-ld-prob]', 'ldProb', p.ldProb || '');
    pressed('[data-act-role]', 'actRole', p.actRole || '');
    pressed('[data-cv-seg]', 'cvSeg', p.cvSeg || 'all');
    pressed('[data-cv-rt]', 'cvRt', p.cvRt || 'nb');
    document.querySelectorAll('[data-cv-clean]').forEach((b) => b.setAttribute('aria-pressed', String(!!p.cvClean)));
    document.querySelectorAll('.fchip[data-act-look]').forEach((b) => b.setAttribute('aria-pressed', String(!!p.actLook)));
    document.querySelectorAll('[data-act-left]').forEach((b) => b.setAttribute('aria-pressed', String(!!p.actLeft)));
    pressed('[data-gr-group]', 'grGroup', p.grGroup || 'meeting');
    document.querySelectorAll('[data-gr-11]').forEach((b) => b.setAttribute('aria-pressed', String(!!p.gr11)));
    document.querySelectorAll('[data-gr-due]').forEach((b) => b.setAttribute('aria-pressed', String(!!p.grDue)));
    document.querySelectorAll('[data-gr-done]').forEach((b) => { b.setAttribute('aria-pressed', String(!!p.grShowDone)); b.hidden = !OS.done.can(); });
    document.querySelectorAll('[data-scope-note]').forEach((n) => { n.hidden = !p.mgr; });
    document.querySelectorAll('[data-legend]').forEach((n) => { n.hidden = n.dataset.legend !== (p.mgr ? 'mgr' : 'team'); });
    document.querySelectorAll('.os-region').forEach((sel) => { sel.value = p.region || 'All'; });
    document.querySelectorAll('.os-only-missing').forEach((c) => { c.checked = !!p.onlyMissing; });
    document.querySelectorAll('.os-orphan-reason').forEach((s) => { s.value = p.orphanReason || ''; });
    document.querySelectorAll('.os-sw[data-color]').forEach((sw) => { sw.style.background = dash.colors[+sw.dataset.color]; });
    document.querySelectorAll('.app').forEach((a) => {
      a.style.setProperty('--app-accent', dash.colors[0]);
      dash.colors.forEach((c, i) => a.style.setProperty('--c' + i, c));
    });
    document.querySelectorAll('.schip[data-region]').forEach((b) => b.setAttribute('aria-pressed', String(!p.mgr && b.dataset.region === (p.region || 'All'))));
    document.querySelectorAll('[data-scope-toggle]').forEach((b) => b.classList.toggle('is-scoped', !!p.mgr || (p.region || 'All') !== 'All'));
    const hr = new Date().getHours();
    const part = hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening';
    document.querySelectorAll('[data-hello]').forEach((h) => { h.hidden = h.dataset.hello !== part; });
    OS.ask.refresh();
    document.querySelectorAll('[data-ask-agenda]').forEach((b) => { b.hidden = !OS.ask.can(); });
    // data checks: say so when some sources failed while others loaded (only on the screens that list them)
    if (screen === 'home' || screen === 'actions') {
      const st = OS.CHECKS.map((id) => OS.state(id));
      const partial = st.includes('ok') && st.some((x) => x === 'error' || x === 'connect');
      document.querySelectorAll('[data-checks-partial]').forEach((n) => { n.hidden = !partial; });
    }
    // Today holds Copy weekly summary: reading the summary's sources there loads them, and the button waits for them
    if (screen === 'today') {
      const busy = SUMMARY.some((id) => OS.state(id) === 'loading');
      document.querySelectorAll('[data-copy-summary]').forEach((b) => { b.disabled = busy; });
    }
    if (screen === 'actions') syncCopyList();
    // person panel notes and copy button, only while the panel is open
    if (p.person) {
      const sf = OS.state('person');
      const hb = OS.state('person_hb');
      const inSf = sf === 'ok' && (dash.data('person').data || []).some((r) => r.name === p.person);
      const hbRow = hb === 'ok' ? (dash.data('person_hb').data || []).find((r) => r.name === p.person) || null : null;
      const inHb = !!hbRow;
      document.querySelectorAll('[data-pd-note]').forEach((n) => {
        const k = n.dataset.pdNote;
        n.hidden = !((k === 'missing' && sf === 'ok' && hb === 'ok' && !inSf && !inHb)
          || (k === 'nosf' && sf === 'ok' && !inSf && inHb && !hbRow.sfMatched)
          || (k === 'outside' && sf === 'ok' && !inSf && inHb && hbRow.sfMatched)
          || (k === 'nohb' && hb === 'ok' && inSf && !inHb)
          || (k === 'hbconnect' && (hb === 'connect' || hb === 'error')));
      });
      const row = personRowNow();
      document.querySelectorAll('[data-copy-person-id]').forEach((b) => { b.disabled = !(row && row.userId); });
      const hasTeam = sf === 'ok' && (dash.data('person').data || []).some((r) => r.manager === p.person && r.isActive !== false && r.inRoster);
      document.querySelectorAll('[data-pd-team]').forEach((n) => { n.hidden = !hasTeam; });
      const ldRep = OS.state('ld_reps') === 'ok' ? (dash.data('ld_reps').data || []).find((r) => r.name === p.person) : null;
      document.querySelectorAll('[data-pd-leads]').forEach((n) => { n.hidden = !(ldRep && (ldRep.handoffs || ldRep.readyNow)); });
      // selling activity: EMEA sellers only; a note when the viewer's access shows none of theirs
      const actRep = OS.state('act_reps') === 'ok' ? (dash.data('act_reps').data || []).find((r) => r.name === p.person) || null : null;
      document.querySelectorAll('[data-pd-act]').forEach((n) => { n.hidden = !actRep; });
      document.querySelectorAll('[data-pd-act-note]').forEach((n) => { n.hidden = !(actRep && actRep.status === 'Not visible'); });
      document.querySelectorAll('[data-pd-act-dl]').forEach((n) => { n.hidden = !!(actRep && actRep.status === 'Not visible'); });
      document.querySelectorAll('[data-pd-act-em]').forEach((n) => { n.hidden = !(actRep && actRep.kind === 'EM'); });
      // open deals: point the deals query at this person, and show the section once it has
      if (row && row.userId && p.dealOwnerId !== row.userId) dash.setParams({ dealOwnerId: row.userId });
      document.querySelectorAll('[data-pd-deals]').forEach((n) => { n.hidden = !(row && row.userId && p.dealOwnerId === row.userId); });
    }
  });
  dash.draw('msg', (slot) => OS.drawMsg(slot));
})();
