SHOWROOM DESK  -  bikes, billing & GST for a two-wheeler showroom
===================================================================

Free, runs on your own laptop, works without internet. No installation.


1. OPEN THE APP
---------------
Windows : double-click  Open-Showroom-Desk.bat   (opens in its own Edge window)
Mac     : double-click  Open-Showroom-Desk.command
Or      : double-click  index.html  (opens in your browser)

IMPORTANT: always open it the same way, in the same browser.
Your data is saved inside that browser (Edge OR Chrome, not both).

Where your data lives - please read:
  * Each browser keeps its own copy. Data entered in Edge is not visible in
    Chrome, and the other way round.
  * "Clear browsing data" / "Clear site data" / "Cookies and site data" in the
    browser settings can wipe it. So can some PC-cleaner tools. Keep backups.
  * Do not move or rename the folder after you start using it (some browsers
    tie the data to the folder's location). To move it: Backup first, move
    the folder, open the app, then Settings -> Restore.
  * Every web page opened from files on this laptop (file:///...) in the same
    browser shares one storage area. Don't open other downloaded HTML files
    in that browser; use a different browser for them.
  * If the data ever can't be read, the app shows a red banner and stops
    saving so nothing is overwritten. Click "Download the unreadable copy"
    and then restore your latest backup from Settings.

Keep the whole folder together (index.html + the "assets" folder).
You can put it on the Desktop or in Documents.


2. FIRST-TIME SETUP
-------------------
a) Settings & backup  ->  enter business name, address, GSTIN, invoice prefix
                          (a new install starts blank; they print on invoices).
b) Price list         ->  add your models (or "Paste from Excel":
                          Model | HSN | GST% | Ex-showroom | RTO | Insurance | HYP).
c) Purchases          ->  add your supplier, then enter each supplier invoice.
                          Every bike line goes into stock.
d) Accessories        ->  add items (helmet, seat cover...) and each bulk purchase.

To try it out first: Dashboard -> "Load sample data" (made-up records).
When you start for real: Settings -> "Erase all data", then set up as above.


3. IMPORT FROM EXCEL (with the help of ChatGPT / Claude / any AI)
-----------------------------------------------------------------
Purchases, Sales and Accessories each have an "Import from Excel" button:
  1. Download the template (one Excel file per screen).
  2. In ChatGPT (or another AI), attach the template + photos of the invoices /
     sales register / accessory bills, and paste the instructions copied with
     the "Copy instructions for the AI" button.
  3. Choose the Excel the AI gives back. The app checks every row first and
     shows: problems (not imported), things to check, and what will be added.
     Nothing is saved until you click Import.
Tips:
  * Import purchases before sales: sales find the bike by chassis number.
  * AI can misread digits. For purchases, always include the printed invoice
    total: the app adds up the rows and warns if they don't match.
  * The AI is told to write ?? for anything unreadable; such rows are refused
    until you fix them from the photo.
  * Importing the same file again is safe: invoices, sales and purchases
    already entered are skipped.
  * New models are added to the Price list without prices - fill them in.


4. DAILY USE
------------
New bike arrives   -> Purchases -> Purchase invoice (type or paste the lines)
Bike sold          -> Sales -> New sale -> pick the bike -> Save & open invoice
                      -> Print / PDF (choose "Save as PDF" to WhatsApp/e-mail it)
Loan money arrives -> open the sale -> "Loan payout from financier" -> amount + date
Pay the supplier   -> Purchases -> Payment / credit
Shop expenses      -> Expenses


5. MONTHLY GST
--------------
GST returns -> pick the month ->
  * "Download GSTR-1 Excel"  - do NOT edit the file.
     Open the free GST Offline Tool (gst.gov.in -> Downloads -> Offline Tools),
     New -> GSTR-1 -> Import Excel -> Generate File (JSON),
     then on the portal: GSTR-1 -> Prepare Offline -> Upload.
     (The portal does not take Excel directly; the Offline Tool converts it.)
  * GSTR-3B box shows the figures to type on the portal.
  * "Sales & purchase registers" - Excel for your CA / records.
Have your CA check the first month filed this way.


6. BACKUP  (please do this every week)
--------------------------------------
Click "Backup" (bottom-left). A .json file downloads - copy it to a pen drive
or Google Drive. If the browser data is cleared or the laptop changes:
Settings -> Restore -> choose the latest backup file.


7. HOW PROFIT IS CALCULATED
---------------------------
Profit per bike = sale value before GST (vehicle + billed accessories)
                - bike purchase cost before GST (incl. GST if you cannot claim credit)
                - average cost of accessories given (paid or free), using only
                  the bulk purchases made on or before the sale date, so a
                  later purchase never changes an earlier month's profit
                - any shortfall in the loan payout
                +/- difference between RTO/insurance charged and actually paid
GST collected is not profit - it is paid to the government (less your input credit).
