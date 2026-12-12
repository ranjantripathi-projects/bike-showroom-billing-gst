# Showroom Desk

**Free stock, billing and GST software for a two-wheeler showroom or sub-dealer in India.**
It runs entirely in your browser on your own laptop: no installation, no server, no internet, no sign-up.

![Dashboard](docs/screenshots/dashboard.png)

## What it does

- **Stock register:** every bike comes in through a supplier invoice, with chassis, engine, colour and cost, and goes out when sold. Shows how long each bike has been in stock.
- **Customer tax invoices:** pick a bike from stock, enter cash or finance (down payment + loan), RTO, insurance and accessories. It prints a GST tax invoice (A4, or Save as PDF for WhatsApp) with HSN summary and an on-road break-up.
- **Profit per bike:** sale value before GST minus purchase cost, accessories given, finance short-payments and RTO/insurance margin.
- **Supplier account:** invoices, payments, credit notes and loan payouts sent straight to the supplier, with a running balance to match against the supplier's ledger.
- **Accessories bought in bulk:** average cost per piece, counted against profit even when given free.
- **GST every month:**
  - a GSTR-1 Excel file in the GST Offline Tool's import layout (B2B, B2CL, B2CS, nil-rated, HSN, documents);
  - the GSTR-3B figures;
  - sales and purchase registers for your CA.
- **Import from Excel:** give an AI (ChatGPT, Claude…) photos of invoices or your sales register together with the app's template. The app checks every row before saving: duplicates, chassis not in stock, rows that don't add up to the printed total, and values the AI marked as unreadable.
- **Checks that catch money leaks:**
  - purchase invoices without your GSTIN (GST credit at risk);
  - loans paid short by the financier;
  - charging above the list on-road price;
  - old stock;
  - missing backups.

| Sale | Invoice | GST returns | Excel import |
|---|---|---|---|
| ![Sale](docs/screenshots/sale.png) | ![Invoice](docs/screenshots/invoice.png) | ![GST](docs/screenshots/gst.png) | ![Import](docs/screenshots/import.png) |

## Get started

1. **Download:** click the green **Code** button above, then **Download ZIP**, and unzip it anywhere (e.g. Documents).
2. **Open:** double-click **`index.html`**. Use Microsoft Edge or Google Chrome, and always the same one.
3. **Explore:** click **Load sample data** to see two made-up months: 35 bikes, supplier invoices, a price list and 14 sales.
4. **Start with your own data:**
   - Go to **Settings & backup**, then **Erase all data**.
   - Enter your business name, GSTIN and invoice prefix.
   - Then add your price list, supplier invoices and sales, by hand or with **Import from Excel**.

On Windows, `Open-Showroom-Desk.bat` opens it in its own window. Windows may block it because it was downloaded. That's fine: just open `index.html`.

More detail (daily use, monthly GST filing, how profit is calculated) is in [`README.txt`](README.txt).

## Your data

- **Where it's kept:** all data stays **in your browser on your laptop** (`localStorage`). Nothing is uploaded anywhere, and the app makes no network requests.
- **Backups:** click **Backup** every week and keep the file on a pen drive or Google Drive. Clearing the browser's site data erases the app's data.
- **Another laptop:** copy the folder, open it, then **Settings → Restore** your backup.
- **Each copy is separate:** each browser and each laptop has its own data, and they don't sync.

## GST: please read

The GST portal does not accept Excel directly. Import the GSTR-1 Excel into the free **GST Offline Tool** (gst.gov.in → Downloads → Offline Tools), generate the JSON there and upload that to the portal.

This software has not been certified by GSTN or anyone else. Have your CA review the first months you file with it. Tax rules, rates and HSN codes are your responsibility to confirm.

## About the sample data

- **Everything in it is made up:** the showroom, supplier, vehicle maker and models, customers, prices, chassis numbers and GSTINs. It is not a record of any real business.
- **Problems are left in on purpose,** to show what the app's checks catch: for example, one supplier invoice has estimated costs, some are missing your GSTIN, and one loan was paid short.

## For developers

Plain HTML, CSS and JavaScript, with no build step and no dependencies to install. It works from `file://`.

| Path | What it holds |
|---|---|
| `index.html` | page shell |
| `assets/app.css` | styles (light and dark) |
| `assets/js/store.js` | storage (atomic save with rollback) |
| `assets/js/calc.js` | profit, costs and ledgers |
| `assets/js/gst.js` | GSTR-1 / GSTR-3B |
| `assets/js/import.js` | Excel import |
| `assets/js/views-*.js`, `invoice.js` | screens |
| `assets/vendor/xlsx.full.min.js` | [SheetJS Community Edition](https://sheetjs.com) 0.18.5, unmodified (Apache License 2.0) |

## Licence

MIT: free to use, change and share, including commercially. See [`LICENSE`](LICENSE). Provided as-is, without warranty.
