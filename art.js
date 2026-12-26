/* Container pictures and the small icons. */
const KIND = { slim: 'Slim', round: 'Round', gallon: '1 gallon', nslim: 'New slim', nround: 'New round' };
const pic = (k, cls = '') => `<img class="can ${cls}" src="img/${k.replace(/^n/, '')}.webp" alt="">`;

const ICON = {
  home: 'M3 9l2-5h14l2 5M3 9h18M5 9v11h14V9M10 20v-6h4v6', orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', deliveries: 'M2 6h12v10H2zM14 10h4l4 3v3h-8M6 19a2 2 0 100-4 2 2 0 000 4zM18 19a2 2 0 100-4 2 2 0 000 4z',
  suki: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M17 4a4 4 0 010 7M22 20c0-3-1-5-4-6', containers: 'M9 2h6v4l3 3v11a2 2 0 01-2 2H8a2 2 0 01-2-2V9l3-3zM6 13h12M6 17h12', water: 'M12 3c4 5 7 8 7 12a7 7 0 01-14 0c0-4 3-7 7-12z',
  team: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l4 2', record: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3', reports: 'M4 20V10M10 20V4M16 20v-7M21 20H3', setup: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z', new: 'M12 5v14M5 12h14', more: 'M5 12h.01M12 12h.01M19 12h.01', out: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
/* Demo logo: a drop with two waves, in the first color of the station. */
const SAMPLE_LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="var(--link)" d="M32 5c11 14 20 23 20 35a20 20 0 01-40 0C12 28 21 19 32 5z"/><path fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" d="M19.500 38c4.200-4 8.300-4 12.500 0s8.300 4 12.500 0M22 47c3.300-3.200 6.700-3.200 10 0s6.700 3.200 10 0"/></svg>';
