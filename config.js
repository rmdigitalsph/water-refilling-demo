/* ------------------------------------------------------------------
   EDIT THIS FILE to change the demo. Nothing here needs coding skill:
   change the words, numbers or colors between the quotes, then save.
   Owners can change most of this themselves inside Settings.
   ------------------------------------------------------------------ */
const CONFIG = {
  product: 'Water Refilling System ng RM Digitals',
  demo: true,               // false hides the demo note, demo passwords and promo, and starts with no sample data
  madeBy: 'RM Digitals',
  website: 'https://rmdigitalsph.com',
  offer: { now: 1299, was: 1999 },      // promo shown at the bottom. Use null to hide it.

  station: {
    name: 'Waternow',
    heading: 'Clean water, ready for every home.',
    walkin: 30,              // 5-gallon refill, picked up
    delivery: 35,            // 5-gallon refill, delivered
    gallon: 10,              // 1-gallon bottle
    fresh: 200,              // new container the customer buys and keeps, water included. 0 hides it.
    target: 60,              // containers to refill each day, 0 for no target
    riders: ['Jomar', 'Dodong'],
    slim: 120,               // slim containers owned
    round: 90,               // round containers owned
    uses: { slim: true, round: true, gallon: true },   // false hides that container
    // What staff may do. The owner can change these in Settings.
    staff: { sales: false, utang: true, cash: false },
    email: '',               // where the owner gets alerts, once the system is online
    // The rider ticks these off each day
    tasks: ['Check tires, brakes and gas', 'Check caps and seals', 'Bring change and receipts'],
    // SMS add-on. The owner asks for it in Settings and picks which alerts are worth a text.
    sms: { on: false, phone: '', kinds: { summary: true, request: true, short: true, test: true } },
    background: 'auto',      // 'auto' changes the welcome page on each visit. Or one file from photos below.
    methods: ['Cash', 'GCash', 'Bank transfer', 'Maya'],   // payment options. Cash always stays.
    look: 'Blue', c1: '#0a4fd6', c2: '#ffffff'
  },

  // Picture of the store at the top of every dashboard. Use '' to show a background picture instead.
  store: 'img/store.webp',
  // Backgrounds of the welcome page. Add a file to img/ and one more line here to grow the pool.
  photos: [['img/station.webp', 'Round containers'], ['img/bottles.webp', 'Blue bottles']],
  logo: 'sample',           // 'sample' draws the demo logo. Use a file such as 'img/logo.png', or '' for none.

  // Two colors each
  looks: { Blue: ['#0a4fd6', '#ffffff'], Turquoise: ['#07808a', '#ffffff'], Black: ['#111111', '#ffffff'] },
  // Circles offered for a custom look
  circles: ['#0a4fd6', '#07808a', '#111111', '#5b2a9d', '#b4175c', '#c62828', '#c2500a', '#2c7a3f', '#ffd43b', '#bfe6ff', '#ffffff'],

  // Demo passwords. They only guard this demo, not real records.
  passwords: { Owner: 'owner', Staff: 'staff', Rider: 'rider' },

  smsPlan: { price: 100, texts: 60 },    // add-on price each month, and texts included

  // Why staff ask the owner to change or delete an order
  reasons: ['Duplicate', 'Typed wrong', 'Wrong customer', 'Customer cancelled', 'Other'],
  containerReasons: ['Containers returned', 'Wrong count', 'Lost or broken', 'Other'],

  // Days between each check
  checks: { 'Bacteriological test': 30, 'Physical-chemical test': 182, 'Filter change': 45, 'TDS reading': 1 },
  newFor: 14,                // days a customer counts as new
  regularFrom: 3,            // orders in the last 30 days that make a regular
  utangTooLong: 7,           // days before we follow up unpaid utang
  keptTooLong: 21            // days without an order before we ask for containers back
};
/* Fonts: change the Google Fonts link in index.html and the names at the top of styles.css. */
