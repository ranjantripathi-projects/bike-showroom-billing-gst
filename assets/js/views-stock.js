(function () {
  const V = window.V = window.V || {}; V.handlers = V.handlers || {};
  const h = U.h;

  // ---------------- Stock ----------------
  let stockFilter = 'in', stockQ = '';
  V.stock = {
    title: () => 'Bike stock',
    html() {
      const seg = (v, l) => `<button class="${stockFilter === v ? 'on' : ''}" data-action="stock-filter" data-v="${v}">${l}</button>`;
      return `
      <div class="page-head"><div><h1>Bike stock</h1><p>Your stock register. Bikes come in through purchase invoices and go out when sold.</p></div>
        <div class="head-actions"><button class="btn" data-action="stock-xls"><span class="i i-xls"></span>Export to Excel</button><a class="btn primary" href="#/purchase/new"><span class="i i-plus"></span>Add purchase invoice</a></div></div>
      <div class="card">
        <div class="toolbar"><div class="seg">${seg('in', 'In stock')}${seg('sold', 'Sold')}${seg('all', 'All')}</div>
          <input class="input search" id="stockSearch" placeholder="Search model, chassis, colour, customer…" value="${h(stockQ)}" aria-label="Search stock">
          <span style="color:var(--ink-3)" id="stockCount" aria-live="polite"></span></div>
        <div id="stockResults">${this.results()}</div>
      </div>`;
    },
    results() {
      const rows = S.data.bikes.map((b) => ({ b, sale: C.saleOfBike(b.id), cost: C.bikeCost(b), p: C.purchaseOf(b) }))
        .filter((r) => stockFilter === 'all' || (stockFilter === 'in' ? !r.sale : !!r.sale))
        .filter((r) => !stockQ || [C.bikeName(r.b), r.b.chassis, r.b.engine, r.b.colour, r.b.regSn, r.p && r.p.invNo, r.sale && r.sale.customer.name].join(' ').toLowerCase().includes(stockQ.toLowerCase()))
        .sort((a, b) => (U.num(a.b.regSn) || 1e9) - (U.num(b.b.regSn) || 1e9) || a.b.entryDate.localeCompare(b.b.entryDate));
      const total = rows.reduce((t, r) => t + r.cost.total, 0);
      this._count = `${rows.length} bikes · ${U.rs(total)} at cost`;
      return `
        ${rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th class="n">S.N</th><th>Model</th><th>Chassis / engine</th><th>Colour</th><th>Entry</th><th class="n">Age</th><th class="n">Cost incl. GST</th><th>Status</th><th>Purchase</th></tr></thead><tbody>
          ${rows.map(({ b, sale, cost, p }) => {
            const age = U.days(b.entryDate, sale ? sale.date : null);
            const agePill = sale ? '' : age > 90 ? 'crit' : age > 60 ? 'warn' : '';
            return `<tr>
            <td class="n muted">${h(b.regSn || '')}</td>
            <td class="strong">${h(C.bikeName(b))}</td>
            <td><div class="mono">${h(b.chassis)}</div><div class="muted mono">${h(b.engine || '')}</div></td>
            <td>${h(b.colour || '')}</td><td>${U.fdate(b.entryDate)}</td>
            <td class="n">${agePill ? `<span class="pill ${agePill}">${age} d</span>` : age + ' d'}</td>
            <td class="n">${U.rs(cost.total)}${p && p.estimated ? '<div class="muted">estimated</div>' : ''}</td>
            <td>${sale ? `<a href="#/sale/${sale.id}">Sold ${U.fdate(sale.date)}</a><div class="muted">${h(sale.customer.name)}</div>` : '<span class="pill accent"><span class="dot"></span>In stock</span>'}</td>
            <td>${p ? `<a href="#/purchase/${p.id}">${h(p.invNo)}</a>` : '—'}</td></tr>`;
          }).join('')}</tbody></table></div>` : (stockQ ? `<div class="empty"><h3>No bikes match "${h(stockQ)}"</h3></div>` : '<div class="empty"><h3>Nothing here</h3><p>Add a purchase invoice to bring bikes into stock.</p></div>')}`;
    },
    mount() {
      const el = document.getElementById('stockSearch');
      const count = document.getElementById('stockCount');
      count.textContent = this._count;
      el.addEventListener('input', () => { stockQ = el.value; document.getElementById('stockResults').innerHTML = this.results(); count.textContent = this._count; });
    }
  };
  V.handlers['stock-filter'] = (el) => { stockFilter = el.dataset.v; App.render(); };
  V.handlers['stock-xls'] = () => {
    const aoa = [['S.N', 'Model', 'Chassis', 'Engine', 'Colour', 'Entry date', 'Purchase invoice', 'Cost before GST', 'GST', 'Cost incl. GST', 'Sold date', 'Customer', 'Invoice']];
    S.data.bikes.forEach((b) => { const s = C.saleOfBike(b.id), c = C.bikeCost(b), p = C.purchaseOf(b);
      aoa.push([b.regSn || '', C.bikeName(b), b.chassis, b.engine || '', b.colour || '', b.entryDate, p ? p.invNo : '', c.taxable, c.gst, c.total, s ? s.date : '', s ? s.customer.name : '', s ? s.invNo : '']); });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Stock register');
    XLSX.writeFile(wb, `Stock_register_${U.today()}.xlsx`);
  };

  // ---------------- Purchases ----------------
  V.purchases = {
    title: () => 'Purchases',
    html() {
      const ps = [...S.data.purchases].sort((a, b) => b.date.localeCompare(a.date));
      const pays = [...S.data.supplierPayments].sort((a, b) => b.date.localeCompare(a.date));
      return `
      <div class="page-head"><div><h1>Purchases & supplier account</h1><p>Enter each invoice from your supplier exactly as printed. Every bike line goes into stock.</p></div>
        <div class="head-actions"><button class="btn" data-action="import" data-kind="purchases"><span class="i i-xls"></span>Import from Excel</button><button class="btn" data-action="supplier-add"><span class="i i-plus"></span>Supplier</button><button class="btn" data-action="pay-add"><span class="i i-plus"></span>Payment / credit</button><a class="btn primary" href="#/purchase/new"><span class="i i-plus"></span>Purchase invoice</a></div></div>
      <div class="grid g3" style="margin-bottom:16px">
        ${S.data.suppliers.map((sp) => { const l = C.supplierLedger(sp.id); return `<div class="card tile"><div class="label">${h(sp.name)}</div><div class="value">${U.rs(l.balance)}</div><div class="foot">${l.balance >= 0 ? 'You owe' : 'Advance with supplier'} · GSTIN ${h(sp.gstin || '—')} · <a href="#" data-action="ledger" data-id="${sp.id}">Statement</a> · <a href="#" data-action="supplier-edit" data-id="${sp.id}">Edit</a></div></div>`; }).join('') || '<div class="card card-pad">Add your supplier first.</div>'}
      </div>
      <div class="card" style="margin-bottom:16px">
        <div class="card-head"><h3>Purchase invoices</h3><span class="sub">${ps.length} invoices</span></div>
        <div class="card-body table-wrap" style="padding:8px 8px 8px">
        ${ps.length ? `<table class="t"><thead><tr><th>Invoice</th><th>Date</th><th>Supplier</th><th class="n">Bikes</th><th class="n">Before GST</th><th class="n">GST</th><th class="n">Total</th><th>Your GSTIN on it</th><th>GST credit</th></tr></thead><tbody>
          ${ps.map((p) => { const c = C.purchaseCalc(p); const sp = C.supplier(p.supplierId) || {}; return `<tr class="click" tabindex="0" data-href="#/purchase/${p.id}">
            <td class="mono strong">${h(p.invNo)}${p.estimated ? ' <span class="pill warn">Estimated</span>' : ''}</td><td>${U.fdate(p.date)}</td><td>${h(sp.name || '')}</td>
            <td class="n">${c.bikes.length}</td><td class="n">${U.rs(c.taxable)}</td><td class="n">${U.rs(c.gst)}</td><td class="n strong">${U.rs(c.total)}</td>
            <td>${p.buyerGstinShown === false ? '<span class="pill crit"><span class="dot"></span>Missing</span>' : p.buyerGstinShown ? '<span class="pill good"><span class="dot"></span>Yes</span>' : '<span class="pill neutral">Not checked</span>'}</td>
            <td>${p.itcClaimable === false ? '<span class="pill neutral">Not claimed</span>' : '<span class="pill accent">Claim</span>'}</td></tr>`; }).join('')}</tbody></table>` : '<div class="empty"><h3>No purchase invoices yet</h3></div>'}
        </div></div>
      <div class="card">
        <div class="card-head"><h3>Payments & credit notes to suppliers</h3><span class="sub">Loan payouts sent straight to the supplier are counted automatically from each sale</span></div>
        <div class="card-body table-wrap" style="padding:8px">
        ${pays.length ? `<table class="t"><thead><tr><th>Date</th><th>Supplier</th><th>Type</th><th>Mode / reference</th><th>Notes</th><th class="n">Amount</th><th></th></tr></thead><tbody>
          ${pays.map((p) => `<tr><td>${U.fdate(p.date)}</td><td>${h((C.supplier(p.supplierId) || {}).name || '')}</td><td>${p.type === 'credit' ? 'Credit note' : 'Payment'}</td><td>${h([p.mode, p.ref].filter(Boolean).join(' · '))}</td><td class="muted">${h(p.notes || '')}</td><td class="n">${U.rs(p.amount)}</td>
            <td><button class="btn icon" data-action="pay-edit" data-id="${p.id}" aria-label="Edit"><span class="i i-edit"></span></button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">No payments recorded.</div>'}
        </div></div>`;
    }
  };

  const supplierModal = (sp) => {
    sp = sp || { id: '', name: '', gstin: '', address: '' };
    const d = U.modal({
      title: sp.id ? 'Edit supplier' : 'Add supplier',
      body: `<div class="grid g2"><label class="field span2"><span>Name *</span><input name="name" value="${h(sp.name)}" required></label>
        <label class="field"><span>GSTIN</span><input name="gstin" value="${h(sp.gstin)}" maxlength="15"></label>
        <label class="field"><span>Address</span><input name="address" value="${h(sp.address)}"></label></div>`,
      actions: '<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="ok">Save</button>'
    });
    return new Promise((res) => d.addEventListener('close', () => {
      if (d.returnValue !== 'ok') return res(null);
      const fd = new FormData(d.querySelector('form'));
      const obj = Object.assign({}, sp, { id: sp.id || U.uid(), name: fd.get('name').trim(), gstin: fd.get('gstin').trim().toUpperCase(), address: fd.get('address').trim() });
      if (!obj.name) return res(null);
      if (obj.gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(obj.gstin)) { alert('Supplier GSTIN should be 15 characters starting with the 2-digit state code. Nothing was saved.'); return res(null); }
      res(S.upsert('suppliers', obj) ? obj : null);
    }, { once: true }));
  };
  V.handlers['supplier-add'] = async () => { if (await supplierModal()) U.toast('Supplier saved'); App.render(); };
  V.handlers['supplier-edit'] = async (el, e) => {
    e.preventDefault();
    const sp = C.supplier(el.dataset.id); if (!sp) return;
    if (await supplierModal(sp)) U.toast('Supplier updated'); App.render();
  };

  const payModal = (p) => {
    p = p || { id: '', date: U.today(), supplierId: (S.data.suppliers[0] || {}).id, type: 'payment', amount: '', mode: 'Bank transfer', ref: '', notes: '' };
    const d = U.modal({
      title: p.id ? 'Edit payment' : 'Payment or credit note',
      body: `<div class="grid g2">
        <label class="field"><span>Date</span><input type="date" name="date" value="${h(p.date)}" required></label>
        <label class="field"><span>Supplier</span><select name="supplierId">${S.data.suppliers.map((s) => `<option value="${s.id}" ${s.id === p.supplierId ? 'selected' : ''}>${h(s.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Type</span><select name="type"><option value="payment" ${p.type === 'payment' ? 'selected' : ''}>Payment made</option><option value="credit" ${p.type === 'credit' ? 'selected' : ''}>Credit note received</option></select></label>
        <label class="field"><span>Amount *</span><input name="amount" value="${h(p.amount)}" inputmode="decimal" pattern="[0-9,]*\\.?[0-9]*" title="Enter an amount above zero" required></label>
        <label class="field"><span>Mode</span><input name="mode" value="${h(p.mode)}" list="modes"><datalist id="modes"><option value="Bank transfer"><option value="Cash"><option value="Cheque"><option value="UPI"></datalist></label>
        <label class="field"><span>Reference</span><input name="ref" value="${h(p.ref)}"></label>
        <label class="field span2"><span>Notes</span><input name="notes" value="${h(p.notes)}"></label></div>`,
      actions: `${p.id ? '<button class="btn danger" value="delete" formnovalidate style="margin-right:auto">Delete</button>' : ''}<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="ok">Save</button>`
    });
    const amt = d.querySelector('[name=amount]');
    const chk = () => amt.setCustomValidity(amt.validity.patternMismatch || U.num(amt.value) > 0 ? '' : 'Enter an amount above zero');
    chk(); amt.addEventListener('input', chk);
    d.addEventListener('close', () => {
      if (d.returnValue === 'delete') { if (S.remove('supplierPayments', p.id)) U.toast('Deleted'); App.render(); return; }
      if (d.returnValue !== 'ok') return;
      const fd = new FormData(d.querySelector('form'));
      if (!(U.num(fd.get('amount')) > 0)) return;
      if (S.upsert('supplierPayments', { id: p.id || U.uid(), date: fd.get('date'), supplierId: fd.get('supplierId'), type: fd.get('type'), amount: U.num(fd.get('amount')), mode: fd.get('mode'), ref: fd.get('ref'), notes: fd.get('notes') })) U.toast('Saved');
      App.render();
    }, { once: true });
  };
  V.handlers['pay-add'] = () => { if (!S.data.suppliers.length) return alert('Add a supplier first.'); payModal(); };
  V.handlers['pay-edit'] = (el) => payModal(S.byId('supplierPayments', el.dataset.id));
  V.handlers['ledger'] = (el, e) => {
    e.preventDefault();
    const sp = C.supplier(el.dataset.id), l = C.supplierLedger(sp.id);
    U.modal({ title: `Statement · ${sp.name}`, body: `<div class="table-wrap" style="max-height:60vh;overflow:auto"><table class="t"><thead><tr><th>Date</th><th>Entry</th><th>Reference</th><th class="n">Debit</th><th class="n">Credit</th><th class="n">Balance</th></tr></thead><tbody>
      ${l.rows.map((r) => `<tr><td>${U.fdate(r.date)}</td><td>${r.kind}</td><td class="muted">${h(r.ref)}</td><td class="n">${r.dr ? U.n2(r.dr) : ''}</td><td class="n">${r.cr ? U.n2(r.cr) : ''}</td><td class="n">${U.n2(r.bal)}</td></tr>`).join('')}
      </tbody><tfoot><tr><td colspan="5">Closing balance (you owe)</td><td class="n">${U.n2(l.balance)}</td></tr></tfoot></table></div>
      <p style="color:var(--ink-3);font-size:12.5px">Match this against the supplier's ledger. Any difference means a missing invoice, payment or credit note.</p>` });
    document.getElementById('modal').style.width = 'min(900px, 96vw)';
    document.getElementById('modal').addEventListener('close', () => { document.getElementById('modal').style.width = ''; }, { once: true });
  };

  // ---------------- Purchase invoice form ----------------
  let pd = null;
  const blankLine = (gst) => ({ id: '', regSn: '', modelId: '', modelText: '', chassis: '', engine: '', colour: '', bikeTaxable: '', accTaxable: '', gst: gst || 18, hsn: '', entryDate: '' });
  const nextSn = () => Math.max(0, ...S.data.bikes.map((b) => U.num(b.regSn)), ...((pd && pd.lines) || []).map((l) => U.num(l.regSn))) + 1;

  const totals = () => {
    let taxable = 0, gst = 0;
    pd.lines.forEach((l) => { const t = U.num(l.bikeTaxable) + U.num(l.accTaxable); taxable += t; gst += t * U.num(l.gst) / 100; });
    const oc = U.num(pd.p.otherCharges); taxable += oc; gst += oc * U.num(pd.p.otherGst) / 100;
    return { taxable: U.r2(taxable), gst: U.r2(gst), total: U.r2(taxable + gst) };
  };
  const totalsHtml = () => {
    const t = totals(); const printed = U.num(pd.p.printedTotal);
    const diff = printed ? U.r2(printed - t.total) : 0;
    return `<div class="sumrow"><span>Before GST</span><span>${U.rs2(t.taxable)}</span></div>
      <div class="sumrow"><span>GST</span><span>${U.rs2(t.gst)}</span></div>
      <div class="sumrow total"><span>Calculated total</span><span>${U.rs2(t.total)}</span></div>
      ${printed ? `<div class="sumrow"><span>Printed total</span><span>${U.rs2(printed)}</span></div>
      <div class="callout ${Math.abs(diff) <= 1 ? 'good' : 'warn'}" style="margin-top:8px"><span class="i ${Math.abs(diff) <= 1 ? 'i-check' : 'i-alert'}"></span><span>${Math.abs(diff) <= 1 ? 'Matches the printed total (round-off only).' : `Differs by <b>${U.rs2(diff)}</b>. Check the line values.`}</span></div>` : ''}`;
  };

  const modelSelect = (l, i) => `<select data-line="${i}" data-k="modelId" aria-label="Model"><option value="">— choose —</option>${S.data.models.map((m) => `<option value="${m.id}" ${m.id === l.modelId ? 'selected' : ''}>${h(m.name)}</option>`).join('')}</select>`;

  const purchaseForm = () => {
    const p = pd.p, isNew = !p.id;
    return `
    <div class="page-head"><div><h1>${isNew ? 'New purchase invoice' : 'Purchase ' + h(p.invNo)}</h1><p>Copy the values before GST ("Taxable value" / "Rate" column) from the supplier's invoice.</p></div>
      <div class="head-actions">${!isNew ? '<button class="btn danger" data-action="pur-del"><span class="i i-trash"></span>Delete</button>' : ''}<a class="btn" href="#/purchases">Back</a></div></div>
    <form id="purForm" autocomplete="off" class="stack">
      <div class="card"><div class="card-body grid g4" style="padding-top:20px">
        <label class="field"><span>Supplier *</span><select name="supplierId">${S.data.suppliers.map((s) => `<option value="${s.id}" ${s.id === p.supplierId ? 'selected' : ''}>${h(s.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Invoice number *</span><input name="invNo" value="${h(p.invNo)}" required></label>
        <label class="field"><span>Invoice date *</span><input type="date" name="date" value="${h(p.date)}" required></label>
        <label class="field"><span>Printed invoice total <em>(to cross-check)</em></span><input name="printedTotal" value="${h(p.printedTotal)}" inputmode="decimal"></label>
        <label class="check span2"><input type="checkbox" name="buyerGstinShown" ${p.buyerGstinShown ? 'checked' : ''}><span><b>My GSTIN (${h(S.data.settings.gstin || 'not set')}) is printed on this invoice</b><br><span style="color:var(--ink-3)">If not, the GST on it won't show in your GSTR-2B. Ask the supplier to re-issue it.</span></span></label>
        <label class="check span2"><input type="checkbox" name="itcClaimable" ${p.itcClaimable !== false ? 'checked' : ''}><span><b>I will claim GST credit (ITC) on this invoice</b><br><span style="color:var(--ink-3)">Untick if it won't appear in GSTR-2B. The bike cost then includes GST.</span></span></label>
      </div></div>

      <div class="card"><div class="card-head"><h3>Bikes on this invoice</h3><div class="head-actions"><button type="button" class="btn sm" data-action="pur-paste">Paste rows from Excel</button><button type="button" class="btn sm" data-action="pur-line-add"><span class="i i-plus"></span>Add bike</button></div></div>
        <div class="card-body table-wrap"><table class="t edit"><thead><tr><th>S.N</th><th style="min-width:200px">Model</th><th>Chassis no.</th><th>Engine no.</th><th>Colour</th><th class="n">Bike value before GST</th><th class="n">Accessory kit before GST</th><th class="n">GST %</th><th class="n">Line total</th><th></th></tr></thead>
        <tbody id="lineBody">${pd.lines.map((l, i) => {
          const sold = l.id && C.saleOfBike(l.id);
          const t = (U.num(l.bikeTaxable) + U.num(l.accTaxable)) * (1 + U.num(l.gst) / 100);
          return `<tr>
            <td><input class="n" style="width:56px;min-width:56px" data-line="${i}" data-k="regSn" value="${h(l.regSn)}" aria-label="S.N"></td>
            <td>${modelSelect(l, i)}</td>
            <td><input class="mono" style="min-width:170px" data-line="${i}" data-k="chassis" value="${h(l.chassis)}" aria-label="Chassis"></td>
            <td><input class="mono" style="min-width:120px" data-line="${i}" data-k="engine" value="${h(l.engine)}" aria-label="Engine"></td>
            <td><input data-line="${i}" data-k="colour" value="${h(l.colour)}" aria-label="Colour"></td>
            <td><input class="n" data-line="${i}" data-k="bikeTaxable" value="${h(l.bikeTaxable)}" inputmode="decimal" aria-label="Bike value"></td>
            <td><input class="n" data-line="${i}" data-k="accTaxable" value="${h(l.accTaxable)}" inputmode="decimal" aria-label="Accessory value"></td>
            <td><select data-line="${i}" data-k="gst" aria-label="GST rate">${[5, 18, 28, 40].map((r) => `<option ${U.num(l.gst) === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
            <td class="n" data-total="${i}">${U.n2(t)}</td>
            <td>${sold ? '<span class="pill neutral" title="Sold — cannot remove">Sold</span>' : `<button type="button" class="btn icon" data-action="pur-line-del" data-i="${i}" aria-label="Remove line"><span class="i i-trash"></span></button>`}</td></tr>`;
        }).join('') || '<tr><td colspan="10" class="muted" style="padding:16px">No bikes yet. Add a line, or paste rows copied from Excel.</td></tr>'}</tbody></table></div></div>

      <div class="grid g2">
        <div class="card"><div class="card-body grid g2" style="padding-top:20px">
          <label class="field"><span>Freight / other charges before GST</span><input name="otherCharges" value="${h(p.otherCharges)}" inputmode="decimal"></label>
          <label class="field"><span>GST % on charges</span><input name="otherGst" value="${h(p.otherGst)}" inputmode="decimal"></label>
          <label class="field spanall"><span>Notes</span><textarea name="notes">${h(p.notes)}</textarea></label>
          <label class="check spanall"><input type="checkbox" name="estimated" ${p.estimated ? 'checked' : ''}><span>Values are estimated (real invoice not available yet)</span></label>
        </div></div>
        <div class="card card-pad"><div id="purTotals">${totalsHtml()}</div>
          <div class="head-actions" style="margin-top:14px;justify-content:flex-end"><button class="btn primary" type="submit">Save invoice</button></div></div>
      </div>
    </form>`;
  };

  V.purchase = {
    title: () => 'Purchase invoice',
    html(id) {
      if (!S.data.suppliers.length) return `<div class="empty"><h3>Add your supplier first</h3><button class="btn primary" data-action="supplier-add">Add supplier</button></div>`;
      if (!pd || (id === 'new' ? pd.p.id : pd.p.id !== id)) {
        if (id === 'new') pd = { p: { id: '', invNo: '', date: U.today(), supplierId: S.data.suppliers[0].id, printedTotal: '', buyerGstinShown: true, itcClaimable: true, otherCharges: '', otherGst: 18, notes: '', estimated: false }, lines: [] };
        else {
          const p = S.byId('purchases', id); if (!p) return '<div class="empty"><h3>Invoice not found</h3></div>';
          pd = { origDate: p.date, p: JSON.parse(JSON.stringify(p)), lines: S.data.bikes.filter((b) => b.purchaseId === id).map((b) => JSON.parse(JSON.stringify(b))).sort((a, b) => U.num(a.regSn) - U.num(b.regSn)) };
        }
      }
      return purchaseForm();
    },
    leave() { pd = null; },
    mount() {
      const form = document.getElementById('purForm'); if (!form) return;
      const upd = (e) => {
        const t = e.target;
        if (t.dataset.line != null) {
          const l = pd.lines[+t.dataset.line]; l[t.dataset.k] = t.dataset.k === 'chassis' || t.dataset.k === 'engine' ? t.value.toUpperCase() : t.value;
          if (t.dataset.k === 'modelId') { const m = C.model(t.value); if (m) { l.gst = m.gst; l.hsn = m.hsn; const sel = form.querySelector(`[data-line="${t.dataset.line}"][data-k=gst]`); if (sel) sel.value = m.gst; } }
          const cell = form.querySelector(`[data-total="${t.dataset.line}"]`);
          if (cell) cell.textContent = U.n2((U.num(l.bikeTaxable) + U.num(l.accTaxable)) * (1 + U.num(l.gst) / 100));
        } else if (t.name) pd.p[t.name] = t.type === 'checkbox' ? t.checked : t.value;
        document.getElementById('purTotals').innerHTML = totalsHtml();
      };
      form.addEventListener('input', upd);
      form.addEventListener('change', upd);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        // Work on copies: a failed check or save leaves the form as typed.
        const p = JSON.parse(JSON.stringify(pd.p));
        const src = JSON.parse(JSON.stringify(pd.lines));
        if (!String(p.invNo).trim()) return alert('Enter the invoice number.');
        if (!U.isDate(p.date)) return alert('Enter a valid invoice date.');
        const dupInv = S.data.purchases.find((x) => x.id !== p.id && x.supplierId === p.supplierId && String(x.invNo).trim().toUpperCase() === String(p.invNo).trim().toUpperCase());
        if (dupInv) return alert(`Invoice ${p.invNo} from this supplier is already entered.`);
        const isNum = (v) => v === '' || v == null || typeof v === 'number' ? !(U.num(v) < 0) : /^[0-9,]*\.?[0-9]*$/.test(String(v).trim());
        if (!isNum(p.printedTotal) || !isNum(p.otherCharges) || !isNum(p.otherGst)) return alert('Printed total, other charges and GST % must be numbers of zero or more.');
        // Only completely empty lines are skipped; a line with anything typed in must be complete.
        const blank = (l) => !String(l.chassis || '').trim() && !l.modelId && !String(l.engine || '').trim() && !String(l.colour || '').trim() && !U.num(l.bikeTaxable) && !U.num(l.accTaxable);
        const lines = src.filter((l) => !blank(l));
        const seen = new Map();
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i];
          const n = src.indexOf(l) + 1;
          const ch = String(l.chassis || '').trim().toUpperCase();
          if (!ch) return alert(`Line ${n}: enter the chassis number (or delete the line).`);
          if (!l.modelId) return alert(`Line ${n} (${ch}): choose the model.`);
          if (!isNum(l.bikeTaxable) || !(U.num(l.bikeTaxable) > 0)) return alert(`Line ${n} (${ch}): enter the bike value before GST.`);
          if (!isNum(l.accTaxable)) return alert(`Line ${n} (${ch}): accessory value must be zero or more.`);
          if (seen.has(ch)) return alert(`Chassis ${ch} is entered twice on this invoice (lines ${seen.get(ch)} and ${n}).`);
          seen.set(ch, n);
          const dup = S.data.bikes.find((b) => String(b.chassis).toUpperCase() === ch && b.id !== l.id);
          if (dup) return alert(`Chassis ${ch} is already in stock (purchase ${(C.purchaseOf(dup) || {}).invNo || ''}).`);
        }
        if (!lines.length && !U.num(p.otherCharges)) return alert('Add at least one bike or a charge.');
        if (!p.id) p.id = U.uid();
        p.invNo = String(p.invNo).trim();
        p.printedTotal = p.printedTotal === '' ? '' : U.num(p.printedTotal);
        p.otherCharges = U.num(p.otherCharges); p.otherGst = U.num(p.otherGst);
        // A bike's stock entry date follows the invoice date unless it was set to something else.
        const followDate = (l) => !l.entryDate || l.entryDate === pd.origDate;
        const ok = S.commit((D) => {
          const i = D.purchases.findIndex((x) => x.id === p.id);
          if (i >= 0) D.purchases[i] = p; else D.purchases.push(p);
          const keep = new Set();
          lines.forEach((l) => {
            if (!l.id) l.id = U.uid();
            keep.add(l.id);
            const m = C.model(l.modelId);
            D.bikes = D.bikes.filter((b) => b.id !== l.id);
            D.bikes.push(Object.assign(l, { purchaseId: p.id, chassis: String(l.chassis).trim().toUpperCase(), bikeTaxable: U.num(l.bikeTaxable), accTaxable: U.num(l.accTaxable), gst: U.num(l.gst), hsn: m ? m.hsn : l.hsn, entryDate: followDate(l) ? p.date : l.entryDate }));
          });
          D.bikes = D.bikes.filter((b) => b.purchaseId !== p.id || keep.has(b.id) || C.saleOfBike(b.id));
        });
        if (!ok) return;
        U.toast(`Saved ${p.invNo} · ${lines.length} bike${lines.length === 1 ? '' : 's'}`);
        pd = null; App.go('#/purchases');
      });
    }
  };
  V.handlers['pur-line-add'] = () => { const last = pd.lines[pd.lines.length - 1]; const l = blankLine(last && last.gst); l.regSn = nextSn(); if (last) l.modelId = last.modelId; pd.lines.push(l); App.render(); };
  V.handlers['pur-line-del'] = (el) => { pd.lines.splice(+el.dataset.i, 1); App.render(); };
  V.handlers['pur-del'] = async () => {
    const sold = pd.lines.filter((l) => l.id && C.saleOfBike(l.id));
    if (sold.length) return alert('Some bikes on this invoice are already sold, so it cannot be deleted. Cancel those sales first.');
    if (!(await U.confirm('Delete this purchase invoice?', 'Its bikes will be removed from stock.'))) return;
    const id = pd.p.id;
    if (!S.commit((D) => { D.bikes = D.bikes.filter((b) => b.purchaseId !== id); D.purchases = D.purchases.filter((x) => x.id !== id); })) return;
    pd = null; U.toast('Deleted'); App.go('#/purchases');
  };
  V.handlers['pur-paste'] = () => {
    const d = U.modal({
      title: 'Paste bike rows from Excel',
      body: `<p style="margin-top:0;color:var(--ink-2)">Copy these columns from Excel, in this order, and paste below:<br><b>Model · Chassis · Engine · Colour · Bike value before GST · Accessory value before GST · GST %</b></p>
        <textarea name="rows" style="width:100%;min-height:180px;border:1px solid var(--line-strong);border-radius:10px;padding:10px;font-family:ui-monospace,Consolas,monospace" placeholder="Veloro Sprint 125 Drum	SAMPLE00000000001	ENG00000001	Black	66991.53	0	18"></textarea>`,
      actions: '<button class="btn" value="cancel">Cancel</button><button class="btn primary" value="ok">Add rows</button>'
    });
    d.addEventListener('close', () => {
      if (d.returnValue !== 'ok') return;
      const rows = U.parsePaste(new FormData(d.querySelector('form')).get('rows') || '');
      let unmatched = 0;
      rows.forEach((r) => {
        const name = (r[0] || '').toLowerCase();
        const m = S.data.models.find((x) => x.name.toLowerCase() === name) || S.data.models.find((x) => name && (x.name.toLowerCase().includes(name) || name.includes(x.name.toLowerCase())));
        if (!m) unmatched++;
        const l = blankLine(U.num(r[6]) || (m ? m.gst : 18));
        Object.assign(l, { regSn: nextSn(), modelId: m ? m.id : '', modelText: r[0] || '', chassis: (r[1] || '').toUpperCase(), engine: (r[2] || '').toUpperCase(), colour: r[3] || '', bikeTaxable: U.num(r[4]) || '', accTaxable: U.num(r[5]) || '' });
        pd.lines.push(l);
      });
      App.render();
      U.toast(`Added ${rows.length} row${rows.length === 1 ? '' : 's'}${unmatched ? ` · choose the model for ${unmatched}` : ''}`);
    }, { once: true });
  };
})();
