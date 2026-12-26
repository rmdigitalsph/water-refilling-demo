/* Water Refilling OS demo. All data stays in this browser. */
{
const KEY = 'water-os-demo-3', PHOTO = 'water-os-photo';
const STEPS = { delivery: ['New', 'Refilling', 'Ready', 'On delivery', 'Completed'], walkin: ['New', 'Refilling', 'Ready', 'Completed'] };
const METHODS = ['Cash', 'GCash', 'Maya'];
const TESTS = CONFIG.checks, LATE = CONFIG.keptTooLong;
const NAV = [['home', 'Home'], ['orders', 'Orders'], ['record', 'Daily record'], ['deliveries', 'Deliveries'], ['suki', 'Suki'], ['containers', 'Containers'], ['water', 'Water quality'], ['reports', 'Reports'], ['setup', 'Settings']];
const ALLOW = { Owner: NAV.map(n => n[0]).concat('new'), Staff: ['home', 'orders', 'record', 'deliveries', 'suki', 'containers', 'water', 'new'], Rider: ['deliveries'] };
const $ = q => document.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
const plural = (n, w) => n + ' ' + (n === 1 ? w : w.replace(/ry$/, 'rie') + 's');
const time = ms => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(ms);
const date = ms => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric' }).format(ms);
const daysAgo = ms => Math.round((dayStart(Date.now()) - dayStart(ms)) / DAY);
const when = ms => { const d = daysAgo(ms); return d === 0 ? time(ms) : d === 1 ? 'Yesterday' : date(ms); };

let photo = null, S, before = null, toastTimer;
const ui = { page: 'home', q: '', filter: 'Active', sukiFilter: 'All', range: 7, rider: null, draft: null, pay: null, who: '', as: null, log: null };

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* demo still works without storage */ } };
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  try { photo = JSON.parse(localStorage.getItem(PHOTO)); } catch (e) { photo = null; }
  // Untouched sample data is rebuilt each day. Once someone edits anything, their records stay.
  if (!S || S.v !== 3 || (!S.mine && (S.day !== dayKey(Date.now()) || S.cfg !== JSON.stringify(CONFIG.station)))) { const role = S && S.role; S = seed(); S.role = role || null; save(); }
}
function change(msg, fn) { before = JSON.stringify(S); S.mine = true; fn(); save(); closeModal(); render(); toast(msg, true); }
function toast(msg, undo) {
  $('#toast').innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Undo</button>' : ''}`;
  $('#toast').className = 'show'; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').className = '', 6000);
}

/* ---------- figures, all from the same order and payment records ---------- */
const cust = id => S.customers.find(c => c.id === id);
const custName = o => o.cust ? (cust(o.cust) || {}).name || 'Removed suki' : 'Walk-in';
const isToday = ms => ms && dayKey(ms) === dayKey(Date.now());
const qty = o => o.items.slim + o.items.round;
const uses = k => S.settings.uses[k];
const KINDS = () => ['slim', 'round', 'gallon'].filter(uses);
const itemText = i => [i.slim && i.slim + ' slim', i.round && i.round + ' round', i.gallon && i.gallon + ' × 1-gallon'].filter(Boolean).join(', ') || 'No items';
const filled = (k, day) => S.orders.reduce((n, o) => n + (o.status === 'Completed' && dayKey(o.done) === day ? o.items[k] : 0), 0) + S.logs.reduce((n, l) => n + (l.kind === k && dayKey(l.at) === day ? l.qty : 0), 0);
const usual = c => ({ slim: uses('slim') ? c.usual.slim : 0, round: uses('round') ? c.usual.round : 0, gallon: 0 });
const paidOn = o => S.payments.reduce((n, p) => n + (p.order === o.id ? p.amount : 0), 0);
const utang = id => {
  const paid = S.payments.reduce((n, p) => n + (p.cust === id ? p.amount : 0), 0);
  return S.orders.reduce((n, o) => n + (o.cust === id && o.status === 'Completed' ? o.total : 0), (cust(id) || {}).debt || 0) - paid;
};
const active = () => S.orders.filter(o => !['Completed', 'Cancelled'].includes(o.status));
const lastOrder = id => S.orders.reduce((m, o) => o.cust === id && o.status !== 'Cancelled' && o.at > m ? o.at : m, 0);
const due = () => S.customers.filter(c => { const l = lastOrder(c.id); return l && daysAgo(l) >= c.every && !active().some(o => o.cust === c.id); });
const loaned = c => c.loan.slim + c.loan.round;
const held = () => S.customers.filter(c => loaned(c) > 0 && lastOrder(c.id) && daysAgo(lastOrder(c.id)) >= LATE);
const testState = kind => {
  const last = S.tests.filter(t => t.kind === kind).reduce((m, t) => t.at > m ? t.at : m, 0);
  return { kind, last, left: last ? TESTS[kind] - daysAgo(last) : 0 };
};
const riderCash = r => {
  const got = S.payments.reduce((n, p) => n + (p.rider === r && p.method === 'Cash' && isToday(p.at) ? p.amount : 0), 0);
  return got - S.remits.reduce((n, x) => n + (x.rider === r && isToday(x.at) ? x.expected : 0), 0);
};

/* ---------- pieces ---------- */
const nextLabel = o => ({ New: 'Start refilling', Refilling: 'Mark ready', Ready: o.type === 'delivery' ? 'Send out' : 'Complete', 'On delivery': 'Complete' }[o.status]);
const nextBtn = o => `<button class="btn small" data-act="next" data-id="${o.id}">${nextLabel(o)}</button>`;
const pips = o => { const st = STEPS[o.type], at = st.indexOf(o.status); return `<span class="pips">${at < 0 ? '' : st.map((_, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}<span>${o.status}</span></span>`; };
const ticket = o => `<article class="ticket"><button class="open" data-act="order" data-id="${o.id}"><b>${esc(custName(o))}</b><small>${o.type === 'delivery' ? esc(o.rider) + ' delivers' : 'Pickup'}, ${time(o.at)}</small></button><p class="foot"><span>${itemText(o.items)}</span><span class="price">${peso(o.total)}</span></p>${nextBtn(o)}</article>`;
const orderRow = o => `<li class="row wide"><button class="open" data-act="order" data-id="${o.id}"><b>${esc(custName(o))}</b><small>#${o.no}, ${itemText(o.items)}, ${when(o.at)}${o.rider ? ', ' + esc(o.rider) : ''}</small>${pips(o)}</button><span class="price">${peso(o.total)}</span>${nextLabel(o) ? nextBtn(o) : ''}</li>`;
const empty = t => `<p class="empty">${t}</p>`;
const stepper = (id, kind, label, n) => `<div class="step">${pic(kind)}<b>${label}</b><button data-act="dec" data-k="${id}" aria-label="Less ${label}">−</button><output>${n}</output><button data-act="inc" data-k="${id}" aria-label="More ${label}">+</button></div>`;
const seg = (act, opts, cur) => `<div class="seg" role="group">${opts.map(o => `<button type="button" data-act="${act}" data-v="${esc(o)}" aria-pressed="${o === cur}">${esc(o)}</button>`).join('')}</div>`;
const head = (t, sub, btn = '') => `<header class="head"><div><h1>${t}</h1><p>${sub}</p></div>${btn}</header>`;
const page = (h, body) => `<div class="wrap page">${h}${body}</div>`;
const part = (t, n, body, cls = '') => `<section class="part ${cls}"><h2>${t}${n === '' ? '' : ` <span>${n}</span>`}</h2>${body}</section>`;

const hero = () => { const p = photo || { src: CONFIG.photo, cut: false }; return `<div class="photo ${p.cut ? 'cutout' : ''}"><img src="${esc(p.src)}" alt="Water refilling station"></div>`; };
const long = () => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', weekday: 'long', month: 'long', day: 'numeric' }).format(Date.now());
/* One drawing for each container, with the pieces filled today. */
const filledToday = () => { const day = dayKey(Date.now()), l = KINDS().filter(k => k !== 'gallon'), T = S.settings.target, n = ['slim', 'round'].reduce((x, k) => x + filled(k, day), 0);
  return `<section class="wrap filled n${l.length}"><h2>Filled today</h2><div class="cans">${l.map(k => `<div class="can-row">${pic(k)}<p><b><i>=</i> ${filled(k, day)}</b> pcs<small>${KIND[k]}, 5 gallon</small></p></div>`).join('') || empty('Turn on a container in Settings to count it here.')}</div>
  ${T > 0 ? `<div class="goal"><div class="track"><i style="width:${Math.min(100, n / T * 100)}%"></i></div><p>${n >= T ? `Target of ${T} reached` : `${n} of ${T} for today’s target`}${uses('gallon') ? `, plus ${filled('gallon', day)} × 1-gallon` : ''}</p></div>` : uses('gallon') ? `<p class="goal">Plus ${filled('gallon', day)} × 1-gallon bottles</p>` : ''}</section>`; };
function alerts() {
  const late = held(), d = due().filter(c => !late.includes(c));
  return [
    ...S.settings.riders.map(r => [r, riderCash(r)]).filter(x => x[1] > 0).map(([r, n]) => ['gorider', r, `<b>${esc(r)}</b> has ${peso(n)} to turn over`, 'Receive']),
    ...(late.length ? [['go', 'containers', `<b>${late.length} suki</b> kept containers too long`, 'Follow up']] : []),
    ...(d.length ? [['showdue', '', `<b>${d.length} suki</b> due for a refill`, 'Remind']] : []),
    ...Object.keys(TESTS).map(testState).filter(t => t.kind === 'TDS reading' ? t.left <= 0 : t.left <= 7).map(t => ['go', 'water', `<b>${esc(t.kind)}</b> ${!t.last ? 'has no record yet' : t.left < 0 ? plural(-t.left, 'day') + ' late' : t.left === 0 ? 'due today' : 'due in ' + plural(t.left, 'day')}`, 'Open'])
  ];
}
const alertList = l => l.length ? `<ul>${l.map(x => `<li class="row"><p>${x[2]}</p><button class="btn small plain" data-act="${x[0]}" data-v="${esc(x[1])}">${x[3]}</button></li>`).join('')}</ul>` : empty('All clear today.');
const lanes = act => `<div class="lanes">${STEPS.delivery.slice(0, 4).map(s => { const l = act.filter(o => o.status === s); return `<div class="lane ${l.length ? '' : 'none'}"><h3>${s} <span>${l.length || ''}</span></h3>${l.map(ticket).join('') || '<small>Nothing here</small>'}</div>`; }).join('')}</div>`;

/* ---------- pages ---------- */
const PAGES = {
  home() {
    const act = active().sort((a, b) => a.at - b.at), al = alerts();
    if (S.role === 'Staff') return `<section class="counter"><div class="wrap"><div><p>${long()}</p><h1>What’s next at the counter?</h1></div>${hero()}</div></section>
      <section class="wrap tiles">${[['go', 'new', 'new', 'New order'], ['go', 'record', 'record', 'Log refills'], ['showutang', '', 'suki', 'Receive utang'], ['go', 'deliveries', 'deliveries', 'Deliveries']].map(t => `<button data-act="${t[0]}" data-v="${t[1]}">${icon(t[2])}<b>${t[3]}</b></button>`).join('')}</section>
      <div class="wrap">${part('Orders to finish', act.length, act.length ? lanes(act) : empty('No open orders.'))}</div>${filledToday()}<div class="wrap">${part('Needs attention', al.length, alertList(al))}</div>`;
    const pays = S.payments.filter(p => isToday(p.at)), sum = m => pays.reduce((n, p) => n + (!m || p.method === m ? p.amount : 0), 0), owing = S.customers.filter(c => utang(c.id) > 0), K = ['slim', 'round'].filter(uses);
    return `<section class="hero"><div class="say"><div><p>${long()}</p><h1>${esc(S.settings.heading)}</h1><div class="inline"><button class="btn on" data-act="go" data-v="new">New order</button><button class="btn line" data-act="go" data-v="record">Log refills</button></div></div></div>${hero()}</section>
    ${filledToday()}
    <section class="money"><div class="wrap"><button data-act="go" data-v="reports"><small>Collected today</small><b>${peso(sum())}</b><small>Cash ${peso(sum('Cash'))}, GCash ${peso(sum('GCash'))}, Maya ${peso(sum('Maya'))}</small></button>
    <button data-act="showutang"><small>Unpaid utang</small><b>${peso(owing.reduce((n, c) => n + utang(c.id), 0))}</b><small>From ${owing.length} suki</small></button>
    <button data-act="go" data-v="containers"><small>Containers with suki</small><b>${S.customers.reduce((n, c) => n + K.reduce((x, k) => x + c.loan[k], 0), 0)}</b><small>${K.map(k => S.customers.reduce((n, c) => n + c.loan[k], 0) + ' ' + k).join(', ') || 'None tracked'}</small></button></div></section>
    <div class="wrap two">${part('Orders in progress', act.length, act.length ? `<ul>${act.slice(0, 5).map(o => `<li class="row"><button class="open" data-act="order" data-id="${o.id}"><b>${esc(custName(o))}</b><small>${o.status}, ${itemText(o.items)}</small></button><span class="price">${peso(o.total)}</span></li>`).join('')}</ul><button class="btn plain" data-act="go" data-v="orders">See all orders</button>` : empty('No open orders. New ones show up here.'))}${part('Needs attention', al.length, alertList(al))}</div>`;
  },
  record() {
    const d = ui.log || (ui.log = blankLog()), K = KINDS(), days = Array.from({ length: 7 }, (_, i) => dayKey(Date.now() - i * DAY)), mine = [...S.logs].sort((a, b) => b.at - a.at).slice(0, 20);
    const got = {}; S.payments.forEach(p => { const k = dayKey(p.at); got[k] = (got[k] || 0) + p.amount; });
    return page(head('Daily record', 'Type what you filled. Add only refills that were not entered as orders, so nothing counts twice.'), `<form id="logform" class="logbox"><div class="fields"><div><label for="l-date">Date</label><input id="l-date" type="date" max="${dayKey(Date.now())}" value="${d.date}" required></div><div><span class="label">Paid by</span>${seg('lmethod', METHODS, d.method)}</div></div>
      ${K.map(k => `<div class="logrow">${pic(k)}<b>${KIND[k]}</b><div><label for="lq-${k}">Pieces</label><div class="count"><button type="button" data-act="lless" data-k="${k}" aria-label="Less ${KIND[k]}">−</button><input id="lq-${k}" type="number" min="0" max="9999" inputmode="numeric" value="${esc(d.q[k] ?? '')}" placeholder="0"><button type="button" data-act="lmore" data-k="${k}" aria-label="More ${KIND[k]}">+</button></div></div><div><label for="la-${k}">Amount (₱)</label><input id="la-${k}" type="number" min="0" inputmode="numeric" value="${esc(logAmt(k))}" placeholder="0"></div></div>`).join('')}
      <div class="logend"><p id="lsum">${logSum()}</p><button class="btn">Save record</button></div><p id="err" role="alert"></p></form>
    ${part('Last 7 days', '', `<div class="scroll"><table><thead><tr><th>Day</th>${K.map(k => `<th>${KIND[k]}</th>`).join('')}<th>Collected</th></tr></thead><tbody>${days.map((x, i) => `<tr><td>${i ? date(Date.parse(x + 'T12:00:00+08:00')) : 'Today'}</td>${K.map(k => `<td>${filled(k, x)}</td>`).join('')}<td>${peso(got[x] || 0)}</td></tr>`).join('')}</tbody></table></div><p class="hint">Finished orders and your manual records, added together.</p>`)}
    ${part('Records you typed', mine.length, mine.length ? `<ul>${mine.map(l => `<li class="row">${pic(l.kind)}<p><b>${l.qty} ${KIND[l.kind].toLowerCase()}</b><small>${date(l.at)}, ${peso(l.amount)} ${esc(l.method)}</small></p><button class="btn small plain" data-act="editlog" data-id="${l.id}">Edit</button></li>`).join('')}</ul>` : empty('Nothing typed yet.'))}`);
  },
  orders() {
    return page(head('Orders', 'Tap an order to see its details.'), `<div class="tools"><input id="q" type="search" placeholder="Search name or order number" aria-label="Search orders" value="${esc(ui.q)}">${seg('filter', ['Active', 'Completed', 'Unpaid', 'All'], ui.filter)}</div><div id="list">${orderList()}</div>`);
  },
  new() {
    const d = ui.draft || (ui.draft = blank()), c = cust(d.cust), price = d.type === 'delivery' ? S.settings.delivery : S.settings.walkin;
    const T = KINDS().map(k => [k, KIND[k], k === 'gallon' ? S.settings.gallon : price]);
    return page(head('New order', 'Tap a container to add it.'), `<div class="two lead"><section>
      ${seg('type', ['Walk-in', 'Delivery'], d.type === 'delivery' ? 'Delivery' : 'Walk-in')}
      <div class="tap">${T.map(([k, l, p]) => `<div class="${d.items[k] ? 'has' : ''}"><button class="add" data-act="inc" data-k="${k}" aria-label="Add ${l}">${pic(k)}<b>${l}</b><small>${peso(p)}</small></button><div class="count"><button data-act="dec" data-k="${k}" aria-label="Less ${l}">−</button><output>${d.items[k]}</output><button data-act="inc" data-k="${k}" aria-label="More ${l}">+</button></div></div>`).join('')}</div>
      <h3>${d.type === 'delivery' ? 'Deliver to' : 'Customer'}</h3>
      ${c ? `<div class="chosen"><b>${esc(c.name)}</b><small>${esc(c.addr)}</small>${utang(id(c)) > 0 ? `<p class="bad"><b>Has ${peso(utang(id(c)))} utang</b></p>` : ''}<div class="inline"><button class="btn small plain" data-act="usual">Usual: ${itemText(usual(c))}</button><button class="btn small plain" data-act="unpick">Change</button></div></div>`
        : `<div class="inline"><input id="who" type="search" autocomplete="off" placeholder="${d.type === 'delivery' ? 'Search suki' : 'Search suki, or leave blank'}" aria-label="Search suki" value="${esc(ui.who)}"><button class="btn plain" data-act="addsuki">Add suki</button></div><div class="picks" id="picks">${picks()}</div>`}
      ${d.type === 'delivery' ? `<h3>Rider</h3>${seg('drider', S.settings.riders, d.rider)}` : ''}</section>
      <section class="bill"><h2>Total</h2><p class="big">${peso(total(d))}</p><p>${itemText(d.items)}</p><button class="btn full" data-act="saveorder">Save order</button><p id="err" role="alert"></p></section></div>`);
  },
  deliveries() {
    const mine = S.role === 'Rider', R = S.settings.riders;
    if (!R.includes(ui.rider)) ui.rider = R[0];
    const list = S.orders.filter(o => o.type === 'delivery' && o.rider === ui.rider && (active().includes(o) || isToday(o.done))), open = list.filter(o => o.status !== 'Completed').sort((a, b) => (b.status === 'On delivery') - (a.status === 'On delivery') || a.at - b.at), done = list.filter(o => o.status === 'Completed');
    const cash = riderCash(ui.rider), got = S.remits.filter(x => x.rider === ui.rider && isToday(x.at));
    const doneList = part('Delivered', done.length, done.length ? `<ul>${done.map(o => `<li class="row"><p><b>${esc(custName(o))}</b><small>${itemText(o.items)}, ${time(o.done)}</small></p><span class="pay"><span class="price">${peso(o.total)}</span><small>${esc(payWord(o))}</small></span></li>`).join('')}</ul>` : empty('Nothing delivered yet.'));
    if (mine) {
      const o = open[0], c = o && (cust(o.cust) || {}), wait = x => x.status === 'New' ? 'Not started yet' : x.status === 'Refilling' ? 'Refilling now' : x.status;
      return `<div class="route"><section class="ride"><div><p>${long()}</p><h1>${open.length ? plural(open.length, 'stop') + ' to go' : 'All stops done'}</h1></div>${hero()}</section>${R.length > 1 ? seg('rider', R, ui.rider) : ''}
      ${o ? `<section class="next"><small>Next stop</small><h2>${esc(custName(o))}</h2><p>${esc(c.addr || '')}</p><p class="load"><span>${itemText(o.items)}</span><b>${peso(o.total)}</b></p><div class="inline">${/\d/.test(c.phone || '') ? `<a class="btn plain" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">Call ${esc(c.phone)}</a>` : ''}<a class="btn plain" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.addr || '')}">Open map</a></div>${o.status === 'On delivery' || o.status === 'Ready' ? `<button class="btn full" data-act="next" data-id="${o.id}">${o.status === 'Ready' ? 'Start delivery' : 'Delivered'}</button>` : `<p class="hint">${wait(o)}</p>`}</section>` : ''}
      ${open.length > 1 ? part('After that', open.length - 1, `<ol>${open.slice(1).map((x, i) => `<li class="row"><span class="n">${i + 2}</span><p><b>${esc(custName(x))}</b><small>${esc((cust(x.cust) || {}).addr || '')}</small><small>${itemText(x.items)}, ${wait(x)}</small></p>${x.status === 'On delivery' || x.status === 'Ready' ? `<button class="btn small plain" data-act="next" data-id="${x.id}">${x.status === 'Ready' ? 'Start' : 'Delivered'}</button>` : ''}</li>`).join('')}</ol>`) : ''}
      <section class="hand"><small>Cash to turn over</small><b>${peso(cash)}</b><p>GCash, Maya and utang are not counted here.</p></section>${doneList}</div>`;
    }
    return page(head(mine ? 'My deliveries' : 'Deliveries', `${plural(open.length, 'stop')} left, ${done.length} done today.`, seg('rider', R, ui.rider)),
    `<div class="two lead"><section><h2>Today’s stops</h2>${open.length ? `<ol class="road">${open.map((o, i) => { const c = cust(o.cust) || {}; return `<li><span class="n">${i + 1}</span><div class="stop"><div><b>${esc(custName(o))}</b><small>${esc(c.addr)}</small><small>${esc(c.phone)}</small></div><span class="price">${peso(o.total)}</span><small>${itemText(o.items)}</small>${o.status === 'On delivery' ? `<button class="btn" data-act="next" data-id="${o.id}">Delivered</button>` : mine && o.status !== 'Ready' ? `<small>${o.status === 'New' ? 'Not started yet' : 'Refilling now'}</small>` : `<button class="btn" data-act="next" data-id="${o.id}">${nextLabel(o)}</button>`}</div></li>`; }).join('')}</ol>` : empty('No stops left for ' + esc(ui.rider) + '.')}
    ${doneList}</section>
    <section class="bill turn"><div><b>Cash to turn over</b><p class="big">${peso(cash)}</p><p>GCash, Maya and utang are not counted here.</p>${cash > 0 && !mine ? `<button class="btn full" data-act="remit">Receive cash</button>` : ''}
    ${got.map(x => `<p style="margin-top:12px">${time(x.at)}: received ${peso(x.amount)}, <b>${x.amount === x.expected ? 'exact' : x.amount < x.expected ? 'short ' + peso(x.expected - x.amount) : 'over ' + peso(x.amount - x.expected)}</b></p>`).join('')}</div></section></div>`);
  },
  suki() {
    return page(head('Suki', plural(S.customers.length, 'regular customer') + '. Tap a name to receive payment or see orders.', `<button class="btn" data-act="addsuki">${icon('new')}Add suki</button>`), `<div class="tools"><input id="q" type="search" placeholder="Search name or address" aria-label="Search suki" value="${esc(ui.q)}">${seg('sfilter', ['All', 'With utang', 'Due for refill'], ui.sukiFilter)}</div><div id="list">${sukiList()}</div>`);
  },
  containers() {
    const K = ['slim', 'round'].filter(uses), out = k => S.customers.reduce((n, c) => n + c.loan[k], 0), late = held(), h = S.customers.filter(c => loaned(c)).sort((a, b) => loaned(b) - loaned(a));
    const box = k => { const own = S.settings[k], o = out(k); return `<section class="stock">${pic(k)}<div><h2>${KIND[k]}</h2><p><b>${Math.max(0, own - o)}</b> at the station</p><p><b>${o}</b> with suki</p><div class="track"><i style="width:${own ? Math.min(100, o / own * 100) : 0}%"></i></div><small>${own ? own + ' owned' : 'Owned count is 0. Change it in Settings.'}</small></div></section>`; };
    return page(head('Containers', K.length ? `${K.reduce((n, k) => n + out(k), 0)} containers are with suki.` : 'Slim and round are both turned off in Settings.'), `<div class="two">${K.map(box).join('')}</div>
    ${part('Kept too long', late.length, late.length ? `<ul>${late.map(c => `<li class="row wide"><p><b>${esc(c.name)}</b><small>${itemText({ ...c.loan, gallon: 0 })}, no order for ${daysAgo(lastOrder(c.id))} days</small></p><button class="btn small plain" data-act="remind" data-id="${c.id}">Remind</button><button class="btn small" data-act="returned" data-id="${c.id}">Returned</button></li>`).join('')}</ul>` : empty(`Nobody has gone ${LATE} days without an order.`))}
    ${part('Who has our containers', h.length + ' suki', `<table><thead><tr><th>Suki</th>${K.map(k => `<th>${KIND[k]}</th>`).join('')}<th>Last order</th></tr></thead><tbody>${h.map(c => `<tr><td><button class="link" data-act="suki" data-id="${c.id}">${esc(c.name)}</button></td>${K.map(k => `<td>${c.loan[k]}</td>`).join('')}<td>${lastOrder(c.id) ? date(lastOrder(c.id)) : 'None'}</td></tr>`).join('')}</tbody></table>`)}`);
  },
  water() {
    return page(head('Water quality', 'Tests and maintenance, ready for the next inspection.', `<button class="btn" data-act="addtest">${icon('new')}Add record</button>`), `<div class="checks">${Object.keys(TESTS).map(testState).map(t => `<section><h2>${esc(t.kind)}</h2><p class="big ${t.left < 0 ? 'bad' : ''}">${!t.last ? 'No record' : t.left < 0 ? plural(-t.left, 'day') + ' late' : t.left === 0 ? 'Due today' : plural(t.left, 'day') + ' left'}</p><div class="track"><i class="${t.left < 0 ? 'late' : ''}" style="width:${t.left < 0 ? 100 : t.left / TESTS[t.kind] * 100}%"></i></div><p class="hint">${t.last ? 'Last done ' + date(t.last) : 'Add the first record'}</p></section>`).join('')}</div>
    ${part('Records', '', `<table class="log"><thead><tr><th>Date</th><th>Record</th><th>Result</th></tr></thead><tbody>${[...S.tests].sort((a, b) => b.at - a.at).map(t => `<tr><td>${date(t.at)}</td><td>${esc(t.kind)}</td><td>${esc(t.note)}</td></tr>`).join('')}</tbody></table><p class="hint">Bacteriological test every month, physical-chemical test every six months. The filter schedule is a sample. Follow your local health office.</p>`)}`);
  },
  reports() {
    const n = ui.range, days = Array.from({ length: n }, (_, i) => dayStart(Date.now()) - (n - 1 - i) * DAY), by = {};
    const pays = S.payments.filter(p => dayStart(p.at) >= days[0]);
    pays.forEach(p => by[dayKey(p.at)] = (by[dayKey(p.at)] || 0) + p.amount);
    const vals = days.map(d => by[dayKey(d)] || 0), sum = vals.reduce((a, b) => a + b, 0), max = Math.max(...vals, 1), best = vals.indexOf(Math.max(...vals));
    const ords = S.orders.filter(o => o.status === 'Completed' && dayStart(o.done) >= days[0]), top = S.customers.map(c => [c.name, ords.filter(o => o.cust === c.id).reduce((a, o) => a + o.total, 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const mix = (l, all) => l.map(([k, v]) => `<div class="mix"><p><span>${esc(k)}</span><b>${peso(v)}</b></p><div class="track"><i style="width:${all ? v / all * 100 : 0}%"></i></div></div>`).join('');
    return page(head('Reports', 'Money counts on the day it was received.', seg('range', ['7 days', '30 days'], n + ' days')),
    `<p class="sum"><b>${peso(sum)}</b><span>collected in ${n} days. Best day was ${date(days[best])} with ${peso(vals[best])}.</span></p><div class="bars quiet" onmouseenter="this.classList.remove('quiet')" onmouseleave="this.classList.add('quiet')" onfocusin="this.classList.remove('quiet')">${vals.map((v, i) => `<div tabindex="0" role="img" class="${i === best ? 'best' : ''}" style="--h:${v / max * 100}%" data-tip="${date(days[i])}: ${peso(v)}" aria-label="${date(days[i])}, ${peso(v)}"><i style="height:${v / max * 100}%"></i><small>${n === 7 || i % 7 === 1 ? date(days[i]) : ''}</small></div>`).join('')}</div>
    <div class="two">${part('Payment method', '', mix(METHODS.map(k => [k, pays.filter(p => p.method === k).reduce((a, p) => a + p.amount, 0)]), sum))}${part('Top suki', '', top.length ? mix(top, top[0][1]) : empty('No suki orders in these days.'))}</div>
    <p class="hint">${days.reduce((a, d) => a + filled('slim', dayKey(d)) + filled('round', dayKey(d)), 0)} containers filled, with ${plural(ords.filter(o => o.type === 'delivery').length, 'delivery')} and ${ords.filter(o => o.type === 'walkin').length} walk-in orders. Manual records are included.</p><p><button class="btn plain" style="margin-top:14px" data-act="csv">Copy for Excel</button></p>`);
  },
  setup() {
    const s = S.settings, f = (id, l, v, t = 'number') => `<div><label for="${id}">${l}</label><input id="${id}" type="${t}" ${t === 'number' ? 'min="0" inputmode="numeric" placeholder="0"' : 'maxlength="80"'} value="${esc(v)}"></div>`;
    const dots = n => `<div class="dots" role="group" aria-label="Color ${n}">${CONFIG.circles.map(c => `<button data-act="color${n}" data-v="${c}" style="--c:${c}" aria-label="Color ${n}, ${c}" aria-pressed="${s['c' + n] === c}"></button>`).join('')}<label class="any" title="Any color"><input type="color" id="any${n}" value="${s['c' + n]}" aria-label="Any color ${n}"></label></div>`;
    return page(head('Settings', 'Change it here and the whole system follows.'), `
    ${part('Colors', '', `<div class="looks">${[...Object.entries(CONFIG.looks), ['Custom', [s.c1, s.c2]]].map(([k, c]) => `<button data-act="look" data-v="${k}" aria-pressed="${s.look === k}"><span><i style="--c:${c[0]}"></i><i style="--c:${c[1]}"></i></span>${k === 'Custom' ? 'Custom' : k + ' and white'}</button>`).join('')}</div>${s.look === 'Custom' ? `<h3>First color</h3>${dots(1)}<h3>Second color</h3>${dots(2)}<p class="hint">Text turns dark or light by itself so it stays readable.</p>` : ''}`)}
    ${part('Splash and hero picture', '', `<div class="upload">${hero()}<div><p>Shown on the opening screen and at the top of the homepage. PNG, JPG or WebP.</p><div class="inline"><label class="btn" for="photo">Upload picture</label><input class="hide" type="file" id="photo" accept="image/png,image/jpeg,image/webp">${photo ? '<button class="btn plain" data-act="nophoto">Use the original</button>' : ''}<button class="btn plain" data-act="splash">Preview splash</button></div></div></div>`)}
    ${part('Containers you refill', '', `<div class="uses">${['slim', 'round', 'gallon'].map(k => `<button data-act="use" data-v="${k}" role="switch" aria-checked="${!!s.uses[k]}">${pic(k)}<b>${KIND[k]}</b><span class="switch-dot"></span></button>`).join('')}</div><p class="hint">Turn off what you don’t have. It disappears from the homepage, new orders and records.</p>`)}
    ${part('Station and prices', '', `<form id="setform" novalidate><div class="fields">${f('s-name', 'Station name', s.name, 'text')}${f('s-heading', 'Homepage heading', s.heading, 'text')}${f('s-walkin', '5-gallon refill, walk-in (₱)', s.walkin)}${f('s-delivery', '5-gallon refill, delivered (₱)', s.delivery)}${f('s-gallon', '1-gallon bottle (₱)', s.gallon)}${f('s-target', 'Daily target (containers)', s.target)}${f('s-slim', 'Slim containers owned', s.slim)}${f('s-round', 'Round containers owned', s.round)}${f('s-riders', 'Riders, separated by commas', s.riders.join(', '), 'text')}</div><p class="hint">0 is fine in any number box. An empty box is saved as 0.</p><button class="btn full-s">Save settings</button></form>`)}
    ${part('Passwords', '', `<form id="passform"><div class="fields three">${['Owner', 'Staff', 'Rider'].map(x => `<div><label for="pw-${x}">${x} password</label><input id="pw-${x}" type="password" autocomplete="new-password" maxlength="40" placeholder="Leave empty to keep"></div>`).join('')}</div><p class="hint">These guard the demo on this device only. Don’t use a password you use elsewhere.</p><button class="btn full-s">Save passwords</button><p id="perr" role="alert"></p></form>`)}
    ${part('Your data', '', `<p class="gap">Clear the sample customers and orders to start with your own. Your settings stay.</p><div class="inline"><button class="btn plain" data-act="askclear">Clear sample data</button><button class="btn plain" data-act="reset">Bring back sample data</button></div>`)}`);
  }
};
const id = c => c.id;
const payWord = o => { const m = [...new Set(S.payments.filter(p => p.order === o.id).map(p => p.method))]; return m.length ? m.join(', ') + (paidOn(o) < o.total ? ', part paid' : '') : 'Utang'; };
function picks() {
  const q = ui.who.trim().toLowerCase(), d = due(), l = S.customers.filter(c => !q || (c.name + ' ' + c.addr).toLowerCase().includes(q)).sort((a, b) => d.includes(b) - d.includes(a)).slice(0, 6);
  return l.length ? l.map(c => `<button data-act="pick" data-id="${c.id}"><b>${esc(c.name)}</b><small>${d.includes(c) ? 'Due today' : 'Usual: ' + itemText(usual(c))}</small></button>`).join('') : empty('No suki found. Tap Add suki.');
}
const blank = () => ({ type: 'walkin', cust: null, items: { slim: 0, round: 0, gallon: 0 }, rider: S.settings.riders[0] });
const total = d => (d.items.slim + d.items.round) * (d.type === 'delivery' ? S.settings.delivery : S.settings.walkin) + d.items.gallon * S.settings.gallon;
function orderList() {
  const q = ui.q.trim().toLowerCase().replace('#', '');
  const l = S.orders.filter(o => (!q || custName(o).toLowerCase().includes(q) || String(o.no).includes(q)) && (ui.filter === 'All' || (ui.filter === 'Active' ? active().includes(o) : ui.filter === 'Completed' ? o.status === 'Completed' : o.status === 'Completed' && paidOn(o) < o.total))).sort((a, b) => b.at - a.at);
  return l.length ? `<ul>${l.slice(0, 40).map(orderRow).join('')}</ul>${l.length > 40 ? `<p class="hint">Showing the latest 40 of ${l.length}. Search to find older ones.</p>` : ''}` : empty('No orders match.');
}
function sukiList() {
  const q = ui.q.trim().toLowerCase(), d = due();
  const l = S.customers.filter(c => (c.name + ' ' + c.addr).toLowerCase().includes(q) && (ui.sukiFilter === 'All' || (ui.sukiFilter === 'With utang' ? utang(c.id) > 0 : d.includes(c))));
  return l.length ? `<ul>${l.map(c => { const u = utang(c.id); return `<li class="row wide"><button class="open" data-act="suki" data-id="${c.id}"><b>${esc(c.name)}</b><small>${esc(c.addr)}</small><small>${plural(loaned(c), 'container')} borrowed</small></button><span class="pay">${u > 0 ? `<span class="price bad">${peso(u)}</span><small>utang</small>` : '<small>Paid up</small>'}</span>${d.includes(c) ? `<button class="btn small plain" data-act="remind" data-id="${c.id}">Remind</button>` : ''}<button class="btn small" data-act="reorder" data-id="${c.id}">Order</button></li>`; }).join('')}</ul>` : empty(S.customers.length ? 'No suki match.' : 'No suki yet. Tap Add suki.');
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
  Object.entries({ c1, on1, link, onlink: '#ffffff', ink, tint, base, soft: mix(ink, '#ffffff', .72), rule: mix(ink, '#ffffff', .16) }).forEach(([k, v]) => r.setProperty('--' + k, v));
  $('meta[name=theme-color]').content = c1;
}
const promo = () => CONFIG.offer ? `<span class="promo"><b>${peso(CONFIG.offer.now)}</b> <s>${peso(CONFIG.offer.was)}</s></span>` : '';
function render() {
  paint(); document.body.className = S.role ? 'is-' + S.role.toLowerCase() : 'is-out';
  if (!S.role) return $('#app').innerHTML = `<main class="login">${hero()}<div class="mid"><h1>${esc(S.settings.name)}</h1>
    ${ui.as ? `<form id="login"><label for="pw">${ui.as} password</label><input id="pw" type="password" autocomplete="current-password" maxlength="40">${S.pass[ui.as] || !CONFIG.demo ? '' : `<p>Demo password: <button type="button" class="link" data-act="fillpw">${esc(CONFIG.passwords[ui.as])}</button></p>`}<p id="err" role="alert"></p><button class="btn on">Open</button><div class="under"><button type="button" class="link" data-act="unas">Back</button><button type="button" class="link" data-act="forgot">Forgot password?</button></div></form>`
      : `<div class="roles">${['Owner', 'Staff', 'Rider'].map(r => `<button class="btn on" data-act="as" data-v="${r}">${r}</button>`).join('')}</div>`}</div>
    <p class="note">${CONFIG.demo ? 'Demo with sample data.' : ''}</p></main>`;
  const ok = ALLOW[S.role]; if (!ok.includes(ui.page)) ui.page = ok[0];
  const cur = k => ui.page === k ? 'aria-current="page"' : '', rider = S.role === 'Rider', main = ['home', 'orders', 'record', 'deliveries', 'suki'], tabs = [['home', 'Home'], ['orders', 'Orders'], ['new', 'New'], ['record', 'Record']];
  $('#app').innerHTML = `<header class="top"><div class="wrap"><b class="name">${esc(S.settings.name)}</b>${rider ? '' : `<nav aria-label="Screens">${NAV.filter(n => main.includes(n[0])).map(([k, l]) => `<button data-act="go" data-v="${k}" ${cur(k)}>${l}</button>`).join('')}<button data-act="more" ${main.concat('new').includes(ui.page) ? '' : 'aria-current="page"'}>More</button></nav>`}<button class="out" data-act="logout" aria-label="${S.role}, log out">${S.role}${icon('out')}</button></div></header>
  <main id="page">${PAGES[ui.page]()}</main>
  ${CONFIG.demo ? `<footer><div class="wrap"><div><h2>Get this for your water station</h2><p>You are using a demo with sample data. ${CONFIG.offer ? 'Promo price:' : ''}</p>${promo()}</div><a class="btn on" href="${esc(CONFIG.website)}" target="_blank" rel="noopener">Talk to ${esc(CONFIG.madeBy)}</a></div></footer>` : ''}
  ${rider ? '' : `<nav class="tabs" aria-label="Main screens">${tabs.map(([k, l]) => `<button data-act="go" data-v="${k}" class="${k === 'new' ? 'plus' : ''}" ${cur(k)}>${icon(k)}<span>${l}</span></button>`).join('')}<button data-act="more" ${tabs.some(t => t[0] === ui.page) ? '' : 'aria-current="page"'}>${icon('more')}<span>More</span></button></nav>`}`;
}
let splashTimer;
function splash() {
  clearTimeout(splashTimer); const el = $('#splash');
  el.innerHTML = `${hero()}<div class="mid"><p class="title">${esc(S.settings.name)}</p></div>`; el.className = 'show';
  splashTimer = setTimeout(() => el.className = '', 1700);
}
const blankLog = () => ({ date: dayKey(Date.now()), method: 'Cash', q: {}, amt: {} });
const priceOf = k => k === 'gallon' ? S.settings.gallon : S.settings.walkin;
const logAmt = k => ui.log.amt[k] ?? (Number(ui.log.q[k]) ? Number(ui.log.q[k]) * priceOf(k) : '');
const logSum = () => { const K = KINDS(); return `${plural(K.reduce((n, k) => n + (Number(ui.log.q[k]) || 0), 0), 'container')}, <b>${peso(K.reduce((n, k) => n + (Number(logAmt(k)) || 0), 0))}</b>`; };
const whole = v => Math.min(999999, Math.max(0, Math.round(Number(v) || 0)));
const setPay = l => { S.payments = S.payments.filter(p => p.log !== l.id); if (l.amount) S.payments.push({ id: 'p' + l.id, log: l.id, order: null, cust: null, amount: l.amount, method: l.method, at: l.at, rider: null }); };
async function hash(role, text) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('water:' + role + ':' + text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function takePhoto(file) {
  if (!file) return; if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('Choose a PNG, JPG or WebP picture');
  const url = URL.createObjectURL(file), im = new Image();
  im.onerror = () => { URL.revokeObjectURL(url); toast('That picture could not be opened'); };
  im.onload = () => {
    const small = document.createElement('canvas'); small.width = small.height = 40; const sx = small.getContext('2d'); sx.drawImage(im, 0, 0, 40, 40);
    const px = sx.getImageData(0, 0, 40, 40).data; let clear = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 40) clear++;
    const cut = clear > 60, draw = max => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL(cut ? 'image/webp' : 'image/jpeg', .84); };
    URL.revokeObjectURL(url);
    for (const max of [1500, 1000, 700]) { const next = { src: draw(max), cut }; if (next.src.length > 2.4e6) continue; try { localStorage.setItem(PHOTO, JSON.stringify(next)); photo = next; render(); return toast('Picture updated'); } catch (e) { /* try a smaller one */ } }
    toast('That picture is too large to save. Try a smaller one.');
  };
  im.src = url;
}
function go(p) { ui.page = p; ui.q = ''; closeModal(); render(); scrollTo(0, 0); if (location.hash.slice(1) !== p) history.replaceState(null, '', '#' + p); }
let opener;
function modal(html) { $('#toast').className = ''; opener = document.activeElement; $('#modal').innerHTML = `<div class="shade" data-act="shade"><div class="sheet" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="Close">×</button>${html}<p id="merr" role="alert"></p></div></div>`; $('#modal .x').focus(); }
function closeModal() { if ($('#modal').innerHTML) { $('#modal').innerHTML = ''; if (opener && opener.isConnected) opener.focus(); } }
const fail = m => { ($('#merr') || $('#err')).textContent = m; };

function completeSheet() {
  const p = ui.pay, o = S.orders.find(x => x.id === p.id);
  modal(`<h2>Complete order #${o.no}</h2><p>${esc(custName(o))}, ${itemText(o.items)}</p><p class="big">${peso(o.total)}</p>
  ${o.cust && qty(o) ? `<h3>Empty containers returned</h3>${o.items.slim || p.back.slim ? stepper('bslim', 'slim', 'Slim', p.back.slim) : ''}${o.items.round || p.back.round ? stepper('bround', 'round', 'Round', p.back.round) : ''}` : ''}
  <h3>Payment</h3>${seg('method', o.cust ? [...METHODS, 'Utang'] : METHODS, p.method)}<button class="btn full" data-act="finish">Complete order</button>`);
}
function sukiSheet(c) {
  const f = (id, l, v, t = 'number', x = '') => `<div><label for="${id}">${l}</label><input id="${id}" type="${t}" ${t === 'number' ? 'min="0" inputmode="numeric"' : 'maxlength="90"'} value="${esc(v)}" ${x}></div>`, K = ['slim', 'round'].filter(uses);
  modal(`<h2>${c ? 'Edit suki' : 'Add suki'}</h2><form id="sukiform" data-id="${c ? c.id : ''}">${f('n-name', 'Name', c ? c.name : '', 'text', 'required')}${f('n-phone', 'Mobile number', c ? c.phone : '', 'tel')}${f('n-addr', 'Address', c ? c.addr : '', 'text')}<div class="fields">${K.map(k => f('u-' + k, 'Usual ' + k, c ? c.usual[k] : k === K[0] ? 1 : 0)).join('')}${K.map(k => f('b-' + k, KIND[k] + ' borrowed', c ? c.loan[k] : 0)).join('')}${f('n-every', 'Orders every (days)', c ? c.every : 5)}${f('n-debt', 'Old utang (₱)', c ? c.debt || 0 : 0)}</div><button class="btn full">Save suki</button>${c ? `<button type="button" class="btn plain full" data-act="delsuki" data-id="${c.id}">Remove suki</button>` : ''}</form>`);
}
const message = c => { const l = daysAgo(lastOrder(c.id)); return held().includes(c)
  ? `Hi po! Si ${S.settings.name} po ito. May ${plural(loaned(c), 'container')} pa po kami sa inyo. Pa-refill na po ba tayo, o pwede naming balikan ang containers? Salamat po!`
  : `Hi po! Si ${S.settings.name} po ito. ${l} days na po mula sa huling order ninyo (${itemText(usual(c))}). Magpapa-deliver po ba kayo ulit today? Salamat po!`; };

/* ---------- actions ---------- */
const ACT = {
  as(v) { ui.as = v; render(); $('#pw').focus(); }, unas() { ui.as = null; render(); }, fillpw() { $('#pw').value = CONFIG.passwords[ui.as]; },
  forgot() { modal(`<h2>Forgot password?</h2><p class="gap">Starting over brings back the demo passwords and sample data. Records and settings on this device are removed.</p><button class="btn full" data-act="startover">Start over</button>`); },
  startover() { S = seed(); before = null; ui.as = null; save(); closeModal(); render(); toast('Demo passwords are back'); },
  logout() { S.role = null; before = null; ui.as = null; ui.draft = null; ui.log = null; $('#toast').className = ''; closeModal(); save(); render(); scrollTo(0, 0); },
  go(v) { if (v === 'new') { ui.draft = blank(); ui.who = ''; } if (v === 'record') ui.log = blankLog(); go(v); },
  gorider(v) { ui.rider = v; go('deliveries'); }, showutang() { ui.sukiFilter = 'With utang'; go('suki'); }, showdue() { ui.sukiFilter = 'Due for refill'; go('suki'); },
  look(v) { change(v + ' look on', () => { S.settings.look = v; const c = CONFIG.looks[v]; if (c) [S.settings.c1, S.settings.c2] = c; }); },
  color1(v) { change('First color changed', () => { S.settings.c1 = v; }); }, color2(v) { change('Second color changed', () => { S.settings.c2 = v; }); },
  use(v) { const on = !uses(v); if (!on && KINDS().length === 1) return toast('Keep at least one container on'); change(`${KIND[v]} turned ${on ? 'on' : 'off'}`, () => { S.settings.uses[v] = on; }); },
  splash, nophoto() { photo = null; try { localStorage.removeItem(PHOTO); } catch (e) { /* nothing saved */ } render(); toast('Original picture is back'); },
  lmethod(v) { ui.log.method = v; render(); }, lmore(v, id, k) { ui.log.q[k] = whole(ui.log.q[k]) + 1; render(); }, lless(v, id, k) { ui.log.q[k] = Math.max(0, whole(ui.log.q[k]) - 1); render(); },
  editlog(v, id) { const l = S.logs.find(x => x.id === id); modal(`<h2>${KIND[l.kind]}, ${date(l.at)}</h2><form id="logedit" data-id="${id}"><label for="e-q">Pieces</label><input id="e-q" type="number" min="0" inputmode="numeric" value="${l.qty}"><label for="e-a">Amount (₱)</label><input id="e-a" type="number" min="0" inputmode="numeric" value="${l.amount}"><label for="e-m">Paid by</label><select id="e-m">${METHODS.map(m => `<option ${m === l.method ? 'selected' : ''}>${m}</option>`).join('')}</select><button class="btn full">Save</button><button type="button" class="btn plain full" data-act="dellog" data-id="${id}">Delete record</button></form>`); },
  dellog(v, id) { change('Record deleted', () => { S.logs = S.logs.filter(l => l.id !== id); S.payments = S.payments.filter(p => p.log !== id); }); },
  askclear() { modal(`<h2>Clear sample data?</h2><p class="gap">This removes every customer, order, payment, test and record on this device, including ones you added.</p><button class="btn full" data-act="clear">Clear it</button>`); },
  clear() { change('Ready for your own records', () => { S.customers = []; S.orders = []; S.payments = []; S.remits = []; S.tests = []; S.logs = []; }); },
  complete(v, id) { const o = S.orders.find(x => x.id === id); ui.pay = { id, back: { slim: o.items.slim, round: o.items.round }, method: 'Cash' }; completeSheet(); },
  pick(v, id) { ui.draft.cust = id; ui.who = ''; render(); }, unpick() { ui.draft.cust = null; render(); $('#who').focus(); },
  more() { modal(`<h2>More</h2><div class="morelist">${NAV.filter(n => ALLOW[S.role].includes(n[0]) && !['home', 'orders', 'record'].includes(n[0])).map(n => `<button data-act="go" data-v="${n[0]}">${icon(n[0])}${n[1]}</button>`).join('')}</div>`); },
  close: closeModal, undo() { if (before) { S = JSON.parse(before); before = null; save(); render(); toast('Undone'); } },
  filter(v) { ui.filter = v; render(); }, sfilter(v) { ui.sukiFilter = v; render(); }, rider(v) { ui.rider = v; render(); }, range(v) { ui.range = parseInt(v); render(); },
  type(v) { ui.draft.type = v === 'Delivery' ? 'delivery' : 'walkin'; render(); }, drider(v) { ui.draft.rider = v; render(); },
  usual() { ui.draft.items = { ...usual(cust(ui.draft.cust)), gallon: ui.draft.items.gallon }; render(); },
  inc(v, id, k) { bump(k, 1); }, dec(v, id, k) { bump(k, -1); },
  reorder(v, id) { ui.draft = { ...blank(), type: 'delivery', cust: id, items: usual(cust(id)) }; go('new'); },
  saveorder() {
    const d = ui.draft;
    if (!qty(d) && !d.items.gallon) return fail('Add at least one container.');
    if (d.type === 'delivery' && !d.cust) return fail('Choose a suki for the delivery.');
    change('Order saved', () => { const no = ++S.seq; S.orders.push({ id: 'o' + no, no, cust: d.cust, type: d.type, items: { ...d.items }, total: total(d), at: Date.now(), done: null, status: 'New', rider: d.type === 'delivery' ? d.rider : null, back: null }); ui.draft = null; ui.page = 'orders'; ui.filter = 'Active'; ui.q = ''; });
    history.replaceState(null, '', '#orders'); scrollTo(0, 0);
  },
  next(v, id) {
    const o = S.orders.find(x => x.id === id), st = STEPS[o.type], n = st[st.indexOf(o.status) + 1];
    if (n === 'Completed') return ACT.complete(v, id);
    change(`#${o.no} is now ${n.toLowerCase()}`, () => { o.status = n; });
  },
  method(v) { ui.pay.method = v; completeSheet(); },
  finish() {
    const p = ui.pay, o = S.orders.find(x => x.id === p.id);
    change(`#${o.no} completed, ${p.method === 'Utang' ? 'added to utang' : 'paid by ' + p.method}`, () => {
      o.status = 'Completed'; o.done = Date.now();
      const c = cust(o.cust);
      if (c) { o.back = { ...p.back }; for (const k of ['slim', 'round']) c.loan[k] = Math.max(0, c.loan[k] + o.items[k] - p.back[k]); }
      if (p.method !== 'Utang') S.payments.push({ id: 'p' + Date.now(), order: o.id, cust: o.cust, amount: o.total, method: p.method, at: Date.now(), rider: o.rider });
    });
  },
  order(v, id) {
    const o = S.orders.find(x => x.id === id), st = STEPS[o.type], at = st.indexOf(o.status), pay = S.payments.filter(p => p.order === id);
    modal(`<h2>Order #${o.no}</h2><p>${esc(custName(o))}, ${o.type === 'delivery' ? 'delivery' : 'walk-in'}, ${date(o.at)} ${time(o.at)}</p>${o.status === 'Cancelled' ? '<p><b>Cancelled</b></p>' : `<ol class="path">${st.map((s, i) => `<li class="${i <= at ? 'on' : ''}">${s}</li>`).join('')}</ol>`}
    <p>${itemText(o.items)}</p><p class="big">${peso(o.total)}</p><p>${o.status === 'Cancelled' ? 'No payment needed' : pay.length ? 'Paid ' + peso(paidOn(o)) + ' by ' + [...new Set(pay.map(p => p.method))].join(', ') : o.status === 'Completed' ? '<b class="bad">Unpaid, on utang</b>' : 'Not paid yet'}</p>
    ${nextLabel(o) ? `<button class="btn full" data-act="next" data-id="${id}">${nextLabel(o)}</button>${/^Complete$/.test(nextLabel(o)) ? '' : `<button class="btn plain full" data-act="complete" data-id="${id}">Complete now</button>`}<button class="btn plain full" data-act="cancel" data-id="${id}">Cancel order</button>` : ''}`);
  },
  cancel(v, id) { const o = S.orders.find(x => x.id === id); change(`#${o.no} cancelled`, () => { o.status = 'Cancelled'; }); },
  suki(v, id) {
    const c = cust(id), u = utang(id), l = S.orders.filter(o => o.cust === id).sort((a, b) => b.at - a.at).slice(0, 5);
    modal(`<h2>${esc(c.name)}</h2><p>${esc(c.addr)}<br>${esc(c.phone)}</p><dl class="facts"><div><dt>Utang</dt><dd class="${u > 0 ? 'bad' : ''}">${peso(Math.max(0, u))}</dd></div><div><dt>Slim borrowed</dt><dd>${c.loan.slim}</dd></div><div><dt>Round borrowed</dt><dd>${c.loan.round}</dd></div></dl>
    ${u > 0 ? `<label for="payamt">Receive payment</label><div class="inline"><input id="payamt" type="number" min="1" max="${u}" value="${u}" inputmode="numeric"><select id="paym" aria-label="Payment method">${METHODS.map(m => `<option>${m}</option>`).join('')}</select><button class="btn" data-act="payutang" data-id="${id}">Receive</button></div>` : ''}
    <h3>Recent orders</h3>${l.length ? `<table><tbody>${l.map(o => `<tr><td>${date(o.at)}</td><td>${itemText(o.items)}</td><td>${peso(o.total)}</td></tr>`).join('')}</tbody></table>` : empty('No orders yet.')}<div class="inline"><button class="btn" data-act="reorder" data-id="${id}">New order</button><button class="btn plain" data-act="editsuki" data-id="${id}">Edit</button>${lastOrder(id) ? `<button class="btn plain" data-act="remind" data-id="${id}">Send reminder</button>` : ''}</div>`);
  },
  payutang(v, id) {
    const u = utang(id), n = Number($('#payamt').value), m = $('#paym').value;
    if (!(n > 0) || n > u) return fail(`Enter an amount from ₱1 to ${peso(u)}.`);
    change(`${peso(n)} received by ${m}`, () => {
      let left = n;
      S.orders.filter(o => o.cust === id && o.status === 'Completed').sort((a, b) => a.at - b.at).forEach((o, i) => { const need = o.total - paidOn(o), x = Math.min(left, need); if (x > 0) { S.payments.push({ id: 'p' + Date.now() + i, order: o.id, cust: id, amount: x, method: m, at: Date.now(), rider: null }); left -= x; } });
      if (left > 0) S.payments.push({ id: 'p' + Date.now() + 'd', order: null, cust: id, amount: left, method: m, at: Date.now(), rider: null });
    });
  },
  remind(v, id) { const c = cust(id); modal(`<h2>Message for ${esc(c.name)}</h2><p>Copy, then paste in Messenger or text to ${esc(c.phone)}.</p><textarea id="msg" rows="6" aria-label="Message">${esc(message(c))}</textarea><button class="btn full" data-act="copymsg">Copy message</button>`); },
  copymsg() { copy($('#msg').value, 'Message copied', $('#msg')); },
  returned(v, id) { const c = cust(id); change(`${plural(loaned(c), 'container')} returned`, () => { c.loan = { slim: 0, round: 0 }; }); },
  addsuki() { sukiSheet(); }, editsuki(v, id) { sukiSheet(cust(id)); },
  delsuki(v, id) { if (active().some(o => o.cust === id)) return fail('Finish or cancel their open order first.'); change('Suki removed', () => { S.customers = S.customers.filter(c => c.id !== id); }); },
  addtest() { modal(`<h2>Add record</h2><form id="testform"><label for="t-kind">Record</label><select id="t-kind">${Object.keys(TESTS).map(k => `<option>${k}</option>`).join('')}</select><label for="t-date">Date done</label><input id="t-date" type="date" max="${dayKey(Date.now())}" value="${dayKey(Date.now())}" required><label for="t-note">Result or note</label><input id="t-note" maxlength="60" placeholder="Passed, 8 ppm, new carbon filter" required><button class="btn full">Save record</button></form>`); },
  remit() { const n = riderCash(ui.rider); modal(`<h2>Receive cash from ${esc(ui.rider)}</h2><p>Expected: <b>${peso(n)}</b></p><label for="r-amt">Amount received</label><input id="r-amt" type="number" min="0" inputmode="numeric" value="${n}"><button class="btn full" data-act="saveremit">Save</button>`); },
  saveremit() { const raw = $('#r-amt').value, a = Number(raw), e = riderCash(ui.rider); if (raw === '' || !(a >= 0)) return fail('Enter the amount received.'); change(a === e ? 'Exact cash received' : a < e ? 'Saved, short by ' + peso(e - a) : 'Saved, over by ' + peso(a - e), () => S.remits.push({ rider: ui.rider, at: Date.now(), expected: e, amount: a })); },
  csv() { const n = ui.range, from = dayStart(Date.now()) - (n - 1) * DAY; copy(['Date\tOrder\tCustomer\tMethod\tAmount', ...S.payments.filter(p => p.at >= from).sort((a, b) => a.at - b.at).map(p => { const o = S.orders.find(x => x.id === p.order); return [dayKey(p.at), o ? o.no : p.log ? 'Manual' : 'Old utang', o ? custName(o) : p.cust ? (cust(p.cust) || {}).name || '' : 'Walk-in', p.method, p.amount].join('\t'); })].join('\n'), 'Copied. Paste it in Excel or Google Sheets.'); },
  reset() { change('Sample data is back', () => { const { role, settings, pass } = S; S = Object.assign(seed(), { role, settings, pass, mine: true }); }); }
};
function bump(k, by) {
  const q = `[data-act="${by > 0 ? 'inc' : 'dec'}"][data-k="${k}"]`;
  if (k[0] === 'b') { const f = k.slice(1), c = cust(S.orders.find(o => o.id === ui.pay.id).cust), o = S.orders.find(x => x.id === ui.pay.id); ui.pay.back[f] = Math.min(c.loan[f] + o.items[f], Math.max(0, ui.pay.back[f] + by)); completeSheet(); }
  else { ui.draft.items[k] = Math.min(99, Math.max(0, ui.draft.items[k] + by)); render(); }
  const b = $(q); if (b) b.focus({ preventScroll: true });
}
function copy(text, ok, field) {
  const no = () => { if (field) { field.focus(); field.select(); toast('Press and hold the message to copy it'); } else toast('Copying is blocked in this browser'); };
  try { navigator.clipboard.writeText(text).then(() => { if (field) closeModal(); toast(ok); }, no); } catch (e) { no(); }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'shade') { if (e.target === b) closeModal(); return; }
  const { act, v, id, k } = b.dataset;
  ACT[act](v, id, k);
  if (document.activeElement === document.body) { const same = [...document.querySelectorAll('[data-act]')].find(x => x.dataset.act === act && x.dataset.v === v && x.dataset.id === id && x.dataset.k === k); if (same) same.focus({ preventScroll: true }); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'photo') takePhoto(e.target.files[0]);
  if (e.target.id === 'any1') ACT.color1(e.target.value); if (e.target.id === 'any2') ACT.color2(e.target.value);
  if (e.target.id === 'l-date') ui.log.date = e.target.value;
});
document.addEventListener('input', e => {
  const m = /^l([qa])-(\w+)$/.exec(e.target.id);
  if (m) { ui.log[m[1] === 'q' ? 'q' : 'amt'][m[2]] = e.target.value === '' && m[1] === 'a' ? undefined : e.target.value; if (m[1] === 'q') $('#la-' + m[2]).value = logAmt(m[2]); $('#lsum').innerHTML = logSum(); }
  if (e.target.id === 'who') { ui.who = e.target.value; $('#picks').innerHTML = picks(); } if (e.target.id === 'q') { ui.q = e.target.value; $('#list').innerHTML = ui.page === 'suki' ? sukiList() : orderList(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('submit', e => {
  e.preventDefault(); const val = id => $('#' + id).value.trim();
  const f = e.target.id, num = x => whole(val(x));
  if (f === 'login') { const role = ui.as, text = $('#pw') ? $('#pw').value : ''; if (!role) return; (S.pass[role] ? hash(role, text).then(h => h === S.pass[role]) : Promise.resolve(text === CONFIG.passwords[role])).then(ok => { if (!ok) { fail('That password is not right. Try again.'); return $('#pw').select(); } S.role = role; save(); ui.sukiFilter = 'All'; go(ALLOW[role][0]); }); }
  if (f === 'passform') { const l = ['Owner', 'Staff', 'Rider'].map(r => [r, $('#pw-' + r).value]).filter(x => x[1]); $('#perr').textContent = !l.length ? 'Type a new password first.' : l.some(x => x[1].length < 4) ? 'Use at least 4 characters.' : ''; if (!$('#perr').textContent) Promise.all(l.map(async ([r, p]) => [r, await hash(r, p)])).then(x => change('Password saved', () => { x.forEach(([r, h]) => { S.pass[r] = h; }); })); }
  if (f === 'logform') {
    const d = ui.log, l = KINDS().map(k => ({ kind: k, qty: whole(d.q[k]), amount: whole(logAmt(k)) })).filter(x => x.qty || x.amount), today = dayKey(Date.now());
    if (!l.length) return fail('Type how many pieces you filled.'); if (!d.date || d.date > today) return fail('Choose today or an earlier date.');
    change('Record saved', () => { l.forEach(x => { const at = d.date === today ? Date.now() : Date.parse(d.date + 'T12:00:00+08:00'), g = { id: 'l' + (++S.seq), at, method: d.method, ...x }; S.logs.push(g); setPay(g); }); ui.log = blankLog(); });
  }
  if (f === 'logedit') { const i = e.target.dataset.id, q = num('e-q'), am = num('e-a'), m = val('e-m'); change('Record changed', () => { const l = S.logs.find(x => x.id === i); Object.assign(l, { qty: q, amount: am, method: m }); setPay(l); }); }
  if (f === 'sukiform') {
    if (!val('n-name')) return fail('Enter a name.');
    const old = cust(e.target.dataset.id), g = (p, k) => $('#' + p + k) ? num(p + k) : old ? old[p === 'u-' ? 'usual' : 'loan'][k] : 0, data = { name: val('n-name'), phone: val('n-phone') || 'No number', addr: val('n-addr') || 'No address', usual: { slim: g('u-', 'slim'), round: g('u-', 'round') }, loan: { slim: g('b-', 'slim'), round: g('b-', 'round') }, every: Math.max(1, num('n-every') || 5), debt: num('n-debt') };
    change(old ? 'Suki saved' : 'Suki added', () => { if (old) Object.assign(old, data); else { const id = 'c' + Date.now(); S.customers.push({ id, ...data }); if (ui.page === 'new' && ui.draft) ui.draft.cust = id; } });
  }
  if (e.target.id === 'testform') change('Record saved', () => S.tests.push({ id: 't' + Date.now(), kind: val('t-kind'), at: Date.parse(val('t-date') + 'T09:00:00+08:00'), note: val('t-note') }));
  if (f === 'setform') {
    const s = S.settings, riders = [...new Set(val('s-riders').split(',').map(x => x.trim()).filter(Boolean))]; if (!riders.length) riders.push('Rider 1');
    change('Settings saved', () => {
      Object.assign(s, { name: val('s-name') || s.name, heading: val('s-heading') || s.heading, riders }); for (const k of ['walkin', 'delivery', 'gallon', 'target', 'slim', 'round']) s[k] = num('s-' + k);
      active().forEach(o => { if (o.rider && !riders.includes(o.rider)) o.rider = riders[0]; });
    });
  }
});
const fromHash = () => { const h = location.hash.slice(1); if (PAGES[h] && h !== ui.page) { ui.page = h; ui.q = ''; if (S.role) render(); } };
addEventListener('hashchange', fromHash);
function start(kept) {
  if (kept && kept.ui) Object.assign(ui, kept.ui);
  load(); fromHash(); render(); if (!kept) splash();
  $('#splash').onclick = () => { $('#splash').className = ''; };
}
const hot = window.claude?.hot;
hot?.snapshot(() => ({ ui: { ...ui, pay: null } }));
hot?.ready ? hot.ready(start) : start();
}
