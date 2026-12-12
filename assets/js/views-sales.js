(function () {
  const V = window.V = window.V || {}; V.handlers = V.handlers || {};
  const h = U.h;
  const FINANCIERS = ['Tata Capital', 'TVS Credit', 'HDB Financial', 'Bajaj Finance', 'IDFC First', 'L&T Finance', 'Shriram Finance', 'Hinduja Leyland'];

  const statusPill = (s, c) => {
    if (s.cancelled) return '<span class="pill neutral">Cancelled</span>';
    if (s.payMode === 'cash') return '<span class="pill good"><span class="dot"></span>Cash</span>';
    if (c.disbPending) return '<span class="pill warn"><span class="dot"></span>Loan pending</span>';
    if (c.shortfall > 0.5) return `<span class="pill crit"><span class="dot"></span>Short ${U.rs(c.shortfall)}</span>`;
    return '<span class="pill good"><span class="dot"></span>Loan received</span>';
  };

  // ---------------- List ----------------
  let q = '';
  V.sales = {
    title: () => 'Sales',
    html() {
      return `
      <div class="page-head"><div><h1>Sales & invoices</h1><p>Every sale creates a GST tax invoice with the next number in the series.</p></div>
        <div class="head-actions"><button class="btn" data-action="import" data-kind="sales"><span class="i i-xls"></span>Import from Excel</button><a class="btn primary" href="#/sale/new"><span class="i i-plus"></span>New sale</a></div></div>
      <div class="filters">${App.monthPicker()}</div>
      <div class="card">
        <div class="toolbar"><input class="input search" id="saleSearch" placeholder="Search customer, invoice, chassis, model…" value="${h(q)}" aria-label="Search sales">
          <span style="color:var(--ink-3)" id="saleCount" aria-live="polite"></span></div>
        <div id="saleResults">${this.results()}</div>
      </div>`;
    },
    // The searchable part of the page, redrawn on each keystroke without touching the search box.
    results() {
      const ym = App.month;
      const accMap = this._acc || C.accStock();
      const rows = S.data.sales.filter((s) => U.month(s.date) === ym).sort((a, b) => b.date.localeCompare(a.date) || b.seq - a.seq)
        .map((s) => ({ s, c: C.saleCalc(s, accMap) }))
        .filter(({ s, c }) => !q || [s.customer.name, s.invNo, s.customer.phone, c.bike && c.bike.chassis, c.bike && C.bikeName(c.bike), s.financier].join(' ').toLowerCase().includes(q.toLowerCase()));
      const live = rows.filter((r) => !r.s.cancelled);
      this._count = `${live.length} sale${live.length === 1 ? '' : 's'}${q ? ' found' : ''} · ${U.rs(live.reduce((t, r) => t + r.c.onRoad, 0))} collected · ${U.rs(live.reduce((t, r) => t + r.c.profit, 0))} gross profit`;
      if (!rows.length && q) return `<div class="empty"><h3>No sales match "${h(q)}"</h3></div>`;
      return `
        ${rows.length ? `<div class="table-wrap"><table class="t">
          <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Bike</th><th>Payment</th><th class="n">On-road</th><th class="n">Profit</th><th></th></tr></thead>
          <tbody>${rows.map(({ s, c }) => `<tr class="click" tabindex="0" data-href="#/sale/${s.id}">
            <td class="mono">${h(s.invNo)}</td><td>${U.fdate(s.date)}</td>
            <td><div class="strong">${h(s.customer.name)}</div><div class="muted">${h(s.customer.phone || '')}</div></td>
            <td><div>${h(c.bike ? C.bikeName(c.bike) : '—')}</div><div class="muted mono">${h(c.bike ? c.bike.chassis : '')}</div></td>
            <td>${statusPill(s, c)}<div class="muted">${h(s.financier || '')}</div></td>
            <td class="n">${U.rs(c.onRoad)}</td><td class="n ${c.profit < 0 ? 'neg' : ''}">${s.cancelled ? '—' : U.rs(c.profit)}</td>
            <td><a class="btn sm" href="#/invoice/${s.id}"><span class="i i-print"></span>Invoice</a></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><h3>No sales in ${U.monthLong(ym)}</h3><p>Record a sale to create the customer invoice.</p><a class="btn primary" href="#/sale/new"><span class="i i-plus"></span>New sale</a></div>`}`;
    },
    mount() {
      const el = document.getElementById('saleSearch');
      const count = document.getElementById('saleCount');
      count.textContent = this._count;
      this._acc = C.accStock();
      el.addEventListener('input', () => {
        q = el.value;
        document.getElementById('saleResults').innerHTML = this.results();
        count.textContent = this._count;
      });
    },
    leave() { this._acc = null; }
  };

  // ---------------- Form ----------------
  let draft = null, bikeQ = '';
  const blankSale = () => ({
    id: null, date: U.today(), bikeId: '', customer: { name: '', relation: '', address: '', phone: '', gstin: '', stateCode: S.data.settings.stateCode },
    payMode: 'cash', financier: '', downPayment: '', loanAmount: '', onRoad: '', rto: '', insurance: '', hyp: 500, rtoPaid: '', insPaid: '',
    accessories: [], disbReceived: '', disbDate: '', disbTo: 'me', disbSupplierId: (S.data.suppliers[0] || {}).id || '', notes: '', cancelled: false
  });

  const prefillFromModel = () => {
    const b = S.byId('bikes', draft.bikeId); if (!b) return;
    const m = C.model(b.modelId); if (!m) return;
    draft.rto = m.rto || ''; draft.insurance = m.insurance || ''; draft.hyp = m.hyp || 500;
    if (draft.payMode === 'cash' && !draft.onRoad) draft.onRoad = U.num(m.exShowroom) + U.num(m.rto) + U.num(m.insurance) || '';
  };

  // For finance the on-road total is always down payment + loan; kept in step by syncOnRoad().
  const syncOnRoad = () => { if (draft && draft.payMode === 'finance') draft.onRoad = U.num(draft.downPayment) + U.num(draft.loanAmount); };

  const summaryHtml = () => {
    const s = draft;
    const c = C.saleCalc(s);
    if (!c.bike) return `<div class="card card-pad"><h3 style="margin:0 0 6px">Summary</h3><p style="color:var(--ink-2);margin:0">Pick a bike from stock to see the invoice amounts and your profit.</p></div>`;
    const tax = c.inter ? `<div class="sumrow"><span>IGST</span><span>${U.rs2(c.igst)}</span></div>` :
      `<div class="sumrow"><span>CGST</span><span>${U.rs2(c.cgst)}</span></div><div class="sumrow"><span>SGST</span><span>${U.rs2(c.sgst)}</span></div>`;
    let call = '';
    if (c.vehIncl <= 0) call += `<div class="callout crit"><span class="i i-alert"></span><span>RTO, insurance and accessories add up to more than the amount collected.</span></div>`;
    else if (c.profit < 0) call += `<div class="callout crit"><span class="i i-alert"></span><span><b>Loss of ${U.rs(-c.profit)}</b> on this bike.</span></div>`;
    if (c.overList != null && c.overList > 0.5) call += `<div class="callout warn"><span class="i i-info"></span><span>Charged <b>${U.rs(c.overList)}</b> above the list on-road price of ${U.rs(c.listOnRoad)}. Keep bills for any extras.</span></div>`;
    if (c.overList != null && c.overList < -0.5) call += `<div class="callout info"><span class="i i-info"></span><span>Discount of <b>${U.rs(-c.overList)}</b> on the list on-road price of ${U.rs(c.listOnRoad)}.</span></div>`;
    if (!c.cost.itc) call += `<div class="callout warn"><span class="i i-info"></span><span>No GST credit on this bike's purchase invoice, so its cost includes GST.</span></div>`;
    return `<div class="card card-pad">
      <h3 style="margin:0 0 10px">Summary</h3>
      <div class="sumrow big"><span>Customer pays</span><span>${U.rs(c.onRoad)}</span></div>
      <div class="sumrow"><span>Less RTO</span><span>− ${U.rs(c.rto)}</span></div>
      <div class="sumrow"><span>Less insurance</span><span>− ${U.rs(c.ins)}</span></div>
      ${c.hyp ? `<div class="sumrow"><span>Less hypothecation</span><span>− ${U.rs(c.hyp)}</span></div>` : ''}
      ${c.accTotal ? `<div class="sumrow"><span>Accessories (billed)</span><span>${U.rs(c.accTotal)}</span></div>` : ''}
      <div class="divider"></div>
      <div class="sumrow"><span>Vehicle value before GST</span><span>${U.rs2(c.vehTaxable)}</span></div>
      ${c.accTotal ? `<div class="sumrow"><span>Accessories before GST</span><span>${U.rs2(c.taxableTotal - c.vehTaxable)}</span></div>` : ''}
      ${tax}
      <div class="sumrow total"><span>Tax invoice value</span><span>${U.rs2(c.invoiceValue)}</span></div>
      <div class="divider"></div>
      <div class="sumrow"><span>Purchase cost${c.cost.itc ? ' (before GST)' : ' (incl. GST)'}</span><span>− ${U.rs(c.cost.forProfit)}</span></div>
      ${c.accCost ? `<div class="sumrow"><span>Accessories cost</span><span>− ${U.rs(c.accCost)}</span></div>` : ''}
      ${c.passMargin ? `<div class="sumrow"><span>RTO / insurance margin</span><span>${U.signed(c.passMargin)}</span></div>` : ''}
      ${c.shortfall ? `<div class="sumrow"><span>Loan short-paid</span><span>− ${U.rs(c.shortfall)}</span></div>` : ''}
      <div class="sumrow big"><span>Gross profit</span><span class="${c.profit < 0 ? 'neg' : ''}">${U.rs(c.profit)}</span></div>
      <div class="stack" style="gap:8px;margin-top:10px">${call}</div>
    </div>`;
  };

  const bikeOptions = () => {
    const avail = S.data.bikes.filter((b) => b.id === draft.bikeId || !C.isSold(b));
    const list = avail.filter((b) => !bikeQ || [C.bikeName(b), b.chassis, b.colour, b.regSn].join(' ').toLowerCase().includes(bikeQ.toLowerCase()))
      .sort((a, b) => (b.id === draft.bikeId) - (a.id === draft.bikeId) || a.entryDate.localeCompare(b.entryDate));
    if (!list.length) return `<div class="callout info"><span class="i i-info"></span><span>No bikes match. Add bikes through <a href="#/purchases">Purchases</a>.</span></div>`;
    return `<div class="bike-pick" role="listbox" aria-label="Bikes in stock">${list.map((b) => `
      <button type="button" class="bike-opt ${b.id === draft.bikeId ? 'on' : ''}" role="option" aria-selected="${b.id === draft.bikeId}" data-action="pick-bike" data-id="${b.id}">
        <span class="m">${h(C.bikeName(b))}</span>
        <span class="c mono">${h(b.chassis)}</span>
        <span class="c">${h(b.colour || '')} · in stock ${U.days(b.entryDate)} days${b.regSn ? ' · S.N ' + h(b.regSn) : ''}</span>
      </button>`).join('')}</div>`;
  };

  const accRows = () => {
    const items = S.data.accItems;
    if (!items.length) return `<p style="color:var(--ink-2);margin:0">No accessories set up yet. Add them under <a href="#/accessories">Accessories</a>.</p>`;
    return `<table class="t edit"><thead><tr><th style="width:45%">Item</th><th class="n">Qty</th><th class="n">Price per unit incl. GST</th><th></th></tr></thead><tbody>
      ${draft.accessories.map((a, i) => `<tr>
        <td><select data-acc="${i}" data-k="itemId" aria-label="Accessory">${items.map((it) => `<option value="${it.id}" ${it.id === a.itemId ? 'selected' : ''}>${h(it.name)} · ${it.gst}%</option>`).join('')}</select></td>
        <td><input class="n" data-acc="${i}" data-k="qty" value="${h(a.qty)}" inputmode="decimal" aria-label="Quantity"></td>
        <td><input class="n" data-acc="${i}" data-k="price" value="${h(a.price)}" inputmode="decimal" aria-label="Price" placeholder="0 = free"></td>
        <td><button type="button" class="btn icon" data-action="acc-del" data-i="${i}" aria-label="Remove"><span class="i i-trash"></span></button></td></tr>`).join('')}
      </tbody></table>
      <button type="button" class="btn sm" data-action="acc-add" style="margin-top:8px"><span class="i i-plus"></span>Add accessory</button>
      <div class="hint" style="color:var(--ink-3);font-size:12px;margin-top:6px">Enter 0 as the price for free fitments. Their cost still counts against profit. The amount for paid accessories is taken out of the on-road total and billed on the invoice.</div>`;
  };

  const f = (label, name, val, extra = '') => `<label class="field"><span>${label}</span><input name="${name}" value="${h(val)}" ${extra}></label>`;

  const formHtml = () => {
    const s = draft, cu = s.customer, isNew = !s.id;
    const states = Object.entries(G.STATES).map(([k, v]) => `<option value="${k}" ${k === cu.stateCode ? 'selected' : ''}>${k} · ${h(v)}</option>`).join('');
    const fin = s.payMode === 'finance';
    return `
    <div class="page-head"><div><h1>${isNew ? 'New sale' : 'Sale ' + h(s.invNo)}</h1><p>${isNew ? 'The invoice number is assigned when you save.' : `${U.fdate(s.date)} · ${h(cu.name)}${s.cancelled ? ' · <b class="neg">Cancelled</b>' : ''}`}</p></div>
      <div class="head-actions">${!isNew ? `<a class="btn" href="#/invoice/${s.id}"><span class="i i-print"></span>Invoice</a>${!s.cancelled ? '<button class="btn danger" data-action="sale-cancel">Cancel invoice</button>' : ''}` : ''}<a class="btn" href="#/sales">Back</a></div></div>
    <form id="saleForm" class="form-layout" autocomplete="off">
      <div class="stack">
        <div class="card"><div class="card-head"><h3>1 · Customer</h3></div><div class="card-body grid g3">
          ${f('Customer name *', 'c.name', cu.name, 'required')}
          ${f('S/o, W/o, D/o', 'c.relation', cu.relation)}
          ${f('Mobile', 'c.phone', cu.phone, 'inputmode="tel"')}
          <label class="field span2"><span>Address</span><input name="c.address" value="${h(cu.address)}"></label>
          ${f('Sale date *', 'date', s.date, 'type="date" required')}
          <label class="field"><span>State (place of supply)</span><select name="c.stateCode">${states}</select></label>
          ${f('Customer GSTIN <em>(only if a business)</em>', 'c.gstin', cu.gstin, 'maxlength="15" style="text-transform:uppercase"')}
        </div></div>

        <div class="card"><div class="card-head"><h3>2 · Bike from stock</h3><input class="input" style="max-width:280px" id="bikeSearch" placeholder="Search model, chassis, colour" value="${h(bikeQ)}" aria-label="Search bikes"></div>
          <div class="card-body" id="bikeBox">${bikeOptions()}</div></div>

        <div class="card"><div class="card-head"><h3>3 · Payment</h3>
          <div class="seg" role="radiogroup" aria-label="Payment mode"><button type="button" class="${!fin ? 'on' : ''}" data-action="paymode" data-v="cash" role="radio" aria-checked="${!fin}">Cash</button><button type="button" class="${fin ? 'on' : ''}" data-action="paymode" data-v="finance" role="radio" aria-checked="${fin}">Finance</button></div></div>
          <div class="card-body grid g3">
            ${fin ? `<label class="field"><span>Financier</span><input name="financier" list="finList" value="${h(s.financier)}"><datalist id="finList">${FINANCIERS.map((x) => `<option value="${h(x)}">`).join('')}</datalist></label>
              ${f('Down payment', 'downPayment', s.downPayment, 'inputmode="decimal"')}
              ${f('Loan amount (disbursement)', 'loanAmount', s.loanAmount, 'inputmode="decimal"')}
              <label class="field"><span>On-road total</span><input name="onRoad" value="${h(U.num(s.downPayment) + U.num(s.loanAmount) || '')}" readonly><span class="hint">Down payment + loan</span></label>`
              : f('On-road amount collected *', 'onRoad', s.onRoad, 'inputmode="decimal" required')}
            ${f('RTO registration', 'rto', s.rto, 'inputmode="decimal"')}
            ${f('Insurance', 'insurance', s.insurance, 'inputmode="decimal"')}
            ${fin ? f('Hypothecation (HYP)', 'hyp', s.hyp, 'inputmode="decimal"') : ''}
          </div>
          <details class="card-body" style="padding-top:0"><summary style="cursor:pointer;color:var(--ink-2)">Actual RTO / insurance paid (if different)</summary>
            <div class="grid g3" style="margin-top:10px">
              ${f('RTO actually paid', 'rtoPaid', s.rtoPaid, 'inputmode="decimal" placeholder="same as charged"')}
              ${f('Insurance actually paid', 'insPaid', s.insPaid, 'inputmode="decimal" placeholder="same as charged"')}
            </div></details>
        </div>

        ${fin ? `<div class="card"><div class="card-head"><h3>4 · Loan payout from financier</h3><span class="sub">Fill when the money arrives</span></div><div class="card-body grid g4">
          ${f('Amount received', 'disbReceived', s.disbReceived, 'inputmode="decimal" placeholder="pending"')}
          ${f('Received on', 'disbDate', s.disbDate, 'type="date"')}
          <label class="field"><span>Paid to</span><select name="disbTo"><option value="me" ${s.disbTo === 'me' ? 'selected' : ''}>My bank account</option><option value="supplier" ${s.disbTo === 'supplier' ? 'selected' : ''}>Directly to supplier</option></select></label>
          <label class="field"><span>Supplier</span><select name="disbSupplierId">${S.data.suppliers.map((x) => `<option value="${x.id}" ${x.id === s.disbSupplierId ? 'selected' : ''}>${h(x.name)}</option>`).join('')}</select></label>
        </div></div>` : ''}

        <div class="card"><div class="card-head"><h3>${fin ? '5' : '4'} · Accessories given</h3></div><div class="card-body" id="accBox">${accRows()}</div></div>
        <div class="card"><div class="card-body"><label class="field"><span>Notes (internal, not printed)</span><textarea name="notes">${h(s.notes)}</textarea></label></div></div>
      </div>
      <aside class="summary stack">
        <div id="sumBox">${summaryHtml()}</div>
        ${s.cancelled ? `<div class="callout info"><span class="i i-info"></span><span>This invoice is cancelled, so it can't be changed. Its number stays in your GST records as cancelled.</span></div>` : `<div class="card card-pad stack" style="gap:8px">
          <button class="btn primary" type="submit" data-then="invoice" style="justify-content:center">Save & open invoice</button>
          <button class="btn" type="submit" data-then="list" style="justify-content:center">Save</button>
        </div>`}
      </aside>
    </form>`;
  };

  const setPath = (obj, path, val) => { const k = path.split('.'); if (k[0] === 'c') obj.customer[k[1]] = val; else obj[path] = val; };

  V.sale = {
    title: (id) => (id === 'new' ? 'New sale' : 'Sale'),
    html(id) {
      if (!draft || (id === 'new' ? draft.id : draft.id !== id)) {
        draft = id === 'new' ? blankSale() : JSON.parse(JSON.stringify(S.byId('sales', id) || blankSale()));
        bikeQ = '';
      }
      if (id !== 'new' && !S.byId('sales', id)) return '<div class="empty"><h3>Sale not found</h3><a href="#/sales">Back to sales</a></div>';
      syncOnRoad();
      return formHtml();
    },
    // Called by the router when leaving this page, and after restore / erase / sample load.
    leave() { draft = null; bikeQ = ''; },
    mount() {
      const form = document.getElementById('saleForm'); if (!form) return;
      if (draft.cancelled) {
        form.querySelectorAll('input, select, textarea, button').forEach((x) => { x.disabled = true; });
        return;
      }
      const refresh = () => { syncOnRoad(); document.getElementById('sumBox').innerHTML = summaryHtml(); const o = form.querySelector('[name=onRoad][readonly]'); if (o) o.value = draft.onRoad || ''; };
      form.addEventListener('input', (e) => {
        const t = e.target;
        if (t.id === 'bikeSearch') { bikeQ = t.value; document.getElementById('bikeBox').innerHTML = bikeOptions(); return; }
        if (t.dataset.acc != null) { draft.accessories[+t.dataset.acc][t.dataset.k] = t.value; refresh(); return; }
        if (t.name) { setPath(draft, t.name, t.name === 'c.gstin' ? t.value.toUpperCase() : t.value); refresh(); }
      });
      form.addEventListener('change', (e) => { if (e.target.dataset.acc != null) { draft.accessories[+e.target.dataset.acc][e.target.dataset.k] = e.target.value; refresh(); } });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const then = (e.submitter && e.submitter.dataset.then) || 'list';
        if (draft.cancelled) return;
        syncOnRoad();
        // Work on a copy so a failed check or save leaves the form exactly as typed.
        const s = JSON.parse(JSON.stringify(draft));
        if (!s.customer.name.trim()) return alert('Enter the customer name.');
        if (!U.isDate(s.date)) return alert('Enter a valid sale date.');
        if (!s.bikeId || !S.byId('bikes', s.bikeId)) return alert('Pick the bike being sold.');
        const other = C.saleOfBike(s.bikeId);
        if (other && other.id !== s.id) return alert(`This bike is already sold on invoice ${other.invNo}.`);
        const numOk = (v) => v === '' || v == null || typeof v === 'number' ? !(U.num(v) < 0) : /^[0-9,]*\.?[0-9]*$/.test(String(v).trim());
        const numFields = { downPayment: 'Down payment', loanAmount: 'Loan amount', onRoad: 'On-road amount', rto: 'RTO', insurance: 'Insurance', hyp: 'Hypothecation', rtoPaid: 'RTO actually paid', insPaid: 'Insurance actually paid', disbReceived: 'Amount received' };
        for (const k of Object.keys(numFields)) if (!numOk(s[k])) return alert(`${numFields[k]} must be a number of zero or more.`);
        for (const a of s.accessories) {
          if (!(U.num(a.qty) > 0) || !numOk(a.qty)) return alert('Each accessory needs a quantity above zero.');
          if (!numOk(a.price)) return alert('Accessory prices must be zero or more.');
        }
        if (!(U.num(s.onRoad) > 0)) return alert('Enter the amount collected.');
        const c = C.saleCalc(s);
        if (c.vehIncl <= 0) return alert('RTO, insurance and accessories are more than the amount collected. Please check.');
        if (s.customer.gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(s.customer.gstin)) return alert('Customer GSTIN must be 15 characters starting with the state code (or leave it blank).');
        if (!s.id) { const no = C.nextInvoiceNo(s.date); Object.assign(s, { id: U.uid(), invNo: no.invNo, seq: no.seq, fy: no.fy }); }
        if (s.payMode === 'cash') { s.financier = ''; s.downPayment = ''; s.loanAmount = ''; s.hyp = 0; s.disbReceived = ''; }
        if (!S.upsert('sales', s)) return; // nothing saved; the form stays open with the entries
        U.toast(`Saved ${s.invNo}`);
        draft = null;
        App.month = U.month(s.date);
        App.go(then === 'invoice' ? `#/invoice/${s.id}` : '#/sales');
      });
    }
  };

  V.handlers['pick-bike'] = (el) => {
    if (!draft || draft.cancelled) return;
    const changed = draft.bikeId !== el.dataset.id;
    draft.bikeId = el.dataset.id;
    if (changed) { if (draft.payMode === 'cash') draft.onRoad = ''; prefillFromModel(); }
    App.render();
  };
  V.handlers['paymode'] = (el) => { if (!draft || draft.cancelled) return; draft.payMode = el.dataset.v; if (draft.payMode === 'finance' && !U.num(draft.hyp)) draft.hyp = 500; App.render(); };
  V.handlers['acc-add'] = () => { if (!draft || draft.cancelled) return; const it = S.data.accItems[0]; draft.accessories.push({ itemId: it.id, qty: 1, price: it.sellPrice || 0 }); App.render(); };
  V.handlers['acc-del'] = (el) => { if (!draft || draft.cancelled) return; draft.accessories.splice(+el.dataset.i, 1); App.render(); };
  V.handlers['sale-cancel'] = async () => {
    if (!(await U.confirm('Cancel this invoice?', 'The invoice number stays in your records as cancelled (needed for GST) and the bike goes back into stock.', 'Cancel invoice'))) return;
    const id = draft.id;
    if (!S.commit((D) => { const s = D.sales.find((x) => x.id === id); if (s) s.cancelled = true; })) return;
    draft = null; U.toast('Invoice cancelled'); App.go('#/sales');
  };
})();
