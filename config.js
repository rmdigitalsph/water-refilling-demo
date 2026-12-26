/* ------------------------------------------------------------------
   EDIT THIS FILE to change the demo. Nothing here needs coding skill:
   change the words, numbers or colors between the quotes, then save.
   Owners can change most of this themselves inside Settings.
   ------------------------------------------------------------------ */
const CONFIG = {
  product: 'Water Refilling OS',
  demo: true,               // false hides the demo note, demo passwords and promo, and starts with no sample data
  madeBy: 'RM Digital',
  website: 'https://rmdigitalsph.com',
  offer: { now: 1299, was: 1999 },      // promo shown at the bottom. Use null to hide it.

  station: {
    name: 'Bukal ni Tala',
    heading: 'Clean water, ready for every home.',
    walkin: 30,              // 5-gallon refill, picked up
    delivery: 35,            // 5-gallon refill, delivered
    gallon: 10,              // 1-gallon bottle
    target: 60,              // containers to refill each day, 0 for no target
    riders: ['Jomar', 'Dodong'],
    slim: 120,               // slim containers owned
    round: 90,               // round containers owned
    uses: { slim: true, round: true, gallon: true },   // false hides that container
    look: 'Blue', c1: '#0a4fd6', c2: '#ffffff'
  },

  photo: 'img/station.webp', // opening screen background and homepage picture

  // Two colors each
  looks: { Blue: ['#0a4fd6', '#ffffff'], Turquoise: ['#07808a', '#ffffff'], Black: ['#111111', '#ffffff'] },
  // Circles offered for a custom look
  circles: ['#0a4fd6', '#07808a', '#111111', '#5b2a9d', '#b4175c', '#c62828', '#c2500a', '#2c7a3f', '#ffd43b', '#bfe6ff', '#ffffff'],

  // Demo passwords. They only guard this demo, not real records.
  passwords: { Owner: 'owner', Staff: 'staff', Rider: 'rider' },

  // Days between each check
  checks: { 'Bacteriological test': 30, 'Physical-chemical test': 182, 'Filter change': 45, 'TDS reading': 1 },
  keptTooLong: 21            // days without an order before we ask for containers back
};
/* Fonts: change the Google Fonts link in index.html and the names at the top of styles.css. */
