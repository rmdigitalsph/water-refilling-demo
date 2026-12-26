# Water Refilling OS demo

A clickable demo for water refilling stations. Sample data only: each visitor's changes stay in their own browser. Untouched sample data refreshes each day.
There is nothing to install or build. Open `index.html` in a browser to run it.

## What to change, and where

| To change | Edit |
|---|---|
| Station name, prices, riders, daily target, promo price, website link | `config.js` |
| Two-color looks and the color circles | `config.js`, under `looks` and `circles` |
| Demo passwords | `config.js`, under `passwords` |
| Demo or real copy | `config.js`, `demo` (false hides the demo note, promo and sample data) |
| Splash and hero picture | `config.js`, `photo`, with the file in `img/` |
| Fonts | the Google Fonts link in `index.html` and the first lines of `styles.css` |
| Sample customers and orders | `data.js` |
| Container drawings | the pictures in `img/` |
| Icons | `art.js` |
| Screens and wording | `app.js`, under `PAGES` |
| Spacing and layout | `styles.css` |

## Going live

In Cloudflare Pages, import this repository with no framework, an empty build command and `/` as the output directory.
Add `demowater.rmdigitalsph.com` under Custom domains, then add the CNAME record in Namecheap.
After that, every update merged into `main` goes live by itself.

## Before a real station uses it

The passwords and records live only in one browser. A real client needs a shared online database and server-checked logins.
