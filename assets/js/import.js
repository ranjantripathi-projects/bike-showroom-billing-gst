/* Excel import for purchases (one row per bike), sales (one row per sale) and accessories
   (one row per bulk buy). Each import has a fixed template and a prompt to give an AI
   (ChatGPT, Claude…) together with photos of the invoices / register, so the AI returns
   the template filled in. Every file is checked first and shown as a preview; nothing is
   saved until "Import" is clicked, and then everything is saved in one step. */
(function () {
  const V = window.V = window.V || {}; V.handlers = V.handlers || {};
  const h = U.h;

  // ---------------------------------------------------------------- templates
  // k: field key · head: column title in the template · alias: other titles accepted
  // need: required · note: explanation for the "How to fill" sheet and the AI prompt
  const KINDS = {
    purchases: {
      title: 'Import purchase invoices',
      what: 'supplier invoices',
      file: 'Template_Purchases.xlsx',
      cols: [
        { k: 'supName', head: 'Supplier name', alias: ['supplier', 'seller', 'sellername', 'dealer'], note: 'Name of the company that issued the invoice.' },
        { k: 'supGstin', head: 'Supplier GSTIN', alias: ['sellergstin', 'suppliergstno', 'gstinofsupplier'], note: 'The seller\'s 15-character GSTIN printed at the top of the invoice.' },
        { k: 'invNo', head: 'Invoice no', need: true, alias: ['invoicenumber', 'invoiceno.', 'billno', 'invno'], note: 'Invoice number exactly as printed, e.g. ED/26-27/0101.' },
        { k: 'date', head: 'Invoice date', need: true, alias: ['date', 'invdate', 'billdate'], note: 'DD-MM-YYYY, e.g. 05-11-2026.' },
        { k: 'model', head: 'Model', alias: ['modelname', 'vehicle', 'description', 'item', 'product'], note: 'Vehicle model / description as printed, e.g. Veloro Sprint 125 Drum.' },
        { k: 'hsn', head: 'HSN', alias: ['hsncode', 'hsnsac'], note: 'HSN code of the vehicle line, if printed (e.g. 87112029).' },
        { k: 'chassis', head: 'Chassis no', alias: ['chassis', 'chassisnumber', 'frameno', 'vin'], note: 'Copy every character exactly. If any character is unclear write ?? in its place.' },
        { k: 'engine', head: 'Engine no', alias: ['engine', 'enginenumber'], note: 'Copy exactly. ?? for unclear characters.' },
        { k: 'colour', head: 'Colour', alias: ['color'], note: 'Colour, if printed.' },
        { k: 'bikeTaxable', head: 'Bike value before GST', alias: ['taxablevalue', 'taxable', 'rate', 'vehiclevaluebeforegst', 'bikevalue'], note: 'Taxable value of this vehicle line (before CGST/SGST/IGST). Number only.' },
        { k: 'accTaxable', head: 'Accessory kit before GST', alias: ['accessorykit', 'accessories', 'accessoryvalue'], note: 'Taxable value of the accessory / kit line billed with this vehicle, if any, else 0.' },
        { k: 'gst', head: 'GST %', alias: ['gst', 'gstrate', 'taxrate', 'rateofgst'], note: 'Total GST rate of the vehicle line: CGST + SGST, or IGST. E.g. 18.' },
        { k: 'freight', head: 'Freight / other charges before GST', alias: ['freight', 'othercharges', 'freightbeforegst'], note: 'Freight, handling or other charges on the invoice, before GST. Write it on the first row of the invoice only.' },
        { k: 'freightGst', head: 'GST % on charges', alias: ['freightgst', 'gstoncharges'], note: 'GST rate on those charges, usually 18.' },
        { k: 'printed', head: 'Invoice total (printed)', alias: ['invoicetotal', 'grandtotal', 'total', 'invoicevalue'], note: 'Grand total printed on the invoice, incl. GST. Used to cross-check every row.' },
        { k: 'gstinShown', head: 'My GSTIN printed on invoice (Y/N)', alias: ['mygstinprinted', 'buyergstinshown', 'mygstinoninvoice'], note: 'Y if the buyer\'s (your) GSTIN is printed in the "Billed to" part, N if not.' }
      ],
      rules: [
        'One row per vehicle. If an invoice has 4 vehicles, it gets 4 rows.',
        'Repeat Supplier name, Supplier GSTIN, Invoice no, Invoice date, Invoice total and "My GSTIN printed" on every row of that invoice.',
        'An invoice with only freight or other charges (no vehicle): one row with Chassis no blank and the charge in "Freight / other charges before GST".'
      ]
    },
    sales: {
      title: 'Import sales',
      what: 'sales register / ledger pages',
      file: 'Template_Sales.xlsx',
      cols: [
        { k: 'date', head: 'Sale date', need: true, alias: ['date', 'saledate', 'deliverydate'], note: 'DD-MM-YYYY.' },
        { k: 'name', head: 'Customer name', need: true, alias: ['customer', 'name', 'buyer', 'customername'], note: 'As written.' },
        { k: 'relation', head: 'S/o W/o D/o', alias: ['relation', 'fathername', 'sowodo', 'careof'], note: 'Father / husband name if written, e.g. S/o Ram Prasad.' },
        { k: 'address', head: 'Address', alias: ['customeraddress'], note: 'If written.' },
        { k: 'phone', head: 'Mobile', alias: ['phone', 'mobileno', 'contact'], note: 'If written.' },
        { k: 'gstin', head: 'Customer GSTIN', alias: ['gstin', 'buyergstin'], note: 'Only if the customer is a registered business. Usually blank.' },
        { k: 'chassis', head: 'Chassis no', need: true, alias: ['chassis', 'chassisnumber', 'frameno'], note: 'Full chassis number, or at least the last 6 characters. ?? for unclear characters.' },
        { k: 'model', head: 'Model', alias: ['vehicle', 'modelname'], note: 'For checking only; the bike is found by chassis number.' },
        { k: 'pay', head: 'Payment (Cash/Finance)', alias: ['payment', 'paymentmode', 'mode', 'cashfinance'], note: 'Cash or Finance.' },
        { k: 'financier', head: 'Financier', alias: ['financecompany', 'bank', 'lender'], note: 'Name of the finance company. Blank for cash.' },
        { k: 'dp', head: 'Down payment', alias: ['downpayment', 'dp', 'margin'], note: 'Finance only: amount the customer paid you.' },
        { k: 'loan', head: 'Loan amount', alias: ['loan', 'disbursement', 'financeamount', 'loanamountdisbursement'], note: 'Finance only: loan / disbursement amount.' },
        { k: 'onRoad', head: 'On-road amount', alias: ['onroad', 'onroadprice', 'totalamount', 'amountcollected', 'onroadamount'], note: 'Total collected from the customer (cash sale). For finance it is down payment + loan.' },
        { k: 'rto', head: 'RTO', alias: ['rtocharges', 'registration'], note: 'If written; blank = taken from the price list.' },
        { k: 'insurance', head: 'Insurance', alias: ['ins'], note: 'If written; blank = taken from the price list.' },
        { k: 'hyp', head: 'HYP', alias: ['hypothecation'], note: 'Finance only, if written; blank = from the price list.' },
        { k: 'disbReceived', head: 'Loan amount received', alias: ['loanreceived', 'disbursementreceived', 'amountreceived'], note: 'What the financier actually paid, if known. Blank = still pending.' },
        { k: 'disbDate', head: 'Loan received date', alias: ['loanreceivedon', 'disbursementdate'], note: 'DD-MM-YYYY, if known.' },
        { k: 'disbTo', head: 'Loan paid to (Me/Supplier)', alias: ['loanpaidto', 'disbursedto'], note: 'Me = into your bank account; Supplier = financier paid your supplier directly.' },
        { k: 'invNo', head: 'Invoice no (if already issued)', alias: ['invoiceno', 'invoicenumber', 'billno'], note: 'Only if a tax invoice number was already given to the customer. Blank = the app gives the next number.' },
        { k: 'notes', head: 'Notes', alias: ['remarks', 'remark'], note: 'Anything else written against the sale.' }
      ],
      rules: [
        'One row per bike sold.',
        'If a figure has been overwritten or crossed out, use the final figure and mention it in Notes.',
        'Bikes must already be in stock: import the purchase invoices first.'
      ]
    },
    accessories: {
      title: 'Import accessory purchases',
      what: 'accessory bills, slips or notebook pages',
      file: 'Template_Accessories.xlsx',
      cols: [
        { k: 'date', head: 'Date', alias: ['purchasedate', 'billdate'], note: 'DD-MM-YYYY. Needed when Quantity is filled.' },
        { k: 'name', head: 'Item name', need: true, alias: ['item', 'itemname', 'accessory', 'product', 'description'], note: 'Short, consistent name, e.g. Helmet ISI, Seat cover, Leg guard. Use exactly the same name every time for the same item.' },
        { k: 'hsn', head: 'HSN', alias: ['hsncode'], note: 'Only if printed. Blank = 87141090 (parts & accessories). Helmets: 65061010.' },
        { k: 'gst', head: 'GST % when sold', alias: ['gst', 'gstrate', 'gstwhensold'], note: 'GST rate you charge customers on this item, usually 18. Blank = 18.' },
        { k: 'sellPrice', head: 'Selling price incl. GST', alias: ['sellingprice', 'mrp', 'saleprice'], note: 'Your usual selling price to customers, if known.' },
        { k: 'vendor', head: 'Bought from', alias: ['vendor', 'shop', 'supplier', 'seller'], note: 'Shop / market name.' },
        { k: 'qty', head: 'Quantity', alias: ['qty', 'pcs', 'nos'], note: 'Pieces bought. Leave Quantity and Amount blank to only add the item to your list.' },
        { k: 'amount', head: 'Total amount paid', alias: ['amount', 'totalamount', 'total', 'amountpaid'], note: 'Total paid for this line, including any GST.' },
        { k: 'gstBill', head: 'GST bill with my GSTIN (Y/N)', alias: ['gstbill', 'gstbillwithmygstin'], note: 'Y only if it is a proper GST tax invoice showing your GSTIN; otherwise N.' },
        { k: 'gstAmount', head: 'GST amount on bill', alias: ['gstamount', 'tax', 'taxamount'], note: 'GST charged on this line (CGST + SGST or IGST), only when the previous column is Y.' },
        { k: 'billNo', head: 'Bill no', alias: ['billnumber', 'invoiceno'], note: 'If any.' },
        { k: 'vendorGstin', head: 'Vendor GSTIN', alias: ['sellergstin', 'shopgstin'], note: 'If printed.' }
      ],
      rules: [
        'One row per item per bill. A slip with helmets and seat covers gets two rows.',
        'If only a total for several items is written, put it on one row with the item name "Mixed accessories" and say so in your reply.'
      ]
    }
  };

  const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9%]/g, '');

  const promptText = (kind) => {
    const K = KINDS[kind];
    return `I am attaching photos of my ${K.what} and an Excel template (${K.file}).
Read every photo and fill the template's first sheet. Then give me the filled .xlsx file to download.

Columns (keep these headers exactly, in this order, starting in row 1):
${K.cols.map((c, i) => `${i + 1}. ${c.head}${c.need ? ' (required)' : ''}: ${c.note}`).join('\n')}

Rules:
${K.rules.map((r) => '- ' + r).join('\n')}
- Dates as DD-MM-YYYY. Amounts as plain numbers: no ₹, no commas, no "/-".
- Copy numbers exactly as printed. Never guess or calculate a missing value: leave the cell blank.
- If a character or figure is hard to read, put ?? in that cell. My software will flag it for me to check.
- Do not add extra columns, totals rows, merged cells or formulas.
- After the file, list every value you were unsure about with the photo it came from.`;
  };

  const templateWorkbook = (kind) => {
    const K = KINDS[kind];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([K.cols.map((c) => c.head)]);
    ws['!cols'] = K.cols.map((c) => ({ wch: Math.max(12, c.head.length + 2) }));
    XLSX.utils.book_append_sheet(wb, ws, 'Fill this');
    const help = [['Column', 'Required', 'How to fill']].concat(K.cols.map((c) => [c.head, c.need ? 'Yes' : '', c.note]), [[''], ['Rules']], K.rules.map((r) => ['', '', r]),
      [['', '', 'Dates as DD-MM-YYYY. Numbers without ₹ or commas. ?? for anything unreadable.']]);
    const hs = XLSX.utils.aoa_to_sheet(help);
    hs['!cols'] = [{ wch: 36 }, { wch: 9 }, { wch: 110 }];
    XLSX.utils.book_append_sheet(wb, hs, 'How to fill');
    return wb;
  };

  // ---------------------------------------------------------------- reading
  const p2 = (n) => String(n).padStart(2, '0');
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  // Returns { v: 'yyyy-mm-dd' } or { err } ; dates are read as Indian day-month-year.
  const parseDate = (raw) => {
    if (raw === '' || raw == null) return { v: '' };
    if (raw instanceof Date) {
      if (isNaN(raw)) return { err: 'not a date' };
      const d = new Date(raw.getTime() + 12 * 3600e3); // Excel dates come as midnight in some zone
      return { v: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` };
    }
    const s = String(raw).trim();
    let y, m, d, warn = '';
    let x;
    if ((x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) { y = +x[1]; m = +x[2]; d = +x[3]; }
    else if ((x = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2}|\d{4})$/))) {
      d = +x[1]; m = +x[2]; y = +x[3];
      if (m > 12 && d <= 12) { [d, m] = [m, d]; warn = 'looked like month-day order; read as ' + `${p2(d)}-${p2(m)}`; }
    } else if ((x = s.match(/^(\d{1,2})[-/. ]?([a-z]{3,4})[a-z]*[-/., ]*(\d{2}|\d{4})$/i)) && MONTHS[x[2].toLowerCase()]) {
      d = +x[1]; m = MONTHS[x[2].toLowerCase()]; y = +x[3];
    } else return { err: `"${s}" is not a date (use DD-MM-YYYY)` };
    if (y < 100) y += 2000;
    const iso = `${y}-${p2(m)}-${p2(d)}`;
    if (!U.isDate(iso)) return { err: `"${s}" is not a real date` };
    return { v: iso, warn };
  };
  // Returns { v: number|'' } or { err }
  const parseNum = (raw) => {
    if (raw === '' || raw == null) return { v: '' };
    if (typeof raw === 'number') return isFinite(raw) ? (raw < 0 ? { err: 'is negative' } : { v: raw }) : { err: 'is not a number' };
    const s = String(raw).replace(/[₹,\s]|rs\.?|inr|\/-$/gi, '');
    if (s === '' || s === '-') return { v: '' };
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return { err: `"${raw}" is not a number` };
    return { v: parseFloat(s) };
  };
  const str = (v) => (v == null ? '' : String(v).trim());
  const yes = (v) => /^(y|yes|true|1|haan|ha)$/i.test(str(v));
  const no = (v) => /^(n|no|false|0|nahi|na)$/i.test(str(v));
  const unclear = (v) => /\?/.test(str(v)); // the AI is told to write ?? for anything unreadable

  // Finds the header row on the first sheet that has it; returns rows as objects keyed by field.
  const readSheet = (wb, kind) => {
    const K = KINDS[kind];
    const lookup = {};
    K.cols.forEach((c) => { [c.head].concat(c.alias || []).forEach((a) => { const n = norm(a); if (!(n in lookup)) lookup[n] = c.k; }); });
    for (const name of wb.SheetNames) {
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' });
      for (let r = 0; r < Math.min(aoa.length, 15); r++) {
        const map = {};
        aoa[r].forEach((cell, ci) => { const k = lookup[norm(cell)]; if (k && !(k in map)) map[k] = ci; });
        const need = K.cols.filter((c) => c.need).map((c) => c.k);
        if (Object.keys(map).length >= 3 && need.every((k) => k in map)) {
          const rows = [];
          for (let i = r + 1; i < aoa.length; i++) {
            const o = { _row: i + 1 };
            let any = false;
            Object.entries(map).forEach(([k, ci]) => { o[k] = aoa[i][ci]; if (str(o[k]) !== '') any = true; });
            if (any) rows.push(o);
          }
          return { rows, sheet: name, missing: K.cols.filter((c) => !(c.k in map)).map((c) => c.head) };
        }
      }
    }
    const need = K.cols.filter((c) => c.need).map((c) => c.head);
    return { error: `Couldn't find the header row. The first row must have the template's column names, including: ${need.join(', ')}.` };
  };

  // ---------------------------------------------------------------- model / HSN guesses
  const keyName = (s) => norm(s).replace(/^tvs/, '');
  const findModel = (name, models) => {
    const n = keyName(name); if (!n) return null;
    const exact = models.find((m) => keyName(m.name) === n); if (exact) return exact;
    const part = models.filter((m) => { const k = keyName(m.name); return k.length >= 4 && (k.includes(n) || n.includes(k)); });
    return part.length === 1 ? part[0] : null;
  };
  const guessHsn = (name) => {
    const n = norm(name);
    if (/iqube|electric|ev\b|xelectric/.test(n)) return { hsn: '87116020', gst: 5 };
    if (/jupiter|ntorq|zest|scooty|pep|scooter/.test(n)) return { hsn: '87112019', gst: 18 };
    if (/^xl|tvsxl|moped/.test(n)) return { hsn: '87112039', gst: 18 };
    return { hsn: '87112029', gst: 18 };
  };
  const chassisKey = (s) => str(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

  // ---------------------------------------------------------------- plans
  // Each planner returns { ok: [...human lines], errors: [...], warnings: [...], apply(D) }.
  const plan = {};

  plan.purchases = (rows) => {
    const D = S.data, errors = [], warnings = [];
    const groups = new Map();
    rows.forEach((r) => {
      const k = norm(r.supGstin || r.supName) + '|' + str(r.invNo).toUpperCase();
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    });
    const newSuppliers = [], newModels = [], invoices = [];
    const seenChassis = new Map();
    let sn = Math.max(0, ...D.bikes.map((b) => U.num(b.regSn)));
    const findSupplier = (gstin, name) => {
      const g = str(gstin).toUpperCase();
      const all = D.suppliers.concat(newSuppliers);
      return (g && all.find((s) => (s.gstin || '').toUpperCase() === g)) || (name && all.find((s) => norm(s.name) === norm(name))) || null;
    };
    const sorted = [...groups.values()].map((g) => ({ g, d: parseDate(g[0].date).v || '' })).sort((a, b) => a.d.localeCompare(b.d));
    sorted.forEach(({ g }) => {
      const first = g[0];
      const label = `Invoice ${str(first.invNo) || '(no number)'} (row ${g.map((r) => r._row).join(', ')})`;
      const errs = [];
      const pick = (k) => { const r = g.find((x) => str(x[k]) !== ''); return r ? r[k] : ''; };
      const invNo = str(first.invNo);
      if (!invNo) errs.push('invoice number missing');
      if (unclear(invNo)) errs.push('invoice number marked unclear');
      const dates = new Set(g.map((r) => parseDate(r.date)).map((x) => x.v || x.err));
      const dt = parseDate(pick('date'));
      if (dt.err) errs.push('date ' + dt.err); else if (!dt.v) errs.push('invoice date missing');
      if (dates.size > 1) errs.push('rows of this invoice have different dates');
      if (dt.warn) warnings.push(`${label}: date ${dt.warn}.`);
      const supGstin = str(pick('supGstin')).toUpperCase(), supName = str(pick('supName'));
      if (supGstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(supGstin)) errs.push(`supplier GSTIN "${supGstin}" is not 15 characters`);
      let sup = findSupplier(supGstin, supName);
      if (!sup && !supName && !supGstin && D.suppliers.length === 1) sup = D.suppliers[0];
      if (!sup && !supName && !supGstin) errs.push('supplier name / GSTIN missing (needed when you have more than one supplier)');
      const nums = {};
      ['freight', 'freightGst', 'printed'].forEach((k) => { const x = parseNum(pick(k)); if (x.err) errs.push(`${k === 'printed' ? 'invoice total' : k === 'freight' ? 'freight' : 'GST % on charges'} ${x.err}`); nums[k] = x.v; });
      const gs = pick('gstinShown');
      const lines = [], invModels = [], invWarn = [];
      g.forEach((r) => {
        const hasBike = str(r.chassis) || str(r.model) || str(r.bikeTaxable);
        if (!hasBike) return;
        const ch = str(r.chassis).toUpperCase().replace(/\s+/g, '');
        const where = `row ${r._row}`;
        if (!ch) { errs.push(`${where}: chassis number missing`); return; }
        if (unclear(ch) || unclear(r.engine)) errs.push(`${where}: chassis/engine marked unclear (${ch})`);
        if (seenChassis.has(chassisKey(ch))) errs.push(`${where}: chassis ${ch} is also on row ${seenChassis.get(chassisKey(ch))}`);
        seenChassis.set(chassisKey(ch), r._row);
        const ex = D.bikes.find((b) => chassisKey(b.chassis) === chassisKey(ch));
        if (ex) errs.push(`${where}: chassis ${ch} is already in stock (purchase ${(C.purchaseOf(ex) || {}).invNo || ''})`);
        const bt = parseNum(r.bikeTaxable), at = parseNum(r.accTaxable), gr = parseNum(r.gst);
        if (bt.err) errs.push(`${where}: bike value ${bt.err}`); else if (!(bt.v > 0)) errs.push(`${where}: bike value before GST missing`);
        if (at.err) errs.push(`${where}: accessory value ${at.err}`);
        if (gr.err) errs.push(`${where}: GST % ${gr.err}`);
        const modelName = str(r.model);
        if (!modelName) errs.push(`${where}: model missing`);
        let m = modelName ? findModel(modelName, D.models.concat(newModels, invModels)) : null;
        if (!m && modelName) {
          const gh = guessHsn(modelName);
          m = { id: U.uid(), name: modelName, hsn: str(r.hsn) || gh.hsn, gst: gr.v || gh.gst, exShowroom: 0, rto: 0, insurance: 0, hyp: 500 };
          invModels.push(m);
          invWarn.push(`New model "${modelName}" will be added to the price list (HSN ${m.hsn}, GST ${m.gst}%). Add its prices later in Price list.`);
        }
        const rate = gr.v === '' ? (m ? m.gst : 18) : gr.v;
        if (![5, 18, 28, 40].includes(rate)) errs.push(`${where}: GST ${rate}% is not a vehicle rate (5, 18, 28 or 40)`);
        lines.push({ ch, engine: str(r.engine).toUpperCase(), colour: str(r.colour), m, bt: bt.v || 0, at: at.v || 0, rate, row: r._row });
      });
      if (!lines.length && !(nums.freight > 0)) errs.push('no vehicle rows and no freight/charges');
      if (sup && D.purchases.find((p) => p.supplierId === sup.id && str(p.invNo).toUpperCase() === invNo.toUpperCase())) {
        warnings.push(`${label}: already entered earlier, skipped.`);
        return;
      }
      if (errs.length) { errors.push(`${label}: ${errs.join('; ')}.`); return; }
      invModels.forEach((m) => newModels.push(m));
      invWarn.forEach((w) => warnings.push(w));
      if (!sup) {
        sup = { id: U.uid(), name: supName || supGstin, gstin: supGstin, address: '' };
        newSuppliers.push(sup);
        warnings.push(`New supplier "${sup.name}" will be added.`);
      }
      // Cross-check against the printed total — the main guard against misread figures.
      let tx = 0, gst = 0;
      lines.forEach((l) => { const t = l.bt + l.at; tx += t; gst += t * l.rate / 100; });
      const fr = nums.freight || 0, frg = nums.freightGst === '' ? (fr ? 18 : 0) : nums.freightGst;
      tx += fr; gst += fr * frg / 100;
      const computed = U.r2(tx + gst);
      const printed = nums.printed || '';
      let check = '';
      if (printed) {
        const diff = U.r2(printed - computed);
        if (Math.abs(diff) > 2) warnings.push(`${label}: rows add up to ${U.rs2(computed)} but the printed total is ${U.rs2(printed)} (difference ${U.rs2(diff)}). Check the figures on the photo.`);
        else check = ' · matches printed total';
      } else warnings.push(`${label}: no printed total to cross-check against.`);
      if (gs === '' || (!yes(gs) && !no(gs))) warnings.push(`${label}: "My GSTIN printed" not given; marked "Not checked".`);
      invoices.push({
        p: { id: U.uid(), invNo, date: dt.v, supplierId: sup.id, printedTotal: printed, buyerGstinShown: yes(gs) ? true : no(gs) ? false : null, itcClaimable: true, otherCharges: fr, otherGst: frg, notes: 'Imported from Excel', estimated: false },
        lines, label: `${invNo} · ${U.fdate(dt.v)} · ${sup.name} · ${lines.length} bike${lines.length === 1 ? '' : 's'} · ${U.rs(computed)}${check}`
      });
    });
    // Total mismatches first: they are how a misread figure shows up.
    warnings.sort((a, b) => (b.includes('printed total is') ? 1 : 0) - (a.includes('printed total is') ? 1 : 0));
    return {
      ok: invoices.map((x) => x.label), errors, warnings,
      summary: `${invoices.length} invoice${invoices.length === 1 ? '' : 's'}, ${invoices.reduce((t, x) => t + x.lines.length, 0)} bikes`,
      apply(DD) {
        newSuppliers.forEach((s) => DD.suppliers.push(s));
        newModels.forEach((m) => DD.models.push(m));
        invoices.forEach(({ p, lines }) => {
          DD.purchases.push(p);
          lines.forEach((l) => {
            sn++;
            DD.bikes.push({ id: U.uid(), regSn: sn, purchaseId: p.id, modelId: l.m.id, chassis: l.ch, engine: l.engine, colour: l.colour, bikeTaxable: l.bt, accTaxable: l.at, gst: l.rate, hsn: l.m.hsn, entryDate: p.date });
          });
        });
      }
    };
  };

  plan.sales = (rows) => {
    const D = S.data, errors = [], warnings = [], sales = [];
    const usedBikes = new Set(), usedInv = new Set(D.sales.map((s) => str(s.invNo).toUpperCase()));
    const prepared = rows.map((r) => ({ r, d: parseDate(r.date) })).sort((a, b) => (a.d.v || '').localeCompare(b.d.v || '') || a.r._row - b.r._row);
    const nextSeq = {};
    const seqFor = (fy) => { if (!(fy in nextSeq)) { const s = D.sales.filter((x) => x.fy === fy).map((x) => x.seq || 0); nextSeq[fy] = (s.length ? Math.max(...s) : 0); } return ++nextSeq[fy]; };
    prepared.forEach(({ r, d }) => {
      const where = `Row ${r._row}${str(r.name) ? ' (' + str(r.name) + ')' : ''}`;
      const errs = [];
      const w0 = warnings.length; // this row's notes are dropped again if the row is rejected
      if (d.err) errs.push('date ' + d.err); else if (!d.v) errs.push('sale date missing');
      if (d.warn) warnings.push(`${where}: date ${d.warn}.`);
      if (!str(r.name)) errs.push('customer name missing');
      const ck = chassisKey(r.chassis);
      if (!ck) errs.push('chassis number missing');
      if (unclear(r.chassis)) errs.push(`chassis "${str(r.chassis)}" marked unclear`);
      let bike = ck ? D.bikes.find((b) => chassisKey(b.chassis) === ck) : null;
      if (!bike && ck.length >= 5) {
        const m = D.bikes.filter((b) => chassisKey(b.chassis).endsWith(ck));
        if (m.length === 1) { bike = m[0]; warnings.push(`${where}: chassis "${str(r.chassis)}" matched ${bike.chassis} by its last characters.`); }
        else if (m.length > 1) errs.push(`chassis ending "${ck}" matches ${m.length} bikes; give more characters`);
      }
      if (ck && !bike && !errs.some((e) => e.includes('matches'))) errs.push(`chassis ${str(r.chassis)} is not in stock (import its purchase invoice first)`);
      if (bike) {
        const sold = C.saleOfBike(bike.id);
        if (sold) errs.push(`bike ${bike.chassis} is already sold on ${sold.invNo}`);
        if (usedBikes.has(bike.id)) errs.push(`bike ${bike.chassis} appears twice in this file`);
        if (str(r.model) && C.model(bike.modelId) && !findModel(r.model, [C.model(bike.modelId)])) warnings.push(`${where}: model written as "${str(r.model)}" but chassis ${bike.chassis} is a ${C.bikeName(bike)}.`);
        if (d.v && bike.entryDate && d.v < bike.entryDate) warnings.push(`${where}: sale date is before the bike's stock entry date (${U.fdate(bike.entryDate)}).`);
      }
      const n = {};
      ['dp', 'loan', 'onRoad', 'rto', 'insurance', 'hyp', 'disbReceived'].forEach((k) => { const x = parseNum(r[k]); if (x.err) errs.push(`${KINDS.sales.cols.find((c) => c.k === k).head} ${x.err}`); n[k] = x.v; });
      const dd = parseDate(r.disbDate); if (dd.err) errs.push('loan received date ' + dd.err);
      const payTxt = norm(r.pay);
      const fin = /fin|loan|emi/.test(payTxt) || (!payTxt && (n.loan > 0 || str(r.financier) !== ''));
      if (payTxt && !fin && !/cash/.test(payTxt)) warnings.push(`${where}: payment "${str(r.pay)}" read as Cash.`);
      let onRoad;
      if (fin) {
        if (!(n.loan > 0)) errs.push('finance sale without loan amount');
        onRoad = U.num(n.dp) + U.num(n.loan);
        if (n.onRoad && Math.abs(n.onRoad - onRoad) > 1) warnings.push(`${where}: on-road ${U.rs(n.onRoad)} differs from down payment + loan ${U.rs(onRoad)}; using ${U.rs(onRoad)}.`);
      } else {
        onRoad = n.onRoad || 0;
        if (!(onRoad > 0)) errs.push('on-road amount missing');
      }
      const gstin = str(r.gstin).toUpperCase();
      if (gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin)) errs.push(`customer GSTIN "${gstin}" is not 15 characters`);
      let invNo = str(r.invNo), seq, fy = d.v ? U.fy(d.v) : '';
      if (invNo) {
        if (usedInv.has(invNo.toUpperCase())) errs.push(`invoice number ${invNo} already exists`);
        const mm = invNo.match(/(\d+)\s*$/); seq = mm ? +mm[1] : 0;
      }
      if (errs.length) { warnings.length = w0; errors.push(`${where}: ${errs.join('; ')}.`); return; }
      const model = C.model(bike.modelId) || {};
      const disbTxt = norm(r.disbTo);
      const s = {
        id: U.uid(), date: d.v, bikeId: bike.id,
        customer: { name: str(r.name), relation: str(r.relation), address: str(r.address), phone: str(r.phone), gstin, stateCode: gstin ? gstin.slice(0, 2) : S.data.settings.stateCode },
        payMode: fin ? 'finance' : 'cash', financier: fin ? str(r.financier) : '', downPayment: fin ? U.num(n.dp) : '', loanAmount: fin ? U.num(n.loan) : '', onRoad,
        rto: n.rto === '' ? U.num(model.rto) : n.rto, insurance: n.insurance === '' ? U.num(model.insurance) : n.insurance,
        hyp: fin ? (n.hyp === '' ? U.num(model.hyp || 500) : n.hyp) : 0, rtoPaid: '', insPaid: '', accessories: [],
        disbReceived: fin ? n.disbReceived : '', disbDate: fin ? dd.v : '', disbTo: /supp|dealer|direct/.test(disbTxt) ? 'supplier' : 'me',
        disbSupplierId: (C.purchaseOf(bike) || {}).supplierId || (D.suppliers[0] || {}).id || '', notes: [str(r.notes), 'Imported from Excel'].filter(Boolean).join(' · '), cancelled: false
      };
      if (n.rto === '' && !model.rto) warnings.push(`${where}: no RTO given and none in the price list for ${C.bikeName(bike)}; RTO set to 0.`);
      const c = C.saleCalc(s);
      if (c.vehIncl <= 0) { warnings.length = w0; errors.push(`${where}: RTO + insurance + HYP (${U.rs(c.rto + c.ins + c.hyp)}) is more than the amount collected (${U.rs(onRoad)}).`); return; }
      if (c.profit < 0) warnings.push(`${where}: this sale shows a loss of ${U.rs(-c.profit)}. Check the figures.`);
      if (!invNo) { seq = seqFor(fy); invNo = `${S.data.settings.invPrefix || 'INV'}/${fy}/${String(seq).padStart(4, '0')}`; }
      else nextSeq[fy] = Math.max(seqFor(fy) - 1, seq);
      usedInv.add(invNo.toUpperCase()); usedBikes.add(bike.id);
      Object.assign(s, { invNo, seq, fy });
      const later = D.sales.find((x) => x.fy === fy && x.date > s.date && !x.cancelled);
      if (later && !str(r.invNo)) warnings.push(`${where}: gets ${invNo}, but ${later.invNo} is dated later (${U.fdate(later.date)}), so numbers won't be in date order.`);
      sales.push({ s, label: `${invNo} · ${U.fdate(s.date)} · ${s.customer.name} · ${C.bikeName(bike)} · ${fin ? 'Finance' : 'Cash'} ${U.rs(onRoad)} · profit ${U.rs(c.profit)}` });
    });
    return {
      ok: sales.map((x) => x.label), errors, warnings,
      summary: `${sales.length} sale${sales.length === 1 ? '' : 's'}`,
      apply(DD) { sales.forEach(({ s }) => DD.sales.push(s)); }
    };
  };

  plan.accessories = (rows) => {
    const D = S.data, errors = [], warnings = [], buys = [], newItems = [];
    const findItem = (name) => D.accItems.concat(newItems).find((i) => norm(i.name) === norm(name));
    rows.forEach((r) => {
      const where = `Row ${r._row}${str(r.name) ? ' (' + str(r.name) + ')' : ''}`;
      const errs = [];
      const name = str(r.name);
      if (!name) errs.push('item name missing');
      if (unclear(name)) errs.push('item name marked unclear');
      const n = {};
      ['gst', 'sellPrice', 'qty', 'amount', 'gstAmount'].forEach((k) => { const x = parseNum(r[k]); if (x.err) errs.push(`${KINDS.accessories.cols.find((c) => c.k === k).head} ${x.err}`); n[k] = x.v; });
      ['qty', 'amount', 'gstAmount'].forEach((k) => { if (unclear(r[k])) errs.push(`${KINDS.accessories.cols.find((c) => c.k === k).head} marked unclear`); });
      if (n.gst !== '' && ![0, 5, 12, 18, 28].includes(n.gst)) errs.push(`GST ${n.gst}% is not a valid rate`);
      const isBuy = n.qty !== '' || n.amount !== '';
      const d = parseDate(r.date);
      let gstBill = false;
      if (isBuy) {
        if (d.err) errs.push('date ' + d.err); else if (!d.v) errs.push('date missing');
        if (d.warn) warnings.push(`${where}: date ${d.warn}.`);
        if (!(n.qty > 0)) errs.push('quantity missing');
        if (!(n.amount > 0)) errs.push('amount missing');
        gstBill = yes(r.gstBill);
        if (gstBill && !(n.gstAmount > 0)) errs.push('GST bill = Y but no GST amount');
        if (n.gstAmount > n.amount) errs.push('GST amount is more than the total paid');
        if (!gstBill && n.gstAmount > 0) warnings.push(`${where}: GST amount given but "GST bill with my GSTIN" is not Y, so no credit will be claimed.`);
        const vg = str(r.vendorGstin).toUpperCase();
        if (vg && !/^[0-9]{2}[A-Z0-9]{13}$/.test(vg)) errs.push(`vendor GSTIN "${vg}" is not 15 characters`);
      }
      if (errs.length) { errors.push(`${where}: ${errs.join('; ')}.`); return; }
      let it = findItem(name);
      if (!it) {
        it = { id: U.uid(), name, hsn: str(r.hsn) || (/helmet/i.test(name) ? '65061010' : '87141090'), gst: n.gst === '' ? 18 : n.gst, sellPrice: n.sellPrice || 0 };
        newItems.push(it);
        warnings.push(`New accessory item "${name}" will be added (HSN ${it.hsn}, GST ${it.gst}%).`);
      }
      if (!isBuy) return;
      const dup = D.accPurchases.find((p) => p.itemId === it.id && p.date === d.v && U.num(p.qty) === n.qty && U.num(p.amount) === n.amount);
      if (dup) { warnings.push(`${where}: same purchase already entered, skipped.`); return; }
      buys.push({ a: { id: U.uid(), date: d.v, itemId: it.id, vendor: str(r.vendor), qty: n.qty, amount: n.amount, gstBill, gstAmount: gstBill ? n.gstAmount : 0, billNo: str(r.billNo), vendorGstin: str(r.vendorGstin).toUpperCase() },
        label: `${U.fdate(d.v)} · ${name} · ${n.qty} pcs · ${U.rs(n.amount)} (${U.rs2(n.amount / n.qty)} each)${str(r.vendor) ? ' · ' + str(r.vendor) : ''}` });
    });
    return {
      ok: buys.map((x) => x.label).concat(buys.length ? [] : newItems.map((i) => `Item: ${i.name}`)), errors, warnings,
      summary: `${buys.length} purchase${buys.length === 1 ? '' : 's'}${newItems.length ? `, ${newItems.length} new item${newItems.length === 1 ? '' : 's'}` : ''}`,
      count: buys.length + newItems.length,
      apply(DD) { newItems.forEach((i) => DD.accItems.push(i)); buys.forEach(({ a }) => DD.accPurchases.push(a)); }
    };
  };

  // ---------------------------------------------------------------- UI
  const list = (items, cls, max = 60) => items.length ? `<ul class="imp-list ${cls}">${items.slice(0, max).map((t) => `<li>${h(t)}</li>`).join('')}${items.length > max ? `<li>… and ${items.length - max} more</li>` : ''}</ul>` : '';

  const openImport = (kind) => {
    const K = KINDS[kind];
    let current = null;
    const d = U.modal({
      title: K.title,
      body: `<ol class="steps imp-steps">
          <li><span><b>Download the template</b> and give it to the AI with the photos of your ${h(K.what)}.<br><button type="button" class="btn sm" data-imp="template" style="margin-top:6px"><span class="i i-xls"></span>Download ${h(K.file)}</button></span></li>
          <li><span><b>Copy these instructions</b> into the chat with the photos.<br><button type="button" class="btn sm" data-imp="copy" style="margin-top:6px">Copy instructions for the AI</button>
            <details style="margin-top:6px"><summary style="cursor:pointer;color:var(--ink-2)">See the instructions</summary><textarea readonly class="imp-prompt">${h(promptText(kind))}</textarea></details></span></li>
          <li><span><b>Choose the Excel file the AI gave you.</b> You'll see a check before anything is saved.<br>
            <label class="btn sm primary" style="margin-top:6px"><input type="file" accept=".xlsx,.xls,.csv" data-imp="file" hidden>Choose filled Excel…</label> <span class="imp-file muted"></span></span></li>
        </ol>
        <div class="imp-result" aria-live="polite"></div>`,
      actions: '<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="ok" disabled data-imp="go">Import</button>'
    });
    d.style.width = 'min(860px, 96vw)';
    const result = d.querySelector('.imp-result'), go = d.querySelector('[data-imp=go]');
    d.querySelector('[data-imp=template]').addEventListener('click', () => XLSX.writeFile(templateWorkbook(kind), K.file));
    d.querySelector('[data-imp=copy]').addEventListener('click', async (e) => {
      const txt = promptText(kind);
      try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Copied ✓'; }
      catch (err) { const ta = d.querySelector('.imp-prompt'); d.querySelector('details').open = true; ta.focus(); ta.select(); document.execCommand('copy'); e.target.textContent = 'Copied ✓'; }
    });
    d.querySelector('[data-imp=file]').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      d.querySelector('.imp-file').textContent = f.name;
      go.disabled = true; current = null;
      const rd = new FileReader();
      rd.onload = () => {
        let sheet;
        try { sheet = readSheet(XLSX.read(new Uint8Array(rd.result), { type: 'array', cellDates: true }), kind); }
        catch (err) { result.innerHTML = `<div class="callout crit"><span class="i i-alert"></span><span>This file could not be opened as Excel: ${h(err.message)}</span></div>`; return; }
        if (sheet.error) { result.innerHTML = `<div class="callout crit"><span class="i i-alert"></span><span>${h(sheet.error)}</span></div>`; return; }
        if (!sheet.rows.length) { result.innerHTML = '<div class="callout warn"><span class="i i-alert"></span><span>The file has headers but no rows.</span></div>'; return; }
        const pl = plan[kind](sheet.rows);
        const n = pl.count != null ? pl.count : pl.ok.length;
        current = n ? pl : null;
        go.disabled = !n;
        go.textContent = n ? `Import ${pl.summary}` : 'Import';
        result.innerHTML = `
          <div class="imp-head">${h(sheet.rows.length)} row${sheet.rows.length === 1 ? '' : 's'} read from sheet "${h(sheet.sheet)}".</div>
          ${pl.errors.length ? `<div class="callout crit"><span class="i i-alert"></span><span><b>${pl.errors.length} problem${pl.errors.length === 1 ? '' : 's'}: these will NOT be imported.</b> Fix them in the Excel (or ask the AI to re-read that photo) and import the file again; rows already imported are skipped automatically.</span></div>${list(pl.errors, 'crit')}` : ''}
          ${pl.warnings.length ? `<div class="callout warn"><span class="i i-info"></span><span><b>Please check ${pl.warnings.length} thing${pl.warnings.length === 1 ? '' : 's'}</b> (these will still be imported):</span></div>${list(pl.warnings, 'warn')}` : ''}
          ${n ? `<div class="callout good"><span class="i i-check"></span><span><b>Ready to import: ${h(pl.summary)}.</b></span></div>${list(pl.ok, '')}` : '<div class="callout info"><span class="i i-info"></span><span>Nothing new to import.</span></div>'}`;
      };
      rd.readAsArrayBuffer(f);
    });
    d.addEventListener('close', () => {
      d.style.width = '';
      if (d.returnValue !== 'ok' || !current) return;
      if (S.commit((D) => current.apply(D))) U.toast(`Imported ${current.summary}`);
      App.render();
    }, { once: true });
  };

  V.handlers['import'] = (el) => openImport(el.dataset.kind);
  V.importKinds = KINDS; // exposed for tests
  V.importPrompt = promptText;
})();
