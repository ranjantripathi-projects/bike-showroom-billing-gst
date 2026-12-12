(function () {
  const V = window.V = window.V || {}; V.handlers = V.handlers || {};
  const h = U.h;
  let tab = 'b2cs';

  const table = (heads, rows, numFrom) => rows.length ? `<table class="t"><thead><tr>${heads.map((x, i) => `<th class="${i >= numFrom ? 'n' : ''}">${x}</th>`).join('')}</tr></thead><tbody>
    ${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i >= numFrom ? 'n' : ''}">${typeof c === 'number' ? U.n2(c) : h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<div class="empty">Nothing in this section for the month.</div>';

  V.gst = {
    title: () => 'GST returns',
    html() {
      const ym = App.month;
      const st = S.data.settings;
      const g = G.build(ym);
      const net = { igst: U.r2(g.tot.igst - g.itc.igst), cgst: U.r2(g.tot.cgst - g.itc.cgst), sgst: U.r2(g.tot.sgst - g.itc.sgst) };
      const issues = [];
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(st.gstin || '')) issues.push(['crit', 'Your GSTIN in Settings is missing or not in the right format.']);
      const noHsn = g.live.filter((s) => C.saleCalc(s).lines.some((l) => !l.hsn));
      if (noHsn.length) issues.push(['crit', `${noHsn.length} invoice(s) have a line without an HSN code. Set the HSN on the model or accessory item.`]);
      const missingGstin = g.itcRows.filter((x) => x.p && x.p.buyerGstinShown === false);
      if (missingGstin.length) issues.push(['warn', `${missingGstin.length} purchase invoice(s) this month don't show your GSTIN, so their GST will not reach your GSTR-2B.`]);
      if (!g.live.length) issues.push(['info', `No sales in ${U.monthLong(ym)}. You still need to file a nil GSTR-1 and GSTR-3B.`]);

      const tabs = [['b2cs', `B2C small (7) · ${g.b2cs.length}`], ['b2b', `B2B (4A) · ${g.b2b.length}`], ['b2cl', `B2C large (5) · ${g.b2cl.length}`], ['hsnb2c', `HSN B2C (12) · ${g.hsnB2C.length}`], ['hsnb2b', `HSN B2B (12) · ${g.hsnB2B.length}`], ['docs', `Documents (13) · ${g.docs.length}`]].concat(g.tot.nil ? [['exemp', 'Nil rated (8)']] : []);
      if (tab === 'exemp' && !g.tot.nil) tab = 'b2cs';
      let body = '';
      if (tab === 'b2cs') body = table(['Type', 'Place of supply', 'Rate %', 'Taxable value'], g.b2cs.map((x) => ['OE', x.pos, x.rate, x.taxable]), 2);
      if (tab === 'b2b') body = table(['GSTIN', 'Name', 'Invoice', 'Date', 'Place of supply', 'Invoice value', 'Rate %', 'Taxable value'], g.b2b.map((x) => [x.gstin, x.name, x.invNo, U.gstDate(x.date), x.pos, x.value, x.rate, x.taxable]), 5);
      if (tab === 'b2cl') body = table(['Invoice', 'Date', 'Place of supply', 'Invoice value', 'Rate %', 'Taxable value'], g.b2cl.map((x) => [x.invNo, U.gstDate(x.date), x.pos, x.value, x.rate, x.taxable]), 3);
      if (tab === 'hsnb2c' || tab === 'hsnb2b') body = table(['HSN', 'Description', 'UQC', 'Qty', 'Total value', 'Rate %', 'Taxable', 'IGST', 'CGST', 'SGST'], (tab === 'hsnb2c' ? g.hsnB2C : g.hsnB2B).map((x) => [x.hsn, x.desc, 'NOS-NUMBERS', x.qty, x.value, x.rate, x.taxable, x.igst, x.cgst, x.sgst]), 3);
      if (tab === 'exemp') body = table(['Description', 'Nil rated', 'Exempted', 'Non-GST'], [['Inter-State to registered', g.nil.interReg, 0, 0], ['Intra-State to registered', g.nil.intraReg, 0, 0], ['Inter-State to unregistered', g.nil.interUnreg, 0, 0], ['Intra-State to unregistered', g.nil.intraUnreg, 0, 0]], 1);
      if (tab === 'docs') body = table(['Nature of document', 'From', 'To', 'Total', 'Cancelled'], g.docs.map((d) => [d.nature, d.from, d.to, d.total, d.cancelled]), 3);

      return `
      <div class="page-head"><div><h1>GST returns</h1><p>GSTR-1 file for the GST Offline Tool, plus the GSTR-3B figures, built from your sales and purchases.</p></div></div>
      <div class="filters">${App.monthPicker()}<span style="color:var(--ink-3)">GSTIN ${h(st.gstin || '—')} · ${g.all.length} invoice${g.all.length === 1 ? '' : 's'} issued</span></div>
      ${issues.length ? `<div class="stack" style="gap:8px;margin-bottom:16px">${issues.map(([c, t]) => `<div class="callout ${c}"><span class="i ${c === 'info' ? 'i-info' : 'i-alert'}"></span><span>${h(t)}</span></div>`).join('')}</div>` : ''}
      <div class="grid g3" style="margin-bottom:16px">
        <div class="card tile"><div class="label">Taxable sales</div><div class="value">${U.rs(g.tot.taxable)}</div><div class="foot">Invoice value ${U.rs(g.tot.value)}</div></div>
        <div class="card tile"><div class="label">GST on sales (output)</div><div class="value">${U.rs(g.tot.igst + g.tot.cgst + g.tot.sgst)}</div><div class="foot">CGST ${U.rs(g.tot.cgst)} · SGST ${U.rs(g.tot.sgst)}${g.tot.igst ? ' · IGST ' + U.rs(g.tot.igst) : ''}</div></div>
        <div class="card tile"><div class="label">Input credit from purchases</div><div class="value">${U.rs(g.itc.igst + g.itc.cgst + g.itc.sgst)}</div><div class="foot">Confirm against GSTR-2B before claiming</div></div>
      </div>
      <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px;align-items:start">
        <div class="card">
          <div class="card-head"><div><h3>GSTR-1 · ${U.monthLong(ym)}</h3><div class="sub">Preview of what goes in the file</div></div>
            <button class="btn primary" data-action="gstr1"><span class="i i-xls"></span>Download GSTR-1 Excel</button></div>
          <div class="tabs" role="tablist" style="margin-top:12px">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-action="gst-tab" data-v="${k}">${l}</button>`).join('')}</div>
          <div class="card-body table-wrap">${body}</div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>GSTR-3B · type these on the portal</h3></div><div class="card-body table-wrap">
            <table class="t"><thead><tr><th></th><th class="n">IGST</th><th class="n">CGST</th><th class="n">SGST</th></tr></thead><tbody>
              <tr><td>3.1(a) Outward<div class="muted">Taxable ${U.rs2(g.tot.taxable)}</div></td><td class="n">${U.n2(g.tot.igst)}</td><td class="n">${U.n2(g.tot.cgst)}</td><td class="n">${U.n2(g.tot.sgst)}</td></tr>
              ${g.tot.nil ? `<tr><td>3.1(c) Nil-rated<div class="muted">Value ${U.rs2(g.tot.nil)}</div></td><td class="n">—</td><td class="n">—</td><td class="n">—</td></tr>` : ''}
              <tr><td>4(A)(5) ITC<div class="muted">Per GSTR-2B</div></td><td class="n">${U.n2(g.itc.igst)}</td><td class="n">${U.n2(g.itc.cgst)}</td><td class="n">${U.n2(g.itc.sgst)}</td></tr>
            </tbody><tfoot><tr><td>Net</td><td class="n">${U.n2(net.igst)}</td><td class="n">${U.n2(net.cgst)}</td><td class="n">${U.n2(net.sgst)}</td></tr></tfoot></table>
            <p class="muted" style="color:var(--ink-3);font-size:12.5px;margin:10px 0 0">A negative net is credit carried forward. The portal applies the IGST → CGST/SGST set-off rules itself.</p>
            <div style="margin-top:12px"><button class="btn" data-action="registers"><span class="i i-xls"></span>Sales & purchase registers</button></div>
          </div></div>
          <div class="card"><div class="card-head"><h3>How to file GSTR-1</h3></div><div class="card-body">
            <ol class="steps">
              <li><span>Click <b>Download GSTR-1 Excel</b>. Do not edit the file.</span></li>
              <li><span>Open the free <b>GST Offline Tool</b> (gst.gov.in → Downloads → Offline Tools → Returns Offline Tool).</span></li>
              <li><span>Choose <b>New → GSTR-1</b>, enter GSTIN ${h(st.gstin || '')} and ${U.monthLong(ym)}, then <b>Import Files → Import Excel</b> and pick the file.</span></li>
              <li><span>Click <b>View Summary</b> and check the totals match this page, then <b>Generate File</b> to get the JSON.</span></li>
              <li><span>On the portal: Returns Dashboard → GSTR-1 → <b>Prepare Offline → Upload</b> the JSON, then submit and file with DSC/EVC.</span></li>
            </ol>
            <p class="muted" style="color:var(--ink-3);font-size:12.5px;margin:12px 0 0">The GST portal does not accept Excel files directly, so step 2 is always needed. Have your CA review the first month you file this way.</p>
          </div></div>
        </div>
      </div>`;
    }
  };
  V.handlers['gst-tab'] = (el) => { tab = el.dataset.v; App.render(); };
  V.handlers.gstr1 = () => { G.downloadGstr1(App.month); U.toast('GSTR-1 Excel downloaded'); };
  V.handlers.registers = () => { G.downloadRegisters(App.month); U.toast('Registers downloaded'); };
})();
