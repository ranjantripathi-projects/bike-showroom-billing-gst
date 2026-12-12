/* GSTR-1 data for a month + Excel workbook in the GST Offline Tool import layout. */
(function () {
  const G = {};
  const r2 = U.r2;

  G.STATES = {
    '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana',
    '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland',
    '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand',
    '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat', '26': 'Dadra and Nagar Haveli and Daman and Diu',
    '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry',
    '35': 'Andaman and Nicobar Islands', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh', '97': 'Other Territory'
  };
  const HSN_DESC = { '87112019': 'Scooters, 50cc to 250cc', '87112029': 'Motorcycles, 50cc to 250cc', '87112039': 'Mopeds, 50cc to 250cc', '87113010': 'Motorcycles, 250cc to 500cc', '87116020': 'Electric two-wheelers', '87141090': 'Parts and accessories of motorcycles', '65061010': 'Helmets for motorcyclists' };
  G.hsnDesc = (hsn, kind, name) => HSN_DESC[hsn] || (kind === 'vehicle' ? 'Motor cycles and scooters' : name || 'Parts and accessories');
  G.pos = (code) => `${code}-${G.STATES[code] || ''}`;

  G.build = (ym) => {
    const st = S.data.settings;
    const accMap = C.accStock();
    const all = S.data.sales.filter((s) => U.month(s.date) === ym).sort((a, b) => a.seq - b.seq);
    const live = all.filter((s) => !s.cancelled);
    const b2b = [], b2cl = [], b2csMap = {}, hsnB2B = {}, hsnB2C = {};
    // Table 8: nil-rated (0%) supplies, kept out of the taxable B2B / B2CL / B2CS tables.
    const nil = { interReg: 0, intraReg: 0, interUnreg: 0, intraUnreg: 0 };
    let tot = { taxable: 0, igst: 0, cgst: 0, sgst: 0, value: 0 };

    live.forEach((s) => {
      const c = C.saleCalc(s, accMap);
      const code = (s.customer.stateCode || st.stateCode);
      const gstin = (s.customer.gstin || '').trim().toUpperCase();
      const byRate = {};
      const isB2B = gstin.length === 15;
      c.lines.forEach((l) => {
        if (!(l.rate > 0)) { nil[(c.inter ? 'inter' : 'intra') + (isB2B ? 'Reg' : 'Unreg')] += l.taxable; return; }
        byRate[l.rate] = byRate[l.rate] || { taxable: 0, tax: 0 }; byRate[l.rate].taxable += l.taxable; byRate[l.rate].tax += l.tax;
      });
      const isB2CL = !isB2B && c.inter && c.invoiceValue > 100000;
      Object.keys(byRate).forEach((rate) => {
        const x = byRate[rate];
        const row = { rate: +rate, taxable: r2(x.taxable) };
        if (isB2B) b2b.push(Object.assign(row, { gstin, name: s.customer.name, invNo: s.invNo, date: s.date, value: c.invoiceValue, pos: G.pos(code) }));
        else if (isB2CL) b2cl.push(Object.assign(row, { invNo: s.invNo, date: s.date, value: c.invoiceValue, pos: G.pos(code) }));
        else {
          const k = code + '|' + rate;
          b2csMap[k] = b2csMap[k] || { pos: G.pos(code), rate: +rate, taxable: 0 };
          b2csMap[k].taxable = r2(b2csMap[k].taxable + x.taxable);
        }
      });
      const hsnMap = isB2B ? hsnB2B : hsnB2C;
      c.lines.forEach((l) => {
        const k = l.hsn + '|' + l.rate;
        hsnMap[k] = hsnMap[k] || { hsn: l.hsn, desc: G.hsnDesc(l.hsn, l.kind, l.desc), rate: l.rate, qty: 0, value: 0, taxable: 0, igst: 0, cgst: 0, sgst: 0 };
        const m = hsnMap[k];
        m.qty += l.qty; m.taxable = r2(m.taxable + l.taxable);
        m.igst = r2(m.igst + l.igst); m.cgst = r2(m.cgst + l.cgst); m.sgst = r2(m.sgst + l.sgst);
        m.value = r2(m.taxable + m.igst + m.cgst + m.sgst);
      });
      tot.taxable += c.taxableTotal; tot.igst += c.igst; tot.cgst += c.cgst; tot.sgst += c.sgst; tot.value += c.invoiceValue;
    });
    Object.keys(tot).forEach((k) => { tot[k] = r2(tot[k]); });
    Object.keys(nil).forEach((k) => { nil[k] = r2(nil[k]); });
    tot.nil = r2(nil.interReg + nil.intraReg + nil.interUnreg + nil.intraUnreg);

    // Table 13: one row per invoice series (e.g. LA/26-27 and, after a prefix change, INV/26-27).
    const series = {};
    all.forEach((s) => {
      const k = String(s.invNo).replace(/\/?\d+$/, '') || s.invNo;
      const d = series[k] = series[k] || { nature: 'Invoices for outward supply', items: [] };
      d.items.push(s);
    });
    const docs = Object.values(series).map((d) => {
      d.items.sort((a, b) => (a.seq || 0) - (b.seq || 0));
      return { nature: d.nature, from: d.items[0].invNo, to: d.items[d.items.length - 1].invNo, total: d.items.length, cancelled: d.items.filter((s) => s.cancelled).length };
    });

    // Input tax credit from purchases dated in the month (claim only what appears in your GSTR-2B).
    const itcRows = S.data.purchases.filter((p) => U.month(p.date) === ym).map((p) => {
      const pc = C.purchaseCalc(p);
      const sup = C.supplier(p.supplierId) || {};
      const inter = sup.gstin && sup.gstin.slice(0, 2) !== st.stateCode;
      return { p, sup, taxable: pc.taxable, igst: inter ? pc.gst : 0, cgst: inter ? 0 : r2(pc.gst / 2), sgst: inter ? 0 : r2(pc.gst - r2(pc.gst / 2)), total: pc.total, claim: p.itcClaimable !== false };
    });
    S.data.accPurchases.filter((a) => U.month(a.date) === ym && a.gstBill).forEach((a) => {
      const g = U.num(a.gstAmount);
      const vg = String(a.vendorGstin || '').trim();
      const inter = /^\d{2}/.test(vg) && vg.slice(0, 2) !== st.stateCode; // vendor in another state → IGST
      itcRows.push({ acc: a, taxable: r2(U.num(a.amount) - g), igst: inter ? r2(g) : 0, cgst: inter ? 0 : r2(g / 2), sgst: inter ? 0 : r2(g - r2(g / 2)), total: U.num(a.amount), claim: true });
    });
    const itc = itcRows.filter((x) => x.claim).reduce((t, x) => ({ igst: t.igst + x.igst, cgst: t.cgst + x.cgst, sgst: t.sgst + x.sgst }), { igst: 0, cgst: 0, sgst: 0 });
    Object.keys(itc).forEach((k) => { itc[k] = r2(itc[k]); });

    return { ym, all, live, b2b, b2cl, b2cs: Object.values(b2csMap), hsnB2B: Object.values(hsnB2B), hsnB2C: Object.values(hsnB2C), nil, docs, tot, itcRows, itc };
  };

  // A bad date is written as text, so the Offline Tool flags that one row instead of the file failing to open.
  const toDate = (iso) => { if (!U.isDate(iso)) return String(iso || ''); const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };

  // Rows 1–3 are the summary block, row 4 the headers, data from row 5 — the GSTR-1 Excel template layout.
  const sheet = (title, summaryHeads, summaryVals, headers, rows, dateCols = []) => {
    const aoa = [[title], summaryHeads, summaryVals, headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa, { cellDates: true });
    for (let r = 4; r < aoa.length; r++) {
      dateCols.forEach((c) => {
        const ref = XLSX.utils.encode_cell({ r, c });
        if (ws[ref] && ws[ref].v instanceof Date) { ws[ref].z = 'dd-mmm-yyyy'; }
      });
    }
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(14, String(h).length + 2) }));
    return ws;
  };

  G.gstr1Workbook = (ym) => {
    const g = G.build(ym);
    const wb = XLSX.utils.book_new();
    const sum = (arr, k) => r2(arr.reduce((t, x) => t + x[k], 0));

    XLSX.utils.book_append_sheet(wb, sheet('Summary For B2B, SEZ, DE (4A, 4B, 6B, 6C)',
      ['No. of Recipients', '', 'No. of Invoices', '', 'Total Invoice Value', '', '', '', '', '', '', 'Total Taxable Value', 'Total Cess'],
      [new Set(g.b2b.map((x) => x.gstin)).size, '', new Set(g.b2b.map((x) => x.invNo)).size, '', r2([...new Map(g.b2b.map((x) => [x.invNo, x.value])).values()].reduce((a, b) => a + b, 0)), '', '', '', '', '', '', sum(g.b2b, 'taxable'), 0],
      ['GSTIN/UIN of Recipient', 'Receiver Name', 'Invoice Number', 'Invoice date', 'Invoice Value', 'Place Of Supply', 'Reverse Charge', 'Applicable % of Tax Rate', 'Invoice Type', 'E-Commerce GSTIN', 'Rate', 'Taxable Value', 'Cess Amount'],
      g.b2b.map((x) => [x.gstin, x.name, x.invNo, toDate(x.date), x.value, x.pos, 'N', '', 'Regular B2B', '', x.rate, x.taxable, 0]), [3]), 'b2b,sez,de');

    XLSX.utils.book_append_sheet(wb, sheet('Summary For B2CL(5)',
      ['No. of Invoices', '', 'Total Inv Value', '', '', 'Total Taxable Value', 'Total Cess', ''],
      [new Set(g.b2cl.map((x) => x.invNo)).size, '', r2([...new Map(g.b2cl.map((x) => [x.invNo, x.value])).values()].reduce((a, b) => a + b, 0)), '', '', sum(g.b2cl, 'taxable'), 0, ''],
      ['Invoice Number', 'Invoice date', 'Invoice Value', 'Place Of Supply', 'Applicable % of Tax Rate', 'Rate', 'Taxable Value', 'Cess Amount', 'E-Commerce GSTIN'],
      g.b2cl.map((x) => [x.invNo, toDate(x.date), x.value, x.pos, '', x.rate, x.taxable, 0, '']), [1]), 'b2cl');

    XLSX.utils.book_append_sheet(wb, sheet('Summary For B2CS(7)',
      ['', '', '', '', 'Total Taxable  Value', 'Total Cess', ''],
      ['', '', '', '', sum(g.b2cs, 'taxable'), 0, ''],
      ['Type', 'Place Of Supply', 'Applicable % of Tax Rate', 'Rate', 'Taxable Value', 'Cess Amount', 'E-Commerce GSTIN'],
      g.b2cs.map((x) => ['OE', x.pos, '', x.rate, x.taxable, 0, ''])), 'b2cs');

    const nilTotal = (k) => r2(g.nil['inter' + k] + g.nil['intra' + k]);
    XLSX.utils.book_append_sheet(wb, sheet('Summary For Nil rated, exempted and non GST outward supplies (8)',
      ['', 'Total Nil Rated Supplies', 'Total Exempted Supplies', 'Total Non-GST Supplies'],
      ['', r2(nilTotal('Reg') + nilTotal('Unreg')), 0, 0],
      ['Description', 'Nil Rated Supplies', 'Exempted(other than nil rated/non GST supply)', 'Non-GST Supplies'],
      [['Inter-State supplies to registered persons', g.nil.interReg, 0, 0],
        ['Intra-State supplies to registered persons', g.nil.intraReg, 0, 0],
        ['Inter-State supplies to unregistered persons', g.nil.interUnreg, 0, 0],
        ['Intra-State supplies to unregistered persons', g.nil.intraUnreg, 0, 0]]), 'exemp');

    const hsnSheet = (rows, label) => sheet(`Summary For HSN(12) ${label}`,
      ['No. of HSN', '', '', '', 'Total Value', '', 'Total Taxable Value', 'Total Integrated Tax', 'Total Central Tax', 'Total State/UT Tax', 'Total Cess'],
      [rows.length, '', '', '', sum(rows, 'value'), '', sum(rows, 'taxable'), sum(rows, 'igst'), sum(rows, 'cgst'), sum(rows, 'sgst'), 0],
      ['HSN', 'Description', 'UQC', 'Total Quantity', 'Total Value', 'Rate', 'Taxable Value', 'Integrated Tax Amount', 'Central Tax Amount', 'State/UT Tax Amount', 'Cess Amount'],
      rows.map((x) => [x.hsn, x.desc, 'NOS-NUMBERS', x.qty, x.value, x.rate, x.taxable, x.igst, x.cgst, x.sgst, 0]));
    XLSX.utils.book_append_sheet(wb, hsnSheet(g.hsnB2B, '- B2B'), 'hsn(b2b)');
    XLSX.utils.book_append_sheet(wb, hsnSheet(g.hsnB2C, '- B2C'), 'hsn(b2c)');

    XLSX.utils.book_append_sheet(wb, sheet('Summary of documents issued during the tax period (13)',
      ['', '', '', 'Total Number', 'Total Cancelled'],
      ['', '', '', g.docs.reduce((t, d) => t + d.total, 0), g.docs.reduce((t, d) => t + d.cancelled, 0)],
      ['Nature of Document', 'Sr. No. From', 'Sr. No. To', 'Total Number', 'Cancelled'],
      g.docs.map((d) => [d.nature, d.from, d.to, d.total, d.cancelled])), 'docs');

    return { wb, g };
  };

  G.downloadGstr1 = (ym) => {
    const { wb } = G.gstr1Workbook(ym);
    const st = S.data.settings;
    const [y, m] = ym.split('-');
    XLSX.writeFile(wb, `GSTR1_${(st.gstin || 'GSTIN')}_${m}${y}.xlsx`, { compression: true });
  };

  // Registers for your CA / records (not for upload).
  G.downloadRegisters = (ym) => {
    const g = G.build(ym);
    const accMap = C.accStock();
    const wb = XLSX.utils.book_new();
    const sales = [['Invoice No', 'Date', 'Customer', 'Customer GSTIN', 'Place of supply', 'Model', 'Chassis', 'HSN', 'Rate %', 'Taxable value', 'IGST', 'CGST', 'SGST', 'Invoice value', 'RTO', 'Insurance', 'HYP', 'On-road collected', 'Payment', 'Financier', 'Status']];
    g.all.forEach((s) => {
      const c = C.saleCalc(s, accMap);
      sales.push([s.invNo, toDate(s.date), s.customer.name, s.customer.gstin || '', G.pos(s.customer.stateCode || S.data.settings.stateCode), c.bike ? C.bikeName(c.bike) : '', c.bike ? c.bike.chassis : '', c.hsn, c.rate,
        s.cancelled ? 0 : c.taxableTotal, s.cancelled ? 0 : c.igst, s.cancelled ? 0 : c.cgst, s.cancelled ? 0 : c.sgst, s.cancelled ? 0 : c.invoiceValue, c.rto, c.ins, c.hyp, c.onRoad, s.payMode, s.financier || '', s.cancelled ? 'Cancelled' : 'Active']);
    });
    const ws1 = XLSX.utils.aoa_to_sheet(sales, { cellDates: true });
    for (let r = 1; r < sales.length; r++) { const ref = XLSX.utils.encode_cell({ r, c: 1 }); if (ws1[ref]) ws1[ref].z = 'dd-mmm-yyyy'; }
    XLSX.utils.book_append_sheet(wb, ws1, 'Sales register');
    const pur = [['Supplier', 'Supplier GSTIN', 'Invoice No', 'Date', 'Taxable value', 'IGST', 'CGST', 'SGST', 'Invoice value', 'Your GSTIN on invoice', 'ITC claimable']];
    g.itcRows.forEach((x) => {
      if (x.p) pur.push([x.sup.name || '', x.sup.gstin || '', x.p.invNo, toDate(x.p.date), x.taxable, x.igst, x.cgst, x.sgst, x.total, x.p.buyerGstinShown === false ? 'NO' : x.p.buyerGstinShown ? 'Yes' : 'Not checked', x.claim ? 'Yes' : 'No']);
      else pur.push([x.acc.vendor || '', x.acc.vendorGstin || '', x.acc.billNo || '', toDate(x.acc.date), x.taxable, x.igst, x.cgst, x.sgst, x.total, '', 'Yes']);
    });
    const ws2 = XLSX.utils.aoa_to_sheet(pur, { cellDates: true });
    for (let r = 1; r < pur.length; r++) { const ref = XLSX.utils.encode_cell({ r, c: 3 }); if (ws2[ref]) ws2[ref].z = 'dd-mmm-yyyy'; }
    XLSX.utils.book_append_sheet(wb, ws2, 'Purchase register');
    const tb = [['GSTR-3B (figures to enter on the portal)', 'Taxable value', 'IGST', 'CGST', 'SGST'],
      ['3.1(a) Outward taxable supplies', g.tot.taxable, g.tot.igst, g.tot.cgst, g.tot.sgst],
      ['3.1(c) Nil-rated and exempted supplies', g.tot.nil, '', '', ''],
      ['4(A)(5) All other ITC (check against GSTR-2B)', '', g.itc.igst, g.itc.cgst, g.itc.sgst],
      ['Net tax (before set-off rules)', '', r2(g.tot.igst - g.itc.igst), r2(g.tot.cgst - g.itc.cgst), r2(g.tot.sgst - g.itc.sgst)]];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tb), 'GSTR-3B summary');
    const [y, m] = ym.split('-');
    XLSX.writeFile(wb, `Registers_${m}${y}.xlsx`, { compression: true });
  };

  window.G = G;
})();
