/* Sample data for the demo station. Rebuilt each day until the visitor changes something. */
const DAY = 864e5;
const dayKey = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(ms);
const dayStart = ms => Date.parse(dayKey(ms) + 'T00:00:00+08:00');

function seed() {
  let r = 20261226;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const now = Date.now(), t0 = dayStart(now);

  // name, address, slim, round, every N days, day offset, borrowed slim, borrowed round, pays by, unpaid days, stopped N days ago, first order N days ago
  const people = [
    ['Aling Nena Sari-sari', 'Blk 4 Lot 12, Mabini St.', 4, 2, 3, 0, 4, 2, 'Cash', 0, 0],
    ['Karinderya ni Mang Tonyo', '18 Rizal Ave.', 0, 5, 2, 0, 0, 6, 'Utang', 7, 0],
    ['Dela Peña Family', '27 Sampaguita St.', 2, 0, 5, 0, 2, 0, 'GCash', 0, 0],
    ['Brightside Dental Clinic', '2F Santos Bldg., Rizal Ave.', 3, 0, 6, 1, 3, 0, 'Bank transfer', 0, 0],
    ['Santos Apartment, Unit 3B', '9 Narra St.', 1, 1, 4, 0, 1, 1, 'Cash', 0, 0],
    ['Little Stars Daycare', '41 Mabini St.', 3, 1, 4, 2, 3, 1, 'Maya', 0, 0],
    ['Kuya Boy Vulcanizing', 'Corner Rizal and Narra', 1, 0, 7, 3, 1, 0, 'Utang', 15, 0],
    ['Ate Liza Salon', '12 Acacia St.', 2, 0, 5, 2, 2, 0, 'Cash', 0, 0],
    ['Reyes Boarding House', '33 Acacia St.', 3, 4, 3, 1, 4, 5, 'Utang', 4, 0],
    ['Bautista Family', '6 Sampaguita St.', 0, 2, 6, 0, 0, 2, 'Cash', 0, 0],
    ['Barangay Health Station', 'Barangay Hall, Mabini St.', 2, 2, 5, 4, 2, 2, 'Cash', 0, 0],
    ['Garcia Family', '15 Narra St.', 2, 0, 6, 0, 3, 0, 'Cash', 0, 24],
    ['Unit 7, Acacia Townhomes', '7 Acacia Townhomes', 0, 2, 7, 0, 0, 2, 'Cash', 0, 28],
    ['Tita Cora Eatery', '22 Rizal Ave.', 0, 3, 3, 1, 0, 3, 'GCash', 0, 0, 7],
    ['Navarro Family', '5 Acacia St.', 1, 0, 4, 2, 0, 0, 'Cash', 0, 0, 6, true]   // bought a new container first
  ];
  const s = {
    v: 4, cfg: JSON.stringify(CONFIG.station), day: dayKey(now), role: null, who: null, seq: 1000,
    settings: JSON.parse(JSON.stringify(CONFIG.station)),
    customers: people.map((p, i) => ({
      id: 'c' + i, name: p[0], addr: p[1], phone: '0917 555 0' + (110 + i * 7), usual: { slim: p[2], round: p[3] },
      every: p[4], loan: { slim: p[6], round: p[7] }
    })),
    orders: [], payments: [], remits: [], tests: [], logs: [], acts: [], todo: {}, turnin: {}, reqs: [], pass: {}, mine: false
  };

  const add = (o, method) => {
    o.id = 'o' + (++s.seq); o.no = s.seq;
    o.prices = { each: o.type === 'delivery' ? s.settings.delivery : s.settings.walkin, gallon: s.settings.gallon, fresh: s.settings.fresh };
    o.items = { nslim: 0, nround: 0, ...o.items };
    o.total = (o.items.slim + o.items.round) * o.prices.each + o.items.gallon * o.prices.gallon + (o.items.nslim + o.items.nround) * o.prices.fresh;
    s.orders.push(o);
    if (method && method !== 'Utang') s.payments.push({ id: 'p' + s.seq, order: o.id, cust: o.cust, amount: o.total, method, at: o.done, rider: o.type === 'delivery' ? o.rider : null });
  };

  for (let d = 30; d >= 1; d--) {
    const base = t0 - d * DAY;
    people.forEach((p, i) => {
      if ((d - p[5]) % p[4] !== 0 || (p[10] && d < p[10]) || (p[11] && d > p[11])) return;
      const at = base + (8 + rnd() * 7) * 36e5;
      const buys = p[12] && !s.orders.some(o => o.cust === 'c' + i), slim = buys ? 0 : p[2], round = buys ? 0 : p[3];
      add({ cust: 'c' + i, type: 'delivery', items: { slim, round, gallon: 0, ...(buys ? { nslim: p[2], nround: p[3] } : {}) }, at, done: at + 4e6, status: 'Completed', rider: s.settings.riders[i % s.settings.riders.length], back: { slim, round } },
        p[8] === 'Utang' ? (d <= p[9] ? 'Utang' : 'Cash') : p[8]);
    });
    // Riders turned over their cash at the end of each past day
    for (const rider of s.settings.riders) {
      const n = s.payments.reduce((a, p) => a + (p.rider === rider && p.method === 'Cash' && dayKey(p.at) === dayKey(base) ? p.amount : 0), 0);
      if (n) s.remits.push({ rider, at: base + 19 * 36e5, expected: n, amount: n });
    }
    const weekend = [0, 6].includes(new Date(base + 12 * 36e5).getUTCDay());
    for (let k = 0, n = 11 + Math.floor(rnd() * 5) + (weekend ? 6 : 0); k < n; k++) {
      const at = base + (7 + rnd() * 12) * 36e5, x = rnd();
      add({ cust: null, type: 'walkin', items: { slim: x < .55 ? 1 + (x < .2) : 0, round: x >= .55 && x < .9 ? 1 + (x > .75) : 0, gallon: x >= .9 ? 3 : 0 }, at, done: at + 6e5, status: 'Completed', rider: null, back: null },
        rnd() < .74 ? 'Cash' : rnd() < .8 ? 'GCash' : 'Maya');
    }
  }

  // Today, never in the future
  const ago = m => Math.max(t0 + 6e4, now - m * 6e4);
  const today = (cust, type, slim, round, gallon, mins, status, method, rider) => {
    const at = ago(mins);
    add({ cust, type, items: { slim, round, gallon }, at, done: status === 'Completed' ? Math.max(at, ago(Math.max(1, mins - 40))) : null, status, rider: rider || null, back: status === 'Completed' && cust ? { slim, round } : null }, method);
  };
  const [R1, R2 = R1] = s.settings.riders;
  today(null, 'walkin', 2, 0, 0, 250, 'Completed', 'Cash');
  today('c1', 'delivery', 0, 5, 0, 240, 'Completed', 'Utang', R2);
  today(null, 'walkin', 0, 2, 0, 225, 'Completed', 'GCash');
  today('c4', 'delivery', 1, 1, 0, 215, 'Completed', 'Cash', R1);
  today('c0', 'delivery', 4, 2, 0, 200, 'Completed', 'Cash', R1);
  today(null, 'walkin', 3, 0, 0, 170, 'Completed', 'Cash');
  today(null, 'walkin', 0, 1, 4, 140, 'Completed', 'Cash');
  today('c10', 'delivery', 2, 2, 0, 130, 'Completed', 'Cash', R2);
  today(null, 'walkin', 2, 2, 0, 95, 'Completed', 'GCash');
  today('c5', 'delivery', 3, 1, 0, 60, 'On delivery', null, R1);
  today('c8', 'delivery', 3, 4, 0, 48, 'On delivery', null, R2);
  today('c7', 'delivery', 2, 0, 0, 30, 'Ready', null, R1);
  today(null, 'walkin', 0, 3, 0, 18, 'Refilling', null);
  today('c3', 'delivery', 3, 0, 0, 9, 'New', null, R1);

  s.tests = [
    { id: 't1', kind: 'Bacteriological test', at: t0 - 27 * DAY, note: 'Passed' },
    { id: 't2', kind: 'Physical-chemical test', at: t0 - 96 * DAY, note: 'Passed' },
    { id: 't3', kind: 'Filter change', at: t0 - 34 * DAY, note: 'Sediment and carbon' },
    { id: 't4', kind: 'TDS reading', at: t0 - 1 * DAY, note: '8 ppm' },
    { id: 't5', kind: 'TDS reading', at: t0 - 2 * DAY, note: '9 ppm' }
  ];
  s.todo = { day: dayKey(now), [R1]: s.settings.tasks.slice(0, 2), [R2]: s.settings.tasks.slice() };
  // Who did each step of today's orders
  const path = o => (o.type === 'delivery' ? ['New', 'Refilling', 'Ready', 'On delivery', 'Completed'] : ['New', 'Refilling', 'Ready', 'Completed']);
  s.orders.filter(o => dayKey(o.at) === dayKey(now)).forEach(o => {
    const st = path(o).slice(0, path(o).indexOf(o.status) + 1), end = o.done || now - 2 * 6e4;
    o.log = st.map((x, i) => ({ s: x, at: Math.round(o.at + (end - o.at) * (st.length > 1 ? i / (st.length - 1) : 0)), who: o.rider && ['On delivery', 'Completed'].includes(x) ? o.rider : 'Staff' }));
  });
  const steps = s.orders.flatMap(o => (o.log || []).filter(l => l.s !== 'Completed').map(l => ({ at: l.at, who: l.who, msg: l.s === 'New' ? `#${o.no} created` : `#${o.no} is now ${l.s.toLowerCase()}` })));
  s.acts = s.orders.filter(o => o.done && o.done > t0 - 6 * DAY).map(o => {
    const p = s.payments.find(x => x.order === o.id);
    return { at: o.done, who: o.rider || 'Staff', msg: `#${o.no} completed, ${p ? 'paid by ' + p.method : 'added to utang'}` };
  }).concat(steps).sort((a, b) => b.at - a.at);
  const twice = s.orders.find(o => !o.cust && o.items.slim === 3 && dayKey(o.at) === dayKey(now));
  s.reqs = [{ id: 'q1', order: twice.id, no: twice.no, kind: 'Delete', reason: 'Duplicate', note: 'Napindot ko po ulit.', items: null, at: twice.done, status: 'Waiting' }];
  if (!CONFIG.demo) s.reqs = [], s.acts = [], s.remits = [], s.todo = {}, s.customers = [], s.orders = [], s.payments = [], s.tests = [];
  return s;
}
