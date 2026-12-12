/* Printable GST tax invoice for a bike sale (A4). Use the browser's Print → Save as PDF. */
(function () {
  const V = window.V = window.V || {}; V.handlers = V.handlers || {};
  const h = U.h;

  V.invoice = {
    title: () => 'Invoice',
    html(id) {
      const s = S.byId('sales', id);
      if (!s) return '<div class="empty"><h3>Invoice not found</h3><a href="#/sales">Back to sales</a></div>';
      const st = S.data.settings;
      const c = C.saleCalc(s);
      const b = c.bike || {};
      const cu = s.customer;
      const pos = G.pos(cu.stateCode || st.stateCode);
      let sl = 0;
      const lineRows = c.lines.map((l) => {
        sl++;
        const taxCells = c.inter ? `<td class="n">${l.rate}%</td><td class="n">${U.n2(l.igst)}</td>` : `<td class="n">${l.rate / 2}%<br>${U.n2(l.cgst)}</td><td class="n">${l.rate / 2}%<br>${U.n2(l.sgst)}</td>`;
        const desc = l.kind === 'vehicle'
          ? `<b>${h(l.desc)}</b><div class="sub">Chassis: ${h(b.chassis || '')}${b.engine ? ' · Engine: ' + h(b.engine) : ''}${b.colour ? ' · Colour: ' + h(b.colour) : ''}</div>`
          : `${h(l.desc)}`;
        return `<tr><td>${sl}</td><td>${desc}</td><td>${h(l.hsn)}</td><td class="n">${l.qty}</td><td class="n">${U.n2(l.taxable)}</td>${taxCells}<td class="n">${U.n2(l.value)}</td></tr>`;
      }).join('');
      const freeAcc = c.acc.filter((a) => a.free);
      // HSN-wise tax summary (required on invoices from businesses above ₹5 crore turnover; useful for everyone).
      const hsnMap = {};
      c.lines.forEach((l) => {
        const k = l.hsn + '|' + l.rate;
        const m = hsnMap[k] = hsnMap[k] || { hsn: l.hsn, rate: l.rate, taxable: 0, igst: 0, cgst: 0, sgst: 0 };
        m.taxable = U.r2(m.taxable + l.taxable); m.igst = U.r2(m.igst + l.igst); m.cgst = U.r2(m.cgst + l.cgst); m.sgst = U.r2(m.sgst + l.sgst);
      });
      const hsnRows = Object.values(hsnMap);
      const hsnTable = `<table class="inv-hsn"><thead><tr><th>HSN/SAC</th><th class="n">Rate</th><th class="n">Taxable (₹)</th>${c.inter ? '<th class="n">IGST (₹)</th>' : '<th class="n">CGST (₹)</th><th class="n">SGST (₹)</th>'}<th class="n">Total tax (₹)</th></tr></thead><tbody>
        ${hsnRows.map((m) => `<tr><td>${h(m.hsn)}</td><td class="n">${m.rate}%</td><td class="n">${U.n2(m.taxable)}</td>${c.inter ? `<td class="n">${U.n2(m.igst)}</td>` : `<td class="n">${U.n2(m.cgst)}</td><td class="n">${U.n2(m.sgst)}</td>`}<td class="n">${U.n2(U.r2(m.igst + m.cgst + m.sgst))}</td></tr>`).join('')}
        </tbody></table>`;
      const fin = s.payMode === 'finance';
      return `
      <div class="inv-toolbar">
        <div class="head-actions"><a class="btn" href="#/sale/${s.id}"><span class="i i-left"></span>Back to sale</a></div>
        <div class="head-actions">${s.cancelled ? '<span class="pill crit">Cancelled invoice</span>' : ''}<span style="color:var(--ink-3)">Tip: choose "Save as PDF" in the print window to e-mail or WhatsApp it.</span>
        <button class="btn primary" data-action="print"><span class="i i-print"></span>Print / PDF</button></div>
      </div>
      <article class="invoice" aria-label="Tax invoice">
        <div class="inv-top">
          <div class="inv-biz">
            <h1>${h(st.bizName)}</h1>
            ${st.tagline ? `<div style="font-weight:600">${h(st.tagline)}</div>` : ''}
            <div class="addr">${h(st.address)}${st.phone ? '<br>Ph: ' + h(st.phone) : ''}${st.email ? ' · ' + h(st.email) : ''}</div>
            <div style="margin-top:4px"><b>GSTIN:</b> ${h(st.gstin)} · <b>State:</b> ${h(st.stateCode)}-${h(st.stateName)}</div>
          </div>
          <div class="inv-title">
            <div class="tt">${s.cancelled ? 'Cancelled — ' : ''}Tax Invoice</div>
            <div class="no">${h(s.invNo)}</div>
            <div>Date: <b>${U.fdate(s.date)}</b></div>
            <div style="color:#666;font-size:11px;margin-top:4px">Original for recipient</div>
          </div>
        </div>
        <div class="inv-meta">
          <div><h4>Billed to</h4>
            <div style="font-size:14px;font-weight:700">${h(cu.name)}</div>
            ${cu.relation ? `<div>${h(cu.relation)}</div>` : ''}
            <div>${h(cu.address)}</div>
            ${cu.phone ? `<div>Mobile: ${h(cu.phone)}</div>` : ''}
            ${cu.gstin ? `<div><b>GSTIN:</b> ${h(cu.gstin)}</div>` : ''}
          </div>
          <div><h4>Details</h4><div class="kv">
            <span>Place of supply</span><span>${h(pos)}</span>
            <span>Reverse charge</span><span>No</span>
            <span>Payment</span><span>${fin ? 'Finance · ' + h(s.financier || '') : 'Cash'}</span>
            ${fin ? `<span>Hypothecated to</span><span>${h(s.financier || '')}</span>` : ''}
          </div></div>
        </div>
        <table class="inv-table">
          <thead><tr><th>#</th><th>Description</th><th>HSN</th><th class="n">Qty</th><th class="n">Taxable (₹)</th>${c.inter ? '<th class="n">IGST rate</th><th class="n">IGST (₹)</th>' : '<th class="n">CGST</th><th class="n">SGST</th>'}<th class="n">Amount (₹)</th></tr></thead>
          <tbody>${lineRows}
          ${freeAcc.map((a) => `<tr><td></td><td>${h(a.item.name)} <span class="sub">(complimentary)</span></td><td>${h(a.item.hsn)}</td><td class="n">${a.qty}</td><td class="n">0.00</td><td class="n">—</td><td class="n">—</td><td class="n">0.00</td></tr>`).join('')}
          </tbody>
        </table>
        <div class="inv-totals">
          <div class="inv-words"><div style="color:#666;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em">Invoice value in words</div><b>${h(U.words(c.invoiceValue))}</b></div>
          <div class="rows">
            <div><span>Taxable value</span><span>${U.n2(c.taxableTotal)}</span></div>
            ${c.inter ? `<div><span>IGST</span><span>${U.n2(c.igst)}</span></div>` : `<div><span>CGST</span><span>${U.n2(c.cgst)}</span></div><div><span>SGST</span><span>${U.n2(c.sgst)}</span></div>`}
            <div class="grand"><span>Invoice total</span><span>₹ ${U.n2(c.invoiceValue)}</span></div>
          </div>
        </div>
        ${hsnTable}
        <div class="inv-onroad">
          <h4>On-road summary (RTO, insurance and HYP are collected on your behalf and are not part of the taxable value)</h4>
          <div class="grid4">
            <div><span>Vehicle & accessories (above)</span><b>₹ ${U.n0(c.invoiceValue)}</b></div>
            <div><span>RTO registration</span><b>₹ ${U.n0(c.rto)}</b></div>
            <div><span>Insurance</span><b>₹ ${U.n0(c.ins)}</b></div>
            <div><span>Hypothecation</span><b>₹ ${U.n0(c.hyp)}</b></div>
            <div><span>Total on-road</span><b>₹ ${U.n0(c.onRoad)}</b></div>
          </div>
          ${fin ? `<div style="margin-top:8px;color:#444">Down payment received ₹ ${U.n0(s.downPayment)} · Loan from ${h(s.financier || '')} ₹ ${U.n0(s.loanAmount)}</div>` : `<div style="margin-top:8px;color:#444">Received in full: ₹ ${U.n0(c.onRoad)}</div>`}
        </div>
        <div class="inv-foot">
          <div class="terms"><b style="color:#111">Terms</b>\n${h(st.terms)}${st.bank ? '\n\n' + '<b style="color:#111">Bank</b>\n' + h(st.bank) : ''}</div>
          <div class="inv-sign"><div>For <b>${h(st.bizName)}</b></div><div style="color:#444">${h(st.signatory)}</div></div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:22px;color:#666;font-size:11px"><span>Customer signature</span><span>This is a computer-generated invoice.</span></div>
      </article>`;
    }
  };
  V.handlers.print = () => window.print();
})();
