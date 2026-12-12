(function () {
  const V = window.V = window.V || {}; V.handlers = V.handlers || {};
  const h = U.h;

  const formModal = ({ title, fields, obj, onSave, onDelete, wide }) => {
    const body = `<div class="grid g2">${fields.map((f) => {
      const v = obj[f.k] == null ? '' : obj[f.k];
      const cls = f.full ? 'field span2' : 'field';
      if (f.type === 'select') return `<label class="${cls}"><span>${f.label}</span><select name="${f.k}">${f.options.map((o) => `<option value="${h(o.v)}" ${String(o.v) === String(v) ? 'selected' : ''}>${h(o.l)}</option>`).join('')}</select></label>`;
      if (f.type === 'check') return `<label class="check span2"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}><span>${f.label}</span></label>`;
      return `<label class="${cls}"><span>${f.label}</span><input name="${f.k}" value="${h(v)}" ${f.type ? `type="${f.type}"` : ''} ${f.num ? `inputmode="decimal" pattern="[0-9,]*\\.?[0-9]*" title="Enter a number of zero or more" data-num="${f.pos ? 'pos' : '0'}"` : ''} ${f.req ? 'required' : ''} ${f.ph ? `placeholder="${h(f.ph)}"` : ''} ${f.list ? `list="${f.list}"` : ''}>${f.hint ? `<span class="hint">${f.hint}</span>` : ''}</label>`;
    }).join('')}</div>`;
    const d = U.modal({ title, body, actions: `${onDelete ? '<button class="btn danger" value="delete" formnovalidate style="margin-right:auto">Delete</button>' : ''}<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="ok">Save</button>` });
    if (wide) d.style.width = 'min(760px, 96vw)';
    // Amounts and quantities that must be above zero block the Save button until fixed.
    const checkPos = (inp) => inp.setCustomValidity(inp.dataset.num === 'pos' && !(U.num(inp.value) > 0) ? 'Must be more than zero' : '');
    d.querySelectorAll('input[data-num="pos"]').forEach((inp) => { checkPos(inp); inp.addEventListener('input', () => checkPos(inp)); });
    d.addEventListener('close', () => {
      d.style.width = '';
      if (d.returnValue === 'delete') { onDelete(); return; }
      if (d.returnValue !== 'ok') return;
      const fd = new FormData(d.querySelector('form'));
      const out = Object.assign({}, obj);
      fields.forEach((f) => { out[f.k] = f.type === 'check' ? fd.get(f.k) === 'on' : f.num ? U.num(fd.get(f.k)) : (fd.get(f.k) || '').trim(); });
      onSave(out);
    }, { once: true });
  };

  // After a save: toast only if it was really written, then redraw (a failed save has already been rolled back).
  const done = (ok, msg) => { if (ok && msg) U.toast(msg); App.render(); return ok; };
  V.formModal = formModal;

  // ---------------- Price list ----------------
  let priceQ = '';
  const modelFields = [
    { k: 'name', label: 'Model name *', req: true, full: true },
    { k: 'hsn', label: 'HSN code *', req: true, ph: '87112029', hint: 'Motorcycle 87112029 · Scooter 87112019 · Moped 87112039 · EV 87116020' },
    { k: 'gst', label: 'GST %', type: 'select', options: [5, 18, 28, 40].map((x) => ({ v: x, l: x + '%' })) },
    { k: 'exShowroom', label: 'Ex-showroom price', num: true },
    { k: 'rto', label: 'RTO', num: true },
    { k: 'insurance', label: 'Insurance (1+5)', num: true },
    { k: 'hyp', label: 'Hypothecation (finance)', num: true }
  ];
  V.prices = {
    title: () => 'Price list',
    html() {
      const ms = S.data.models.filter((m) => !priceQ || (m.name + ' ' + m.hsn).toLowerCase().includes(priceQ.toLowerCase()));
      return `
      <div class="page-head"><div><h1>Price list</h1><p>Models you sell, with the official on-road break-up. Sales pick up RTO and insurance from here.</p></div>
        <div class="head-actions"><button class="btn" data-action="price-paste">Paste from Excel</button><button class="btn primary" data-action="price-add"><span class="i i-plus"></span>Model</button></div></div>
      <div class="card"><div class="toolbar"><input class="input search" id="priceSearch" placeholder="Search models…" value="${h(priceQ)}" aria-label="Search models"><span style="color:var(--ink-3)">${S.data.models.length} models</span></div>
      ${ms.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Model</th><th>HSN</th><th class="n">GST</th><th class="n">Ex-showroom</th><th class="n">RTO</th><th class="n">Insurance</th><th class="n">HYP</th><th class="n">On-road (cash)</th><th class="n">In stock</th></tr></thead><tbody>
        ${ms.map((m) => { const n = C.inStock().filter((b) => b.modelId === m.id).length; return `<tr class="click" tabindex="0" data-action="price-edit" data-id="${m.id}">
          <td class="strong">${h(m.name)}</td><td class="mono">${h(m.hsn)}</td><td class="n">${m.gst}%</td><td class="n">${U.n0(m.exShowroom)}</td><td class="n">${U.n0(m.rto)}</td><td class="n">${m.insurance ? U.n0(m.insurance) : '<span class="muted">—</span>'}</td><td class="n">${U.n0(m.hyp)}</td>
          <td class="n strong">${U.n0(U.num(m.exShowroom) + U.num(m.rto) + U.num(m.insurance))}</td><td class="n">${n || ''}</td></tr>`; }).join('')}</tbody></table></div>`
        : '<div class="empty"><h3>No models yet</h3><p>Add models one by one or paste the price list from Excel.</p></div>'}</div>`;
    },
    mount() {
      const el = document.getElementById('priceSearch');
      el.addEventListener('input', () => { priceQ = el.value; const pos = el.selectionStart; App.render(); const n = document.getElementById('priceSearch'); n.focus(); n.setSelectionRange(pos, pos); });
    }
  };
  V.handlers['price-add'] = () => formModal({ title: 'Add model', fields: modelFields, obj: { gst: 18, hyp: 500 }, onSave: (o) => { o.id = U.uid(); done(S.upsert('models', o), 'Model added'); } });
  V.handlers['price-edit'] = (el) => {
    const m = S.byId('models', el.dataset.id);
    const used = S.data.bikes.some((b) => b.modelId === m.id);
    formModal({ title: 'Edit model', fields: modelFields, obj: m,
      onSave: (o) => { done(S.upsert('models', o), 'Saved'); },
      onDelete: used ? null : () => { done(S.remove('models', m.id), 'Deleted'); } });
  };
  V.handlers['price-paste'] = () => {
    const d = U.modal({ title: 'Paste price list from Excel',
      body: `<p style="margin-top:0;color:var(--ink-2)">Columns in this order: <b>Model · HSN · GST % · Ex-showroom · RTO · Insurance · HYP</b>. A model with the same name is updated.</p>
      <textarea name="rows" style="width:100%;min-height:200px;border:1px solid var(--line-strong);border-radius:10px;padding:10px;font-family:ui-monospace,Consolas,monospace" placeholder="Veloro Sprint 125 Drum	87112029	18	85000	9500	6700	500"></textarea>`,
      actions: '<button class="btn" value="cancel">Cancel</button><button class="btn primary" value="ok">Import</button>' });
    d.addEventListener('close', () => {
      if (d.returnValue !== 'ok') return;
      const rows = U.parsePaste(new FormData(d.querySelector('form')).get('rows') || '');
      let add = 0, upd = 0;
      const bad = [];
      const ok = S.commit((D) => {
        rows.forEach((r, i) => {
          if (!r[0] || /^model$/i.test(r[0])) return;
          const nums = [r[3], r[4], r[5], r[6]].map((x) => (x === undefined || x === '' ? 0 : U.num(x)));
          if (nums.some((x) => x < 0) || !(U.num(r[3]) > 0)) { bad.push(i + 1); return; }
          const ex = D.models.find((m) => m.name.toLowerCase() === r[0].toLowerCase());
          const o = { id: ex ? ex.id : U.uid(), name: r[0], hsn: r[1] || (ex && ex.hsn) || '', gst: U.num(r[2]) || 18, exShowroom: U.num(r[3]), rto: U.num(r[4]), insurance: U.num(r[5]), hyp: r[6] === undefined ? 500 : U.num(r[6]) };
          D.models = D.models.filter((m) => m.id !== o.id); D.models.push(o); ex ? upd++ : add++;
        });
      });
      done(ok, `${add} added · ${upd} updated`);
      if (ok && bad.length) alert(`Skipped row(s) ${bad.join(', ')}: ex-showroom must be above zero and no amount can be negative.`);
    }, { once: true });
  };

  // ---------------- Accessories ----------------
  const itemFields = [
    { k: 'name', label: 'Item name *', req: true, full: true, ph: 'Helmet, seat cover, crash guard…' },
    { k: 'hsn', label: 'HSN code', ph: '87141090' },
    { k: 'gst', label: 'GST % when sold', type: 'select', options: [0, 5, 12, 18, 28].map((x) => ({ v: x, l: x + '%' })) },
    { k: 'sellPrice', label: 'Usual selling price incl. GST', num: true }
  ];
  V.accessories = {
    title: () => 'Accessories',
    html() {
      const st = C.accStock();
      const purch = [...S.data.accPurchases].sort((a, b) => b.date.localeCompare(a.date));
      const value = Object.values(st).reduce((t, x) => t + Math.max(0, x.value), 0);
      return `
      <div class="page-head"><div><h1>Accessories</h1><p>Bulk buys from the market. Each sale uses the average cost per piece, including free fitments.</p></div>
        <div class="head-actions"><button class="btn" data-action="import" data-kind="accessories"><span class="i i-xls"></span>Import from Excel</button><button class="btn" data-action="item-add"><span class="i i-plus"></span>Item</button><button class="btn primary" data-action="accp-add"><span class="i i-plus"></span>Bulk purchase</button></div></div>
      <div class="card" style="margin-bottom:16px"><div class="card-head"><h3>Items & stock</h3><span class="sub">${U.rs(value)} in hand at cost</span></div>
        <div class="card-body table-wrap" style="padding:8px">${Object.keys(st).length ? `<table class="t"><thead><tr><th>Item</th><th>HSN</th><th class="n">GST</th><th class="n">Bought</th><th class="n">Used in sales</th><th class="n">In hand</th><th class="n">Avg cost / piece</th><th class="n">Selling price</th></tr></thead><tbody>
          ${Object.values(st).map((x) => `<tr class="click" tabindex="0" data-action="item-edit" data-id="${x.item.id}"><td class="strong">${h(x.item.name)}</td><td class="mono">${h(x.item.hsn)}</td><td class="n">${x.item.gst}%</td><td class="n">${x.bought}</td><td class="n">${x.used}</td>
            <td class="n">${x.inHand < 0 ? `<span class="pill crit">${x.inHand}</span>` : x.inHand}</td><td class="n">${x.avg ? U.rs2(x.avg) : '—'}</td><td class="n">${U.rs(x.item.sellPrice)}</td></tr>`).join('')}</tbody></table>`
          : '<div class="empty"><h3>No items yet</h3><p>Add the accessories you buy, e.g. helmet, seat cover, crash guard.</p></div>'}</div></div>
      <div class="card"><div class="card-head"><h3>Bulk purchases</h3></div>
        <div class="card-body table-wrap" style="padding:8px">${purch.length ? `<table class="t"><thead><tr><th>Date</th><th>Item</th><th>Bought from</th><th class="n">Qty</th><th class="n">Amount paid</th><th class="n">Per piece</th><th>GST bill</th></tr></thead><tbody>
          ${purch.map((p) => { const it = S.byId('accItems', p.itemId) || {}; return `<tr class="click" tabindex="0" data-action="accp-edit" data-id="${p.id}"><td>${U.fdate(p.date)}</td><td class="strong">${h(it.name || '?')}</td><td>${h(p.vendor || '')}</td><td class="n">${p.qty}</td><td class="n">${U.rs(p.amount)}</td><td class="n">${U.rs2(U.num(p.amount) / (U.num(p.qty) || 1))}</td><td>${p.gstBill ? `<span class="pill accent">GST ${U.rs(p.gstAmount)}</span>` : '<span class="pill neutral">No bill</span>'}</td></tr>`; }).join('')}</tbody></table>`
          : '<div class="empty">No purchases yet.</div>'}</div></div>`;
    }
  };
  V.handlers['item-add'] = () => formModal({ title: 'Add accessory item', fields: itemFields, obj: { gst: 18, hsn: '87141090' }, onSave: (o) => { o.id = U.uid(); done(S.upsert('accItems', o), 'Item added'); } });
  V.handlers['item-edit'] = (el) => {
    const it = S.byId('accItems', el.dataset.id);
    const used = S.data.accPurchases.some((p) => p.itemId === it.id) || S.data.sales.some((s) => (s.accessories || []).some((a) => a.itemId === it.id));
    formModal({ title: 'Edit item', fields: itemFields, obj: it, onSave: (o) => { done(S.upsert('accItems', o), 'Saved'); }, onDelete: used ? null : () => { done(S.remove('accItems', it.id), 'Deleted'); } });
  };
  const accpFields = () => [
    { k: 'date', label: 'Date', type: 'date', req: true },
    { k: 'itemId', label: 'Item', type: 'select', options: S.data.accItems.map((i) => ({ v: i.id, l: i.name })) },
    { k: 'vendor', label: 'Bought from', ph: 'Shop / market' },
    { k: 'qty', label: 'Quantity *', num: true, pos: true, req: true },
    { k: 'amount', label: 'Total amount paid *', num: true, pos: true, req: true, hint: 'Including GST, if any' },
    { k: 'gstBill', label: 'I have a GST bill with my GSTIN (claim credit)', type: 'check' },
    { k: 'gstAmount', label: 'GST amount on the bill', num: true },
    { k: 'billNo', label: 'Bill number' },
    { k: 'vendorGstin', label: 'Vendor GSTIN' }
  ];
  V.handlers['accp-add'] = () => {
    if (!S.data.accItems.length) return alert('Add an accessory item first.');
    formModal({ title: 'Bulk accessory purchase', fields: accpFields(), obj: { date: U.today(), itemId: S.data.accItems[0].id }, onSave: (o) => { if (!checkAccp(o)) return; o.id = U.uid(); done(S.upsert('accPurchases', o), 'Purchase saved'); } });
  };
  V.handlers['accp-edit'] = (el) => {
    const p = S.byId('accPurchases', el.dataset.id);
    formModal({ title: 'Edit purchase', fields: accpFields(), obj: p, onSave: (o) => { if (!checkAccp(o)) return; done(S.upsert('accPurchases', o), 'Saved'); }, onDelete: () => { done(S.remove('accPurchases', p.id), 'Deleted'); } });
  };
  // GST claimed can't exceed the bill; a claim needs the GST amount.
  const checkAccp = (o) => {
    if (o.gstBill && !(o.gstAmount > 0)) { alert('Enter the GST amount on the bill, or untick the GST bill box. Nothing was saved.'); return false; }
    if (o.gstAmount > o.amount) { alert('GST amount is more than the total paid. Nothing was saved.'); return false; }
    if (o.vendorGstin && !/^[0-9]{2}[A-Z0-9]{13}$/i.test(o.vendorGstin)) { alert('Vendor GSTIN should be 15 characters starting with the 2-digit state code. Nothing was saved.'); return false; }
    o.vendorGstin = (o.vendorGstin || '').toUpperCase();
    return true;
  };

  // ---------------- Expenses ----------------
  const expFields = [
    { k: 'date', label: 'Date', type: 'date', req: true },
    { k: 'category', label: 'Category', list: 'expCats', req: true },
    { k: 'amount', label: 'Amount *', num: true, pos: true, req: true },
    { k: 'notes', label: 'Notes' }
  ];
  const expDl = '<datalist id="expCats"><option value="Rent"><option value="Salary"><option value="Electricity"><option value="Transport / freight"><option value="PDI / workshop"><option value="Marketing"><option value="Bank charges"><option value="Other"></datalist>';
  V.expenses = {
    title: () => 'Expenses',
    html() {
      const ym = App.month;
      const ex = S.data.expenses.filter((e) => U.month(e.date) === ym).sort((a, b) => a.date.localeCompare(b.date));
      const tot = ex.reduce((t, e) => t + U.num(e.amount), 0);
      return `
      <div class="page-head"><div><h1>Expenses</h1><p>Running costs, deducted from gross profit to show net profit on the dashboard.</p></div>
        <div class="head-actions"><button class="btn primary" data-action="exp-add"><span class="i i-plus"></span>Expense</button></div></div>
      <div class="filters">${App.monthPicker()}<span style="color:var(--ink-3)">Total ${U.rs(tot)}</span></div>
      <div class="card">${ex.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Date</th><th>Category</th><th>Notes</th><th class="n">Amount</th></tr></thead><tbody>
        ${ex.map((e) => `<tr class="click" tabindex="0" data-action="exp-edit" data-id="${e.id}"><td>${U.fdate(e.date)}</td><td class="strong">${h(e.category)}</td><td class="muted">${h(e.notes || '')}</td><td class="n">${U.rs(e.amount)}</td></tr>`).join('')}
        </tbody><tfoot><tr><td colspan="3">Total</td><td class="n">${U.rs(tot)}</td></tr></tfoot></table></div>` : `<div class="empty"><h3>No expenses in ${U.monthLong(ym)}</h3></div>`}</div>`;
    }
  };
  V.handlers['exp-add'] = () => { formModal({ title: 'Add expense', fields: expFields, obj: { date: App.month === U.month(U.today()) ? U.today() : App.month + '-01' }, onSave: (o) => { o.id = U.uid(); done(S.upsert('expenses', o), 'Expense added'); } }); document.querySelector('#modal .modal-body').insertAdjacentHTML('beforeend', expDl); };
  V.handlers['exp-edit'] = (el) => { const e = S.byId('expenses', el.dataset.id); formModal({ title: 'Edit expense', fields: expFields, obj: e, onSave: (o) => { done(S.upsert('expenses', o), 'Saved'); }, onDelete: () => { done(S.remove('expenses', e.id), 'Deleted'); } }); document.querySelector('#modal .modal-body').insertAdjacentHTML('beforeend', expDl); };

  // ---------------- Settings ----------------
  V.settings = {
    title: () => 'Settings',
    html() {
      const s = S.data.settings;
      const f = (k, label, extra = '', cls = 'field') => `<label class="${cls}"><span>${label}</span><input name="${k}" value="${h(s[k])}" ${extra}></label>`;
      const counts = `${S.data.bikes.length} bikes · ${S.data.sales.length} sales · ${S.data.purchases.length} purchase invoices · ${S.data.models.length} models`;
      return `
      <div class="page-head"><div><h1>Settings & backup</h1><p>These details are printed on every customer invoice.</p></div></div>
      <form id="setForm" class="stack" autocomplete="off">
        <div class="card"><div class="card-head"><h3>Business</h3></div><div class="card-body grid g3">
          ${f('bizName', 'Business name *', 'required')}
          ${f('tagline', 'Line under the name', 'placeholder="Authorised Dealer"')}
          ${f('gstin', 'GSTIN *', 'maxlength="15" style="text-transform:uppercase" required')}
          ${f('address', 'Address', '', 'field span2')}
          <label class="field"><span>State</span><select name="stateCode">${Object.entries(G.STATES).map(([k, v]) => `<option value="${k}" ${k === s.stateCode ? 'selected' : ''}>${k} · ${h(v)}</option>`).join('')}</select></label>
          ${f('phone', 'Phone')}
          ${f('email', 'Email')}
          ${f('signatory', 'Signatory line')}
        </div></div>
        <div class="card"><div class="card-head"><h3>Invoices</h3></div><div class="card-body grid g3">
          <label class="field"><span>Invoice prefix</span><input name="invPrefix" value="${h(s.invPrefix)}" maxlength="6"><span class="hint">Numbers look like ${h(s.invPrefix || 'INV')}/${U.fy(U.today())}/0001. They restart each financial year and stay under the 16-character GST limit.</span></label>
          <label class="field span2"><span>Bank details (printed)</span><textarea name="bank" rows="3">${h(s.bank)}</textarea></label>
          <label class="field spanall"><span>Terms printed on invoice</span><textarea name="terms" rows="4">${h(s.terms)}</textarea></label>
        </div></div>
        <div><button class="btn primary" type="submit">Save settings</button></div>
      </form>
      <div class="section-title">Your data</div>
      <div class="grid g3">
        <div class="card card-pad stack" style="gap:10px"><h3 style="margin:0">Backup</h3><p style="margin:0;color:var(--ink-2)">Data is kept in this browser on this laptop. Download a backup every week and keep a copy on a pen drive or Google Drive.</p>
          <div class="muted" style="color:var(--ink-3)">${counts}<br>Last backup: ${s.lastBackup ? U.fdate(s.lastBackup) : 'never'}</div>
          <div><button class="btn primary" data-action="backup"><span class="i i-save"></span>Download backup</button></div></div>
        <div class="card card-pad stack" style="gap:10px"><h3 style="margin:0">Restore</h3><p style="margin:0;color:var(--ink-2)">Load a backup file, e.g. on a new laptop. This replaces the current data.</p>
          <div><label class="btn"><input type="file" id="restoreFile" accept=".json,application/json" hidden>Choose backup file…</label></div></div>
        <div class="card card-pad stack" style="gap:10px"><h3 style="margin:0">Sample data & reset</h3><p style="margin:0;color:var(--ink-2)">Load the Oct–Nov 2026 sample, or erase everything to start using the app for real.</p>
          <div class="head-actions"><button class="btn" data-action="load-sample">Load sample</button><button class="btn danger" data-action="erase">Erase all data</button></div></div>
      </div>`;
    },
    mount() {
      document.getElementById('setForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const s = Object.assign({}, S.data.settings);
        ['bizName', 'tagline', 'gstin', 'address', 'stateCode', 'phone', 'email', 'signatory', 'invPrefix', 'bank', 'terms'].forEach((k) => { s[k] = (fd.get(k) || '').trim(); });
        s.gstin = s.gstin.toUpperCase();
        s.stateName = G.STATES[s.stateCode] || '';
        if (s.invPrefix && !/^[A-Za-z0-9-]+$/.test(s.invPrefix)) { alert('Invoice prefix can only have letters, numbers and "-".'); return; }
        if (s.gstin && s.gstin.slice(0, 2) !== s.stateCode) alert(`Note: GSTIN starts with ${s.gstin.slice(0, 2)} but the state code is ${s.stateCode}.`);
        done(S.commit((D) => { D.settings = s; }), 'Settings saved');
      });
      document.getElementById('restoreFile').addEventListener('change', (e) => {
        const file = e.target.files[0]; if (!file) return;
        const r = new FileReader();
        r.onload = async () => {
          try {
            const obj = JSON.parse(r.result);
            if (!obj || !obj.settings || !Array.isArray(obj.sales)) throw new Error('Not a Showroom Desk backup');
            if (!(await U.confirm('Restore this backup?', `${obj.sales.length} sales and ${(obj.bikes || []).length} bikes will replace the current data.`, 'Restore'))) return;
            if (!S.replace(obj)) { App.render(); return; }
            App.resetDrafts(); App.month = null; U.toast('Backup restored'); App.render();
          } catch (err) { alert('This file could not be read as a backup: ' + err.message); }
        };
        r.readAsText(file);
      });
    }
  };
  V.handlers['erase'] = async () => {
    if (!(await U.confirm('Erase all data?', 'Every bike, sale, purchase and setting will be deleted from this browser. Download a backup first if you may need it.', 'Erase everything'))) return;
    if (!S.reset()) { App.render(); return; }
    App.resetDrafts(); App.month = null; U.toast('All data erased'); App.go('#/dashboard');
  };
})();
