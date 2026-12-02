# EMEA RevOps OS

A live operating app for EMEA RevOps, published as a claude.ai Dashboard artifact:
**https://claude.ai/artifact/TEF8CuQXmPS6rEY3yLVN92**

Every number is a live connector call made with the reader's own access when the app opens.
Data comes from **Salesforce** (including LeanData's round-robin objects, which live in Salesforce),
**HiBob** and **Granola**. Nothing is copied into the page.

The app has a header (Ctrl K search and one scope pill that opens team chips and a manager search), a
glass tab strip across the top with live count badges, a Today tab (the RevOps Hub's summary, then the greeting hero: your next 1:1, what needs you), screens with view tabs, and a person panel: click any name to see that person's
pipeline, open deals with risk flags, created opps, book, routing pools, HiBob details and, for a
manager, their team (with a "Prep a 1:1" button).

**Working with it**
- **Scope pill**: pick a team or one manager (their direct reports); stats, tables and pipeline charts follow. Tiles
  that stay all EMEA (created opps, orphans, this week, hiring by team and month, the BDR leaderboard) say so, as the
  Created opps figures do when Conversion's Field or SMB switch is picked. For a leader's whole organisation, use
  1:1s › Team scorecard.
- **Act from the app**: the sparkle button on a next step, data check, talking point, deal or person hands a
  ready-made request to *your* Claude beside the dashboard (the platform asks you to confirm first); Claude then
  drafts the message, proposes the Salesforce or LeanData fix and waits for your OK before writing anything.
  Deals and people also open straight in Salesforce, and next steps owned by someone else get an email nudge.
  The dashboard itself never writes to Salesforce, LeanData, mail or calendars.
- **Search (Ctrl K or /)**: jump to any person, routing pool, account book or view. Keys 1–9 and 0 switch screens,
  and the link follows you (`#pipeline-deals` opens that view).
- **Tick off next steps**: the circle in front of an action item marks it done; it leaves your lists and
  counts, and "Show ticked off" brings it back to undo. Ticks are yours alone: they are kept in your own
  private part of the dashboard's database, and nobody else (the owner included) can read them. Each tick saves
  only its own change, so ticking in two tabs or on two devices doesn't undo the other.
- **Private notes stay private**: follow-ups from your private Granola notes show on the 1:1 screen marked
  Private note, for you only; they are left out of the agenda you copy, email or send to Claude.
- **Copy**: every table has a copy button (paste into Sheets or Slack, as shown, sorted and searched);
  Home has *Copy weekly summary*; action items and data checks copy as checklists.

## Today tab and the RevOps Hub

The first tab, **Today**, is the front door the OS shares with the **RevOps Hub**, the operating surface that lives in its
own artifact at https://claude.ai/artifact/DBfeBDJhUg78LXARWBwSfU (the contract is `docs/hub-spec.md`, the page is `hub/`). The Hub's intake worker writes one small document, `hub/today`, into
this dashboard's database on each run (weekdays 07:13 and 13:13 Stockholm): four counts (Needs you, Critical, Prepared,
Done today), up to 8 top items (severity dot, kind, title, due date), the day's brief headline, its last run (time and
status: red when it failed, amber when it was partial or when the worker's schedule says a run has left no result, as
the Desk chip in the cockpit says too) and the Hub's URL behind **Open the Hub**. The tab subscribes to that
document once (`claude.use('db')`, like the ticks) and redraws when it changes; it makes no connector call, never asks
Claude and writes nothing. Before the worker's first run it says "The Hub has not run yet", with the Open button as soon as
the document carries the Hub's URL (the link's address is fixed in `index.html`; it shows while `hub/today` names that same address). Below the Hub block sits the greeting hero that used to open Home (what needs you, your next
1:1, Copy weekly summary), so Today = the Hub's summary + the OS's own severity lines; Home keeps the numbers.
**The numbers on the tabs, and the headline.** The Today, Decide and For Leo tabs each show a number while something
waits on you: Needs you less what you have handled on this tab; the decisions you have not answered; the points for
Leo you have not acted on. At nothing the number goes. The brief's headline stands under the four counts while the
brief has one and the summary was written today: a headline is its day's, so one from an earlier day is not shown (it
would read as today's before the morning run and at a weekend), and it goes at midnight, with the cockpit's clock
(`test35.js` and `test42.js` hold the rule). The day is the summary's own time (`at`, or its last run's when it has
none), compared as a calendar day and never by how a browser words a time; so a summary that is written anew has to
carry that day's brief. The clock draws the headline twice a minute and writes it only when its words have changed,
so what you have selected in it stays. **Done today** is its day's in the same way: from a summary of another day
the worker's count is not shown and the day starts at nothing, and what you have done on this tab counts when you did
it today (`test36.js`). **At midnight** the rest of Today that words a day ("due today", "Updated 08:07", Done today,
the date over the greeting, the times on Decide's and For Leo's cards) is drawn again once, at the cockpit's first
tick of the new day, so a page left open overnight does not go on saying yesterday's (`test42.js`). A number waits until your own reactions have been read, however long that takes: before that it would
count what you have handled already, and drop a moment later (the cockpit holds its counts for the same reason;
`test36.js` and `test42.js` hold the rule). Each of these four is a drawing that is stored hidden, and the dashboard
type runs no drawing under the `hidden` attribute: a drawing can hide itself, but it is never run again to show
itself. So beside each stands an empty drawing of the same name (a `.msg-slot`, in the tab's button or in the Hub
pane) that only sets `hidden` on it; when `hidden` comes off, the type draws it, and it writes its own number or
headline. A tab's number is displayed by the class `is-on` (`os.css`), which its drawing sets. The numbers' empty
drawings stand in the tab row, so a number follows whichever tab is open; the headline's stands under Today, so the
headline is drawn while Today is open and when it comes back. `tools/harness/test35.js`, `test36.js` and `test42.js`
draw these as the type does (nothing is run while hidden); `test42.js` also holds that nothing else on the page is
stored hidden where only a drawing on it or under it could show it.
**Acting from Today**: click an item to open it in place: why it matters, the summary, and the prepared draft in an
editable box. From there, **Send on Slack / Create Gmail draft / Create Google Doc / Create Notion page via Claude** hands
the Claude chat beside the page the exact (edited) text and the recipient with ids, and Claude shows it and waits for your
OK before anything goes out (this dashboard never sends anything itself). **Open in Hub** opens the item in the Hub, which
can send from its own page. **Done**, **Snooze 1 day** and **Dismiss** take effect here at once (counts included), are kept in
your private `data/users/<you>/hub-actions` document, and reach the Hub at the worker's next run, which applies and clears
them; **Undo** puts an item back until then. `tools/harness/test36.js` covers these.

**Decide** and **For Leo** (the two tabs after Today) are prepared every weekday at 07:43 Stockholm by the scheduled task
*RevOps Decide and For Leo* (`trig_01XieAbbEYfUvfDhX7pGKebU`, bound to its own session; instructions in
`hub/decisions-worker.md`) into `hub/decisions` and `hub/leo` in this dashboard's database.
- *Decide*: yes/no questions only, each with a recommendation, the evidence and what each answer does. If an answer sends
  a message, the message is written and addressed already: clicking Yes or No hands Claude beside the page the exact text
  and recipients, and Claude sends on your OK. Answers are kept in your private `data/users/<you>/decisions`; the task
  closes the matching Hub item, logs the decision in `hub/decision-log` and drops it from the list.
- *For Leo*: recommendations to take to Leonard (pipegen, Q4 conversion, street capacity, ramp, SMB load, sourcing mix),
  each with its numbers, the ask and a ready DM. The tab is in Swedish; each item also carries an English version (`en`) for wider
  groups: **Send in English…** and **Pack in English…** hand Claude the English text and Claude asks where to send it. Send one through Claude, or tick several and send them as one pack;
  Done and Not now are kept in `data/users/<you>/leo-acts`. `tools/harness/test37.js` covers both tabs.
- The OS page (`files/index.html`) is stored without its indentation (`build_store.py` strips each line's leading
  whitespace in the stored copy only), which leaves about 19 KB under the store's 256 KB limit per document. The build
  prints every document's size and fails when one is over. To compare the stored page with the repo, strip the
  source's indentation first.

**Monday performance review** goes to William's own Slack DM every Monday at 07:37 Stockholm, from the scheduled task
*RevOps Monday performance review* (`trig_01Gy89asrmVGsPL6DqFX6RpH`, bound to its own session; instructions in
`hub/weekly-review-worker.md`). A parent message with what Leo should hear and an agenda for the week, then one thread
reply each for Hiring, Ramp, Productivity, PG, Stage progression, Call quality and W/L, cut by segment (AE/SMB), team and
first-line manager. A copy is kept in `hub/weekly` in this dashboard's database. Call quality is coverage only (logged
calls, Outreach Kaia recordings) until Gong is connected.

**Monday** (the tab after For Leo) is the Monday meeting with Leo, region by region. All EMEA first, as a block with
every row. Under it the **overview**: one row per region and a last row for Other (marked "outside EMEA"), with the
latest week and its change on the week before for Opps created, ARR created, Meetings per seller, Moves forward,
Moves back, Won ARR and Lost ARR, each over a tiny 13-week chart, and the win rate quarter to date (won of closed); on
a phone it scrolls sideways in its own box with the region column staying in view, and a region's name opens its
block. Then one block per region, folded (closed until opened, and kept open through a redraw), every block with the
same rows as All EMEA; a click on a region's "First-line managers" opens the same rows for each of its first-line
managers. All EMEA and the overview fill about one laptop screen (at 1040 × 900: 831 px from the top of the
All EMEA block to the end of the overview). Each row is small weekly charts of the last
13 full weeks, Monday to Sunday in Stockholm time, oldest first: 13 bars of one width, the latest in the accent and
the rest muted, on a thin baseline, with the latest week's value and its change on the week before beside it (green
up and red down; for stage moves back, lost and lost ARR, up is red). Every chart says its weekly numbers in its
`aria-label`, and each bar in a title. New Business only, sellers only (roles `AE-EMEA-*` and `SMB-EMEA`).
- *PG*: opportunities created per week, count and incremental ARR.
- *Productivity*: external meetings per active seller per week (counted as on 1:1s › Activity: one per start time per
  person; meetings of today's active sellers over today's active sellers), and won ARR per active seller this quarter
  to date.
- *Stage progression*: stage moves forward and back per week (each change between two numbered stages in
  `OpportunityFieldHistory`, by stage number as on Pipeline › This week; to and from Closed are W/L's), and open New
  Business closing this calendar quarter by stage as one stacked bar, owner today.
- *W/L*: won and lost per week by the date actually closed, count and ARR (admin merges left out of lost), and win
  rate quarter to date by count and by ARR. Closed deals count for the team that closed them, as everywhere: the role
  at close (`Closed_Owner_Role__c`) when it is an EMEA sales role, else the role today; a deal since moved to someone
  in another role counts for its manager at close (`Closed_Owner_Manager__c`) and that manager's region (the region of
  the sellers who report to them today; Other when nobody does), otherwise for its owner's region today.
- *Street capacity*: active sellers now (Salesforce users), how many started in the last 180 days and how many of
  those have their first New Business win. Start dates come from HiBob, matched to the Salesforce user as on Hiring
  (`people_core`): Salesforce's own `Legora_Start_Date__c` is filled for 9 of 73 active sellers (2 Dec 2026), too few to
  use. A seller with no HiBob start date is counted apart ("No start date in HiBob"), and without HiBob the row says
  so. No chart: there is no history yet.

*Regions* follow the seller's manager chain, never the role or the accounts' country, so every seller and every deal
is in one region and the regions add up to All EMEA. The table is `REGIONS` at the top of `os-calcs-mon.js`
(`mon_sellers`): a seller is in the region whose list holds their manager; a manager it does not list falls back on
their own manager when that is a region's head; anyone else is **Other**, counted in no region and not in All EMEA,
whose total stands once, small, under the blocks. Today (2 Dec 2026): EMEA North (Karl Stein: managers Fredrik
Sundberg, Jacob Johnsson, Ludwig Olofsson and Karl Stein himself), Public sector (Marcus Rajkowski, whatever his
sellers' roles), France & South (Guillaume Pera: Jeremy Le Yannou, Attilio Abeille and Guillaume Pera), DACH (Björn
Franke), Iberia & LatAm (Javier Anguiano, his two `AE-EMEA-SOUTH` sellers included), MEA (Faisal Hassan) and SMB
(Kamil Mrani). To move a team, change that table and this paragraph.

*Dates.* The connector user's Salesforce time zone is Los Angeles, so the seven queries (`mon_people`, `mon_created`,
`mon_meet`, `mon_moves`, `mon_closed`, `mon_open`, `mon_firstwin`) hold no Salesforce date word and no date function.
The page sends explicit bounds as filters (`OS_MON_DATES` in `os-core.js`, set when the page opens; `build_store.py`
stores the same rule as defaults): `mon_since` 14 weeks and a day before today in Stockholm, `mon_until` this week's
Monday (the week under way is not drawn), `mon_qfrom`/`mon_qto` this calendar quarter; each with a date pattern as its
rule. The calcs (`mon_weeks`, `mon_street`) put every row in its Stockholm week themselves, by creation or change time,
by the date closed, and for meetings by the start time of the seller-day's last meeting (`Event.ActivityDate`, which the
query groups by, is dated in the time zone of whoever saved the event, so a day can hold a Sunday evening and a Monday
morning: such a day counts in the week of its last meeting). The 13 weeks end where the queries ended (the Monday in
`mon_until`), not where the clock is: a tab opened on a Sunday and worked out again on the Monday keeps the weeks it
has data for, and says "A new week has begun since this loaded. Reload for this week." (the cockpit's first tick of a
new day draws that sentence too). Rows are per owner Id. No opportunity or account name is asked for and no record Id
is selected; the raw answer for stage changes (`mon_moves`, rows rather than an aggregate) still carries each
change's and its opportunity's record address, with their Ids, in Salesforce's `attributes`, and the loader drops it
as it reads the answer, so the page never keeps or shows it. Three queries hold more than 2,000 rows over 14 weeks (on
2 Dec 2026: about 3,000 created, 2,800 seller-days of meetings and 10,200 stage changes, the last in six calls): their
loader (`monPaged`) asks again from the last row's date and puts aside the rows of that date from the earlier call, so
each is read once. Those further calls are made on each reader's own connector. A further call that fails, or gives
no answer within 90 seconds, fails the whole load, and the tab says it couldn't load (it used to keep the oldest
weeks and draw the latest as quiet). A load that stops short (12 calls, one date that alone fills a call, or a
one-call source whose answer fills its LIMIT) is kept but marked truncated: the tab then says "Incomplete data:
reload." on top, over the overview and on every row that source feeds. While nothing has answered after three
minutes, "Loading" becomes "Still loading after 3 minutes. Reload to try again." (the page has no other timeout to
follow; the dashboard type gives each query about two minutes).

The weekly review the Monday task writes (`hub/weekly`, below) stands folded at the bottom, under **Show the written
review**: when it was written ("Written Mon 30 Nov, 07:46"; amber, with "not this week's", when that is not the Monday
of this week), the parent message, then PG, Productivity, Street capacity (the Hiring and Ramp replies under one
heading), Stage progression and W/L, as before; Call quality is left out. Each section opens with its "What moved"
sentence and ends with its "Watch" line, marked. Tables are real tables with figures to the right, each in a box of
its own that scrolls sideways; a table of more than twelve rows (Ramp) is folded until you open it. The review's
markdown is read by a small renderer of the page's own (`OS.weekly` in `os-core.js`, drawn in `os-draw.js`): bold,
tables, paragraphs and line breaks, every word through `textContent`. The tab reads only: one subscription to
`hub/weekly` for the page, which the cockpit's Review chip shares (`OS.weekly.raw()`); it writes nothing and sends
nothing. The tab took the fourth place in the row, so the keys 4 to 9 and 0 each open the screen one to the left of
before (Home is 5). `tools/harness/test44.js` covers the regions, `test43.js` the written review.

**Chat**, beside **Open the Hub** at the top of the Hub pane on Today, opens the Hub's chat panel, where Claude answers in that page and reads
Salesforce, Calendar, Granola, Slack and Gmail as you; anything it writes for others becomes a draft in the Hub's Needs you.
The OS's own page can't run Claude (its dashboard type has no in-page model access), so the button is a link to the Hub with
`#chat`. Both links carry the Hub's address in `index.html` and show only while `hub/today` names that same address
(compared without `?…`, `#…` and a trailing slash).
**Instinct and Muse** sit at the top of Today, in two columns. The scheduled task *RevOps Instinct, Muse and done-check*
(`trig_01JXaAP7KF4ii6cgDz8KH1Jq`, bound to its own session) runs weekdays every two hours from 08:07 to 16:07 Stockholm. Each run is handed
to a new subagent with no memory of earlier runs, which pulls this repo and follows `hub/sense-worker.md` from beginning
to end. **That file is the running instruction**: a commit that changes it changes the job at its next run, so a change
to it is shown to William first.
- *Done-check* (every run): the open items at the top of Today (at most 12), and in the first run of the day also every
  task or ask created in the last seven days. It looks for clear evidence that you have dealt with it: your reply as the
  last word in the thread, a mail you sent, the message posted where the draft was to go. Clear evidence: the item is
  set to done with that evidence in its log, and Today drops it and moves it into Done today. Unclear: it stays, and if
  it looks likely, Instinct shows "Looks done: ..." so you can press Done yourself. An item you have already pressed on
  Today is left alone. It never reopens or changes a closed item.
- *Instinct* (every run): the same eleven Salesforce questions each time, counted from the start of the last working day
  in Stockholm (never with a Salesforce date word: those follow the connector user's time zone). The signals: order-form
  ARR cut by a quarter or more, close dates that moved, asks from your key people that are over a day old, Commit or
  Likely deals with no activity for 14 days, deals lost, stages that went back, and wins and pipegen against last month.
  A signal's id changes only when there is something new to see, so a Got it holds until then.
- Each run writes its record to `hub/instinct-state`: when it ran, what it read, checked and counted, the signals it
  wrote and any error. Nothing reads it but you and whoever looks into a run.
- *Muse* (first run of the day): 2 or 3 data-backed ideas, logged in `hub/muse-log` so it doesn't repeat itself.
- Each card can be sent on through Claude (on your OK), sent to Leo, or marked Got it / Keep / Not useful (kept in your
  private `data/users/<you>/sense-acts`). `tools/harness/test38.js` covers the panel.
- A word too long for its line (a long link, say) is broken: in these cards, in Decide's and For Leo's, in the lines
  under their lists and in the Hub's headline, as in the cockpit's lane. A topic chip that is too long runs over
  several lines. So nothing a document says makes the page scroll sideways on a phone (`os.css`; `test38.js` holds the
  rule, and that a document's words stand only where they can be broken). The pane's columns are 20rem wide at least
  where there is room and never wider than the pane, so on a narrow phone its cards fit whatever the font size
  (`test38.js` holds that rule too). The evidence tiles in a card and Decide's options have their floor the same way
  (13rem and 14rem, never wider than their card).

`tools/harness/test35.js` checks the tab order, the empty state, a fake `hub/today` rendering that the hero still draws, the Chat links, and that the Today tab's number and the headline show, go at nothing and come back.

## Cockpit

The first pane of Today is a picture of the scheduled agents at work: a small pixel-art office on one canvas, where
each agent is a robot and where it stands is its state. At its own desk: a run is under way or due; an amber lamp
means the run has left no result yet, a red one that it failed. In the queue at your desk, holding a slip with a
number: that many things wait on you. By the coffee: nothing needs you. An empty chair: no data (its document can't be
read, was never written, or does not say what waits). When a document changes while the page is open, the robots
walk to their new places. They
take turns and walk around each other and the furniture, so the picture needs a few seconds to follow a change (about
ten when the whole crew moves); the chips under it change at once. A robot at work has its step in a bubble over its
head, and a change is said in a bubble for a few seconds. A bubble always stands at its owner; where two would cover
each other, or a name or a slip, they take turns of a few seconds, the words of a change before the steps. One that
goes out stays out for at least half a second, and none takes a place where somebody will be in its way a moment
later: the scene works out where every robot will be over the next half second, and keeps clear of those it cannot
tell that of (one about to get up or to sit down, and everybody on their way while another is about to arrive, since
they choose their ways again then). So a bubble does not come on only to be walked out of its place: `test41.js` holds
that for a page that opens and for one agent changing on a phone; in a run of changes a few seconds apart it can still
happen now and then. Two that change at the same moment (Instinct and Muse are both due at 08:07) speak together where
there is room for both, and one after the other where there is not; on a phone a step may come on a second or two
after the page opens, once the neighbours have left. One that goes to work says its step for a few seconds on the way,
and again once it sits. The one you point at speaks first, from one place, and the others go on taking turns beside
it. No neighbour's bubble covers the red sign over an agent that failed or the question mark over an empty chair:
beside it the neighbour says as much of its step as fits. (The failed agent's own few words stand on its own sign
while they last.) With reduced motion nothing takes turns: the agent at the lowest desk speaks, and whoever you point
at. The room stays empty for a moment after the page opens, until every document and your own reactions to it have
answered (2.5 seconds at most), so that no robot sets off with a count that is about to drop.

**Rooms and doors.** Above the picture is a row of doors: *Your agents* (the five above), then one door per
department: *Data Hygiene* (Sweeper, Accounts), *ARR* (Pacing, Forecast, Renewals) and *Executive* (Rundown, Prep). A
door shows one small dot per agent of its room, in the colour of that agent's chip (hollow: no data; faint for the
moment before anything is known), and the number that waits on you in that room. A click on a door shows its room on
the same canvas: the scene is handed that room's crew, the chips under the picture are that room's, and under the
chips stand the cards of what its agents prepared. The page always opens on your own agents; the open room is not
remembered. The doors are right while their room is closed, and the empty room at page load waits for the
departments' documents too, so no door shows a count that is about to drop. A department's room goes on waiting for
your reactions past the 2.5 seconds, however long they take: its cards are not shown before them, so its chips, its
door and its robots wait with them, and no count stands over an empty lane. A robot stands only for an agent that
really runs and reports. An agent whose document does not exist is an empty chair: its chip reads "not run yet", it
is never due or late whatever its schedule says, and it is promised no next run. Pacing and Rundown post by
themselves and leave nothing the cockpit can read: their chips read "not linked yet", and their tooltips say what the
agent does (its role sentence in `index.html`) and then "Not linked to the cockpit yet". Neither says that its
agent runs today: Pacing runs on weekdays only. Their tasks are for the last quarter of 2026: they run in November
and December, and their own instructions tell them to post nothing after 31 December. The model carries that end
(`until` on the two agents in `os-cockpit-model.js`): from 1 January 2027 their tooltips say only "Not linked to the
cockpit yet": the sentence on what the agent does (which says that it posts) is left out, since the model marks the
agent as stopped. Before then, either renew the two tasks (then move `until`, and reword Pacing's role sentence in
`index.html`, which says "Q4") or take the two chairs out of the rooms.

**A department agent's document.** Each department agent that reports writes one document in the OS database under its
own id: `hub/sweeper` first, later `hub/accounts`, `hub/forecast`, `hub/renewals` and `hub/prep`. The shape is `{ at,
status: 'ok' | 'partial' | 'error', trial: true | false, run, scope, items }`, with `at` in UTC as the heartbeat below
writes it and up to 4 `items` shaped like Instinct's (`id`, `level`, `title`, `why`, `evidence`, an optional `action`
with its `sends`, `source`). The page reads these five where it reads Instinct and Muse (`OS.sense`), so an agent's
robot appears with its first document and no page change. What waits on you from such an agent is its items you have
not reacted to; Got it and Not useful are kept in your private `data/users/<you>/sense-acts`, with your reactions to
Instinct and Muse. They are kept by item id, so an item that says something new needs an id of its own, also within
one week: a reaction to an old item hides a new one that reuses its id. An item whose `id` is empty is left out: it is
not counted and gets no card, since a reaction to it could not be kept. A run that ended with status `error` shows as
failed, also when it left no items. Every other result has to list its `items` (an empty list when it has none, which
reads as nothing waiting); one where `items` is left out or is not a list reads "no data", and so does one of whose
items none has an id. The chair is then empty and the tooltip says "Can't read the database here", as Desk's does for
a summary without a count; nothing else is said of the agent meanwhile, not that a run is due, late or under way. A
document that says neither when nor how a run ended (`at`, `status`) and lists no `items` is a placeholder: its agent
still reads "not run yet". While `trial` is true the agent is on trial: its chip says "trial" beside its last result
(not while a run
is due, late, under way or failed), its tooltip says "Trial: nothing can be sent" in all of those
states, and on its cards every send is off: the action's button is shown but off, there is no button for a line to Leo
(an item's `message`), and the card says the same, "Trial: nothing can be sent."; Got it and Not useful still work,
and take the card away at once. Off trial a card sends as an Instinct card does (an email with its subject, a `message` to
Leo once `hub/leo` names him). On trial and off, a card whose action has messages has **Read the draft** under its
buttons: closed until you press it, it shows each message as text (what it is, to whom when the document names
someone, its subject, and its body to the letter). Opening it sends nothing and writes nothing, and nothing in it
can be pressed. A card names its agent, says Trial and when the document was written, then the item as an Instinct
card shows it, with the evidence as small pills: a number first, then its label; a value that is words comes after
its label. An agent's cards do not repeat what they share: only its first card in the lane says for what the
document was written (its `scope`), and a card ends with where its item is from ("From …", its `source`) only when
the card before it, of the same agent, does not name the same source. First and before are counted among the cards
in the lane now: when you handle the first card, the next one says the scope and the source. A card is made anew
only when what it is made of changed (whether it carries those two lines is part of that); every other card is left
untouched, so an open draft stays open and the keyboard keeps its place. A card on trial is made of no more than it
uses: it stays when Claude beside the page comes or goes (it can send nothing either way); off trial every card is
made anew when Claude comes or goes. A card you sent on is made anew when the words of its time change, so that after
midnight "Sent to Claude · 13:50" names the day.
When a document can no longer be read its cards go with its count. A chip of an agent with cards, or a click on its
robot, scrolls to its first card; one with nothing to show opens nothing and shows its tooltip.

**Sweeper** (Data Hygiene) is the first department agent that reports. The scheduled task *RevOps Sweeper (Data
Hygiene) v2* (`trig_01GpwNGpzPTi7yjWqsK8GcFp`, bound to its own session; instructions in `hub/sweeper-worker.md`, held
by `hub/test/sweeper-prompt.test.js`) runs Mondays and Fridays at 06:50 Stockholm and writes `hub/sweeper` and its own
`hub/sweeper-state`. It asks Salesforce for counts only, team by team, and reads no record: the ask on Monday, where
it stands on Friday. It is on trial (`TRIAL: yes` in its instructions), so nothing it prepares can be sent. A task's
instructions can be changed only from the task's own conversation, so a change is a new task bound to the same
session with the old one paused (the first version, `trig_01PecZZgUi6ajDpCEne1uAQh`, is paused). Going live is such a
change: the same instructions with `TRIAL: no`.

Under the picture is one chip per agent: when it last wrote and what waits (a narrow page keeps only what waits). A
chip, or a click on its robot, opens that agent's tab or pane: Desk the Hub pane, Instinct and Muse their pane, Decide
its tab, or For Leo when nothing is left to decide and something is there for Leo. Review's chip opens nothing: it only
shows its tooltip. Pointing at a robot or a chip, or tabbing to a chip, shows the tooltip: what the agent is for, what
it is doing, its last result and its next run. The picture itself is hidden from screen readers; the chips and the
tooltip say all of it, the doors are a group of buttons named Rooms, and each door says its room, how many agents it
has and what waits ("Data Hygiene, 2 agents, 1 waiting on you"), then the runs that failed and those that left no
result ("1 failed", "1 with no result yet"): "nothing waiting" is said only when none of that is so. Each room's
chips are a labelled list ("Data Hygiene agents"), and so are its cards ("Data Hygiene: prepared for you"). The
cockpit makes no connector call, asks nothing of Claude and writes nothing: it reads the documents Today already
reads (`hub/today`, `hub/decisions`, `hub/leo`, `hub/instinct`, `hub/muse`), plus `hub/weekly`, the optional
`hub/pulse` and the departments' documents. (The cards under a department's chips are the page's own Instinct cards,
not the cockpit's: what a button on them does is said above.)

- `dashboard/os-cockpit-model.js` (`OSCrew`): the agents and their schedules (`ROSTER`, your five; `ROOMS`, every room
  with its agents; Stockholm time), and the rules that turn a few facts into a state and a few words, for one room at
  a time. No look or hue comes twice in a room, no department robot looks like one of your five, and a room has at
  most five agents (a sixth makes the picture taller on a phone). `tools/harness/test40.js`.
- `dashboard/os-cockpit-scene.js` (`OSCockpit`): the picture, drawn from scratch with canvas calls (no images, fonts or
  network). `node tools/harness/test41.js` checks it against its contract. A picture that stands still would look
  current, so if a frame ever throws the scene wipes its canvas and stops, the wiring folds the stage away, and the
  chips carry on alone; the error is thrown on once, for the page's own check to report. A robot is painted over the
  room, so nobody stands or walks behind furniture taller than its feet are high (a wide page has a meeting table, a
  planning board and plants to walk around). When the page changes width, those at rest stand in their new places at
  once, those about to set off keep the place they stand on (their seat, their place in the queue's row, so the place
  somebody has just stepped out of stays open for the one walking to it), and those on their way walk on from where
  they are, or from the nearest open floor. Two that meet on their way while a new change arrives can walk on each
  other for about half a second; two that a turn of the phone puts side by side on their way, for up to a second.
- `dashboard/os-cockpit.js` and `os-cockpit.css`: the wiring (facts from `OS.hub`, `OS.sense`, `OS.lanes`, the doors,
  the chips, the tooltip, a redraw every 30 seconds and whenever a document changes) and the styles. The doors, the
  agents' names, their role sentences and the legend are in `index.html`. A click on a robot is a click on its chip,
  and the wiring answers the scene whether that led somewhere: on a phone the tap is then over and nothing stays
  lit. If the picture folds away, the doors and the chips carry on without it. `tools/harness/test42.js`.
- The cards under a department's chips are drawn by `dashboard/os-draw.js` (the `ck-lane` drawing, with the Instinct
  card), from the documents `dashboard/os-core.js` reads (`OS.sense`). Which of an agent's items are cards is the
  reader's rule (`OS.sense.cards`): the lane draws them, and the cockpit marks the chip that leads to them by the same
  rule, so the two agree whichever is drawn first (back on Today from another tab, the chips are drawn before the
  lane). A chip is marked only while its room's lane stands on the page: with the lane deleted there is no card to
  lead to. `tools/harness/test38.js` covers the cards, `test39.js` the sixteen documents the page subscribes to.
- **Preview the scene** alone, with the made-up crews of `tools/cockpit-preview/fixtures.js` (the departments' rooms
  are `hygiene`, `arr` and `exec`; `doors` walks through all four rooms on one canvas):
  `node tools/cockpit-preview/shoot.js --out <dir> [--fx morning,trouble] [--widths 400,888,1280]` saves one PNG per
  crew and width (frames stacked top to bottom); `tools/cockpit-preview/preview.html?fx=morning&w=888` in a browser plays
  one live. Neither opens the dashboard or reads its data.
- **Heartbeat (optional)**: an agent may `update` the document `hub/pulse` in the OS database when a run starts, with
  `{ agents: { <id>: { state: 'running', startedAt: <time>, finishedAt: null, step: 'Reading Slack' } } }` (ids `desk`,
  `decide`, `instinct`, `muse`, `review`, or a department agent's own id once its document exists; `update` merges, so
  the other agents' entries stay; `set` it once if it does not
  exist yet), change `step` (at most 24 characters) as it goes, and set `state` to `'ok'` or `'error'` with `finishedAt`
  when it ends. Times are UTC, written as `date -u +%Y-%m-%dT%H:%M:%SZ` gives them (`2026-11-24T12:13:05Z`): a time
  without its zone is not read. While an agent is `running` and started less than 45 minutes ago, its robot types at its
  desk with the step in a bubble. Without the document the picture follows the schedule and each document's own time.
- `hub/weekly` with `slack: null` (the Monday post failed) shows Review as failed, not as posted.

## Screens

| Screen | What it answers | Sources |
|---|---|---|
| Home | Headline numbers, your next steps from meetings, the most urgent data checks, pipeline by team, created per week | all of the below |
| 1:1s | An agenda for each 1:1 with a colleague in the next 14 days (from your calendar), or for anyone you pick, labelled with who they are to you (your manager, reports to you, RevOps, EMEA sales): open follow-ups from your Granola notes with them (tick them off as you go), the last meeting with them and the topics it covered. With EMEA sales, their numbers (for a leader, their whole team's) and talking points (past-due and pushed-out deals, early-stage deals closing this quarter, missing next steps, risky large deals and renewals, routing gaps, book balance, data checks); activity numbers and up to 3 activity talking points join once they load. With RevOps colleagues, and with your manager and your reports when you are in RevOps, the EMEA update and the RevOps work open (the weekly summary for all EMEA without its Conversion line and checks, each line linking to its view). Anyone else gets your notes only, and the agenda says so. Copy the agenda into the invite or your notes. **Team scorecard**: each direct report with their whole team's numbers, selling activity included, starting from you, or from the top EMEA leader when no EMEA people report to you. **Activity**: per seller, emails sent and external meetings in the last 4 weeks against the 4 weeks before (like-for-like), meetings booked for the next 2 weeks, last activity and flags (quiet, slowing, nothing booked, below the usual range for the role, check capture), the usual range by role, and how far to trust the numbers | Google Calendar `list_events`, Salesforce `getUserInfo` and `User`, Granola, the Salesforce sources, `Task` + `EmailMessage` and `Event` (counts only) |
| Action items | Next steps from your Granola notes (yours / unassigned / with others, with a link to each note, copy as checklist), with due dates read from the wording (overdue / due soon), plus data checks: routing gaps, joiners with no Salesforce user, selling titles outside EMEA sales roles, manager differences, past-due opps, deals closing this quarter that nobody has forecast, Salesforce values the dashboard doesn't know (a stage without its number, a new forecast category or record type: a rename that would otherwise drop deals silently), roles at close that split someone's deals between teams or name another region, orphan accounts, split books, people who left who still own deals or leads | Granola `list_meetings` + `get_meetings`; the Salesforce and HiBob sources |
| Pipeline | Open NB + Upsell pipeline by team → manager → rep; **Forecast** roll-up (won, won + commit, won + best case); **Top deals**: the 300 largest open deals with risk flags (past due, Commit at early stage, early stage closing this quarter, stale 30d+, no next step, next step overdue, stuck in stage) and a risk score; **Rep risk** with stuck deals; renewals at stake; **This week**: what moved in the last 7 days per rep (created, won, lost, close dates pushed out of or pulled into this quarter, stage up or down, into or out of Commit); **Coverage**: open pipeline against what the team usually books, win rate, expected close and sales cycle; **Owned outside EMEA sales** (By team): open deals on EMEA-region accounts owned by anyone outside the EMEA sales roles (partnerships, strategic, other regions, no role), which are in no team's totals | `Opportunity`, `OpportunityHistory`, `OpportunityFieldHistory` |
| Created opps | Created this week/quarter, 13-week and 12-month trends, source mix (BDR / Inbound / Rep / Expansion), rep and BDR leaderboards, **BDR activity**: people emailed, prospect meetings held and booked, meetings per 100 people emailed, next to what each BDR sourced, and **Conversion**: what becomes of the New Business EMEA creates: win rate over 4 quarters, won within 2 quarters per created quarter (SMB and Field side by side), where deals leak against fair peers (team × manager × step), why and where deals are lost, how each source converts (rate and won ARR per closed deal), time in stage of recent wins, and how far to trust it all; leaders' 1:1 agendas get one conversion line and up to 2 points, and Data checks a Conversion area | `Opportunity`, `Task` + `EmailMessage`, `Event` (counts only) |
| Hiring & new joiners | HiBob headcount for GTM / Engagement / Growth EMEA, joiners in the last 90 days, matched to their Salesforce user (by work email, then name) and routing pools; ramp of recent joiners; selling titles without an EMEA sales role and HiBob vs Salesforce manager differences are flagged; **Leavers**: people whose Salesforce user is inactive but who still own deals, renewals, leads or accounts or keep a pool seat, with a hand-over request for your Claude | HiBob `commons_searchEmployees`, `User`, `Lead` (counts), LeanData pools |
| Routing pools | Every EMEA LeanData pool and its members, 90-day assignments and how evenly they're spread, reps missing from routing, joiners due in week 2, inactive members, members getting none | `LeanData__Round_Robin_Setting__c`, `LeanData__Log__c` (counts only), `User` |
| Account books | Book size per rep (incl. EM book), territory coverage by Sales Region, orphan accounts with reason, split books, routing vs book mismatches, **Engagement**: active accounts nobody has touched in 90 days (or ever) and customers without an active Engagement Manager, and **Plan moves**: suggested account moves from Heavy to Light books within each team, untouched accounts first | `Account`, `Opportunity`, LeanData pools |
| Leads | **Speed to lead**: how fast hand-offs (Ready) to EMEA sellers except SMB were worked in the last 30 days, per team and rep, in business hours, with what was left out and how far to trust it; **Ready now**: who holds Ready leads, how old they are, demo requests waiting, leads routed to another region, the queue, and the next step for each owner (nudge, clean up, check region, reassign, route); **Routing**: leads stuck in LeanData routing or held by the wrong owner, LeanData speed to a person, and each source's inflow, hand-offs and backlog. Every row hands your Claude a counts-only request | `Lead` (counts and anonymous per-lead times, no names, emails, companies or Ids) |

The **scope pill** (a team: France, DACH, Southern Europe, Iberia & LATAM, Benelux, Nordics, CEE, MEA, SMB,
Engagement, BDR, Leadership; or one manager) applies across screens. Teams are worked out from the owner's
Salesforce role and changing scope never re-runs a query.

## Scope and definitions

- **EMEA roles** (UK&I excluded): `AE-EMEA-FR, -DACH, -SOUTH, -CEE, -BENELUX, -MEA, -IBERIA-LATAM, -NORDICS`,
  `SMB-EMEA`, `EM-EMEA`, `EM-EMEA-LATAM`, `BDR-EMEA`, `DIR-SALES-EMEA`, `MGR-SALES-EMEA`, `VP-SALES-EMEA`,
  `DIR-EM-EMEA`, `DIR-BDR-EMEA`. `AE-EMEA-NORDICS` is included: it is a real EMEA region that was missing
  from the original brief. Legal Engineering roles (`LE-EMEA`, …) are excluded.
- **ARR**: `Finance_ARR_USD__c` (incremental ARR, USD) for pipeline, created and won;
  the forecast sums it by Rep Forecast Category: commit = deals in Commit, best case = Commit + Best Case (so
  the upside call is won + best case, not won + commit + best case; the rep commit and best-case ARR fields
  stopped being maintained on 1 Sep 2026 and are being removed); `Order_Form_ARR_USD__c` for renewals at stake;
  `Account.ARR_USD__c` for books. Never `Amount` (TCV).
- **Renewals**: incremental ARR on renewals is roughly zero, so pipeline views are New Business + Upsell.
  Renewals show separately as contract ARR at stake (stage 1+; stage 0 renewals are Flow auto-created).
- **Won**: by the date actually closed (`Actual_Close_Date__c`) everywhere: Pipeline, Forecast, Bookings, Home.
- **Closed deals count for the team that closed them** (won, lost, win rates, lost reasons, coverage history, sales
  cycle, this week's won and lost, and every conversion figure): the owner's role stamped at close (`Closed_Owner_Role__c`, filled since about
  April 2026) when it is an EMEA sales role; otherwise (no stamp, or a role at close such as RevOps, Legal
  Engineering, Product or another region's) the current owner's role. A deal that has since moved to someone in
  another role (a promotion, or a leaver's deals handed to a director) also counts for its owner and manager at close
  (`Closed_Owner__c`, `Closed_Owner_Manager__c`; no manager when that isn't stamped). Bookings and This week therefore
  have a row per person, team and manager: someone promoted, or whose deal was handed on, can appear twice, and such a
  deal keeps its manager at close through a re-org. A deal still in the same role counts for its current owner and
  manager, so a re-org moves the rest of a team's history to its new manager (as on the team scorecard, where closes
  by someone no longer in EMEA sales count for the manager they closed under). Deals EMEA closed that now sit with an
  owner outside EMEA sales are included. Open pipeline always follows the current owner.
- **Lost reasons**: the reason list changed on 3 Nov 2026. Older values count under their new name: Qualified Out
  as Not a fit, Timing as Deferred, Technical/Functional Gap as Product fit, Lost to Competitor as Chose an alternative,
  No Champion as Buyer engagement, Budget as Price and budget (the Bookings pane says so). Value not perceived has
  no clear new equivalent and keeps its name. Admin merges keep their names.
- **Owned outside EMEA sales**: team totals follow the owner's role, so open deals on EMEA-region accounts (the
  account's sales region) owned by anyone outside the EMEA sales roles are in none of them: the global partnership roles
  (`… Partnerships`), strategic AEs and ADs (`AE-STRAT`, `AD-STRAT`), other regions' sellers, and users with no role.
  Pipeline › By team lists them by owner role: this quarter, next quarter and all open (later and past-due deals too),
  renewals counted apart, for all of EMEA whatever the scope.
- **Role at close data checks** (Pipeline): someone whose deals closed this quarter and last carry roles of two or
  more EMEA teams at close in each of the two quarters (one role change can't do that, so their role switched back and
  forth or the stamp read the wrong role, and their deals are split between those teams); and someone in an EMEA role
  whose own deals carry another region's selling role at close (for example EM-AMER), which count for their current
  team and may need the stamp corrected. Each with the deals and won ARR involved.
- **Conversion** (Created opps › Conversion, leaders' 1:1 agendas, Data checks, Copy weekly summary): what happens to
  the New Business opportunities EMEA owns (and, for cohorts, Upsell): how far they get, how many are won, lost or still
  open, where losses leave from and why, how long stages take, and how sources convert. Counts and sums only: no
  opportunity, account, contact or competitor name and no record Id is read, shown, copied or sent to Claude; our own
  people may be named. Admin merges are left out everywhere and counted in How far to trust. Every request to your Claude
  starts with the counts-only guard (a long request loses its end, never its start), is offered once every figure it
  carries has loaded (a part that couldn't load says "not available"), and none asks it to read lost notes.
  - *Two bases, never mixed in one number.* Cohorts: deals created in each of the last 4 completed quarters and this one
    (your Salesforce time zone) and what has become of them (leaks, cohorts, old deals). Closed in the last 4 quarters:
    New Business closed won or lost in the last 4 completed quarters by Actual Close Date (win rate, where losses
    leave, reasons, sources). Time in stage: wins of the last 90 days (SMB: 30). Close Date is never used for closed deals.
  - *Team, segment and manager*: closed deals count as above (the team that closed them: the owner's role at close when
    that is an EMEA sales role, else the current owner's, so a role at close such as another region's or RevOps moves no
    deal; a deal since moved to someone in another role also for its manager at close, otherwise today's manager), deals
    EMEA closed that are owned outside EMEA today included; open deals for the owner today. SMB = SMB-EMEA, Field =
    everything else. With a manager picked, leaks, cohorts and time in stage cover their direct reports; win rate, losses
    and sources (queried per team) show the team most of their reports are in, and the note and the Monday summary say
    so (— until it is known, never All EMEA's figures).
  - *Stage reached*: from the IRO stage entry dates, matched by stage number (the stage-3 rename doesn't matter). Every
    created deal reached stage 0, a later stage implies the earlier ones (a skipped stage is dated too) and a won deal
    passed every stage, so the funnel never widens; it is recorded progress, not stages worked. Stage history isn't read.
  - *Won within 2 quarters* (the rate to compare): of the deals created in a quarter, the share won by the end of the
    following quarter, shown once that quarter has ended and from 20 created; younger quarters show *so far*. The share
    still open at 2 quarters sits beside it: Field deals take longer, so each segment is compared with its own earlier
    quarters, never SMB with Field. All EMEA, and managers or leaders under 80% in one motion, get no trend verdict: their
    totals move with SMB's share of what is created (about 12% of Q1 2026's New Business and 40% of Q2's on 4 Nov 2026).
  - *Where deals leak*: the three most recent quarters whose following quarter has ended, pooled; steps 0 → 1, 1 → 2,
    2 → 3, 3 → 4 and stages 4–6 → won (rated together: most moves out of 5 and 6 are same-day paperwork). A step's rate
    counts only deals that have left the stage, from 20; grey while a quarter or more are still in it.
  - *Peers*: one motion, same created quarters, each quarter's peer rate weighted by the team's own deals: an AE team
    against the other AE teams; a manager or leader with 80%+ of their deals in AE teams or SMB against the rest of that
    motion. BDR-, Engagement- and Leadership-owned deals are never compared or part of anyone's peers, so a manager
    compared within a motion is shown on their deals in it (cohorts, leaks, the tiles, the weekly line and the Monday
    summary say "AE-team deals: k of n" when they hold other deals too), as their 1:1 agenda is; when those never reach
    20 in a comparable quarter but all their deals do, all their deals show, not compared. A leak is a step
    5+ points below, beyond twice the normal swing (z ≤ −2), from 20 settled deals, 3+ deals behind (how many more would
    have moved on at the peers' rate); with many teams, managers and steps a few differences pass by chance. A scope
    with peers but no step with the deals to compare says so ("too few deals have left each stage to compare"), never
    "None flagged". A team or segment without fair peers (the segments, SMB, Engagement, Leadership) is compared with its
    own earlier quarters only, and the note above the view says so; its tile gives its lowest step, and so does the
    Monday summary when nothing in it could be compared. At All EMEA the step table lists SMB once (the segment and the
    team are the same deals).
  - *Win rate*: won ÷ (won + lost), New Business by count over the last 4 completed quarters (by ARR beside it; after
    qualification leaves out stage-0 losses). Coverage's win rate is by ARR for New Business and Upsell and Bookings' by
    count for this quarter and last; all three count closed deals for the team that closed them, and the weekly summary
    writes "win rate by ARR" on the Coverage line and "New Business win rate by count" on the Conversion line.
  - *Where losses leave and why*: the last stage before Closed Lost (0–1, 2–3, 4–6; "lost after a win" = won, reopened,
    then lost), and the lost reason on the list used since 3 Nov 2026, older values under their new name as in Bookings.
    *Rising*: a reason's share of last quarter's losses 8+ points above the three quarters before (a clean-up quarter
    among them left out), from 10; not shown when last quarter was itself a clean-up quarter.
  - *Clean-up quarter*: a completed quarter with a month of at least 2.5 times the average of its other two months and 100
    more New Business losses (September 2026: 348 against 106), likely a pipeline clean-up. Its losses are real and count
    everywhere; Why deals are lost can leave the quarter out and the win-rate tile's tooltip gives the rate without it.
  - *Sources* (closed in the last 4 quarters, plus open today): as in Created opps › Sources (BDR-sourced, Inbound,
    Rep-sourced), by lead source (retired Inbound Webform and Apollo as Inbound and Outbound), by origin (BDR-originated:
    an EMEA BDR, as on the BDR leaderboard) and by who created it (the creator's role today; a deal closed in an EMEA
    sales role and now owned outside EMEA sales by someone in its creator's role today counts under its role at close:
    its creator most likely closed it and has changed roles since); win rate by count and ARR, average won deal, won ARR
    per closed deal, average days to win over all wins, open now; SMB and Field columns compare a source within each
    segment only.
  - *Time in stage*: wins of the last 90 days (SMB: 30, so SMB carries about a third of its weight in All EMEA). Same-day
    moves are counted, not timed; medians and 75th percentiles count moves of a day or more, from 10. Stage dates keep the
    latest pass, so stages 4–6 are timed together and a deal whose stage 0–3 dates go backwards is left out of those.
    *Days to win* = the median days from creation to the win of the wins that took a day or more (wins created and won
    within a day were logged at signature and are counted beside it); Coverage's *Sales cycle* is an average of all New
    Business and Upsell wins.
  - *Old deals still at stage 0–1*: open New Business created 3 or more quarters ago that never reached stage 2: a tile,
    a data check per team and manager (5 or more) and an agenda point.
  - *Agendas*: leaders only (someone with EMEA sales people below them), except one whose deals are mostly BDR-owned: one
    numbers line and up to 2 talking points (a leaking step, below peers, old deals at stage 0–1, a drop on the quarter
    before; for the top EMEA leader, SMB against its own quarter before). A team whose deals in its motion never reach 20
    in a comparable quarter gets the whole team's share, not compared, and still the old-deals point; a team mostly in
    Engagement or Leadership gets all its deals, against its own quarter before only, as the view shows it. The
    old-deals point opens Data checks › Conversion for all of EMEA. They join when they load; while they load, or when
    they couldn't, the copied agenda says so. The RevOps work of a 1:1 agenda leaves the conversion checks out of its
    Data checks line ("Data checks outside Conversion"), so it neither waits for nor loads them.
  - *How far to trust*: lost reasons on two lists (the retired list's Value not perceived counted apart, as it keeps
    its name), the stage-3 label, losses after a win and the win-rate row count cover the last 4 quarters and this one
    (and say so); the tables beside them cover the 4 completed quarters.
- **Created**: owner-scoped; renewals auto-created by Flow (`Upsell_Renewal_Created_By__c = 'Flow'`) excluded.
  BDR-sourced counts only `BDR-EMEA` / `DIR-BDR-EMEA` originating BDRs, by the role stamped on the deal or, when
  none was stamped, the BDR's current role.
- **Missing from routing**: an active AE / SMB / BDR / EM user in no pool of their kind
  (`RR:` or `RR Gov:` for AEs, `RR SMB*`, `RR BDR:`, `EM*`) 7+ days after their Salesforce user was created.
  Users in their first 7 days show as "add next week", matching the add-in-week-2 practice. Without a Legora start
  date the anchor is the Salesforce user's creation, which usually comes before day 1, so it gets 14 days.
- **Orphan accounts**: active accounts (Customer / Pipeline / Engaging or ARR > 0) in an EMEA Sales Region
  (LATAM included) whose owner is inactive, has no role, is RevOps or sits outside EMEA. Strategic and
  partnership owners are marked "review", not counted.
- **Territory**: Salesforce Territory2 is not enabled. Books come from `Account.Territory_ID__c`.
- **1:1s**: a calendar event is a 1:1 when you and exactly one other person with your email domain are
  invited (meeting rooms aside), it isn't all-day, cancelled or declined by you. Follow-ups for a colleague
  are open items from Granola meetings of up to three people they attended, plus items they own by full name.
  "Last time" is the latest meeting of two or three people with them; its topics are the headings of that note's
  summary (up to six; generic ones such as Next steps or Action items left out; private notes are never read for this).
  A leader's numbers add up everyone below them in Salesforce's manager chain, their own included. Who they are to
  you comes from Salesforce: your manager (getUserInfo; when it can't be read, your own user found by your calendar's
  or Granola's email), people whose manager is you, and RevOps by role (REVOPS); EMEA sales means the agenda has
  Salesforce numbers for them. The EMEA update and RevOps work go to RevOps colleagues, and to your manager and your
  reports when you are in RevOps (a sales manager's reports get their own numbers, not the all-EMEA view). RevOps work
  lists only what needs action, coloured by how urgent it is. A colleague's email is matched to an active Salesforce
  user: never one whose name says it isn't a person (integration, API, sync, bot), and when several share the email,
  the one whose name matches it or the calendar name, then one with a role or manager. Copy, Send and Email wait
  until the agenda's core sources have loaded (the points, follow-ups, you and the users, and for a RevOps agenda the
  weekly summary's sources). Activity lines and a leader's conversion lines join when they load, and the copy says when
  conversion is still loading or couldn't load.
- **This week (movement)**: the last 7 days, New Business and Upsell, per current owner (won and lost: per the team
  that closed them, as above) and at the deal's current ARR. Won and lost count by the date actually closed; admin
  merges and record clean-ups are left out of lost.
  Created counts opportunities created in the window (and they still count as won or lost if they closed). Pushed is
  an open deal that was in this quarter before its first close-date change of the week and is outside it after the
  last; pulled is the reverse, so a push that was pulled back doesn't count. Stage and Commit compare the first value
  of the week with the last. Close-date, stage and Commit changes on deals created this week are left out.
- **Coverage**: there are no quotas in Salesforce, so coverage compares open pipeline with what the team usually
  books: the average won per quarter over the last 4 completed quarters (a quarter with nothing won counts as 0).
  Coverage this quarter = open closing this quarter ÷ what is still to win to reach a usual quarter; next quarter =
  open closing next quarter ÷ a usual quarter. Deals past due from earlier quarters are left out, as on Pipeline. Win rate is by ARR over the same 4 quarters, admin merges left out, and falls back
  to all EMEA when a team has fewer than 10 closed deals. Expected close = won so far + open × win rate, an upper
  bound because deals that slip out are not removed. Sales cycle is the average days from creation to win.
- **Stuck in stage**: an open deal closing this or next quarter that has sat in its stage longer than about twice
  the usual time: stage 0 35 days, 1 55, 2 60, 3 40, 4 30, 5 45, 6 40. It adds 1 to the rep's risk score.
- **Untouched accounts**: active accounts (customer, pipeline, engaging) with no logged activity in 90 days
  (`LastActivityDate`), or ever. An untouched book is 3 or more of them, or 20% or more of an active book of 10+.
  Customers without an Engagement Manager include those whose Engagement Manager is inactive.
- **Leavers**: a Salesforce user with an EMEA role who is no longer active but still owns open opportunities
  (any type), open leads (neither converted nor disqualified), active accounts, customers as Engagement Manager, or
  a seat in an EMEA LeanData pool. Open deals and renewals are urgent data checks; leads are urgent at 10 or more
  Ready or New. Leads and pool seats come from their own sources, so a viewer without Lead or LeanData access still
  sees the deals, renewals and accounts (leads and pools then show —).
- **Leads in scope**: leads an EMEA seller owns (any country), plus leads that are EMEA by country (`Region__c`) or
  by LeanData routing region (`Routing_Region__c`, or the sub-region LATAM, which LeanData files under Rest of World
  or North America), whoever owns them. They count for their current owner's team and
  manager; the Marketing Queue and owners outside EMEA sales show under All EMEA only. By source is always all EMEA.
- **Hand-off and speed**: a hand-off is a lead becoming Ready (`Ready_Since__c`); it ends when the lead first leaves
  Ready (`First_Response_Timestamp__c`). Speed is business time between the two, Mon–Fri 09:00–18:00 Paris time, no
  holidays. Demo requests (Inbound: Demo Request or Contact Us Email Demo Request) are due within 1 business day,
  other hand-offs within 5. A lead still in Ready counts as missed once past due; younger ones are pending. Left out:
  SMB-owned leads (automation moves them out of Ready), leads answered before this Ready stamp, exits within
  2 minutes, exits with no stamp and leads with no EMEA seller. Rates and medians on fewer than 5 leads show —.
  Checked on 3 Nov 2026: for AE and BDR owners the stamp matched the first logged rep touch on 96–98% of hand-offs.
- **Ready now**: leads in Ready today; ages are Monday-to-Friday days since the Ready Since date (UTC), a lower
  bound. A demo request is waiting from 2 business days; stale is over 20. No Ready date means Ready since before
  19 May 2026 (when the field was added) or a stamping gap. `LastActivityDate` isn't used, because automation sets it.
- **Lead routing problems**: open leads in LeanData error or not processed, Ready or New MQL leads in a queue,
  worked leads back in a queue, and open leads of inactive users or of users outside EMEA sales (strategic and
  partnership owners are marked review, not counted). Reached a person: LeanData's Last Routed Date at or after
  Ready Since, within 5 minutes counts as fast.
- **Activity** (1:1s › Activity, Team scorecard, agendas, person panel, Created opps › BDRs): emails sent and
  external meetings of EMEA sellers, from what Salesforce captures. Counts only: no subject, email text, name of a
  person or company outside Legora, or record Id is read. *Last 4 weeks* = the 28 days to yesterday; *the 4 weeks
  before* = days 29–56 ago; *next 2 weeks* = the 14 days from tomorrow, all in your Salesforce time zone.
  - *Emails sent*: email tasks with a sent `EmailMessage` (Einstein Activity Capture's copy of the seller's
    mailbox, Outreach sends included), dated by the email's date. Received mail, Outreach's own email log (it
    repeats the mailbox copy and logs prospect replies as outbound), automation emails with no captured message and
    RevOps admin tasks are left out. The direction comes from `EmailMessage.Incoming`, because `Task.Inbound_Email__c`
    is hidden from EMEA profiles. People and accounts emailed are distinct per seller; team figures add them up.
  - *External meetings*: `Event`s with a contact, lead or account (not Legora's own), not all-day, owned by the
    seller, whoever created them; one per start time per person (found within one account status, so a copy of the
    same meeting on a record with another status, about 1–2% of meetings, counts again); LeanData BookIt meetings
    marked Canceled or Rescheduled left out. Held = started in the last 4 weeks, booked = starts in the next 2 (`Activity_in_Past__c`,
    checked on every load). A meeting on the calendar counts as held; one with two of our people counts for each.
  - *Customers and prospects*: by the account's status today; Customer is a customer, everything else a prospect.
  - *The role's meetings*: customer meetings for Engagement Managers, prospect meetings for BDRs, all external
    meetings for AEs, SMB and leaders.
  - *Changes* are like-for-like: only current sellers and leaders who joined 8+ weeks ago, whose capture was on in the
    first week of the earlier window and still looks on (people who left, anyone with nothing captured in the last 4
    weeks and sellers with a capture gap are left out); team
    changes add up those people, say how many, and need 20+ meetings (200+ emails) before.
    Capture was switched on during 2026 (people with captured sent mail: 32 in March, 98 in September, 123 in
    October), so longer comparisons would measure the rollout, not selling.
  - *Flags* (active AEs, SMB reps, BDRs and Engagement Managers past their first 28 days; leaders and new joiners
    are shown, never flagged): **Quiet** = nothing captured for 5+ business days (Mon–Fri on the Paris calendar, up
    to yesterday in Paris or your browser's time zone, whichever is earlier; 10+ is urgent; time off can't be seen;
    never flagged while your access hides emails or meetings); **Slowing** = the role's meetings down 30%+ on the 4 weeks before, from
    at least 8 and by more than twice the square root of the earlier count (for BDRs, emails the same way from 40);
    **Nothing booked** = no prospect meetings booked for the next 2 weeks after 4+ in the last 4 (customer meetings
    for Engagement Managers); **Below range** = under the 25th percentile of the role's meetings in both 4-week
    windows, with 5+ peers; **No capture** / **Capture gap** = mailbox or calendar capture looks off (a data check,
    not performance).
  - *Usual range*: the middle half (25th–75th percentile) of EMEA sellers in the same role over the last 4 weeks.
    It describes peers, not a target.
  - *Access*: activity follows Salesforce sharing (Account, Opportunity and Lead are Public Read Only). If your
    access shows activity for fewer than half the sellers, empty rows read Not visible with blank numbers, a scope
    or team where it shows none reads blank rather than 0 (Leadership too, which has no sellers), a team with such
    sellers shows no scorecard total, and summaries, agendas and the BDR capacity request say for how many it shows
    nothing. If, for the sellers it shows, it shows meetings but almost no emails, emails show — and Quiet is off
    (the reverse for meetings, with no usual range, and Nothing booked and Below range off too), and capture gaps
    aren't flagged, since each is read off the other channel. Telling needs enough sellers: among those it shows,
    at least 3 with 4+ meetings (or 40+ emails), and half of those it shows up to 10 (10 with full access). A note
    above the Activity table, the BDR table and the team scorecard says which applies. Below those thresholds hidden activity can't be told from none, so it reads as nothing captured.
- **Book moves**: per AE team and SMB, active accounts to move from books at 2× the team median or more to
  books at half or less, largest gaps first, each move stopping at the median for both reps.
- **People matching**: a HiBob person is matched to an active Salesforce user by work email (any role;
  when two users share an address, the EMEA-role one wins), then by normalised name against the EMEA
  roster (full name, then first + last). A selling HiBob title (GTM Manager / Associate / Team Lead,
  Business Development Representative, Engagement Manager) whose Salesforce user has no role or a role
  outside EMEA sales is flagged, because their pipeline, book and routing don't count here. Managers are
  compared by normalised name; a difference is a low-severity check.

## Action items from Granola

- The app lists your Granola meetings in the chosen window (through Granola's `search_meetings`; the older
  `list_meetings` was retired) (7, 30 or 90 days; notes you took or were
  invited to), reads each note ten at a time, and keeps the bullets under a "Next steps", "Action items",
  "Follow-ups" or "To-dos" heading, plus to-dos in your private notes.
- Owner is the name in brackets after the item (Granola's format, `**Task** (Name)`), before a colon,
  or the name a group of items sits under. It counts as yours when it matches your Granola name or
  email (or says "me" in a note you took). A bracket inside the bold title is context, not the owner.
  "For you" = yours, or unassigned in notes you took. Placeholders like "None" are left out.
- Each viewer sees **their own** notes: Granola runs with each reader's own connection, and no note
  content is stored in the dashboard. The loader only splits notes into lines; the rules for what
  counts as an action item are the `gr_actions` calculation, visible in the dashboard's Sources.
- A due date is read from the wording relative to the meeting date ("today", "tomorrow", "by Friday",
  "next week", "in two weeks", "end of month", "by 30 Oct", "by 30/10"). Past it is overdue; within
  3 days is due soon.
- Ticking an item off in the app doesn't change the note in Granola. "Copy as checklist" still moves
  the open ones into your task tool.

## When a source can't be read

Each optional source is its own calculation, so a viewer whose access can't read one still gets the rest:
without LeanData, routing pools, routing checks, routing gaps and pool seats show — or "not available", while the
person panel, data checks, team scorecard, 1:1 agendas and Leavers (deals, renewals, accounts) keep working;
without Lead access, the Leads screen and leavers' leads are missing; without HiBob, the Hiring screen and HiBob
checks; without email message or event access, Activity and its scorecard columns show —, and agendas leave out
the activity lines (saying so when nothing else is flagged), while the rest of each screen keeps working. Each
conversion query and calc stands alone: without the losses by month only the clean-up toggle and figures go, without
the recent wins only time in stage, Days to win and the signature check, and a leader's agenda says when its conversion
lines couldn't load. Without
`getUserInfo`, the Home greeting is blank, the scorecard starts from the top EMEA leader and the Activity view can't
check your Salesforce time zone; nothing else changes. Data checks list whatever loaded and say when some couldn't. A connector that isn't connected says
"Connect … in your claude.ai connectors" (naming the one that is actually missing) rather than "Failed to load", and
one turned off for the dashboard says so. The weekly summary waits for its sources and says "not available" for one
that failed instead of leaving it out.

## Known gaps

- No quota or target data in Salesforce, so coverage is against usual bookings rather than target. A quota
  object (or a sheet of targets) would turn it into true attainment and coverage-to-target.
- Movement uses the deal's current ARR and owner, not the values at the time of the change.
- HiBob hides people in the Hired state from this connection, so signed-but-not-started joiners
  and open requisitions aren't visible. Both need an ATS connector or wider HiBob access.
- LeanData vacation schedules live in a long-text JSON field; out-of-office isn't shown.
- **Activity** doesn't count calls (about 175 in 4 weeks, nearly all Outreach dials, mostly unanswered; call
  result, type and duration are hidden from EMEA profiles), LinkedIn beyond Outreach steps (about 700 in 4 weeks,
  4 BDRs), replies, meetings that aren't on the Salesforce calendar or are with people who aren't in Salesforce,
  what happened in a meeting, or who booked a meeting for whom. About 1 in 8 of the people Outreach emailed had no
  mailbox copy, so emails read somewhat low. Activity is joined to people by name and counts for the record's
  current owner. One business calendar (Paris, no holidays), so a national holiday can make a country look quiet.
  The windows follow each viewer's Salesforce time zone, so viewers in different zones differ by a few records at
  the edges. Days since the last activity count to yesterday in Paris or your browser's time zone, whichever is
  earlier; a Salesforce time zone behind that (say Los Angeles for someone in Europe) ends the queries at its own
  midnight, so until then each morning those days can read one high. The Activity view says so when it sees it;
  set your Salesforce time zone to where you work.
  It was built and checked with RevOps access: before rollout, have one EMEA director compare 1:1s › Activity with
  RevOps totals. **Per-person activity shown to managers needs a check with HR and, where they exist, works councils
  (for example in Germany and France) before rollout.** What ships: Slowing compares the role's meetings with the
  person's own past (a BDR's emails too), Below range uses the role's middle half, and Quiet and Nothing booked are
  fixed thresholds; per-person email counts are shown and can be sorted, and only BDR Slowing uses them; a person's
  Quiet talking point is worded as a question, while leader agendas and the Monday summary name quiet people;
  nothing messages a rep automatically: a Quiet check-in is a Slack draft that Claude sends only after the
  manager's OK.
- **Last activity on accounts and deals** (`LastActivityDate`, behind Untouched accounts on Account books ›
  Engagement and stale deals) moves with automation and received mail: in 4 weeks a RevOps admin flow logged about
  20,000 Task/Other rows on EMEA owners' records, roughly one per received email, touching about 2,500 accounts. So
  Untouched and stale counts are lower bounds. Per-account rep touches can't be read from Account, because Task
  can't be the inner object of a semi-join.
- **Conversion** leaves out on purpose: conversion per rep (a rep closes 5–40 New Business deals a year, reassigned
  books move deals between people, and per-person performance views need the HR and works-council check named for
  Activity; the Dig into request breaks a team's losses down by owner on demand), how long lost deals sat (one row per
  lost deal would pass the 2,000-row limit), ARR at each stage (S0–S6 ARR; how SUM treats their currency is unverified),
  Lost Detail (not filled yet), lost notes and competitor names (free text about prospects and vendor names in chat need
  the owner's sign-off). A deal that moved outside EMEA after closing before about April 2026 (no closing role stamped)
  can't be seen. Won within 2 quarters is a fixed horizon, so it cuts off more of Field's later wins than SMB's (the share
  still open at 2 quarters is shown beside it). Originating BDR is set on about 18% of closed deals, so older BDR deals
  sit under Rep-sourced or Inbound unless a BDR created them. Upsell shows outcomes only (its stages changed during 2026).
  The six queries were run read-only on 4 Nov 2026 with the access the app was built with (211, 691, 768, 14, 717 and
  296 rows, none cut; the five closed-deal queries were re-run that day after the merge, with the wider closing-team
  filter);
  field-level access for EMEA profiles to the stage entry dates, Last Stage Before Close, Closed Owner Role, Closed Owner
  Manager and Days in Stage must be checked before rollout, and one EMEA director should compare All EMEA with RevOps.
- Lead speed covers EMEA sellers except SMB: demo requests LeanData converts to a contact on arrival are followed
  up on the contact, and SMB leads are moved out of Ready by automation, so neither is timed. One business calendar
  (Paris, no holidays) for all of EMEA, so MEA and holiday weeks look slower than they are. Leads count for their
  current owner, so a reassignment moves their history. The SLA thresholds (1 and 5 business days, 2 and 20 for the
  backlog) are proposals to confirm with Sales and Marketing leadership.

## Repo layout

```
dashboard/
  build_datasets.py   # every live query (SOQL / HiBob / Granola call) -> datasets.json
  datasets.json       # generated
  index.html          # page markup (all fixed text lives here)
  os.css              # the look: tokens, header, tabs, hero, tables, panel
  os-core.js          # loaders (Salesforce, HiBob, Granola), helpers, app shell, person panel, copy
  os-calcs.js         # dash.calc derivations (visible to readers in Sources)
  os-calcs-leads.js   # the Leads calcs, its own file to stay under the 256 KB per-file limit
  os-calcs-act.js     # the selling activity calcs, likewise
  os-calcs-conv.js    # the conversion calcs (cohorts, leaks, win rate, reasons, sources, time in stage), likewise
  os-calcs-mon.js     # the Monday tab by region: the region table, the 13 Stockholm weeks, street capacity
  os-draw.js          # charts, stats, tables, lists, badges, person panel
  build_store.py      # writes store/ JSON docs for the artifact's store
```

To change a query, edit `build_datasets.py`, run `python3 build_datasets.py && python3 build_store.py`,
and write the changed `store/` documents to the artifact (or ask Claude to).
