// EMEA RevOps OS — calculations, the Monday tab by region. Each fn uses only its inputs and constants written inside
// it, so readers can check the arithmetic in Sources. Loaded after os-calcs-conv.js (its own file, as the other
// screens' calcs are). Weeks run Monday to Sunday in Stockholm time; the 13 drawn are the last full ones, oldest first.

// ===================== WHO IS IN WHICH REGION =====================
// The region table. A seller (AE-EMEA-* or SMB-EMEA) is in the region of their manager; a manager the table does not
// list falls back on their own manager (the region's head); anyone else is Other and counts in no region. To move a
// team, change this table and README.md › Monday by region.
dash.calc('mon_sellers', {
  title: 'Sellers by region',
  description: 'Every seller (role AE-EMEA-* or SMB-EMEA, active or not) with their region and first-line manager. The region follows the manager chain, never the role or the accounts\' country: the seller\'s manager when the table lists them, else the manager\'s manager when that is a region\'s head, else Other (in no region).',
  inputs: ['mon_people'],
  fn: (mon_people) => {
    const REGIONS = [
      { region: 'EMEA North', head: 'Karl Stein', managers: ['Fredrik Sundberg', 'Jacob Johnsson', 'Ludwig Olofsson', 'Karl Stein'] },
      { region: 'Public sector', head: 'Marcus Rajkowski', managers: ['Marcus Rajkowski'] },
      { region: 'France & South', head: 'Guillaume Pera', managers: ['Jeremy Le Yannou', 'Attilio Abeille', 'Guillaume Pera'] },
      { region: 'DACH', head: 'Björn Franke', managers: ['Björn Franke'] },
      { region: 'Iberia & LatAm', head: 'Javier Anguiano', managers: ['Javier Anguiano'] },
      { region: 'MEA', head: 'Faisal Hassan', managers: ['Faisal Hassan'] },
      { region: 'SMB', head: 'Kamil Mrani', managers: ['Kamil Mrani'] },
    ];
    const byMgr = new Map(), byHead = new Map();
    REGIONS.forEach((r, i) => { r.managers.forEach((m) => byMgr.set(m, i)); byHead.set(r.head, i); });
    const out = [];
    for (const u of mon_people) {
      const id = String(u.userId || '').slice(0, 15);
      if (!id) continue;
      const mgr = u.manager || null, dir = u.director || null;
      const i = byMgr.has(mgr) ? byMgr.get(mgr) : byHead.has(dir) ? byHead.get(dir) : -1;
      out.push({ userId: id, active: u.active !== false, role: u.role || null, flm: mgr || '(no manager)', region: i >= 0 ? REGIONS[i].region : 'Other',
        head: i >= 0 ? REGIONS[i].head : null, order: i, via: byMgr.has(mgr) ? 'manager' : i >= 0 ? 'director' : 'none' });
    }
    // the table's regions, in its order, also those with no seller today (row kind 'region', no userId)
    REGIONS.forEach((r, i) => out.push({ userId: null, active: false, role: null, flm: null, region: r.region, head: r.head, order: i, via: 'table', managers: r.managers.slice() }));
    return out;
  },
});

// ===================== THE WEEKS =====================
dash.calc('mon_weeks', {
  title: 'The last 13 weeks by region',
  description: 'For All EMEA (the regions added up), each region and each first-line manager, and Other (sellers in no region): per week, the last 13 full weeks Monday to Sunday in Stockholm time, New Business only. Created: opportunities and incremental ARR (USD) by creation time. Meetings per seller: external meetings of today\'s active sellers ÷ today\'s active sellers (a seller-day whose meetings fall in two weeks counts in the week of its last meeting). Stage moves: changes between two numbered stages, forward or back (to and from Closed are W/L\'s). Won and lost: by the date actually closed, admin merges left out, for the team that closed it (the role at close when that is an EMEA sales role; a deal since moved to someone in another role counts for its manager at close, and that manager\'s region). Quarter to date (this calendar quarter, to today): won and lost, win rate by count and by ARR, won ARR per active seller. Open: New Business closing this quarter by stage, owner today. The 13 weeks end where the queries ended (mon_until, the Monday they were sent with). Each series also gives its last week (Last) and the change on the week before (Chg).',
  inputs: ['mon_sellers', 'mon_created', 'mon_meet', 'mon_moves', 'mon_closed', 'mon_open'],
  fn: (mon_sellers, mon_created, mon_meet, mon_moves, mon_closed, mon_open) => {
    const N = 13;
    const EMEA_ROLES = ['AE-EMEA-FR', 'AE-EMEA-DACH', 'AE-EMEA-SOUTH', 'AE-EMEA-CEE', 'AE-EMEA-BENELUX', 'AE-EMEA-MEA', 'AE-EMEA-IBERIA-LATAM', 'AE-EMEA-NORDICS', 'SMB-EMEA', 'EM-EMEA', 'EM-EMEA-LATAM', 'BDR-EMEA', 'DIR-SALES-EMEA', 'MGR-SALES-EMEA', 'VP-SALES-EMEA', 'DIR-EM-EMEA', 'DIR-BDR-EMEA'];
    const SELLER = /^(AE-EMEA-(FR|DACH|SOUTH|CEE|BENELUX|MEA|IBERIA-LATAM|NORDICS)|SMB-EMEA)$/;
    // a Stockholm calendar day as a day number (days since 1 Jan 1970)
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
    const dayOfTime = (t) => { const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5; };
    const ts = (x) => { if (!x) return null; const t = Date.parse(String(x).replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); return Number.isNaN(t) ? null : t; };
    const dayOfDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : null; };
    const today = dayOfTime(Date.now());
    // the weeks end where the queries ended: the Monday they were sent with (mon_until), so a tab opened on a Sunday and
    // worked out again on the Monday still draws the weeks it has data for (the tab then says to reload for the new
    // week). Without that bound, this week's Monday by the clock.
    const P = (() => { try { return dash.params() || {}; } catch (e) { return {}; } })();
    const sent = dayOfDate(P.mon_until), sentQ = dayOfDate(P.mon_qfrom);
    const thisMon = sent != null && new Date(sent * 864e5).getUTCDay() === 1 ? sent : today - (new Date(today * 864e5).getUTCDay() + 6) % 7;
    const w0 = thisMon - 7 * N;
    const weekOf = (d) => { if (d == null) return -1; const i = Math.floor((d - w0) / 7); return i >= 0 && i < N ? i : -1; };
    const label = (d) => new Date(d * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const weeks = Array.from({ length: N }, (_, i) => label(w0 + 7 * i));
    const m0 = new Date(today * 864e5).getUTCMonth(), qFrom = sentQ != null ? sentQ : Date.UTC(new Date(today * 864e5).getUTCFullYear(), m0 - (m0 % 3), 1) / 864e5;
    const stageNo = (v) => { const d = parseInt(String(v == null ? '' : v), 10); return Number.isNaN(d) ? null : d; };

    // the people: who is in which region, under which first-line manager
    const people = new Map(), managerRegion = new Map(), heads = new Map(), order = [];
    for (const s of mon_sellers) {
      if (!s.userId) { if (!heads.has(s.region)) { heads.set(s.region, s.head); order.push(s.region); } continue; }
      people.set(s.userId, s);
      if (s.region !== 'Other' && s.flm && !managerRegion.has(s.flm)) managerRegion.set(s.flm, s.region);
    }
    const S = new Map();
    const zero = () => Array(N).fill(0);
    const scope = (key, kind, region, flm) => {
      if (!S.has(key)) S.set(key, { key, kind, region, flm, head: region ? heads.get(region) || null : null, sellers: 0, weeks,
        created: zero(), createdArr: zero(), meetings: zero(), fwd: zero(), back: zero(), won: zero(), wonArr: zero(), lost: zero(), lostArr: zero(),
        wonQ: 0, wonQArr: 0, lostQ: 0, lostQArr: 0, open: Array(7).fill(0), openN: Array(7).fill(0), openOther: 0, split: 0 });
      return S.get(key);
    };
    scope('EMEA', 'emea', null, null);
    order.forEach((r) => scope('R|' + r, 'region', r, null));
    // every scope a record counts in: All EMEA, its region and its first-line manager; Other on its own
    const scopesOf = (region, flm) => (region && region !== 'Other'
      ? [S.get('EMEA'), scope('R|' + region, 'region', region, null), scope('F|' + region + '|' + flm, 'flm', region, flm)]
      : [scope('Other', 'other', 'Other', null)]);
    const ofUser = (id) => people.get(String(id || '').slice(0, 15)) || null;
    const userScopes = (id) => { const p = ofUser(id); return p ? scopesOf(p.region, p.flm) : scopesOf('Other', null); };
    for (const p of people.values()) if (p.active) userScopes(p.userId).forEach((o) => { o.sellers += 1; });

    for (const r of mon_created) {
      const i = weekOf(dayOfTime(ts(r.at)));
      if (i < 0) continue;
      userScopes(r.userId).forEach((o) => { o.created[i] += 1; o.createdArr[i] += +r.arr || 0; });
    }
    for (const r of mon_meet) {
      const p = ofUser(r.userId);
      if (!p || !p.active) continue; // today's active sellers only, as the divisor is
      const a = ts(r.firstAt), b = ts(r.lastAt);
      const i = weekOf(b != null ? dayOfTime(b) : dayOfDate(r.day));
      if (i < 0) continue;
      const split = a != null && b != null && weekOf(dayOfTime(a)) !== i;
      scopesOf(p.region, p.flm).forEach((o) => { o.meetings[i] += +r.meetings || 0; if (split) o.split += 1; });
    }
    for (const r of mon_moves) {
      const a = stageNo(r.oldValue), b = stageNo(r.newValue);
      if (a == null || b == null || a === b) continue;
      const i = weekOf(dayOfTime(ts(r.at)));
      if (i < 0) continue;
      userScopes(r.userId).forEach((o) => { if (b > a) o.fwd[i] += 1; else o.back[i] += 1; });
    }
    for (const r of mon_closed) {
      // the team that closed it, as everywhere on the page: the role at close when it is an EMEA sales role, else the
      // role today; a deal since moved to someone in another role counts for its manager at close and that manager's region
      const c = EMEA_ROLES.includes(r.closedRole) ? r.closedRole : null, role = c || r.role, moved = !!(c && c !== r.role);
      if (!SELLER.test(role || '')) continue;
      const d = dayOfDate(r.day);
      if (d == null || d > today) continue;
      const sc = moved ? scopesOf(r.closedManager ? managerRegion.get(r.closedManager) || 'Other' : 'Other', r.closedManager || '(no manager)') : userScopes(r.userId);
      const i = weekOf(d), n = +r.n || 0, arr = +r.arr || 0, q = d >= qFrom;
      sc.forEach((o) => {
        if (r.won) { if (i >= 0) { o.won[i] += n; o.wonArr[i] += arr; } if (q) { o.wonQ += n; o.wonQArr += arr; } }
        else { if (i >= 0) { o.lost[i] += n; o.lostArr[i] += arr; } if (q) { o.lostQ += n; o.lostQArr += arr; } }
      });
    }
    for (const r of mon_open) {
      const k = stageNo(r.stage);
      userScopes(r.userId).forEach((o) => { if (k != null && k >= 0 && k <= 6) { o.open[k] += +r.arr || 0; o.openN[k] += +r.n || 0; } else o.openOther += +r.arr || 0; });
    }

    const SERIES = ['created', 'createdArr', 'meetings', 'meetPerSeller', 'fwd', 'back', 'won', 'wonArr', 'lost', 'lostArr'];
    const ratio = (a, b) => (b > 0 ? a / b : null);
    const rows = [...S.values()].map((o) => {
      const x = { ...o, meetPerSeller: o.meetings.map((m) => (o.sellers > 0 ? m / o.sellers : null)),
        winRate: ratio(o.wonQ, o.wonQ + o.lostQ), winRateArr: ratio(o.wonQArr, o.wonQArr + o.lostQArr), wonPerSeller: ratio(o.wonQArr, o.sellers),
        openArr: o.open.reduce((s, v) => s + v, 0) + o.openOther, from: weeks[0], to: weeks[N - 1], until: new Date(thisMon * 864e5).toISOString().slice(0, 10), lastWeek: label(w0 + 7 * (N - 1)) + '–' + label(w0 + 7 * N - 1) };
      for (const k of SERIES) { const v = x[k], l = v[N - 1], p = v[N - 2]; x[k + 'Last'] = l; x[k + 'Chg'] = l == null || p == null ? null : l - p; }
      return x;
    });
    const rank = (r) => (r.kind === 'emea' ? -1 : r.kind === 'other' ? 1e6 : order.indexOf(r.region) * 1000 + (r.kind === 'flm' ? 1 : 0));
    return rows.sort((a, b) => rank(a) - rank(b) || String(a.flm || '').localeCompare(String(b.flm || '')));
  },
});

// ===================== STREET CAPACITY =====================
dash.calc('mon_street', {
  title: 'Street capacity by region',
  description: 'Active sellers today per region and first-line manager (Salesforce users), how many started in the last 180 days (the start date from HiBob, matched to the Salesforce user as on Hiring; Salesforce\'s own start date is filled for too few sellers to use), how many of those have their first New Business win, and how many have no HiBob start date. No history yet, so no weeks.',
  inputs: ['mon_sellers', 'mon_firstwin', 'people_core'],
  fn: (mon_sellers, mon_firstwin, people_core) => {
    const DAYS = 180;
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
    const p0 = Object.fromEntries(fmt.formatToParts(new Date(Date.now())).map((x) => [x.type, x.value]));
    const today = Date.UTC(+p0.year, +p0.month - 1, +p0.day) / 864e5;
    const dayOfDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : null; };
    const start = new Map();
    for (const p of people_core) { const id = String(p.sfUserId || '').slice(0, 15); const d = dayOfDate(p.startDate); if (id && d != null && (!start.has(id) || d < start.get(id))) start.set(id, d); }
    const first = new Map(mon_firstwin.map((r) => [String(r.userId || '').slice(0, 15), dayOfDate(r.firstWin)]));
    const S = new Map();
    const get = (key, kind, region, flm) => { if (!S.has(key)) S.set(key, { key, kind, region, flm, sellers: 0, noStart: 0, started: 0, startedWon: 0 }); return S.get(key); };
    get('EMEA', 'emea', null, null);
    for (const s of mon_sellers) if (!s.userId && s.region) get('R|' + s.region, 'region', s.region, null);
    for (const s of mon_sellers) {
      if (!s.userId || !s.active) continue;
      const sc = s.region !== 'Other' ? [get('EMEA', 'emea'), get('R|' + s.region, 'region', s.region, null), get('F|' + s.region + '|' + s.flm, 'flm', s.region, s.flm)] : [get('Other', 'other', 'Other', null)];
      const d = start.has(s.userId) ? start.get(s.userId) : null, f = first.has(s.userId) ? first.get(s.userId) : null;
      const isNew = d != null && d <= today && today - d <= DAYS;
      sc.forEach((o) => { o.sellers += 1; if (d == null) o.noStart += 1; if (isNew) { o.started += 1; if (f != null && f >= d) o.startedWon += 1; } });
    }
    return [...S.values()];
  },
});
