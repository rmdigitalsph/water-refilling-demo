# Water Refilling System demo

A clickable demo for water refilling stations. Sample data only: each visitor's changes stay in their own browser. Untouched sample data refreshes each day.
There is nothing to install or build. Open `index.html` in a browser to run it.

## What to change, and where

| To change | Edit |
|---|---|
| Station name, prices, riders, daily target, promo price, website link | `config.js` |
| Two-color looks and the color circles | `config.js`, under `looks` and `circles` |
| Demo passwords | `config.js`, under `passwords` |
| Demo or real copy | `config.js`, `demo` (false hides the demo note, promo and sample data) |
| Store photo, welcome backgrounds and logo | `config.js`, `store`, `photos` and `logo`, with the files in `img/` |
| What staff may do, rider to-do list, reasons for order changes | `config.js`, `staff`, `tasks` and `reasons` |
| SMS add-on price and texts included | `config.js`, `smsPlan` |
| Fonts | the Google Fonts link in `index.html` and the first lines of `styles.css` |
| Sample customers and orders | `data.js` |
| Container drawings | the pictures in `img/` |
| Payment options | `config.js`, `methods` |
| Excel and PDF report files | `export.js` |
| Icons | `art.js` |
| Screens and wording | `app.js`, under `PAGES` |
| Spacing and layout | `styles.css` |

## Going live

In Cloudflare Pages, import this repository with no framework, an empty build command and `/` as the output directory.
Add `demowater.rmdigitalsph.com` under Custom domains, then add the CNAME record in Namecheap.
After that, every update merged into `main` goes live by itself.

## Before a real station uses it

The passwords and records live only in one browser. A real client needs a shared online database and server-checked logins.
Email alerts and SMS also need that server. Keep their keys there, never in these files, because anyone can read them here.
