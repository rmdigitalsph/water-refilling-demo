/* Water Refilling System demo. All data stays in this browser. */
{
const KEY = 'water-os-demo-3', PHOTO = 'water-os-photo', LOGO = 'water-os-logo', TURN = 'water-os-turn', STORE = 'water-os-store';
const STEPS = { delivery: ['New', 'Refilling', 'Ready', 'On delivery', 'Completed'], walkin: ['New', 'Refilling', 'Ready', 'Completed'] };
const METHODS = () => S.settings.methods;
const TESTS = CONFIG.checks, LATE = CONFIG.keptTooLong;
const NAV = [['home', 'Home'], ['orders', 'Orders'], ['record', 'Items sold'], ['deliveries', 'Deliveries'], ['suki', 'Suki'], ['containers', 'Containers'], ['water', 'Water quality'], ['reports', 'Reports'], ['team', 'Team activity'], ['setup', 'Settings']];
const ALLOW = { Owner: NAV.map(n => n[0]).concat('new'), Staff: ['home', 'orders', 'record', 'deliveries', 'suki', 'containers', 'water', 'new'], Rider: ['ride'] };
// What the owner can allow staff to do, and which buttons each one guards
const PERMS = { sales: ['See sales totals', 'Money collected today and past days'], utang: ['See and receive utang', 'Balances and payments of suki'], cash: ['Receive cash from riders', 'Confirm what a rider remits'] };
const GUARD = { payutang: 'utang', showutang: 'utang', remit: 'cash', saveremit: 'cash' };
const OWNER_ONLY = ['background', 'look', 'color1', 'color2', 'use', 'perm', 'nophoto', 'nologo', 'nostore', 'askclear', 'clear', 'reset', 'xlsx', 'pdf', 'range', 'people', 'addmethod', 'delmethod', 'editlog', 'dellog', 'delsuki', 'delsukiyes', 'editorder', 'cancel', 'askdelete', 'delorder', 'approve', 'decline', 'email', 'sms', 'smskind'];
const RIDER_MAY = ['next', 'complete', 'finish', 'method', 'inc', 'dec', 'close', 'undo', 'logout', 'tick', 'turnin', 'missed'];
const can = k => S.role === 'Owner' || (S.role === 'Staff' && !!S.settings.staff[k]);
const allowed = act => !S.role || S.role === 'Owner' || (S.role === 'Rider' ? RIDER_MAY.includes(act) : !OWNER_ONLY.includes(act) && (!GUARD[act] || can(GUARD[act])));
const $ = q => document.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
const plural = (n, w) => n + ' ' + (n === 1 ? w : w.replace(/ry$/, 'rie') + 's');
const time = ms => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(ms);
const date = ms => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric' }).format(ms);
const daysAgo = ms => Math.round((dayStart(Date.now()) - dayStart(ms)) / DAY);
const when = ms => { const d = daysAgo(ms); return d === 0 ? time(ms) : d === 1 ? 'Yesterday' : date(ms); };

let photo = null, storePic = null, turn = 0, logoPic = null, S, before = null, toastTimer;
const ui = { page: 'home', q: '', filter: 'Active', sukiFilter: 'All', range: { mode: 'Today' }, people: 'Everyone', side: 'Follow up', day: null, rider: null, draft: null, pay: null, who: '', as: null, log: null };

const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify([S.role, S.who])); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* demo still works without storage */ } };
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  try { photo = JSON.parse(localStorage.getItem(PHOTO)); } catch (e) { photo = null; }
  try { logoPic = localStorage.getItem(LOGO); } catch (e) { logoPic = null; }
  // Each open tab keeps its own login, so owner and staff can sit side by side
  if (S) { let me = null; try { me = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { me = [S.role, S.who]; } [S.role, S.who] = me || [null, null]; }
  try { storePic = JSON.parse(localStorage.getItem(STORE)); } catch (e) { storePic = null; }
  if (S && S.v === 3) upgrade();
  if (S && S.settings.fresh === undefined) S.settings.fresh = CONFIG.station.fresh;
  if (S && S.v === 4) S.orders.forEach(o => { o.prices = priceOf(o); }); // before any price can change
  if (S && !S.settings.methods) S.settings.methods = [...CONFIG.station.methods];
  if (S && S.settings.name === 'Bukal ni Tala') S.settings.name = CONFIG.station.name; // the demo's earlier name
  // Untouched sample data is rebuilt each day. Once someone edits anything, their records stay.
  if (!S || S.v !== 4 || (!S.mine && (S.day !== dayKey(Date.now()) || S.cfg !== JSON.stringify(CONFIG.station)))) { const { role = null, who = null } = S || {}; S = seed(); Object.assign(S, { role, who }); if (photo) S.settings.background = 'own'; save(); }
}
// Records saved by the earlier version keep working
function upgrade() {
  S.settings = { ...seed().settings, ...S.settings, background: photo ? 'own' : 'auto' }; Object.assign(S, { v: 4, who: null, acts: [], todo: {}, turnin: {}, reqs: [] });
  for (const rider of S.settings.riders) {
    const old = p => p.rider === rider && !isToday(p.at), n = S.payments.reduce((a, p) => a + (old(p) && p.method === 'Cash' ? p.amount : 0), 0) - S.remits.reduce((a, x) => a + (old(x) ? x.expected : 0), 0);
    if (n) S.remits.push({ rider, at: dayStart(Date.now()) - 36e5, expected: n, amount: n });
  }
}
const actor = () => S.role === 'Rider' ? S.who : S.role;
const note = msg => { S.acts = [{ at: Date.now(), who: actor(), msg }, ...S.acts].slice(0, 600); };
// What happened to one order, with who and when
const mark = (o, s) => { (o.log = o.log || [{ s: 'New', at: o.at, who: 'Staff' }]).push({ s, at: Date.now(), who: actor() }); };
function change(msg, fn) {
  before = JSON.stringify(S); S.mine = true; fn(); note(msg); save(); closeModal(); render(); toast(msg, true);
}
function toast(msg, undo) {
  $('#toast').innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Undo</button>' : ''}`;
  $('#toast').className = 'show'; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').className = '', 6000);
}

/* ---------- figures, all from the same order and payment records ---------- */
// Removed suki leave the lists, but their name stays on past orders and reports
const everyone = () => [...S.customers, ...(S.gone || [])];
const cust = id => everyone().find(c => c.id === id);
const custName = o => o.cust ? (cust(o.cust) || {}).name || 'Removed suki' : 'Walk-in';
const isToday = ms => ms && dayKey(ms) === dayKey(Date.now());
const qty = o => o.items.slim + o.items.round;
const uses = k => k[0] === 'n' ? S.settings.uses[k.slice(1)] && S.settings.fresh > 0 : S.settings.uses[k];
// Refills, and new containers a customer buys and keeps. Only refills are lent, so only they count as borrowed.
const REFILL = ['slim', 'round', 'gallon'], FRESH = ['nslim', 'nround'], ALL = [...REFILL, ...FRESH];
const KINDS = () => ALL.filter(uses);
const noItems = () => ({ slim: 0, round: 0, gallon: 0, nslim: 0, nround: 0 });
const addItems = l => l.reduce((n, o) => { ALL.forEach(k => { n[k] += o.items[k] || 0; }); return n; }, noItems());
const sameItems = (a, b) => ALL.every(k => (a[k] || 0) === (b[k] || 0));
const pieces = items => ALL.reduce((n, k) => n + (items[k] || 0), 0);
const itemText = i => [i.slim && i.slim + ' slim', i.round && i.round + ' round', i.gallon && i.gallon + ' × 1-gallon', i.nslim && i.nslim + ' new slim', i.nround && i.nround + ' new round'].filter(Boolean).join(', ') || 'No items';
const waiting = () => S.reqs.filter(q => q.status === 'Waiting');
const asked = o => waiting().find(q => q.order === o.id);
const askedLoan = id => waiting().find(q => q.cust === id);
// The request holds the difference, so orders completed while it waits still count
const loanAfter = q => { const c = cust(q.cust); return Object.fromEntries(['slim', 'round'].map(k => [k, Math.max(0, (c ? c.loan[k] : q.from[k]) + q.loan[k] - q.from[k])])); };
const loanText = l => itemText({ ...l, gallon: 0 }).replace('No items', 'none');
const reqName = q => q.cust ? (cust(q.cust) || { name: 'Removed suki' }).name : '#' + q.no;
const filled = (k, day) => { const a = Date.parse(day + 'T00:00:00+08:00'), on = ms => ms >= a && ms < a + DAY; return S.orders.reduce((n, o) => n + (o.status === 'Completed' && on(o.done) ? o.items[k] || 0 : 0), 0) + S.logs.reduce((n, l) => n + (l.kind === k && on(l.at) ? l.qty : 0), 0); };
const usual = c => ({ slim: uses('slim') ? c.usual.slim : 0, round: uses('round') ? c.usual.round : 0, gallon: 0, nslim: 0, nround: 0 });
const paidOn = o => S.payments.reduce((n, p) => n + (p.order === o.id ? p.amount : 0), 0);
const utang = id => {
  const paid = S.payments.reduce((n, p) => n + (p.cust === id ? p.amount : 0), 0);
  return S.orders.reduce((n, o) => n + (o.cust === id && o.status === 'Completed' ? o.total : 0), (cust(id) || {}).debt || 0) - paid;
};
const active = () => S.orders.filter(o => !['Completed', 'Cancelled'].includes(o.status));
const lastOrder = id => S.orders.reduce((m, o) => o.cust === id && o.status !== 'Cancelled' && o.at > m ? o.at : m, 0);
const due = () => S.customers.filter(c => { const l = lastOrder(c.id); return l && daysAgo(l) >= c.every && !active().some(o => o.cust === c.id); });
const loaned = c => c.loan.slim + c.loan.round;
const owes = c => utang(c.id) > 0 || loaned(c) > 0;
// A change to a past order can leave a removed suki owing again, so they return to the list
const bringBack = c => { if (c && (S.gone || []).includes(c) && owes(c)) { S.gone = S.gone.filter(x => x !== c); S.customers.push(c); } };
const held = () => S.customers.filter(c => loaned(c) > 0 && lastOrder(c.id) && daysAgo(lastOrder(c.id)) >= LATE);
/* Customer groups: new, regular, who came on a day, and whom to follow up */
const firstOrder = c => S.orders.reduce((m, o) => o.cust === c.id && o.status !== 'Cancelled' && (!m || o.at < m) ? o.at : m, c.since || 0);
const isNew = c => { const f = firstOrder(c); return !f || daysAgo(f) <= CONFIG.newFor; };
const recent = c => S.orders.filter(o => o.cust === c.id && o.status !== 'Cancelled' && daysAgo(o.at) < 30).length;
const isRegular = c => !isNew(c) && recent(c) >= CONFIG.regularFrom;
const oldestUnpaid = c => S.orders.reduce((m, o) => o.cust === c.id && o.status === 'Completed' && paidOn(o) < o.total && (!m || o.done < m) ? o.done : m, 0);
function followUps() {
  const late = held(), d = due(), now = [];
  S.customers.forEach(c => {
    const why = [], owe = can('utang') ? utang(c.id) : 0, since = owe > 0 ? oldestUnpaid(c) : 0;
    if (late.includes(c)) why.push(`${plural(loaned(c), 'container')} not returned, no order for ${daysAgo(lastOrder(c.id))} days`);
    else if (d.includes(c)) why.push(`Due for a refill, last order ${daysAgo(lastOrder(c.id))} days ago`);
    if (owe > 0 && (!since || daysAgo(since) >= CONFIG.utangTooLong)) why.push(`${peso(owe)} utang${since ? ', ' + daysAgo(since) + ' days' : ''}`);
    if (why.length) now.push({ c, why, told: S.told && S.told[c.id] && isToday(S.told[c.id]) ? S.told[c.id] : 0 });
  });
  return now.sort((a, b) => !!a.told - !!b.told || b.why.length - a.why.length);
}
const testState = kind => {
  const last = S.tests.filter(t => t.kind === kind).reduce((m, t) => t.at > m ? t.at : m, 0);
  return { kind, last, left: last ? TESTS[kind] - daysAgo(last) : 0 };
};
// Cash a rider still holds, including any left from earlier days
const riderCash = r => S.payments.reduce((n, p) => n + (p.rider === r && p.method === 'Cash' ? p.amount : 0), 0) - S.remits.reduce((n, x) => n + (x.rider === r ? x.expected : 0), 0);
const stops = r => {
  const l = S.orders.filter(o => o.type === 'delivery' && o.rider === r), rank = o => o.missed ? 2 : ['On delivery', 'Ready', 'Refilling', 'New'].indexOf(o.status) + (o.status === 'On delivery' ? 0 : o.status === 'Ready' ? 0 : 1);
  return { open: l.filter(o => active().includes(o)).sort((a, b) => rank(a) - rank(b) || a.at - b.at), done: l.filter(o => o.status === 'Completed' && isToday(o.done)).sort((a, b) => b.done - a.done) };
};
const ticked = r => S.todo.day === dayKey(Date.now()) ? S.settings.tasks.filter(t => (S.todo[r] || []).includes(t)) : [];

/* ---------- pieces ---------- */
const nextLabel = o => ({ New: 'Start refilling', Refilling: 'Mark ready', Ready: o.type === 'delivery' ? 'Send out' : 'Complete', 'On delivery': 'Complete' }[o.status]);
const nextBtn = o => `<button class="btn small" data-act="next" data-id="${o.id}">${nextLabel(o)}</button>`;
const SHORT = { New: 'New', Refilling: 'Refill', Ready: 'Ready', 'On delivery': 'Deliver', Completed: 'Done' };
/* Numbered steps. Tap any step to move the order there. */
const steps = o => { const st = STEPS[o.type], at = st.indexOf(o.status); return `<ol class="steps">${st.map((x, i) => `<li><button data-act="step" data-v="${x}" data-id="${o.id}" class="${i < at ? 'past' : i === at ? 'now' : i === at + 1 ? 'soon' : ''}" ${i === at ? 'aria-current="step"' : ''} aria-label="Step ${i + 1}, ${x}, order ${o.no}"><i>${i < at ? '✓' : i + 1}</i>${SHORT[x]}</button></li>`).join('')}</ol>`; };
const lastStep = o => { const l = (o.log || []).at(-1); return l ? `${esc(l.who)}, ${when(l.at)}` : o.done ? `${esc(o.rider || 'Staff')}, ${when(o.done)}` : when(o.at); };
const orderRow = (o, i) => `<li class="job"><span class="n">${i + 1}</span><button class="open" data-act="order" data-id="${o.id}"><b>${esc(custName(o))}</b><small>#${o.no}, ${itemText(o.items)}</small><small>${o.type === 'delivery' ? 'Delivery by ' + esc(o.rider) : 'Walk-in'}, ${when(o.at)}</small>${o.missed ? `<small class="bad">Nobody home at ${time(o.missed)}</small>` : ''}${asked(o) ? `<small class="bad">${asked(o).kind} requested</small>` : ''}</button><span class="price">${peso(o.total)}</span>
  ${nextLabel(o) ? `${steps(o)}${nextBtn(o)}` : `<p class="ended"><b>${o.status}</b><small>${lastStep(o)}</small>${o.status === 'Completed' ? `<small class="${paidOn(o) < o.total ? 'bad' : ''}">${esc(payWord(o))}</small>` : ''}</p>`}</li>`;
const queue = l => `<div class="qbox"><ol class="queue">${l.map(orderRow).join('')}</ol></div>`;
const empty = t => `<p class="empty">${t}</p>`;
const stepper = (id, kind, label, n) => `<div class="step">${pic(kind)}<b>${label}</b><button data-act="dec" data-k="${id}" aria-label="Less ${label}">−</button><output>${n}</output><button data-act="inc" data-k="${id}" aria-label="More ${label}">+</button></div>`;
const seg = (act, opts, cur) => `<div class="seg" role="group">${opts.map(o => `<button type="button" data-act="${act}" data-v="${esc(o)}" aria-pressed="${o === cur}">${esc(o)}</button>`).join('')}</div>`;
const head = (t, sub, btn = '') => `<header class="head"><div><h1>${t}</h1><p>${sub}</p></div>${btn}</header>`;
const page = (h, body) => `<div class="wrap page">${h}${body}</div>`;
const part = (t, n, body, cls = '') => `<section class="part ${cls}"><h2>${t}${n === '' ? '' : ` <span>${n}</span>`}</h2>${body}</section>`;

// The owner's own picture, one chosen from the pool, or the next one in the pool on each visit
const pool = () => CONFIG.photos.map(p => p[0]);
const picture = () => { const bg = S.settings.background; return bg === 'own' && photo ? photo : { src: pool().includes(bg) ? bg : pool()[turn % pool().length], cut: false }; };
const photoBox = p => `<div class="photo ${p.cut ? 'cutout' : ''}"><img src="${esc(p.src)}" alt="Water refilling station"></div>`;
const hero = () => photoBox(picture());
const store = () => storePic || (CONFIG.store ? { src: CONFIG.store, cut: false } : picture());
const logo = () => { const src = logoPic || (CONFIG.logo === 'sample' ? '' : CONFIG.logo); return src ? `<span class="logo"><img src="${esc(src)}" alt="${esc(S.settings.name)} logo"></span>` : CONFIG.logo ? `<span class="logo">${SAMPLE_LOGO}</span>` : ''; };
/* The top of every dashboard: the store, then the logo and words beside it. */
const banner = (title, btns = '') => `<section class="hero">${photoBox(store())}<div class="wrap say">${logo()}<p>${long()}</p><h1>${title}</h1>${btns}</div></section>`;
const long = () => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', weekday: 'long', month: 'long', day: 'numeric' }).format(Date.now());
/* One drawing for each container, with the pieces filled today. */
const filledToday = () => { const day = dayKey(Date.now()), full = k => filled(k, day) + filled('n' + k, day), l = ['slim', 'round'].filter(uses), T = S.settings.target, n = ['slim', 'round'].reduce((x, k) => x + full(k), 0);
  return `<section class="wrap filled n${l.length}"><h2>Filled today</h2><div class="cans">${l.map(k => `<div class="can-row">${pic(k)}<p><b><i>=</i> ${full(k)}</b> pcs<small>${KIND[k]}, 5 gallon</small></p></div>`).join('') || empty('Turn on a container in Settings to count it here.')}</div>
  ${T > 0 ? `<div class="goal"><div class="track"><i style="width:${Math.min(100, n / T * 100)}%"></i></div><p>${n >= T ? `Target of ${T} reached` : `${n} of ${T} for today’s target`}${uses('gallon') ? `, plus ${filled('gallon', day)} × 1-gallon` : ''}</p></div>` : uses('gallon') ? `<p class="goal">Plus ${filled('gallon', day)} × 1-gallon bottles</p>` : ''}</section>`; };
function alerts() {
  return [
    ...(can('cash') ? S.settings.riders.filter(r => S.turnin[r] && riderCash(r) > 0).map(r => ['gorider', r, `<b>${esc(r)}</b> is ready to remit ${peso(riderCash(r))}`, 'Receive']) : []),
    ...(followUps().some(f => !f.told) ? [['showfollow', '', `<b>${plural(followUps().filter(f => !f.told).length, 'customer')}</b> to follow up`, 'Open']] : []),
    ...Object.keys(TESTS).map(testState).filter(t => t.kind === 'TDS reading' ? t.left <= 0 : t.left <= 7).map(t => ['go', 'water', `<b>${esc(t.kind)}</b> ${!t.last ? 'has no record yet' : t.left < 0 ? plural(-t.left, 'day') + ' late' : t.left === 0 ? 'due today' : 'due in ' + plural(t.left, 'day')}`, 'Open'])
  ];
}
const alertList = l => l.length ? `<ul>${l.map(x => `<li class="row"><p>${x[2]}</p><button class="btn small plain" data-act="${x[0]}" data-v="${esc(x[1])}">${x[3]}</button></li>`).join('')}</ul>` : empty('All clear today.');

const actList = l => `<ul class="acts">${l.map(a => { const no = (/#(\d+)/.exec(a.msg) || [])[1], o = no && S.orders.find(x => x.no === Number(no)); return `<li><b>${esc(a.who)}</b><span>${o ? `<button class="link" data-act="order" data-id="${o.id}">${esc(a.msg)}</button>` : esc(a.msg)}</span><small>${isToday(a.at) ? time(a.at) : date(a.at) + ', ' + time(a.at)}</small></li>`; }).join('')}</ul>`;
const reqText = q => q.cust ? `Change borrowed containers from ${loanText(q.from)} to ${loanText(q.loan)}` : q.kind === 'Delete' ? 'Delete it' : `Change to ${itemText(q.items)}`;
/* Owner approves or declines. Staff see what happened to what they asked. */
function requests() {
  const owner = S.role === 'Owner', l = owner ? waiting() : S.reqs.filter(q => q.status === 'Waiting' || isToday(q.done)).slice(0, 5); if (!l.length) return '';
  return part(owner ? 'Requests from staff' : 'What you asked the owner', l.length, `<ul>${l.map(q => { const o = S.orders.find(x => x.id === q.order); return `<li class="row wide"><p><b>${esc(reqName(q))}${o ? ', ' + esc(custName(o)) : ''}: ${reqText(q)}</b><small>${esc(q.reason)}${q.note ? '. ' + esc(q.note) : ''}</small><small>${o ? `Now ${itemText(o.items)}, ${peso(o.total)}. ` : q.cust && q.status === 'Waiting' && cust(q.cust) ? `Now ${loanText(cust(q.cust).loan)}, ${loanText(loanAfter(q))} after approval. ` : ''}Asked ${when(q.at)}</small></p>${owner ? `<button class="btn small" data-act="approve" data-id="${q.id}">Approve</button><button class="btn small plain" data-act="decline" data-id="${q.id}">Decline</button><button class="link" data-act="email" data-id="${q.id}">See email</button>` : `<span class="pay"><b>${q.status === 'Waiting' ? 'Waiting' : q.status}</b></span>${q.status === 'Waiting' ? `<button class="btn small plain" data-act="takeback" data-id="${q.id}">Take back</button>` : ''}`}</li>`; }).join('')}</ul>`);
}

/* SMS alerts for the owner. Plain letters only and up to 160 characters, so each alert costs one text. */
const SMS = {
  summary: ['Daily closing summary', 30, 'one each night'], request: ['Staff asks for a change', 10, 'only when it happens'],
  short: ['Rider remits short cash', 4, 'only when it happens'], test: ['Water test is due', 2, '3 days before']
};
function smsText(k) {
  const pays = S.payments.filter(p => isToday(p.at)), sum = m => pays.reduce((n, p) => n + (!m || p.method === m ? p.amount : 0), 0), day = dayKey(Date.now()), q = waiting()[0], R = S.settings.riders, late = [...S.remits].reverse().find(x => x.amount < x.expected);
  const test = Object.keys(TESTS).filter(x => x !== 'TDS reading').map(testState).sort((a, b) => a.left - b.left)[0], owe = S.customers.reduce((n, c) => n + Math.max(0, utang(c.id)), 0);
  const body = {
    summary: () => `${date(Date.now())}: ${filled('slim', day) + filled('round', day)} refills${filled('nslim', day) + filled('nround', day) ? `, ${filled('nslim', day) + filled('nround', day)} new` : ''}, ${peso(sum())} collected. Cash ${peso(sum('Cash'))}, online ${peso(sum() - sum('Cash'))}. With riders ${peso(R.reduce((n, r) => n + riderCash(r), 0))}. Utang ${peso(owe)}.`,
    request: () => q && q.cust ? `Staff asks to change the borrowed containers of ${reqName(q).slice(0, 40)}. Reason: ${q.reason}. Open the system to approve or decline.` : q ? `Staff asks to ${q.kind.toLowerCase()} order #${q.no}. Reason: ${q.reason}. Open the system to approve or decline.` : 'Staff asks to delete order #1535. Reason: Duplicate. Open the system to approve or decline.',
    short: () => late ? `${late.rider} remitted ${peso(late.amount)}, expected ${peso(late.expected)}. Short ${peso(late.expected - late.amount)}.` : `${R[0]} remitted P200, expected P280. Short P80.`,
    test: () => `${test.kind} ${!test.last ? 'has no record yet' : test.left < 0 ? 'is ' + plural(-test.left, 'day') + ' late' : test.left === 0 ? 'is due today' : 'is due in ' + plural(test.left, 'day')}. Book it now to stay ready for inspection.`
  }[k]();
  const plain = x => x.replace(/₱/g, 'P').normalize('NFD').replace(/[^\x20-\x7e]/g, '');
  return (plain(S.settings.name).slice(0, 24) + ': ' + plain(body)).slice(0, 160);
}
function smsPart() {
  const m = S.settings.sms, P = CONFIG.smsPlan, on = Object.keys(SMS).filter(k => m.kinds[k]), use = on.reduce((n, k) => n + SMS[k][1], 0);
  return part('SMS alerts', '', `<div class="uses sms"><button data-act="sms" role="switch" aria-checked="${m.on}"><span><b>Request SMS alerts, ${peso(P.price)} per month</b><small>Up to ${P.texts} texts a month to your own number</small></span><span class="switch-dot"></span></button></div>
  ${m.on ? `<form id="smsform"><label for="m-phone">Owner mobile number</label><div class="inline"><input id="m-phone" type="tel" maxlength="16" placeholder="0917 123 4567" value="${esc(m.phone)}"><button class="btn">${m.phone ? 'Update number' : 'Send request'}</button></div><p id="smserr" class="bad" role="alert"></p></form>
  <p class="gap"><b>${m.phone ? `Requested. ${esc(CONFIG.madeBy)} turns it on after payment.` : 'Add your number to finish the request.'}</b></p>
  <h3>Text me about</h3><ul>${Object.entries(SMS).map(([k, [t, n, d]]) => `<li class="alert"><button data-act="smskind" data-v="${k}" role="switch" aria-checked="${!!m.kinds[k]}"><span><b>${t}</b><small>About ${n} a month, ${d}</small></span><span class="switch-dot"></span></button>${m.kinds[k] ? `<p>${esc(smsText(k))}</p>` : ''}</li>`).join('')}</ul>
  <div class="goal"><div class="track"><i style="width:${Math.min(100, use / P.texts * 100)}%"></i></div><p>About ${use} of ${P.texts} texts a month</p></div>` : ''}<p class="hint">New orders and finished deliveries stay inside the system, so texts are not wasted. ${CONFIG.demo ? 'This demo does not send texts or charge anything.' : ''}</p>`);
}

/* Customers beside the work: whom to follow up, who came on a day, new and regular */
function customerPanel() {
  const F = followUps(), N = S.customers.filter(isNew), G = S.customers.filter(isRegular), day = ui.day || dayKey(Date.now()), todays = S.orders.filter(o => o.status !== 'Cancelled' && dayKey(o.at) === day), came = S.customers.filter(c => todays.some(o => o.cust === c.id)), walk = todays.filter(o => !o.cust);
  const row = (c, small, end) => `<li class="row"><button class="open" data-act="suki" data-id="${c.id}"><b>${esc(c.name)}</b>${small}</button>${end}</li>`, small = t => `<small>${t}</small>`;
  const list = {
    'Follow up': () => F.length ? `<ul>${F.map(f => row(f.c, f.why.map(w => small(esc(w))).join('') + (f.told ? small('<b>Messaged ' + time(f.told) + '</b>') : ''), `<button class="btn small ${f.told ? 'plain' : ''}" data-act="remind" data-id="${f.c.id}">${f.told ? 'Again' : 'Message'}</button>`)).join('')}</ul>` : empty('Nobody to follow up today.'),
    'Per day': () => `<label for="c-day">Customers on</label><input type="date" id="c-day" max="${dayKey(Date.now())}" value="${day}"><ul>${came.map(c => { const l = todays.filter(o => o.cust === c.id); return row(c, small(itemText(addItems(l))), `<span class="price">${peso(l.reduce((n, o) => n + o.total, 0))}</span>`); }).join('')}${walk.length ? `<li class="row"><p><b>${plural(walk.length, 'walk-in')}</b></p><span class="price">${peso(walk.reduce((n, o) => n + o.total, 0))}</span></li>` : ''}</ul>${came.length + walk.length ? '' : empty('No customers on this day.')}`,
    New: () => N.length ? `<ul>${N.map(c => row(c, small(firstOrder(c) ? `First order ${daysAgo(firstOrder(c)) ? plural(daysAgo(firstOrder(c)), 'day') + ' ago' : 'today'}` : 'No order yet') + small(plural(recent(c), 'order')), '')).join('')}</ul>` : empty(`No new customers in ${CONFIG.newFor} days.`),
    Regular: () => G.length ? `<ul>${G.sort((a, b) => recent(b) - recent(a)).map(c => row(c, small(`${recent(c)} orders in 30 days`) + small(`Usual: ${itemText(usual(c))}`), `<button class="btn small plain" data-act="reorder" data-id="${c.id}">Order</button>`)).join('')}</ul>` : empty('Regulars show up after a few orders.')
  };
  const count = { 'Follow up': F.filter(f => !f.told).length, 'Per day': came.length + walk.length, New: N.length, Regular: G.length };
  return `<aside class="side" aria-label="Customers"><div class="sidehead"><h2>Customers</h2><button class="btn small" data-act="addsuki">Add</button></div><div class="seg" role="group">${Object.keys(list).map(k => `<button data-act="side" data-v="${k}" aria-pressed="${ui.side === k}">${k} ${count[k]}</button>`).join('')}</div><div class="sidelist">${list[ui.side]()}</div></aside>`;
}

/* ---------- pages ---------- */
const PAGES = {
  // Owner and staff share this dashboard. Staff see only what the owner allows in Settings.
  home() {
    const act = active().sort((a, b) => a.at - b.at), al = alerts(), owner = S.role === 'Owner', R = S.settings.riders, K = ['slim', 'round'].filter(uses);
    const pays = S.payments.filter(p => isToday(p.at)), sum = m => pays.reduce((n, p) => n + (!m || p.method === m ? p.amount : 0), 0), owing = S.customers.filter(c => utang(c.id) > 0), out = act.filter(o => o.type === 'delivery');
    const cells = [
      can('sales') && ['go', owner ? 'reports' : 'record', 'Collected today', peso(sum()), [...new Set(pays.map(p => p.method))].map(m => `${esc(m)} ${peso(sum(m))}`).join(', ') || 'Nothing yet'],
      can('cash') && ['go', 'deliveries', 'Cash with riders', peso(R.reduce((n, r) => n + riderCash(r), 0)), 'Not yet remitted'],
      can('utang') && ['showutang', '', 'Unpaid utang', peso(owing.reduce((n, c) => n + utang(c.id), 0)), `From ${owing.length} suki`],
      !can('sales') && ['go', 'orders', 'Open orders', act.length, `${act.filter(o => o.status === 'New').length} not started yet`],
      !can('cash') && ['go', 'deliveries', 'To deliver', out.length, `${out.filter(o => o.status === 'On delivery').length} on the way`],
      ['go', 'containers', 'Containers with suki', S.customers.reduce((n, c) => n + K.reduce((x, k) => x + c.loan[k], 0), 0), K.map(k => S.customers.reduce((n, c) => n + c.loan[k], 0) + ' ' + k).join(', ') || 'None tracked']
    ].filter(Boolean);
    const team = `<ul>${R.map(r => { const { open, done } = stops(r), cash = riderCash(r); return `<li class="row"><button class="open" data-act="gorider" data-v="${esc(r)}"><b>${esc(r)}</b><small>${done.length} of ${open.length + done.length} stops done, ${ticked(r).length} of ${S.settings.tasks.length} checks</small></button>${can('cash') ? `<span class="pay"><span class="price">${peso(cash)}</span><small>to remit</small></span>` : ''}</li>`; }).join('')}</ul>`;
    return `${banner(esc(S.settings.heading), `<div class="inline"><button class="btn on" data-act="go" data-v="new">New order</button><button class="btn line" data-act="go" data-v="record">Items sold</button></div>`)}
    <div class="wrap asks">${requests()}</div>
    ${filledToday()}
    <section class="money"><div class="wrap m${cells.length}">${cells.map(c => `<button data-act="${c[0]}" data-v="${c[1]}"><small>${c[2]}</small><b>${c[3]}</b><small>${c[4]}</small></button>`).join('')}</div></section>
    <div class="wrap with-side"><div>${part('Orders to finish', act.length, act.length ? queue(act.slice(0, 6)) + (act.length > 6 ? `<button class="btn plain" data-act="go" data-v="orders">See all ${act.length} orders</button>` : '') : empty('No open orders. New ones show up here.'))}
    <div class="two">${part('Riders today', '', team)}${part('Needs attention', al.length, alertList(al))}</div>
    ${owner ? part('Team activity', '', S.acts.length ? actList(S.acts.slice(0, 6)) + '<button class="btn plain" data-act="go" data-v="team">See everything</button>' : empty('What staff and riders do shows up here.')) : ''}</div>${customerPanel()}</div>`;
  },
  record() {
    const d = ui.log || (ui.log = blankLog()), K = KINDS(), days = Array.from({ length: 7 }, (_, i) => dayKey(Date.now() - i * DAY)), seen = K.filter(k => REFILL.includes(k) || days.some(x => filled(k, x))), mine = [...S.logs].sort((a, b) => b.at - a.at).slice(0, 20);
    const got = {}; S.payments.forEach(p => { const k = dayKey(p.at); got[k] = (got[k] || 0) + p.amount; });
    return page(head('Items sold', 'How many containers you sold each day. Orders are counted for you, so type only the sales that were not entered as orders.'), `<form id="logform" class="logbox"><div class="fields"><div><label for="l-date">Date</label><input id="l-date" type="date" max="${dayKey(Date.now())}" value="${d.date}" required></div><div><span class="label">Paid by</span>${seg('lmethod', METHODS(), d.method)}</div></div>
      ${K.map(k => `<div class="logrow">${pic(k)}<b>${KIND[k]}<small>${peso(kindPrice(k))}${FRESH.includes(k) ? ', sold with the container' : ''}</small></b><div><label for="lq-${k}">Pieces</label><div class="count"><button type="button" data-act="lless" data-k="${k}" aria-label="Less ${KIND[k]}">−</button><input id="lq-${k}" type="number" min="0" max="9999" inputmode="numeric" value="${esc(d.q[k] ?? '')}" placeholder="0"><button type="button" data-act="lmore" data-k="${k}" aria-label="More ${KIND[k]}">+</button></div></div><div><label for="la-${k}">Amount (₱)</label><input id="la-${k}" type="number" min="0" inputmode="numeric" value="${esc(logAmt(k))}" placeholder="0"></div></div>`).join('')}
      <div class="logend"><p id="lsum">${logSum()}</p><button class="btn">Save items sold</button></div><p id="err" role="alert"></p></form>
    ${part('Sold in the last 7 days', '', `<div class="scroll"><table><thead><tr><th>Day</th>${seen.map(k => `<th>${KIND[k]}</th>`).join('')}${can('sales') ? '<th>Collected</th>' : ''}</tr></thead><tbody>${days.map((x, i) => `<tr><td>${i ? date(Date.parse(x + 'T12:00:00+08:00')) : 'Today'}</td>${seen.map(k => `<td>${filled(k, x)}</td>`).join('')}${can('sales') ? `<td>${peso(got[x] || 0)}</td>` : ''}</tr>`).join('')}</tbody></table></div><p class="hint">Finished orders and what you typed, added together. ${S.role === 'Owner' ? 'For money, other dates and printing, open Reports.' : ''}</p>`)}
    ${part('What you typed', mine.length, mine.length ? `<ul>${mine.map(l => `<li class="row">${pic(l.kind)}<p><b>${l.qty} ${KIND[l.kind].toLowerCase()}</b><small>${date(l.at)}, ${peso(l.amount)} ${esc(l.method)}</small></p>${can('edit') ? `<button class="btn small plain" data-act="editlog" data-id="${l.id}">Edit</button>` : ''}</li>`).join('')}</ul>` : empty('Nothing typed yet.'))}`);
  },
  orders() {
    return page(head('Orders', (S.role === 'Staff' ? 'Tap a step to move an order. Tap the name to see it, or to ask the owner to change it.' : 'Tap a step to move an order. Tap the name to see who did what, edit or delete.')), `<div class="tools"><input id="q" type="search" placeholder="Search name or order number" aria-label="Search orders" value="${esc(ui.q)}"><div class="seg" role="group">${[['Active', 'To do'], ['Completed', 'Completed'], ['Unpaid', 'Unpaid'], ['All', 'All']].map(([v, l]) => `<button data-act="filter" data-v="${v}" aria-pressed="${ui.filter === v}">${l}${v === 'Active' ? ' ' + active().length : ''}</button>`).join('')}</div></div><div class="with-side"><div id="list">${orderList()}</div>${customerPanel()}</div>`);
  },
  new() {
    const d = ui.draft || (ui.draft = blank()), c = cust(d.cust), P = priceNow(d.type), tap = l => `<div class="tap">${l.map(k => [k, KIND[k], unitPrice(k, P)]).map(TAP).join('')}</div>`, fresh = FRESH.filter(uses);
    const TAP = ([k, l, p]) => `<div class="${d.items[k] ? 'has' : ''}"><button class="add" data-act="inc" data-k="${k}" aria-label="Add ${l}">${pic(k)}<b>${l}</b><small>${peso(p)}</small></button><div class="count"><button data-act="dec" data-k="${k}" aria-label="Less ${l}">−</button><output>${d.items[k]}</output><button data-act="inc" data-k="${k}" aria-label="More ${l}">+</button></div></div>`;
    return page(head('New order', 'Tap a container to add it.'), `<div class="two lead"><section>
      ${seg('type', ['Walk-in', 'Delivery'], d.type === 'delivery' ? 'Delivery' : 'Walk-in')}
      ${fresh.length ? '<h3>Refill</h3>' : ''}${tap(REFILL.filter(uses))}${fresh.length ? `<h3>New container</h3><p class="hint">The customer buys the container and keeps it. Their next orders are refills.</p>${tap(fresh)}` : ''}
      <h3>${d.type === 'delivery' ? 'Deliver to' : 'Customer'}</h3>
      ${c ? `<div class="chosen"><b>${esc(c.name)}</b><small>${esc(c.addr)}</small>${fresh.length && !lastOrder(c.id) ? '<p>New customer. If they are buying the container, add it under New container.</p>' : ''}${can('utang') && utang(id(c)) > 0 ? `<p class="bad"><b>Has ${peso(utang(id(c)))} utang</b></p>` : ''}<div class="inline"><button class="btn small plain" data-act="usual">Usual: ${itemText(usual(c))}</button><button class="btn small plain" data-act="unpick">Change</button></div></div>`
        : `<div class="inline"><input id="who" type="search" autocomplete="off" placeholder="${d.type === 'delivery' ? 'Search suki' : 'Search suki, or leave blank'}" aria-label="Search suki" value="${esc(ui.who)}"><button class="btn plain" data-act="addsuki">Add suki</button></div><div class="picks" id="picks">${picks()}</div>`}
      ${d.type === 'delivery' ? `<h3>Rider</h3>${seg('drider', S.settings.riders, d.rider)}` : ''}</section>
      <section class="bill"><h2>Total</h2><p class="big">${peso(total(d))}</p><p>${itemText(d.items)}</p><button class="btn full" data-act="saveorder">Save order</button><p id="err" role="alert"></p></section></div>`);
  },
  deliveries() {
    const R = S.settings.riders; if (!R.includes(ui.rider)) ui.rider = R[0];
    const { open, done } = stops(ui.rider), cash = riderCash(ui.rider), got = S.remits.filter(x => x.rider === ui.rider && isToday(x.at));
    return page(head('Deliveries', `${plural(open.length, 'stop')} left, ${done.length} done today.`, seg('rider', R, ui.rider)),
    `<div class="two lead"><section><h2>Today’s stops</h2>${open.length ? `<ol class="road">${open.map((o, i) => { const c = cust(o.cust) || {}; return `<li><span class="n">${i + 1}</span><div class="stop"><div><b>${esc(custName(o))}</b><small>${esc(c.addr)}</small><small>${esc(c.phone)}</small>${o.missed ? `<small class="bad">Nobody home at ${time(o.missed)}</small>` : ''}</div><span class="price">${peso(o.total)}</span><small>${itemText(o.items)}</small><button class="btn" data-act="next" data-id="${o.id}">${nextLabel(o)}</button></div></li>`; }).join('')}</ol>` : empty('No stops left for ' + esc(ui.rider) + '.')}
    ${part('Delivered', done.length, done.length ? `<ul>${done.map(doneRow).join('')}</ul>` : empty('Nothing delivered yet.'))}</section>
    <section class="bill turn"><div><b>Cash to remit</b>${can('cash') ? `<p class="big">${peso(cash)}</p><p>GCash, Maya and utang are not counted here.</p>${cash > 0 ? `<button class="btn full" data-act="remit">Receive cash</button>` : ''}
    ${got.map(x => `<p class="gap">${gotText(x)}</p>`).join('')}` : `<p class="gap">Only the owner receives cash from riders.</p>`}</div></section></div>`);
  },
  ride() {
    const me = S.who, { open, done } = stops(me), cash = riderCash(me), o = open[0], T = S.settings.tasks, tick = ticked(me), got = S.remits.filter(x => x.rider === me && isToday(x.at));
    const mine = S.payments.filter(p => p.rider === me && isToday(p.at)), sum = m => mine.reduce((n, p) => n + (!m || p.method === m ? p.amount : 0), 0), old = mine.filter(p => !done.some(d => d.id === p.order));
    const load = addItems(open.filter(x => x.status === 'Ready')), loading = open.some(x => x.status === 'Ready');
    const state = x => x.missed ? `<small class="bad">Nobody home at ${time(x.missed)}</small>` : `<small>${{ New: 'Station has not started it', Refilling: 'Station is refilling it', Ready: 'Ready to load', 'On delivery': 'On your vehicle' }[x.status]}</small>`;
    const auto = (ok, t) => `<li class="todo ${ok ? 'ok' : ''}"><i></i><span>${t}</span></li>`, all = open.length + done.length;
    const card = () => { const c = cust(o.cust) || {}, owe = Math.max(0, utang(o.cust)), back = itemText({ ...(c.loan || { slim: 0, round: 0 }), gallon: 0 }); return `<section class="next"><small>Next stop</small><h2>${esc(custName(o))}</h2><p>${esc(c.addr || '')}</p>
      <dl><div><dt>Deliver</dt><dd>${itemText(o.items)}</dd></div><div><dt>Collect</dt><dd class="price">${peso(o.total)}</dd></div>${loaned(c.loan ? c : { loan: { slim: 0, round: 0 } }) ? `<div><dt>Empties to pick up</dt><dd>${back}</dd></div>` : ''}${owe ? `<div><dt>Old utang</dt><dd>${peso(owe)}</dd></div>` : ''}</dl>
      <div class="inline">${/\d/.test(c.phone || '') ? `<a class="btn plain" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">Call ${esc(c.phone)}</a>` : ''}<a class="btn plain" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.addr || '')}">Open map</a></div>
      ${o.status === 'Ready' ? `<button class="btn full" data-act="next" data-id="${o.id}">Start delivery</button>` : o.status === 'On delivery' ? `<button class="btn full" data-act="next" data-id="${o.id}">Completed</button><button class="btn plain full" data-act="missed" data-id="${o.id}">Nobody home</button>` : ''}${o.status === 'On delivery' && !o.missed ? '' : `<div class="hint">${state(o)}</div>`}</section>`; };
    return `${banner(`${esc(me)}, ${open.length ? plural(open.length, 'stop').replace(' ', '\u00a0') + ' to go' : 'all stops are done'}`)}
    <section class="money"><div class="wrap m3"><p><small>Delivered</small><b>${done.length}/${all}</b></p><p><small>Collected</small><b>${peso(sum())}</b></p><p><small>To remit</small><b>${peso(cash)}</b></p></div></section>
    <div class="wrap two route"><div>${o ? card() : `<section class="part"><h2>No stops left</h2><p class="gap">New deliveries appear here when the station assigns them to you.</p></section>`}
      ${open.length > 1 ? part('After that', open.length - 1, `<ol>${open.slice(1).map((x, i) => `<li class="row wide"><p><b>${i + 2}. ${esc(custName(x))}</b><small>${esc((cust(x.cust) || {}).addr || '')}</small><small>${itemText(x.items)}, ${peso(x.total)}</small>${state(x)}</p>${x.status === 'On delivery' || x.status === 'Ready' ? `<button class="btn small plain" data-act="next" data-id="${x.id}">${x.status === 'Ready' ? 'Start' : 'Completed'}</button>` : ''}</li>`).join('')}</ol>`) : ''}</div>
    <div>${part('Things to do', '', `<ul>${T.map(t => `<li><button class="todo ${tick.includes(t) ? 'ok' : ''}" role="checkbox" aria-checked="${tick.includes(t)}" data-act="tick" data-v="${esc(t)}"><i></i><span>${esc(t)}</span></button></li>`).join('')}${loading ? auto(false, `Load ${itemText(load)}`) : ''}${all ? auto(!open.length, `Deliver ${plural(all, 'stop')}, ${done.length} done`) : ''}${auto(cash <= 0 && got.length, cash > 0 ? `Remit ${peso(cash)} to the owner` : got.length ? 'Cash remitted to the owner' : 'Remit cash to the owner')}</ul>`)}
      <section class="hand"><h2>Remit to owner</h2><p class="big">${peso(cash)}</p><p>Cash only. GCash and Maya go straight to the station.</p>${cash > 0 ? S.turnin[me] ? `<p class="gap"><b>Waiting for the owner to confirm.</b></p>` : `<button class="btn full" data-act="turnin">I’m ready to remit</button>` : ''}${got.map(x => `<p class="gap">${gotText(x)}</p>`).join('')}</section></div></div>
    <div class="wrap">${part('Customer payments', '', `<p class="kinds">${[...new Set([...METHODS(), ...mine.map(p => p.method)])].map(m => `<span>${esc(m)} <b>${peso(sum(m))}</b></span>`).join('')}<span>Utang <b>${peso(done.reduce((n, x) => n + Math.max(0, x.total - paidOn(x)), 0))}</b></span></p>${done.length + old.length ? `<ul>${done.map(doneRow).join('')}${old.map(p => `<li class="row"><p><b>${esc((cust(p.cust) || {}).name || 'Suki')}</b><small>Old utang, ${time(p.at)}</small></p><span class="pay"><span class="price">${peso(p.amount)}</span><small>${esc(p.method)}</small></span></li>`).join('')}</ul>` : empty('Payments show up here after each delivery.')}`)}</div>`;
  },
  suki() {
    return page(head('Suki', plural(S.customers.length, 'regular customer') + '. Tap a name to receive payment or see orders.', `<button class="btn" data-act="addsuki">${icon('new')}Add suki</button>`), `<div class="tools"><input id="q" type="search" placeholder="Search name or address" aria-label="Search suki" value="${esc(ui.q)}">${seg('sfilter', ['All', 'New', 'Regular', 'Follow up', ...(can('utang') ? ['With utang'] : []), 'Due for refill'], ui.sukiFilter)}</div><div id="list">${sukiList()}</div>`);
  },
  containers() {
    const K = ['slim', 'round'].filter(uses), out = k => S.customers.reduce((n, c) => n + c.loan[k], 0), late = held(), h = S.customers.filter(c => loaned(c)).sort((a, b) => loaned(b) - loaned(a));
    const box = k => { const own = S.settings[k], o = out(k); return `<section class="stock">${pic(k)}<div><h2>${KIND[k]}</h2><p><b>${Math.max(0, own - o)}</b> at the station</p><p><b>${o}</b> with suki</p><div class="track"><i style="width:${own ? Math.min(100, o / own * 100) : 0}%"></i></div><small>${own ? own + ' owned' : 'Owned count is 0. Change it in Settings.'}</small></div></section>`; };
    return page(head('Containers', K.length ? `${K.reduce((n, k) => n + out(k), 0)} containers are with suki.` : 'Slim and round are both turned off in Settings.'), `<div class="two">${K.map(box).join('')}</div>
    ${part('Kept too long', late.length, late.length ? `<ul>${late.map(c => `<li class="row wide"><p><b>${esc(c.name)}</b><small>${itemText({ ...c.loan, gallon: 0 })}, no order for ${daysAgo(lastOrder(c.id))} days</small></p><button class="btn small plain" data-act="remind" data-id="${c.id}">Remind</button>${S.role !== 'Owner' && askedLoan(c.id) ? '<span class="pay"><small>Waiting for owner</small></span>' : `<button class="btn small" data-act="returned" data-id="${c.id}">Returned</button>`}</li>`).join('')}</ul>` : empty(`Nobody has gone ${LATE} days without an order.`))}
    ${part('Who has our containers', h.length + ' suki', `<table><thead><tr><th>Suki</th>${K.map(k => `<th>${KIND[k]}</th>`).join('')}<th>Last order</th></tr></thead><tbody>${h.map(c => `<tr><td><button class="link" data-act="suki" data-id="${c.id}">${esc(c.name)}</button></td>${K.map(k => `<td>${c.loan[k]}</td>`).join('')}<td>${lastOrder(c.id) ? date(lastOrder(c.id)) : 'None'}</td></tr>`).join('')}</tbody></table>`)}`);
  },
  water() {
    return page(head('Water quality', 'Tests and maintenance, ready for the next inspection.', `<button class="btn" data-act="addtest">${icon('new')}Add record</button>`), `<div class="checks">${Object.keys(TESTS).map(testState).map(t => `<section><h2>${esc(t.kind)}</h2><p class="big ${t.left < 0 ? 'bad' : ''}">${!t.last ? 'No record' : t.left < 0 ? plural(-t.left, 'day') + ' late' : t.left === 0 ? 'Due today' : plural(t.left, 'day') + ' left'}</p><div class="track"><i class="${t.left < 0 ? 'late' : ''}" style="width:${t.left < 0 ? 100 : t.left / TESTS[t.kind] * 100}%"></i></div><p class="hint">${t.last ? 'Last done ' + date(t.last) : 'Add the first record'}</p></section>`).join('')}</div>
    ${part('Records', '', `<table class="log"><thead><tr><th>Date</th><th>Record</th><th>Result</th></tr></thead><tbody>${[...S.tests].sort((a, b) => b.at - a.at).map(t => `<tr><td>${date(t.at)}</td><td>${esc(t.kind)}</td><td>${esc(t.note)}</td></tr>`).join('')}</tbody></table><p class="hint">Bacteriological test every month, physical-chemical test every six months. The filter schedule is a sample. Follow your local health office.</p>`)}`);
  },
  reports() {
    return page(head('Reports', 'Money counts on the day it was received.', `<div class="inline"><button class="btn" data-act="xlsx">Excel</button><button class="btn plain" data-act="pdf">PDF for printing</button></div>`), `${periodPicker()}<div id="rep">${reportBody()}</div>`);
  },
  team() {
    return page(head('Team activity', 'Everything staff and riders do, with the time.'), `${periodPicker()}<div class="gap">${seg('people', ['Everyone', 'Staff', ...S.settings.riders, 'Owner'], ui.people)}</div><div id="rep">${teamBody()}</div>`);
  },
  setup() {
    const s = S.settings, f = (id, l, v, t = 'number') => `<div><label for="${id}">${l}</label><input id="${id}" type="${t}" ${t === 'number' ? 'min="0" inputmode="numeric" placeholder="0"' : 'maxlength="80"'} value="${esc(v)}"></div>`;
    const dots = n => `<div class="dots" role="group" aria-label="Color ${n}">${CONFIG.circles.map(c => `<button data-act="color${n}" data-v="${c}" style="--c:${c}" aria-label="Color ${n}, ${c}" aria-pressed="${s['c' + n] === c}"></button>`).join('')}<label class="any" title="Any color"><input type="color" id="any${n}" value="${s['c' + n]}" aria-label="Any color ${n}"></label></div>`;
    return page(head('Settings', 'Change it here and the whole system follows.'), `
    ${part('Colors', '', `<div class="looks">${[...Object.entries(CONFIG.looks), ['Custom', [s.c1, s.c2]]].map(([k, c]) => `<button data-act="look" data-v="${k}" aria-pressed="${s.look === k}"><span><i style="--c:${c[0]}"></i><i style="--c:${c[1]}"></i></span>${k === 'Custom' ? 'Custom' : k + ' and white'}</button>`).join('')}</div>${s.look === 'Custom' ? `<h3>First color</h3>${dots(1)}<h3>Second color</h3>${dots(2)}<p class="hint">Text turns dark or light by itself so it stays readable.</p>` : ''}`)}
    ${part('Your logo', '', `<div class="upload logos"><div class="stage">${logo() || '<p>No logo yet</p>'}</div><div><p>Shown on the opening screen, the top bar and every dashboard. A square PNG looks best.</p><div class="inline"><label class="btn" for="logo">Upload logo</label><input class="hide" type="file" id="logo" accept="image/png,image/jpeg,image/webp">${logoPic ? '<button class="btn plain" data-act="nologo">Remove my logo</button>' : ''}</div></div></div>`)}
    ${part('Your store photo', '', `<div class="upload">${photoBox(store())}<div><p>Shown at the top of every dashboard. Stand across the street, hold the phone sideways and get the whole sign in.</p><div class="inline"><label class="btn" for="store">Upload store photo</label><input class="hide" type="file" id="store" accept="image/png,image/jpeg,image/webp">${storePic ? '<button class="btn plain" data-act="nostore">Remove my store photo</button>' : ''}</div></div></div>`)}
    ${part('Welcome page background', '', `<p>Shown behind your logo and name when the system opens.</p><div class="pool">${[['auto', 'Change on each visit', pool()], ...CONFIG.photos.map(p => [p[0], p[1], [p[0]]]), ...(photo ? [['own', 'My picture', [photo.src]]] : [])].map(([k, t, l]) => `<button data-act="background" data-v="${esc(k)}" aria-pressed="${s.background === k}"><span>${l.map(x => `<img src="${esc(x)}" alt="">`).join('')}</span><b>${t}</b></button>`).join('')}</div>
    <div class="inline"><label class="btn" for="photo">Upload my picture</label><input class="hide" type="file" id="photo" accept="image/png,image/jpeg,image/webp">${photo ? '<button class="btn plain" data-act="nophoto">Remove my picture</button>' : ''}<button class="btn plain" data-act="splash">Preview welcome page</button></div>`)}
    ${part('Payment options', '', `<ul class="methods">${METHODS().map(m => `<li class="row"><p><b>${esc(m)}</b></p>${m === 'Cash' ? '<small>Always on</small>' : `<button class="btn small plain" data-act="delmethod" data-v="${esc(m)}" aria-label="Remove ${esc(m)}">Remove</button>`}</li>`).join('')}</ul><form id="methodform"><label for="m-new">Add a payment option</label><div class="inline"><input id="m-new" maxlength="20" placeholder="Example: ShopeePay"><button class="btn">Add</button></div><p id="mterr" class="bad" role="alert"></p></form><p class="hint">Removing one keeps its past payments in Reports.</p>`)}
    ${part('Containers you refill', '', `<div class="uses">${['slim', 'round', 'gallon'].map(k => `<button data-act="use" data-v="${k}" role="switch" aria-checked="${!!s.uses[k]}">${pic(k)}<b>${KIND[k]}</b><span class="switch-dot"></span></button>`).join('')}</div><p class="hint">Turn off what you don’t have. It disappears from the homepage, new orders and records.</p>`)}
    ${part('What staff can do', '', `<div class="uses perms">${Object.entries(PERMS).map(([k, [t, d]]) => `<button data-act="perm" data-v="${k}" role="switch" aria-checked="${!!s.staff[k]}"><span><b>${t}</b><small>${d}</small></span><span class="switch-dot"></span></button>`).join('')}</div><p class="hint">Staff can never delete or edit a saved order. They send a request with a reason, and you approve it. Reports, Settings and passwords are for the owner only. Riders see only their own deliveries.</p>`)}
    ${smsPart()}
    ${part('Station and prices', '', `<form id="setform" novalidate><div class="fields">${f('s-name', 'Station name', s.name, 'text')}${f('s-heading', 'Homepage heading', s.heading, 'text')}${f('s-walkin', '5-gallon refill, walk-in (₱)', s.walkin)}${f('s-delivery', '5-gallon refill, delivered (₱)', s.delivery)}${f('s-gallon', '1-gallon bottle (₱)', s.gallon)}${f('s-fresh', 'New container, first buy (₱)', s.fresh)}${f('s-target', 'Daily target (containers)', s.target)}${f('s-slim', 'Slim containers owned', s.slim)}${f('s-round', 'Round containers owned', s.round)}${f('s-email', 'Owner email for alerts', s.email || '', 'email')}${f('s-riders', 'Riders, separated by commas', s.riders.join(', '), 'text')}</div><label for="s-tasks">Rider daily to-do list, one on each line</label><textarea id="s-tasks" rows="4" maxlength="400">${esc(s.tasks.join('\n'))}</textarea><p class="hint">0 is fine in any number box. A new container price of 0 hides New container from orders. An empty box is saved as 0.</p><button class="btn full-s">Save settings</button></form>`)}
    ${part('Passwords', '', `<form id="passform"><div class="fields three">${['Owner', 'Staff', 'Rider'].map(x => `<div><label for="pw-${x}">${x} password</label><input id="pw-${x}" type="password" autocomplete="new-password" maxlength="40" placeholder="Leave empty to keep"></div>`).join('')}</div><p class="hint">These guard the demo on this device only. Don’t use a password you use elsewhere.</p><button class="btn full-s">Save passwords</button><p id="perr" role="alert"></p></form>`)}
    ${part('Your data', '', `<p class="gap">Clear the sample customers and orders to start with your own. Your settings stay.</p><div class="inline"><button class="btn plain" data-act="askclear">Clear sample data</button><button class="btn plain" data-act="reset">Bring back sample data</button></div>`)}`);
  }
};
const id = c => c.id;

/* ---------- reports: one period for money, items, top suki and the files ---------- */
const PERIODS = ['Today', 'Last 7 days', 'Last 30 days', 'Custom'];
const atNoon = key => Date.parse(key + 'T12:00:00+08:00');
function period() {
  const r = ui.range, today = dayKey(Date.now()), back = { Today: 0, 'Last 7 days': 6, 'Last 30 days': 29 }[r.mode];
  let from = r.from || today, to = r.to || today; if (back !== undefined) { from = dayKey(Date.now() - back * DAY); to = today; } if (from > to) [from, to] = [to, from];
  const long = k => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' }).format(atNoon(k));
  return { from, to, has: ms => !!ms && dayKey(ms) >= from && dayKey(ms) <= to, days: Array.from({ length: Math.round((atNoon(to) - atNoon(from)) / DAY) + 1 }, (_, i) => dayKey(atNoon(from) + i * DAY)), text: from === to ? long(from) : `${long(from)} to ${long(to)}` };
}
const periodPicker = () => { const p = period(), today = dayKey(Date.now()); return `<div class="period">${seg('range', PERIODS, ui.range.mode)}${ui.range.mode === 'Custom' ? `<div class="inline"><div><label for="p-from">From</label><input type="date" id="p-from" max="${today}" value="${p.from}"></div><div><label for="p-to">To</label><input type="date" id="p-to" max="${today}" value="${p.to}"></div></div>` : ''}</div>`; };
function figures() {
  const p = period(), pays = S.payments.filter(x => p.has(x.at)).sort((a, b) => a.at - b.at), orders = S.orders.filter(o => o.status === 'Completed' && p.has(o.done)).sort((a, b) => a.done - b.done), logs = S.logs.filter(l => p.has(l.at)), K = ALL.filter(k => (REFILL.includes(k) && uses(k)) || orders.some(o => o.items[k]) || logs.some(l => l.kind === k));
  const add = (l, f) => l.reduce((n, x) => n + f(x), 0), group = {};
  const day = k => group[k] || (group[k] = { money: 0, ...noItems() });
  pays.forEach(x => { day(dayKey(x.at)).money += x.amount; }); orders.forEach(o => K.forEach(k => { day(dayKey(o.done))[k] += o.items[k] || 0; })); logs.forEach(l => { day(dayKey(l.at))[l.kind] += l.qty; });
  return { ...p, pays, orders, logs, K, day: k => group[k] || { money: 0, ...noItems() }, total: add(pays, x => x.amount), sold: Object.fromEntries(K.map(k => [k, add(orders, o => o.items[k] || 0) + add(logs, l => l.kind === k ? l.qty : 0)])),
    unpaid: add(orders, o => Math.max(0, o.total - paidOn(o))), methods: [...new Set([...METHODS(), ...pays.map(x => x.method)])].map(m => [m, add(pays, x => x.method === m ? x.amount : 0)]),
    top: everyone().map(c => { const l = orders.filter(o => o.cust === c.id); return { name: c.name, orders: l.length, pcs: add(l, o => pieces(o.items)), money: add(l, o => o.total) }; }).filter(x => x.orders).sort((a, b) => b.money - a.money),
    riders: [...new Set([...S.settings.riders, ...orders.map(o => o.rider).filter(Boolean)])].map(r => { const got = S.remits.filter(x => x.rider === r && p.has(x.at)); return { name: r, stops: orders.filter(o => o.rider === r).length, cash: add(pays, x => x.rider === r && x.method === 'Cash' ? x.amount : 0), remitted: add(got, x => x.amount), short: add(got, x => x.expected - x.amount) }; }) };
}
/* One bar for each hour, day, week or month, whichever fits the period. */
function bars(f) {
  const one = f.days.length === 1, l = [];
  if (one) { const by = {}; f.pays.forEach(p => { const h = Math.floor((p.at - dayStart(p.at)) / 36e5); by[h] = (by[h] || 0) + p.amount; }); const h = Object.keys(by).map(Number); if (h.length) for (let i = Math.min(7, ...h); i <= Math.max(18, ...h); i++) l.push([`${i % 12 || 12} ${i < 12 ? 'AM' : 'PM'}`, by[i] || 0]); }
  else if (f.days.length > 183) { const by = new Map(); f.days.forEach(d => { const k = new Intl.DateTimeFormat('en-PH', { month: 'short', year: 'numeric', timeZone: 'Asia/Manila' }).format(atNoon(d)); by.set(k, (by.get(k) || 0) + f.day(d).money); }); l.push(...by); }
  else { const size = f.days.length > 31 ? 7 : 1; for (let i = 0; i < f.days.length; i += size) { const d = f.days.slice(i, i + size); l.push([(size > 1 ? 'Week of ' : '') + date(atNoon(d[0])), d.reduce((n, k) => n + f.day(k).money, 0)]); } }
  const max = Math.max(...l.map(x => x[1]), 1), best = l.findIndex(x => x[1] === max), every = Math.ceil(l.length / 5);
  return !f.total || l.length < 2 ? '' : `<div class="bars quiet" onmouseenter="this.classList.remove('quiet')" onmouseleave="this.classList.add('quiet')" onfocusin="this.classList.remove('quiet')">${l.map(([t, v], i) => `<div tabindex="0" role="img" class="${i === best ? 'best' : ''}" style="--h:${v / max * 100}%" data-tip="${t}: ${peso(v)}" aria-label="${t}, ${peso(v)}"><i style="height:${v / max * 100}%"></i><small>${l.length < 8 || i % every === Math.floor(every / 2) ? t.replace('Week of ', '') : ''}</small></div>`).join('')}</div>`;
}
function reportBody() {
  const f = figures(), track = (v, all) => `<div class="track"><i style="width:${all ? Math.min(100, v / all * 100) : 0}%"></i></div>`, days = f.days.filter(d => { const x = f.day(d); return x.money || f.K.some(k => x[k]); }).reverse();
  return `<p class="sum"><b>${peso(f.total)}</b><span>collected, ${f.text}</span></p>
  <p class="kinds">${f.K.map(k => `<span>${KIND[k]} <b>${f.sold[k]} pcs</b></span>`).join('')}<span>Deliveries <b>${f.orders.filter(o => o.type === 'delivery').length}</b></span><span>Walk-ins <b>${f.orders.filter(o => o.type === 'walkin').length}</b></span><span>Still unpaid <b>${peso(f.unpaid)}</b></span></p>${bars(f)}
  <div class="two">${part('Payment options', '', f.methods.map(([m, v]) => `<div class="mix"><p><span>${esc(m)}</span><b>${peso(v)}</b></p>${track(v, f.total)}</div>`).join(''))}
  ${part('Top suki', '', f.top.length ? `<p class="hint">${f.text}</p>` + f.top.slice(0, 10).map((x, i) => `<div class="mix"><p><span>${i + 1}. ${esc(x.name)}<small>${plural(x.orders, 'order')}, ${x.pcs} pcs</small></span><b>${peso(x.money)}</b></p>${track(x.money, f.top[0].money)}</div>`).join('') : empty('No suki orders in these dates.'))}</div>
  ${part('Riders', '', `<div class="scroll"><table><thead><tr><th>Rider</th><th>Delivered</th><th>Cash collected</th><th>Remitted</th><th>Short</th></tr></thead><tbody>${f.riders.map(r => `<tr><td>${esc(r.name)}</td><td>${r.stops}</td><td>${peso(r.cash)}</td><td>${peso(r.remitted)}</td><td class="${r.short > 0 ? 'bad' : ''}">${peso(Math.max(0, r.short))}</td></tr>`).join('')}</tbody></table></div>`)}
  ${part('Day by day', '', days.length ? `<div class="scroll"><table><thead><tr><th>Day</th>${f.K.map(k => `<th>${KIND[k]}</th>`).join('')}<th>Collected</th></tr></thead><tbody>${days.slice(0, 62).map(d => { const x = f.day(d); return `<tr><td>${date(atNoon(d))}</td>${f.K.map(k => `<td>${x[k]}</td>`).join('')}<td>${peso(x.money)}</td></tr>`; }).join('')}</tbody></table></div>${days.length > 62 ? '<p class="hint">Showing the latest 62 days. The Excel file has them all.</p>' : ''}` : empty('Nothing sold in these dates.'))}`;
}
function teamBody() {
  const p = period(), l = S.acts.filter(a => p.has(a.at) && (ui.people === 'Everyone' || a.who === ui.people)), who = [...new Set(['Staff', ...S.settings.riders, 'Owner', ...l.map(a => a.who)])].filter(w => ui.people === 'Everyone' || w === ui.people);
  const doneBy = o => ((o.log || []).filter(x => x.s === 'Completed').at(-1) || {}).who || o.rider || 'Staff', orders = S.orders.filter(o => o.status === 'Completed' && p.has(o.done));
  return `<div class="scroll"><table><thead><tr><th>Who</th><th>Done</th><th>Received</th><th>Actions</th></tr></thead><tbody>${who.map(w => `<tr><td>${esc(w)}</td><td>${orders.filter(o => doneBy(o) === w).length}</td><td>${peso(S.payments.reduce((n, x) => n + (p.has(x.at) && (x.by || x.rider || 'Staff') === w ? x.amount : 0), 0))}</td><td>${l.filter(a => a.who === w).length}</td></tr>`).join('')}</tbody></table></div>
  ${part('What they did', l.length, l.length ? actList(l.slice(0, 120)) + (l.length > 120 ? '<p class="hint">Showing the latest 120. Pick a person or fewer days to see the rest.</p>' : '') : empty('Nothing recorded in these dates.'))}`;
}
const fileName = (f, ext) => `${S.settings.name.replace(/[^\w-]+/g, '-') || 'station'}-report-${f.from}${f.from === f.to ? '' : '-to-' + f.to}.${ext}`;
function excelFile(f) {
  const B = l => l.map(bold => ({ bold }));
  return makeXlsx([
    { name: 'Summary', widths: [32, 20], rows: [B([S.settings.name]), [f.text], [], [{ bold: 'Collected' }, { money: f.total }], ...f.methods.map(([m, v]) => [m, { money: v }]), [], ...f.K.map(k => [KIND[k] + ' sold (pcs)', f.sold[k]]), ['Deliveries', f.orders.filter(o => o.type === 'delivery').length], ['Walk-ins', f.orders.filter(o => o.type === 'walkin').length], ['Still unpaid', { money: f.unpaid }]] },
    { name: 'Day by day', widths: [16, ...f.K.map(() => 12), 14], rows: [B(['Day', ...f.K.map(k => KIND[k]), 'Collected']), ...f.days.map(d => [{ day: atNoon(d) }, ...f.K.map(k => f.day(d)[k]), { money: f.day(d).money }])] },
    { name: 'Payments', widths: [24, 12, 32, 16, 12, 14], rows: [B(['Received', 'Order', 'Customer', 'Payment', 'Amount', 'Received by']), ...f.pays.map(p => { const o = S.orders.find(x => x.id === p.order); return [{ time: p.at }, o ? o.no : p.log ? 'Typed' : 'Old utang', o ? custName(o) : p.cust ? (cust(p.cust) || {}).name || 'Removed suki' : 'Walk-in', p.method, { money: p.amount }, p.by || p.rider || 'Staff']; })] },
    { name: 'Orders', widths: [24, 10, 32, 12, 12, 8, 8, 10, 10, 11, 12, 12], rows: [B(['Completed', 'Order', 'Customer', 'Type', 'Rider', ...ALL.map(k => KIND[k]), 'Total', 'Unpaid']), ...f.orders.map(o => [{ time: o.done }, o.no, custName(o), o.type === 'delivery' ? 'Delivery' : 'Walk-in', o.rider || '', ...ALL.map(k => o.items[k] || 0), { money: o.total }, { money: Math.max(0, o.total - paidOn(o)) }])] },
    { name: 'Top suki', widths: [8, 32, 10, 10, 12], rows: [B(['Rank', 'Suki', 'Orders', 'Pcs', 'Total']), ...f.top.map((x, i) => [i + 1, x.name, x.orders, x.pcs, { money: x.money }])] },
    { name: 'Riders', widths: [18, 12, 16, 14, 12], rows: [B(['Rider', 'Delivered', 'Cash collected', 'Remitted', 'Short']), ...f.riders.map(r => [r.name, r.stops, { money: r.cash }, { money: r.remitted }, { money: Math.max(0, r.short) }])] }
  ]);
}
function pdfFile(f) {
  const link = getComputedStyle(document.documentElement).getPropertyValue('--link').trim(), days = f.days.filter(d => { const x = f.day(d); return x.money || f.K.some(k => x[k]); }), sum = (t, r) => Object.assign([t, ...r], { bold: true });
  return makePdf({ title: S.settings.name, sub: `Sales report, ${f.text}`, color: link, foot: `Printed ${date(Date.now())}, ${time(Date.now())}`,
    big: [['Collected', peso(f.total)], ['Containers sold', String(f.K.reduce((n, k) => n + f.sold[k], 0))], ['Orders', String(f.orders.length)], ['Still unpaid', peso(f.unpaid)]],
    tables: [
      { title: 'Payment options', head: ['Payment', 'Amount'], widths: [3, 1], rows: [...f.methods.map(([m, v]) => [m, peso(v)]), sum('Total', [peso(f.total)])] },
      { title: 'Items sold', head: ['Day', ...f.K.map(k => KIND[k]), 'Collected'], widths: [2, ...f.K.map(() => 1), 1.4], rows: [...days.map(d => [date(atNoon(d)), ...f.K.map(k => String(f.day(d)[k])), peso(f.day(d).money)]), sum('Total', [...f.K.map(k => String(f.sold[k])), peso(f.total)])] },
      { title: 'Top suki', head: ['Suki', 'Orders', 'Pcs', 'Total'], widths: [3, 1, 1, 1.2], rows: f.top.length ? f.top.slice(0, 20).map((x, i) => [`${i + 1}. ${x.name}`, String(x.orders), String(x.pcs), peso(x.money)]) : [['No suki orders', '', '', '']] },
      { title: 'Riders', head: ['Rider', 'Delivered', 'Cash collected', 'Remitted', 'Short'], widths: [2, 1, 1.3, 1.2, 1], rows: f.riders.map(r => [r.name, String(r.stops), peso(r.cash), peso(r.remitted), peso(Math.max(0, r.short))]) }
    ] });
}

const gotText = x => `${time(x.at)}: owner received ${peso(x.amount)}, <b>${x.amount === x.expected ? 'exact' : x.amount < x.expected ? 'short ' + peso(x.expected - x.amount) : 'over ' + peso(x.amount - x.expected)}</b>`;
const doneRow = o => `<li class="row"><p><b>${esc(custName(o))}</b><small>${itemText(o.items)}, ${time(o.done)}</small></p><span class="pay"><span class="price">${peso(o.total)}</span><small>${esc(payWord(o))}</small></span></li>`;
const payWord = o => { const m = [...new Set(S.payments.filter(p => p.order === o.id).map(p => p.method))]; return m.length ? m.join(', ') + (paidOn(o) < o.total ? ', part paid' : '') : 'Utang'; };
function picks() {
  const q = ui.who.trim().toLowerCase(), d = due(), l = S.customers.filter(c => !q || (c.name + ' ' + c.addr).toLowerCase().includes(q)).sort((a, b) => d.includes(b) - d.includes(a)).slice(0, 6);
  return l.length ? l.map(c => `<button data-act="pick" data-id="${c.id}"><b>${esc(c.name)}</b><small>${d.includes(c) ? 'Due today' : 'Usual: ' + itemText(usual(c))}</small></button>`).join('') : empty('No suki found. Tap Add suki.');
}
const blank = () => ({ type: 'walkin', cust: null, items: noItems(), rider: S.settings.riders[0] });
const priceNow = type => ({ each: type === 'delivery' ? S.settings.delivery : S.settings.walkin, gallon: S.settings.gallon, fresh: S.settings.fresh });
const unitPrice = (k, p) => FRESH.includes(k) ? p.fresh : k === 'gallon' ? p.gallon : p.each;
const cost = (items, p) => ALL.reduce((n, k) => n + (items[k] || 0) * unitPrice(k, p), 0);
const total = d => cost(d.items, priceNow(d.type));
/* Each order keeps the prices it was made with, so a later price change never touches it.
   Orders saved before prices were kept get theirs worked out from their total. */
function priceOf(o) {
  if (o.prices) return o.prices;
  const p = priceNow(o.type), n = qty(o), g = o.items.gallon;
  if (cost(o.items, p) === o.total || !(n || g)) return p;
  if (!n) return { ...p, gallon: o.total / g };
  const each = (o.total - g * p.gallon) / n;
  return each >= 0 ? { ...p, each } : { ...p, each: o.total / (n + g), gallon: o.total / (n + g) };
}
const priceText = o => { const p = priceOf(o); return [qty(o) && `${peso(p.each)} per refill`, o.items.gallon && `${peso(p.gallon)} per 1-gallon`, (o.items.nslim || o.items.nround) && `${peso(p.fresh)} per new container`].filter(Boolean).join(', '); };
function orderList() {
  const q = ui.q.trim().toLowerCase().replace('#', '');
  const l = S.orders.filter(o => (!q || custName(o).toLowerCase().includes(q) || String(o.no).includes(q)) && (ui.filter === 'All' || (ui.filter === 'Active' ? active().includes(o) : ui.filter === 'Completed' ? o.status === 'Completed' : o.status === 'Completed' && paidOn(o) < o.total))).sort((a, b) => ui.filter === 'Active' ? a.at - b.at : b.at - a.at);
  return l.length ? `${queue(l.slice(0, 40))}${l.length > 40 ? `<p class="hint">Showing the latest 40 of ${l.length}. Search to find older ones.</p>` : ''}` : empty('No orders match.');
}
function sukiList() {
  const q = ui.q.trim().toLowerCase(), d = due(), F = followUps().map(f => f.c);
  const l = S.customers.filter(c => (c.name + ' ' + c.addr).toLowerCase().includes(q) && (ui.sukiFilter === 'All' || (ui.sukiFilter === 'New' && isNew(c)) || (ui.sukiFilter === 'Regular' && isRegular(c)) || (ui.sukiFilter === 'Follow up' && F.includes(c)) || (ui.sukiFilter === 'With utang' && utang(c.id) > 0) || (ui.sukiFilter === 'Due for refill' && d.includes(c))));
  return l.length ? `<ul>${l.map(c => { const u = utang(c.id); return `<li class="row wide"><button class="open" data-act="suki" data-id="${c.id}"><b>${esc(c.name)}</b><small>${esc(c.addr)}</small><small>${isNew(c) ? 'New, ' : isRegular(c) ? 'Regular, ' : ''}${plural(loaned(c), 'container')} borrowed</small></button>${can('utang') ? `<span class="pay">${u > 0 ? `<span class="price bad">${peso(u)}</span><small>utang</small>` : '<small>Paid up</small>'}</span>` : ''}${d.includes(c) ? `<button class="btn small plain" data-act="remind" data-id="${c.id}">Remind</button>` : ''}<button class="btn small" data-act="reorder" data-id="${c.id}">Order</button></li>`; }).join('')}</ul>` : empty(S.customers.length ? 'No suki match.' : 'No suki yet. Tap Add suki.');
}

/* ---------- two colors in, readable screen out ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v * p + y[i] * (1 - p)).toString(16).padStart(2, '0')).join(''); };
const readable = (want, on) => contrast(want, on) >= 4.5 ? want : contrast('#ffffff', on) >= contrast('#101418', on) ? '#ffffff' : '#101418';
function paint() {
  const { c1, c2 } = S.settings, r = document.documentElement.style, on1 = readable(c2, c1);
  let link = c1; for (let i = 0; i < 12 && contrast(link, '#ffffff') < 4.7; i++) link = mix(link, '#000000', .86);
  const ink = mix(link, '#0a0f18', .18), tint = mix(c1, '#ffffff', .09), base = c2 === '#ffffff' ? tint : mix(c2, '#ffffff', .45);
  Object.entries({ c1, on1, link, onlink: '#ffffff', deep: mix(link, '#040a16', .5), ink, tint, base, soft: mix(ink, '#ffffff', .72), rule: mix(ink, '#ffffff', .16) }).forEach(([k, v]) => r.setProperty('--' + k, v));
  $('meta[name=theme-color]').content = c1;
}
const promo = () => CONFIG.offer ? `<span class="promo"><b>${peso(CONFIG.offer.now)}</b> <s>${peso(CONFIG.offer.was)}</s></span>` : '';
function render() {
  paint(); document.body.className = S.role ? 'is-' + S.role.toLowerCase() : 'is-out';
  if (!S.role) return $('#app').innerHTML = `<main class="login">${hero()}<div class="mid"><div class="brand">${logo()}<h1>${esc(S.settings.name)}</h1></div>
    ${ui.as ? `<form id="login">${ui.as === 'Rider' && S.settings.riders.length > 1 ? `<span class="label">Who is riding today?</span>${seg('asrider', S.settings.riders, ui.rider)}` : ''}<label for="pw">${ui.as} password</label><input id="pw" type="password" autocomplete="current-password" maxlength="40">${S.pass[ui.as] || !CONFIG.demo ? '' : `<p>Demo password: <button type="button" class="link" data-act="fillpw">${esc(CONFIG.passwords[ui.as])}</button></p>`}<p id="err" role="alert"></p><button class="btn on">Open</button><div class="under"><button type="button" class="link" data-act="unas">Back</button><button type="button" class="link" data-act="forgot">Forgot password?</button></div></form>`
      : `<div class="roles">${['Owner', 'Staff', 'Rider'].map(r => `<button class="btn on" data-act="as" data-v="${r}">${r}</button>`).join('')}</div>`}</div>
    <p class="note">${CONFIG.demo ? 'Demo with sample data.' : ''}</p></main>`;
  const ok = ALLOW[S.role]; if (!ok.includes(ui.page)) ui.page = ok[0];
  if (S.role === 'Rider' && !S.settings.riders.includes(S.who)) S.who = S.settings.riders[0];
  const cur = k => ui.page === k ? 'aria-current="page"' : '', rider = S.role === 'Rider', main = ['home', 'orders', 'record', 'deliveries', 'suki'], tabs = [['home', 'Home'], ['orders', 'Orders'], ['new', 'New'], ['record', 'Sold']];
  $('#app').innerHTML = `<header class="top"><div class="wrap">${logo()}<b class="name">${esc(S.settings.name)}</b>${rider ? '' : `<nav aria-label="Screens">${NAV.filter(n => main.includes(n[0])).map(([k, l]) => `<button data-act="go" data-v="${k}" ${cur(k)}>${l}</button>`).join('')}<button data-act="more" ${main.concat('new').includes(ui.page) ? '' : 'aria-current="page"'}>More</button></nav>`}<button class="out" data-act="logout" aria-label="${S.role}, log out">${esc(rider ? S.who : S.role)}${icon('out')}</button></div></header>
  <main id="page">${PAGES[ui.page]()}</main>
  ${CONFIG.demo && S.role === 'Owner' && ui.page === 'home' ? `<footer><div class="wrap"><div><h2>Get this for your water station</h2><p>You are using a demo with sample data. ${CONFIG.offer ? 'Promo price:' : ''}</p>${promo()}</div><a class="btn on" href="${esc(CONFIG.website)}" target="_blank" rel="noopener">Talk to ${esc(CONFIG.madeBy)}</a></div></footer>` : ''}
  ${rider ? '' : `<nav class="tabs" aria-label="Main screens">${tabs.map(([k, l]) => `<button data-act="go" data-v="${k}" class="${k === 'new' ? 'plus' : ''}" ${cur(k)}>${icon(k)}<span>${l}</span></button>`).join('')}<button data-act="more" ${tabs.some(t => t[0] === ui.page) ? '' : 'aria-current="page"'}>${icon('more')}<span>More</span></button></nav>`}`;
}
let splashTimer;
function splash() {
  clearTimeout(splashTimer); const el = $('#splash');
  el.innerHTML = `${hero()}<div class="mid"><div class="brand">${logo()}<p class="title">${esc(S.settings.name)}</p></div></div>`; el.className = 'show';
  splashTimer = setTimeout(() => el.className = '', 1700);
}
const blankLog = () => ({ date: dayKey(Date.now()), method: 'Cash', q: {}, amt: {} });
const kindPrice = k => unitPrice(k, priceNow('walkin'));
const logAmt = k => ui.log.amt[k] ?? (Number(ui.log.q[k]) ? Number(ui.log.q[k]) * kindPrice(k) : '');
const logSum = () => { const K = KINDS(); return `${plural(K.reduce((n, k) => n + (Number(ui.log.q[k]) || 0), 0), 'container')}, <b>${peso(K.reduce((n, k) => n + (Number(logAmt(k)) || 0), 0))}</b>`; };
const whole = v => Math.min(999999, Math.max(0, Math.round(Number(v) || 0)));
const setPay = l => { S.payments = S.payments.filter(p => p.log !== l.id); if (l.amount) S.payments.push({ id: 'p' + l.id, log: l.id, order: null, cust: null, amount: l.amount, method: l.method, at: l.at, rider: null, by: actor() }); };
async function hash(role, text) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('water:' + role + ':' + text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function takePhoto(file, kind) {
  const asLogo = kind === 'logo', key = { logo: LOGO, store: STORE, photo: PHOTO }[kind];
  if (!file) return; if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('Choose a PNG, JPG or WebP picture');
  const url = URL.createObjectURL(file), im = new Image();
  im.onerror = () => { URL.revokeObjectURL(url); toast('That picture could not be opened'); };
  im.onload = () => {
    const small = document.createElement('canvas'); small.width = small.height = 40; const sx = small.getContext('2d'); sx.drawImage(im, 0, 0, 40, 40);
    const px = sx.getImageData(0, 0, 40, 40).data; let clear = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 40) clear++;
    const cut = clear > 60, draw = max => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL(cut ? 'image/webp' : 'image/jpeg', .84); };
    URL.revokeObjectURL(url);
    for (const max of asLogo ? [480, 240] : [1500, 1000, 700]) {
      const next = { src: draw(max), cut }; if (next.src.length > 2.4e6) continue;
      try { localStorage.setItem(key, asLogo ? next.src : JSON.stringify(next)); if (asLogo) { logoPic = next.src; render(); } else if (kind === 'store') { storePic = next; render(); } else { photo = next; change('Picture updated', () => { S.settings.background = 'own'; }); before = null; } return toast(asLogo ? 'Logo updated' : 'Picture updated'); } catch (e) { /* try a smaller one */ }
    }
    toast('That picture is too large to save. Try a smaller one.');
  };
  im.src = url;
}
function go(p) { ui.page = p; ui.q = ''; closeModal(); render(); scrollTo(0, 0); if (location.hash.slice(1) !== p) history.replaceState(null, '', '#' + p); }
let opener;
function modal(html) { $('#toast').className = ''; opener = document.activeElement; $('#modal').innerHTML = `<div class="shade" data-act="shade"><div class="sheet" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="Close">×</button>${html}<p id="merr" role="alert"></p></div></div>`; $('#modal .x').focus(); }
function closeModal() { if ($('#modal').innerHTML) { $('#modal').innerHTML = ''; if (opener && opener.isConnected) opener.focus(); } }
const fail = m => { const e = $('#merr') || $('#err'); if (e) e.textContent = m; else toast(m); };

const oldUtang = o => o.cust && (S.role === 'Rider' || can('utang')) ? Math.max(0, utang(o.cust)) : 0;
function completeSheet() {
  const p = ui.pay, o = S.orders.find(x => x.id === p.id), owe = oldUtang(o);
  modal(`<h2>Complete order #${o.no}</h2><p>${esc(custName(o))}, ${itemText(o.items)}</p><p class="big">${peso(o.total)}</p>
  ${o.cust && qty(o) ? `<h3>Empty containers returned</h3>${o.items.slim || p.back.slim ? stepper('bslim', 'slim', 'Slim', p.back.slim) : ''}${o.items.round || p.back.round ? stepper('bround', 'round', 'Round', p.back.round) : ''}` : ''}
  <h3>Payment</h3>${seg('method', o.cust ? [...METHODS(), 'Utang'] : METHODS(), p.method)}${o.cust && p.method !== 'Utang' ? `<label for="c-amt">Amount received (₱)</label><input id="c-amt" type="number" min="0" inputmode="numeric" value="${esc(p.paid)}"><p class="hint">${owe ? `Has ${peso(owe)} old utang. Type a bigger amount if they paid some of it.` : 'If they paid less, the rest goes to utang.'}</p>` : ''}<button class="btn full" data-act="finish">Completed</button>`);
}
function sukiSheet(c) {
  const f = (id, l, v, t = 'number', x = '') => `<div><label for="${id}">${l}</label><input id="${id}" type="${t}" ${t === 'number' ? 'min="0" inputmode="numeric"' : 'maxlength="90"'} value="${esc(v)}" ${x}></div>`, K = ['slim', 'round'].filter(uses);
  modal(`<h2>${c ? 'Edit suki' : 'Add suki'}</h2><form id="sukiform" data-id="${c ? c.id : ''}">${f('n-name', 'Name', c ? c.name : '', 'text', 'required')}${f('n-phone', 'Mobile number', c ? c.phone : '', 'tel')}${f('n-addr', 'Address', c ? c.addr : '', 'text')}<div class="fields">${K.map(k => f('u-' + k, 'Usual ' + k, c ? c.usual[k] : k === K[0] ? 1 : 0)).join('')}${S.role === 'Owner' ? K.map(k => f('b-' + k, KIND[k] + ' borrowed', c ? c.loan[k] : 0)).join('') : ''}${f('n-every', 'Orders every (days)', c ? c.every : 5)}${can('utang') && (!c || can('edit')) ? f('n-debt', 'Old utang (₱)', c ? c.debt || 0 : 0) : ''}</div>${S.role === 'Owner' ? '' : `<p class="hint">${c ? 'Borrowed containers need the owner’s approval. Use Change borrowed containers on their page.' : 'If they already have our containers, save first, then open them and ask the owner to add the count.'}</p>`}<button class="btn full">Save suki</button>${c && can('edit') ? `<button type="button" class="btn plain full" data-act="delsuki" data-id="${c.id}">Remove suki</button>` : ''}</form>`);
}
const message = c => { const l = daysAgo(lastOrder(c.id)), owe = can('utang') ? utang(c.id) : 0; return owe > 0 && !held().includes(c) && !due().includes(c)
  ? `Hi po! Si ${S.settings.name} po ito. Paalala lang po, may balance pa po kayong ${peso(owe)}. Pwede po sa cash o GCash. Salamat po!` : held().includes(c)
  ? `Hi po! Si ${S.settings.name} po ito. May ${plural(loaned(c), 'container')} pa po kami sa inyo. Pa-refill na po ba tayo, o pwede naming balikan ang containers? Salamat po!`
  : `Hi po! Si ${S.settings.name} po ito. ${l} days na po mula sa huling order ninyo (${itemText(usual(c))}). Magpapa-deliver po ba kayo ulit today? Salamat po!`; };

const counts = items => `<div class="fields three">${ALL.filter(k => uses(k) || items[k]).map(k => `<div><label for="o-${k}">${KIND[k]}</label><input id="o-${k}" type="number" min="0" max="999" inputmode="numeric" value="${items[k] || 0}"></div>`).join('')}</div>`;
const readCounts = old => Object.fromEntries(ALL.map(k => [k, $('#o-' + k) ? Math.min(999, whole($('#o-' + k).value)) : old[k] || 0]));
/* Staff write what the count should be, and the owner approves it. */
function loanSheet(id, loan) {
  const c = cust(id), K = ['slim', 'round'].filter(k => uses(k) || c.loan[k]);
  modal(`<h2>Borrowed containers</h2><p>${esc(c.name)} has ${loanText(c.loan)} now. The owner approves the change first.</p><form id="loanform" data-id="${id}"><h3>Correct count</h3><div class="fields">${K.map(k => `<div><label for="l-${k}">${KIND[k]}</label><input id="l-${k}" type="number" min="0" max="999" inputmode="numeric" value="${loan[k]}"></div>`).join('')}</div>
  <label for="l-why">Reason</label><select id="l-why"><option value="">Choose a reason</option>${CONFIG.containerReasons.map(r => `<option>${esc(r)}</option>`).join('')}</select><label for="l-note">Note for the owner</label><input id="l-note" maxlength="120" placeholder="Optional"><button class="btn full">Send request</button></form>`);
}
function askSheet() {
  const a = ui.ask, o = S.orders.find(x => x.id === a.id);
  modal(`<h2>Ask the owner about #${o.no}</h2><p>${esc(custName(o))}, ${itemText(o.items)}, ${peso(o.total)}</p><form id="askform"><span class="label">What should happen?</span>${seg('askkind', ['Edit', 'Delete'], a.kind)}${a.kind === 'Edit' ? `<h3>Correct count</h3>${counts(a.items)}` : ''}
  <span class="label">Reason</span>${seg('askwhy', CONFIG.reasons, a.reason)}<label for="a-note">Note for the owner</label><input id="a-note" maxlength="120" value="${esc(a.note)}" placeholder="Optional"><button class="btn full">Send request</button></form>`);
}
/* Changes or removes a payment. If that cash was already remitted, the remittance follows. */
function fixPay(p, amount) {
  const r = p.rider && p.method === 'Cash' && S.remits.filter(x => x.rider === p.rider && x.at >= p.at).sort((a, b) => a.at - b.at)[0];
  if (r) r.expected += amount - p.amount;
  p.amount = amount; if (!amount) S.payments = S.payments.filter(x => x !== p);
}
function removeOrder(o) {
  const c = cust(o.cust);
  if (c && o.status === 'Completed') for (const k of ['slim', 'round']) c.loan[k] = Math.max(0, c.loan[k] - o.items[k] + ((o.back || {})[k] || 0));
  S.payments.filter(p => p.order === o.id).forEach(p => fixPay(p, 0));
  S.orders = S.orders.filter(x => x !== o); S.reqs = S.reqs.filter(q => q.order !== o.id || q.status !== 'Waiting'); bringBack(c);
}
function setItems(o, items) {
  if (sameItems(items, o.items)) return;
  mark(o, `Changed from ${itemText(o.items)}`); o.prices = priceOf(o);
  const paid = paidOn(o), full = o.status === 'Completed' && paid >= o.total, c = cust(o.cust);
  if (c && o.status === 'Completed') for (const k of ['slim', 'round']) c.loan[k] = Math.max(0, c.loan[k] + items[k] - o.items[k]);
  o.items = { ...items }; o.total = Math.round(cost(items, o.prices));
  // A fully paid order stays fully paid. A part payment stays as it was, up to the new total.
  let left = full ? o.total : Math.min(paid, o.total); const l = S.payments.filter(p => p.order === o.id);
  l.forEach((p, i) => { const x = i === l.length - 1 ? left : Math.min(p.amount, left); left -= x; fixPay(p, x); });
  bringBack(c);
}

/* Pays off the oldest unpaid orders first, then any older balance. */
function settle(id, n, method, rider) {
  let left = n; const pay = (order, amount) => { S.payments.push({ id: 'p' + Date.now() + S.payments.length, order, cust: id, amount, method, at: Date.now(), rider, by: actor() }); left -= amount; };
  S.orders.filter(o => o.cust === id && o.status === 'Completed').sort((a, b) => a.at - b.at).forEach(o => { const x = Math.min(left, o.total - paidOn(o)); if (x > 0) pay(o.id, x); });
  if (left > 0) pay(null, left);
}

/* ---------- actions ---------- */
const ACT = {
  asrider(v) { const typed = $('#pw').value; ui.rider = v; render(); $('#pw').value = typed; },
  as(v) { ui.as = v; if (!S.settings.riders.includes(ui.rider)) ui.rider = S.settings.riders[0]; render(); $('#pw').focus(); }, unas() { ui.as = null; render(); }, fillpw() { $('#pw').value = CONFIG.passwords[ui.as]; },
  forgot() { modal(`<h2>Forgot password?</h2><p class="gap">Starting over brings back the demo passwords and sample data. Records and settings on this device are removed.</p><button class="btn full" data-act="startover">Start over</button>`); },
  startover() { S = seed(); before = null; ui.as = null; save(); closeModal(); render(); toast('Demo passwords are back'); },
  logout() { S.role = null; S.who = null; before = null; ui.as = null; ui.draft = null; ui.log = null; ui.filter = 'Active'; ui.sukiFilter = 'All'; ui.range = { mode: 'Today' }; ui.people = 'Everyone'; ui.q = ''; $('#toast').className = ''; closeModal(); save(); render(); scrollTo(0, 0); },
  go(v) { if (v === 'new') { ui.draft = blank(); ui.who = ''; } if (v === 'record') ui.log = blankLog(); go(v); },
  gorider(v) { ui.rider = v; go('deliveries'); }, showutang() { ui.sukiFilter = 'With utang'; go('suki'); }, showfollow() { ui.sukiFilter = 'Follow up'; go('suki'); }, showdue() { ui.sukiFilter = 'Due for refill'; go('suki'); },
  look(v) { change(v + ' look on', () => { S.settings.look = v; const c = CONFIG.looks[v]; if (c) [S.settings.c1, S.settings.c2] = c; }); },
  color1(v) { change('First color changed', () => { S.settings.c1 = v; }); }, color2(v) { change('Second color changed', () => { S.settings.c2 = v; }); },
  use(v) { const on = !uses(v); if (!on && REFILL.filter(uses).length === 1) return toast('Keep at least one container on'); change(`${KIND[v]} turned ${on ? 'on' : 'off'}`, () => { S.settings.uses[v] = on; }); },
  perm(v) { const on = !S.settings.staff[v]; change(`Staff: ${PERMS[v][0].toLowerCase()} turned ${on ? 'on' : 'off'}`, () => { S.settings.staff = { ...S.settings.staff, [v]: on }; }); },
  sms() { const m = S.settings.sms, on = !m.on; change(on ? 'SMS alerts selected' : 'SMS request removed', () => { S.settings.sms = { ...m, on, phone: on ? m.phone : '' }; }); },
  smskind(v) { const m = S.settings.sms; change(`${SMS[v][0]}: text ${m.kinds[v] ? 'off' : 'on'}`, () => { S.settings.sms = { ...m, kinds: { ...m.kinds, [v]: !m.kinds[v] } }; }); },
  nostore() { storePic = null; try { localStorage.removeItem(STORE); } catch (e) { /* nothing saved */ } render(); toast('Store photo removed'); },
  delmethod(v) { change(`${v} removed from payment options`, () => { S.settings.methods = METHODS().filter(m => m !== v || m === 'Cash'); }); },
  nologo() { logoPic = null; try { localStorage.removeItem(LOGO); } catch (e) { /* nothing saved */ } render(); toast('Logo removed'); },
  background(v) { change('Background changed', () => { S.settings.background = v; }); },
  splash() { if (S.settings.background === 'auto') { turn++; render(); } splash(); },
  nophoto() { photo = null; try { localStorage.removeItem(PHOTO); } catch (e) { /* nothing saved */ } change('Your picture was removed', () => { S.settings.background = 'auto'; }); before = null; toast('Your picture was removed'); },
  lmethod(v) { ui.log.method = v; render(); }, lmore(v, id, k) { ui.log.q[k] = whole(ui.log.q[k]) + 1; render(); }, lless(v, id, k) { ui.log.q[k] = Math.max(0, whole(ui.log.q[k]) - 1); render(); },
  editlog(v, id) { const l = S.logs.find(x => x.id === id); modal(`<h2>${KIND[l.kind]}, ${date(l.at)}</h2><form id="logedit" data-id="${id}"><label for="e-q">Pieces</label><input id="e-q" type="number" min="0" inputmode="numeric" value="${l.qty}"><label for="e-a">Amount (₱)</label><input id="e-a" type="number" min="0" inputmode="numeric" value="${l.amount}"><label for="e-m">Paid by</label><select id="e-m">${METHODS().map(m => `<option ${m === l.method ? 'selected' : ''}>${m}</option>`).join('')}</select><button class="btn full">Save</button><button type="button" class="btn plain full" data-act="dellog" data-id="${id}">Delete record</button></form>`); },
  dellog(v, id) { change('Record deleted', () => { S.logs = S.logs.filter(l => l.id !== id); S.payments = S.payments.filter(p => p.log !== id); }); },
  askclear() { modal(`<h2>Clear sample data?</h2><p class="gap">This removes every customer, order, payment, test and record on this device, including ones you added.</p><button class="btn full" data-act="clear">Clear it</button>`); },
  clear() { change('Ready for your own records', () => { S.customers = []; S.gone = []; S.orders = []; S.payments = []; S.remits = []; S.tests = []; S.logs = []; S.acts = []; S.todo = {}; S.turnin = {}; S.reqs = []; }); },
  complete(v, id) { const o = S.orders.find(x => x.id === id); ui.pay = { id, back: { slim: o.items.slim, round: o.items.round }, method: 'Cash', paid: o.total }; completeSheet(); },
  pick(v, id) { ui.draft.cust = id; ui.who = ''; render(); }, unpick() { ui.draft.cust = null; render(); $('#who').focus(); },
  more() { modal(`<h2>More</h2><div class="morelist">${NAV.filter(n => ALLOW[S.role].includes(n[0]) && !['home', 'orders', 'record'].includes(n[0])).map(n => `<button data-act="go" data-v="${n[0]}">${icon(n[0])}${n[1]}</button>`).join('')}</div>${S.role === 'Staff' ? '<p class="hint">Reports and Settings are for the owner only.</p>' : ''}`); },
  close: closeModal, undo() { if (before) { S = JSON.parse(before); before = null; save(); render(); toast('Undone'); } },
  filter(v) { ui.filter = v; render(); }, sfilter(v) { ui.sukiFilter = v; render(); }, rider(v) { ui.rider = v; render(); }, range(v) { const p = period(); ui.range = v === 'Custom' ? { mode: v, from: p.from, to: p.to } : { mode: v }; render(); }, people(v) { ui.people = v; render(); }, side(v) { ui.side = v; const y = scrollY; render(); scrollTo(0, y); },
  xlsx() { const f = figures(); give(fileName(f, 'xlsx'), excelFile(f)); }, pdf() { const f = figures(); give(fileName(f, 'pdf'), pdfFile(f)); },
  type(v) { ui.draft.type = v === 'Delivery' ? 'delivery' : 'walkin'; render(); }, drider(v) { ui.draft.rider = v; render(); },
  usual() { ui.draft.items = { ...usual(cust(ui.draft.cust)), gallon: ui.draft.items.gallon, nslim: ui.draft.items.nslim, nround: ui.draft.items.nround }; render(); },
  inc(v, id, k) { bump(k, 1); }, dec(v, id, k) { bump(k, -1); },
  reorder(v, id) { ui.draft = { ...blank(), type: 'delivery', cust: id, items: usual(cust(id)) }; go('new'); },
  saveorder() {
    const d = ui.draft;
    if (!pieces(d.items)) return fail('Add at least one container.');
    if (d.type === 'delivery' && !d.cust) return fail('Choose a suki for the delivery.');
    change(`#${S.seq + 1} created: ${custName(d)}, ${itemText(d.items)}`, () => { const no = ++S.seq; S.orders.push({ log: [{ s: 'New', at: Date.now(), who: actor() }], id: 'o' + no, no, cust: d.cust, type: d.type, items: { ...d.items }, prices: priceNow(d.type), total: total(d), at: Date.now(), done: null, status: 'New', rider: d.type === 'delivery' ? d.rider : null, back: null }); ui.draft = null; ui.page = 'orders'; ui.filter = 'Active'; ui.q = ''; });
    history.replaceState(null, '', '#orders'); scrollTo(0, 0);
  },
  next(v, id) {
    const o = S.orders.find(x => x.id === id), st = STEPS[o.type], n = st[st.indexOf(o.status) + 1];
    if (n === 'Completed') return ACT.complete(v, id);
    ACT.step(n, id);
  },
  step(v, id) {
    const o = S.orders.find(x => x.id === id), st = STEPS[o.type]; if (v === o.status) return; if (v === 'Completed') return ACT.complete(v, id);
    const back = st.indexOf(v) < st.indexOf(o.status); change(`#${o.no} ${back ? 'moved back to' : 'is now'} ${v.toLowerCase()}`, () => { o.status = v; delete o.missed; mark(o, v); });
  },
  method(v) { ui.pay.method = v; completeSheet(); },
  finish() {
    const p = ui.pay, o = S.orders.find(x => x.id === p.id), max = o.total + oldUtang(o), got = p.method === 'Utang' ? 0 : o.cust ? whole(p.paid) : o.total;
    if (p.method !== 'Utang' && o.total && !got) return fail('Type the amount received, or choose Utang.');
    if (got > max) return fail(`The most they can pay is ${peso(max)}.`);
    const less = o.total - got;
    change(`#${o.no} completed, ${!got && o.total ? 'added to utang' : less > 0 ? `${peso(got)} by ${p.method}, ${peso(less)} to utang` : less < 0 ? `paid by ${p.method} with ${peso(-less)} old utang` : 'paid by ' + p.method}`, () => {
      o.status = 'Completed'; o.done = Date.now(); delete o.missed; mark(o, 'Completed');
      const c = cust(o.cust);
      if (c) { o.back = { ...p.back }; for (const k of ['slim', 'round']) c.loan[k] = Math.max(0, c.loan[k] + o.items[k] - p.back[k]); }
      const first = Math.min(got, o.total);
      if (first) S.payments.push({ id: 'p' + Date.now(), order: o.id, cust: o.cust, amount: first, method: p.method, at: Date.now(), rider: o.rider, by: actor() });
      if (less < 0) settle(o.cust, -less, p.method, o.rider);
    });
  },
  missed(v, id) { const o = S.orders.find(x => x.id === id); change(`#${o.no}: nobody home, try again later`, () => { o.missed = Date.now(); mark(o, 'Nobody home'); }); },
  tick(v) { const day = dayKey(Date.now()), l = ticked(S.who); if (S.todo.day !== day) S.todo = { day }; S.todo[S.who] = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; note(`${l.includes(v) ? 'Unticked' : 'Done'}: ${v}`); S.mine = true; save(); render(); },
  turnin() { change(`Ready to remit ${peso(riderCash(S.who))}`, () => { S.turnin[S.who] = Date.now(); }); },
  order(v, id) {
    const o = S.orders.find(x => x.id === id), st = STEPS[o.type], at = st.indexOf(o.status), pay = S.payments.filter(p => p.order === id);
    modal(`<h2>Order #${o.no}</h2><p>${esc(custName(o))}, ${o.type === 'delivery' ? 'delivery' : 'walk-in'}, ${date(o.at)} ${time(o.at)}</p>${o.status === 'Cancelled' ? '<p><b>Cancelled</b></p>' : `<ol class="trail">${st.map((x, i) => { const l = o.log ? o.log.filter(q => q.s === x).at(-1) : x === 'New' ? { at: o.at } : x === 'Completed' && o.done ? { at: o.done, who: o.rider || 'Staff' } : null; return `<li class="${i <= at ? 'on' : ''}"><i>${i + 1}</i><b>${x}</b><small>${i <= at && l ? (l.who ? esc(l.who) + ', ' : '') + when(l.at) : ''}</small></li>`; }).join('')}</ol>`}${(o.log || []).filter(q => !st.includes(q.s)).map(q => `<p><small>${esc(q.s)}, by ${esc(q.who)}, ${when(q.at)}</small></p>`).join('')}
    <p>${itemText(o.items)}<br><small>${priceText(o)}</small></p>${o.status === 'Completed' && o.cust && qty(o) && o.back ? `<p><small>Empties returned: ${loanText(o.back)}</small></p>` : ''}<p class="big">${peso(o.total)}</p><p>${o.status === 'Cancelled' ? 'No payment needed' : pay.length ? 'Paid ' + peso(paidOn(o)) + ' by ' + [...new Set(pay.map(p => p.method))].join(', ') : o.status === 'Completed' ? '<b class="bad">Unpaid, on utang</b>' : 'Not paid yet'}</p>
    ${nextLabel(o) ? `<button class="btn full" data-act="next" data-id="${id}">${nextLabel(o)}</button>${/^Complete$/.test(nextLabel(o)) ? '' : `<button class="btn plain full" data-act="complete" data-id="${id}">Complete now</button>`}` : ''}
    ${S.role === 'Owner' ? `<div class="inline"><button class="btn plain" data-act="editorder" data-id="${id}">Edit</button>${nextLabel(o) ? `<button class="btn plain" data-act="cancel" data-id="${id}">Cancel order</button>` : ''}<button class="btn plain" data-act="askdelete" data-id="${id}">Delete</button></div>`
      : asked(o) ? `<p class="gap"><b>You asked the owner to ${asked(o).kind.toLowerCase()} this. Waiting for approval.</b></p><button class="btn plain full" data-act="takeback" data-id="${asked(o).id}">Take back request</button>` : `<button class="btn plain full" data-act="ask" data-id="${id}">Ask owner to edit or delete</button>`}`);
  },
  editorder(v, id) { const o = S.orders.find(x => x.id === id); modal(`<h2>Edit order #${o.no}</h2><form id="orderedit" data-id="${id}">${counts(o.items)}${o.type === 'delivery' && active().includes(o) ? `<label for="o-rider">Rider</label><select id="o-rider">${S.settings.riders.map(r => `<option ${r === o.rider ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>` : ''}<p class="hint">This order keeps its own price, ${priceText(o)}. The total, payment and borrowed containers follow the new count.</p><button class="btn full">Save order</button></form>`); },
  askdelete(v, id) { const o = S.orders.find(x => x.id === id); modal(`<h2>Delete order #${o.no}?</h2><p class="gap">${esc(custName(o))}, ${itemText(o.items)}, ${peso(o.total)}. Its payment is removed from the totals too.</p><button class="btn full" data-act="delorder" data-id="${id}">Delete order</button>`); },
  delorder(v, id) { const o = S.orders.find(x => x.id === id); change(`#${o.no} deleted`, () => removeOrder(o)); },
  ask(v, id) { ui.ask = { id, kind: 'Edit', reason: '', note: '', items: { ...S.orders.find(x => x.id === id).items } }; askSheet(); },
  askkind(v) { ui.ask.kind = v; askSheet(); }, askwhy(v) { ui.ask.reason = v; askSheet(); },
  takeback(v, id) { change('Request taken back', () => { S.reqs = S.reqs.filter(q => q.id !== id); }); },
  approve(v, id) {
    const q = S.reqs.find(x => x.id === id), o = S.orders.find(x => x.id === q.order), c = q.cust && cust(q.cust);
    if (q.status !== 'Waiting') return;
    if (q.cust) return change(`Approved, ${reqName(q)} now has ${loanText(loanAfter(q))} borrowed`, () => { if (c) c.loan = loanAfter(q); q.status = 'Approved'; q.done = Date.now(); });
    change(q.kind === 'Delete' ? `Approved, #${q.no} deleted` : `Approved, #${q.no} changed`, () => { q.status = 'Approved'; q.done = Date.now(); if (o) { if (q.kind === 'Delete') removeOrder(o); else setItems(o, q.items); } });
  },
  decline(v, id) { const q = S.reqs.find(x => x.id === id); change(`Declined, ${reqName(q)} stays the same`, () => { q.status = 'Declined'; q.done = Date.now(); }); },
  email(v, id) {
    const q = S.reqs.find(x => x.id === id), o = S.orders.find(x => x.id === q.order);
    modal(`<h2>Email the owner gets</h2><div class="mail"><p><small>To</small>${esc(S.settings.email || 'your email in Settings')}</p><p><small>Subject</small><b>${q.cust ? `Staff asked to change containers of ${esc(reqName(q))}` : `Staff asked to ${q.kind.toLowerCase()} order #${q.no}`}</b></p><div><p>Hi! Staff at ${esc(S.settings.name)} asked for a change.</p><p>${q.cust ? `${esc(reqName(q))}, ${loanText((cust(q.cust) || { loan: q.from }).loan)} borrowed now` : `Order #${q.no}, ${esc(custName(o))}, ${itemText(o.items)}, ${peso(o.total)}`}</p><p><b>Request:</b> ${reqText(q)}<br><b>Reason:</b> ${esc(q.reason)}${q.note ? '<br><b>Note:</b> ' + esc(q.note) : ''}</p><p>Open the system to approve or decline.</p></div></div><p class="hint">Preview only. This demo does not send email.</p>`);
  },
  cancel(v, id) { const o = S.orders.find(x => x.id === id); change(`#${o.no} cancelled`, () => { o.status = 'Cancelled'; mark(o, 'Cancelled'); }); },
  suki(v, id) {
    const c = cust(id), u = utang(id), l = S.orders.filter(o => o.cust === id).sort((a, b) => b.at - a.at).slice(0, 5);
    modal(`<h2>${esc(c.name)}</h2><p>${esc(c.addr)}<br>${esc(c.phone)}</p><dl class="facts">${can('utang') ? `<div><dt>Utang</dt><dd class="${u > 0 ? 'bad' : ''}">${peso(Math.max(0, u))}</dd></div>` : ''}<div><dt>Slim borrowed</dt><dd>${c.loan.slim}</dd></div><div><dt>Round borrowed</dt><dd>${c.loan.round}</dd></div></dl>
    ${can('utang') && u > 0 ? `<label for="payamt">Receive payment</label><div class="inline"><input id="payamt" type="number" min="1" max="${u}" value="${u}" inputmode="numeric"><select id="paym" aria-label="Payment method">${METHODS().map(m => `<option>${m}</option>`).join('')}</select><button class="btn" data-act="payutang" data-id="${id}">Receive</button></div>` : ''}
    <h3>Recent orders</h3>${l.length ? `<table><tbody>${l.map(o => `<tr><td>${date(o.at)}</td><td>${itemText(o.items)}</td><td>${peso(o.total)}</td></tr>`).join('')}</tbody></table>` : empty('No orders yet.')}<div class="inline"><button class="btn" data-act="reorder" data-id="${id}">New order</button><button class="btn plain" data-act="editsuki" data-id="${id}">Edit</button>${lastOrder(id) ? `<button class="btn plain" data-act="remind" data-id="${id}">Send reminder</button>` : ''}</div>${S.role === 'Owner' ? '' : askedLoan(id) ? '<p class="gap"><b>You asked the owner to change the borrowed containers. Waiting for approval.</b></p>' : `<button class="btn plain full" data-act="askloan" data-id="${id}">Change borrowed containers</button>`}`);
  },
  payutang(v, id) {
    const u = utang(id), n = Number($('#payamt').value), m = $('#paym').value;
    if (!(n > 0) || n > u) return fail(`Enter an amount from ₱1 to ${peso(u)}.`);
    change(`${peso(n)} utang received from ${cust(id).name} by ${m}`, () => {
      settle(id, n, m, null);
    });
  },
  remind(v, id) { const c = cust(id); modal(`<h2>Message for ${esc(c.name)}</h2><p>Copy, then paste in Messenger or text to ${esc(c.phone)}.</p><textarea id="msg" rows="6" aria-label="Message">${esc(message(c))}</textarea><button class="btn full" data-act="copymsg" data-id="${id}">Copy message</button><button class="btn plain full" data-act="told" data-id="${id}">Mark as messaged</button>`); },
  copymsg(v, id) { copy($('#msg').value, 'Message copied', $('#msg'), () => { S.told = { ...S.told, [id]: Date.now() }; note(`Messaged ${cust(id).name}`); S.mine = true; save(); render(); }); },
  told(v, id) { change(`Messaged ${cust(id).name}`, () => { S.told = { ...S.told, [id]: Date.now() }; }); },
  askloan(v, id) { if (askedLoan(id)) return fail('The owner has not answered your first request yet.'); loanSheet(id, cust(id).loan); },
  returned(v, id) {
    const c = cust(id); if (S.role !== 'Owner') return askedLoan(id) ? fail('The owner has not answered your first request yet.') : loanSheet(id, { slim: 0, round: 0 });
    change(`${plural(loaned(c), 'container')} returned by ${c.name}`, () => { c.loan = { slim: 0, round: 0 }; });
  },
  addsuki() { sukiSheet(); }, editsuki(v, id) { sukiSheet(cust(id)); },
  delsuki(v, id) {
    const c = cust(id), u = utang(id); if (active().some(o => o.cust === id)) return fail('Finish or cancel their open order first.');
    if (!owes(c)) return modal(`<h2>Remove ${esc(c.name)}?</h2><p class="gap">They leave your suki list. Their past orders stay in your reports.</p><button class="btn full" data-act="delsukiyes" data-id="${id}">Remove suki</button>`);
    modal(`<h2>${esc(c.name)} can’t be removed yet</h2><p class="gap">They still have ${[u > 0 && `<b>${peso(u)} utang</b>`, loaned(c) && `<b>${itemText({ ...c.loan, gallon: 0 })}</b> borrowed`].filter(Boolean).join(' and ')}. Settle this first, so it does not disappear from your totals.</p>${u > 0 ? `<button class="btn full" data-act="suki" data-id="${id}">Receive payment</button>` : ''}${loaned(c) ? `<button class="btn ${u > 0 ? 'plain ' : ''}full" data-act="returned" data-id="${id}">All containers returned</button>` : ''}`);
  },
  delsukiyes(v, id) { const c = cust(id); if (owes(c) || active().some(o => o.cust === id)) return ACT.delsuki(v, id); change(`Suki removed: ${c.name}`, () => { S.customers = S.customers.filter(x => x !== c); S.gone = [...(S.gone || []), c]; S.reqs = S.reqs.filter(q => q.cust !== id || q.status !== 'Waiting'); }); },
  addtest() { modal(`<h2>Add record</h2><form id="testform"><label for="t-kind">Record</label><select id="t-kind">${Object.keys(TESTS).map(k => `<option>${k}</option>`).join('')}</select><label for="t-date">Date done</label><input id="t-date" type="date" max="${dayKey(Date.now())}" value="${dayKey(Date.now())}" required><label for="t-note">Result or note</label><input id="t-note" maxlength="60" placeholder="Passed, 8 ppm, new carbon filter" required><button class="btn full">Save record</button></form>`); },
  remit() { const n = riderCash(ui.rider); modal(`<h2>Receive cash from ${esc(ui.rider)}</h2><p>Expected: <b>${peso(n)}</b></p><label for="r-amt">Amount received</label><input id="r-amt" type="number" min="0" inputmode="numeric" value="${n}"><button class="btn full" data-act="saveremit">Save</button>`); },
  saveremit() { const raw = $('#r-amt').value, a = Number(raw), e = riderCash(ui.rider); if (raw === '' || !(a >= 0)) return fail('Enter the amount received.'); change(`${peso(a)} remitted by ${ui.rider}, ${a === e ? 'exact' : a < e ? 'short by ' + peso(e - a) : 'over by ' + peso(a - e)}`, () => { S.remits.push({ rider: ui.rider, at: Date.now(), expected: e, amount: a }); delete S.turnin[ui.rider]; }); },
  reset() { change('Sample data is back', () => { const { role, settings, pass } = S; S = Object.assign(seed(), { role, settings, pass, mine: true }); }); }
};
function bump(k, by) {
  const q = `[data-act="${by > 0 ? 'inc' : 'dec'}"][data-k="${k}"]`;
  if (k[0] === 'b') { const f = k.slice(1), c = cust(S.orders.find(o => o.id === ui.pay.id).cust), o = S.orders.find(x => x.id === ui.pay.id); ui.pay.back[f] = Math.min(c.loan[f] + o.items[f], Math.max(0, ui.pay.back[f] + by)); completeSheet(); }
  else { ui.draft.items[k] = Math.min(99, Math.max(0, ui.draft.items[k] + by)); render(); }
  const b = $(q); if (b) b.focus({ preventScroll: true });
}
const give = (name, blob) => saveFile(name, blob).then(ok => toast(ok ? 'Report ready: ' + name : 'This browser did not save the file. Open the system in Chrome or Safari and try again.'));
function copy(text, ok, field, then) {
  const no = () => { if (field) { field.focus(); field.select(); toast('Press and hold the message to copy it'); } else toast('Copying is blocked in this browser'); };
  try { navigator.clipboard.writeText(text).then(() => { if (field) closeModal(); if (then) then(); toast(ok); }, no); } catch (e) { no(); }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'shade') { if (e.target === b) closeModal(); return; }
  const { act, v, id, k } = b.dataset;
  if (!allowed(act)) return toast('Only the owner can do that');
  ACT[act](v, id, k);
  if (document.activeElement === document.body) { const same = [...document.querySelectorAll('[data-act]')].find(x => x.dataset.act === act && x.dataset.v === v && x.dataset.id === id && x.dataset.k === k); if (same) same.focus({ preventScroll: true }); }
});
document.addEventListener('change', e => {
  if (S.role === 'Owner' && ['photo', 'logo', 'store'].includes(e.target.id)) takePhoto(e.target.files[0], e.target.id);
  if (e.target.id === 'any1') ACT.color1(e.target.value); if (e.target.id === 'any2') ACT.color2(e.target.value);
  if (e.target.id === 'p-from' || e.target.id === 'p-to') {
    const today = dayKey(Date.now()), v = e.target.value; if (!/^20\d\d-/.test(v) || v > today) return;
    ui.range[e.target.id.slice(2)] = v; $('#rep').innerHTML = ui.page === 'team' ? teamBody() : reportBody();
  }
  if (e.target.id === 'c-day' && e.target.value) { ui.day = e.target.value; $('.side').outerHTML = customerPanel(); }
  if (e.target.id === 'l-date') ui.log.date = e.target.value;
});
document.addEventListener('input', e => {
  const m = /^l([qa])-(\w+)$/.exec(e.target.id);
  if (m) { ui.log[m[1] === 'q' ? 'q' : 'amt'][m[2]] = e.target.value === '' && m[1] === 'a' ? undefined : e.target.value; if (m[1] === 'q') $('#la-' + m[2]).value = logAmt(m[2]); $('#lsum').innerHTML = logSum(); }
  if (e.target.id === 'a-note') ui.ask.note = e.target.value;
  if (ui.ask && e.target.closest('#askform') && /^o-/.test(e.target.id)) ui.ask.items[e.target.id.slice(2)] = whole(e.target.value);
  if (e.target.id === 'c-amt') ui.pay.paid = e.target.value;
  if (e.target.id === 'who') { ui.who = e.target.value; $('#picks').innerHTML = picks(); } if (e.target.id === 'q') { ui.q = e.target.value; $('#list').innerHTML = ui.page === 'suki' ? sukiList() : orderList(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('submit', e => {
  e.preventDefault(); const val = id => $('#' + id).value.trim();
  const f = e.target.id, num = x => whole(val(x));
  if (f === 'login') { const role = ui.as, text = $('#pw') ? $('#pw').value : ''; if (!role) return; (S.pass[role] ? hash(role, text).then(h => h === S.pass[role]) : Promise.resolve(text === CONFIG.passwords[role])).then(ok => { if (!ok) { fail('That password is not right. Try again.'); return $('#pw').select(); } S.role = role; S.who = role === 'Rider' ? ui.rider : null; if (role !== 'Owner') note('Logged in'); save(); ui.sukiFilter = 'All'; go(ALLOW[role][0]); }); }
  if (S.role !== 'Owner' && (['passform', 'setform', 'smsform', 'methodform'].includes(f) || ['logedit', 'orderedit'].includes(f))) return;
  if (f === 'passform') { const l = ['Owner', 'Staff', 'Rider'].map(r => [r, $('#pw-' + r).value]).filter(x => x[1]); $('#perr').textContent = !l.length ? 'Type a new password first.' : l.some(x => x[1].length < 4) ? 'Use at least 4 characters.' : ''; if (!$('#perr').textContent) Promise.all(l.map(async ([r, p]) => [r, await hash(r, p)])).then(x => change('Password saved', () => { x.forEach(([r, h]) => { S.pass[r] = h; }); })); }
  if (f === 'logform') {
    const d = ui.log, l = KINDS().map(k => ({ kind: k, qty: whole(d.q[k]), amount: whole(logAmt(k)) })).filter(x => x.qty || x.amount), today = dayKey(Date.now());
    if (!l.length) return fail('Type how many pieces you filled.'); if (!d.date || d.date > today) return fail('Choose today or an earlier date.');
    change(`Items sold saved: ${l.map(x => `${x.qty} ${KIND[x.kind].toLowerCase()}`).join(', ')}`, () => { l.forEach(x => { const at = d.date === today ? Date.now() : Date.parse(d.date + 'T12:00:00+08:00'), g = { id: 'l' + (++S.seq), at, method: d.method, ...x }; S.logs.push(g); setPay(g); }); ui.log = blankLog(); });
  }
  if (f === 'methodform') {
    const m = val('m-new').replace(/\s+/g, ' '), has = METHODS().some(x => x.toLowerCase() === m.toLowerCase());
    if (!m || has || m.toLowerCase() === 'utang') return $('#mterr').textContent = !m ? 'Type a name first.' : has ? 'You already have that one.' : 'Utang is already offered to suki.';
    if (METHODS().length >= 8) return $('#mterr').textContent = 'Remove one first. 8 is the most.';
    change(`${m} added to payment options`, () => { S.settings.methods = [...METHODS(), m]; });
  }
  if (f === 'smsform') {
    const phone = val('m-phone').replace(/[\s()-]/g, '').replace(/^\+?63/, '0');
    if (!/^09\d{9}$/.test(phone)) return $('#smserr').textContent = 'Type a Philippine mobile number, like 0917 123 4567.';
    change('SMS request saved', () => { S.settings.sms = { ...S.settings.sms, phone }; });
  }
  if (f === 'orderedit') {
    const o = S.orders.find(x => x.id === e.target.dataset.id), items = readCounts(o.items), r = $('#o-rider') && $('#o-rider').value;
    if (!pieces(items)) return fail('Keep at least one container, or delete the order.');
    change(`#${o.no} edited`, () => { setItems(o, items); if (r) o.rider = r; S.reqs.forEach(q => { if (q.order === o.id && q.status === 'Waiting') Object.assign(q, { status: 'Approved', done: Date.now() }); }); });
  }
  if (f === 'askform') {
    const a = ui.ask, o = S.orders.find(x => x.id === a.id); if (!o) return fail('This order is no longer here.');
    const items = a.kind === 'Edit' ? readCounts(o.items) : null, note = val('a-note');
    if (!a.reason) return fail('Choose a reason.'); if (a.reason === 'Other' && !note) return fail('Write the reason in the note.');
    if (items && !pieces(items)) return fail('To remove everything, choose Delete.');
    if (items && a.reason !== 'Wrong customer' && sameItems(items, o.items) && !note) return fail('Change the count, or write a note.');
    change(`Request sent to the owner about #${o.no}`, () => S.reqs.unshift({ id: 'q' + Date.now(), order: o.id, no: o.no, kind: a.kind, reason: a.reason, note, items, at: Date.now(), status: 'Waiting' }));
  }
  if (f === 'loanform') {
    const c = cust(e.target.dataset.id), loan = Object.fromEntries(['slim', 'round'].map(k => [k, $('#l-' + k) ? Math.min(999, num('l-' + k)) : c.loan[k]])), note = val('l-note'), reason = val('l-why');
    if (askedLoan(c.id)) return fail('The owner has not answered your first request yet.');
    if (loan.slim === c.loan.slim && loan.round === c.loan.round) return fail('Change the count first.');
    if (!reason) return fail('Choose a reason.'); if (reason === 'Other' && !note) return fail('Write the reason in the note.');
    change(`Request sent to the owner about ${c.name}’s containers`, () => S.reqs.unshift({ id: 'q' + Date.now(), cust: c.id, kind: 'Containers', reason, note, from: { ...c.loan }, loan, at: Date.now(), status: 'Waiting' }));
  }
  if (f === 'logedit') { const i = e.target.dataset.id, q = num('e-q'), am = num('e-a'), m = val('e-m'); change('Record changed', () => { const l = S.logs.find(x => x.id === i); Object.assign(l, { qty: q, amount: am, method: m }); setPay(l); }); }
  if (f === 'sukiform') {
    if (!val('n-name')) return fail('Enter a name.');
    const old = cust(e.target.dataset.id), g = (p, k) => $('#' + p + k) && (p === 'u-' || S.role === 'Owner') ? num(p + k) : old ? old[p === 'u-' ? 'usual' : 'loan'][k] : 0, data = { name: val('n-name'), phone: val('n-phone') || 'No number', addr: val('n-addr') || 'No address', usual: { slim: g('u-', 'slim'), round: g('u-', 'round') }, loan: { slim: g('b-', 'slim'), round: g('b-', 'round') }, every: Math.max(1, num('n-every') || 5), debt: $('#n-debt') ? num('n-debt') : old ? old.debt || 0 : 0 };
    change(`${old ? 'Suki saved' : 'Suki added'}: ${data.name}`, () => { if (old) Object.assign(old, data); else { const id = 'c' + Date.now(); S.customers.push({ id, since: Date.now(), ...data }); if (ui.page === 'new' && ui.draft) ui.draft.cust = id; } });
  }
  if (e.target.id === 'testform') change('Record saved', () => S.tests.push({ id: 't' + Date.now(), kind: val('t-kind'), at: Date.parse(val('t-date') + 'T09:00:00+08:00'), note: val('t-note') }));
  if (f === 'setform') {
    const s = S.settings, riders = [...new Set(val('s-riders').split(',').map(x => x.trim()).filter(Boolean))]; if (!riders.length) riders.push('Rider 1');
    change('Settings saved', () => {
      Object.assign(s, { name: val('s-name') || s.name, heading: val('s-heading') || s.heading, email: val('s-email'), riders, tasks: [...new Set(val('s-tasks').split('\n').map(x => x.trim()).filter(Boolean))].slice(0, 10) }); for (const k of ['walkin', 'delivery', 'gallon', 'fresh', 'target', 'slim', 'round']) s[k] = num('s-' + k);
      active().forEach(o => { if (o.rider && !riders.includes(o.rider)) o.rider = riders[0]; });
    });
  }
});
const fromHash = () => { const h = location.hash.slice(1); if (PAGES[h] && h !== ui.page) { ui.page = h; ui.q = ''; if (S.role) render(); } };
addEventListener('hashchange', fromHash);
// Another tab on this device saved something: show it here at once
addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  const { role, who } = S; S = Object.assign(JSON.parse(e.newValue), { role, who }); before = null;
  if (role && !$('#modal').innerHTML && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { const y = scrollY; render(); scrollTo(0, y); }
});
function start(kept) {
  if (kept && kept.ui) Object.assign(ui, kept.ui);
  if (!kept) { try { turn = Number(localStorage.getItem(TURN)) || 0; localStorage.setItem(TURN, turn + 1); } catch (e) { turn = 0; } }
  load(); fromHash(); render(); if (!kept) splash();
  $('#splash').onclick = () => { $('#splash').className = ''; };
}
const hot = window.claude?.hot;
hot?.snapshot(() => ({ ui: { ...ui, pay: null } }));
hot?.ready ? hot.ready(start) : start();
}
