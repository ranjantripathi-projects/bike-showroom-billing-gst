/* Every number the app shows is derived here from the raw entries. */
(function () {
  const C = {};
  const D = () => S.data;
  const r2 = (n) => U.r2(n);

  C.model = (id) => D().models.find((m) => m.id === id);
  C.bikeName = (b) => { const m = C.model(b.modelId); return m ? m.name : (b.modelText || 'Unknown model'); };
  C.purchaseOf = (b) => D().purchases.find((p) => p.id === b.purchaseId);
  C.supplier = (id) => D().suppliers.find((s) => s.id === id);

  C.saleOfBike = (bikeId) => D().sales.find((s) => s.bikeId === bikeId && !s.cancelled);
  C.isSold = (b) => !!C.saleOfBike(b.id);
  C.inStock = () => D().bikes.filter((b) => !C.isSold(b));

  // Cost of a bike from the supplier invoice line.
  C.bikeCost = (b) => {
    const taxable = U.num(b.bikeTaxable) + U.num(b.accTaxable);
    const rate = U.num(b.gst);
    const gst = r2(taxable * rate / 100);
    const p = C.purchaseOf(b);
    const itc = p ? p.itcClaimable !== false : true;
    return { taxable: r2(taxable), gst, total: r2(taxable + gst), rate, itc, forProfit: itc ? r2(taxable) : r2(taxable + gst) };
  };

  C.purchaseCalc = (p) => {
    const bikes = D().bikes.filter((b) => b.purchaseId === p.id);
    let taxable = 0, gst = 0;
    bikes.forEach((b) => { const c = C.bikeCost(b); taxable += c.taxable; gst += c.gst; });
    const oc = U.num(p.otherCharges), ocg = r2(oc * U.num(p.otherGst) / 100);
    taxable += oc; gst += ocg;
    const computed = r2(taxable + gst);
    const total = U.num(p.printedTotal) || Math.round(computed);
    return { bikes, taxable: r2(taxable), gst: r2(gst), computed, total, otherCharges: oc, otherGst: ocg };
  };

  // Accessories bought in bulk: average cost per unit (ex-GST when there is a GST bill to claim).
  C.accStock = () => {
    const map = {};
    D().accItems.forEach((it) => { map[it.id] = { item: it, bought: 0, cost: 0, used: 0, buys: [] }; });
    D().accPurchases.forEach((p) => {
      const m = map[p.itemId]; if (!m) return;
      const amt = U.num(p.amount);
      const claim = p.gstBill ? U.num(p.gstAmount) : 0;
      const qty = U.num(p.qty);
      m.bought += qty; m.cost += amt - claim;
      m.buys.push({ date: p.date || '', qty, cost: amt - claim });
    });
    Object.values(map).forEach((m) => m.buys.sort((a, b) => a.date.localeCompare(b.date)));
    D().sales.filter((s) => !s.cancelled).forEach((s) => (s.accessories || []).forEach((a) => { if (map[a.itemId]) map[a.itemId].used += U.num(a.qty); }));
    Object.values(map).forEach((m) => { m.avg = m.bought ? m.cost / m.bought : 0; m.inHand = m.bought - m.used; m.value = m.inHand * m.avg; });
    return map;
  };

  // Weighted average cost of an accessory using only purchases dated on or before `date`,
  // so a later purchase never changes the profit of an earlier month.
  // If nothing was bought by then (stock entered late), the first purchase's cost is used.
  C.accAvgAsOf = (m, date) => {
    if (!m || !m.buys.length) return 0;
    let q = 0, c = 0;
    m.buys.forEach((b) => { if (!date || b.date <= date) { q += b.qty; c += b.cost; } });
    if (q > 0) return c / q;
    const f = m.buys[0]; return f.qty ? f.cost / f.qty : 0;
  };

  C.isInterState = (sale) => {
    const st = (sale.customer && sale.customer.stateCode) || D().settings.stateCode;
    return st !== D().settings.stateCode;
  };

  C.saleCalc = (s, accMap) => {
    accMap = accMap || C.accStock();
    const bike = D().bikes.find((b) => b.id === s.bikeId);
    const model = bike ? C.model(bike.modelId) : null;
    const inter = C.isInterState(s);
    const rto = U.num(s.rto), ins = U.num(s.insurance), hyp = s.payMode === 'finance' ? U.num(s.hyp) : 0;
    const onRoad = U.num(s.onRoad);

    const acc = (s.accessories || []).filter((a) => a.itemId).map((a) => {
      const it = D().accItems.find((x) => x.id === a.itemId) || { name: '?', hsn: '', gst: 18 };
      const qty = U.num(a.qty), amount = r2(U.num(a.price) * qty), rate = U.num(it.gst);
      const taxable = r2(amount / (1 + rate / 100));
      const cost = C.accAvgAsOf(accMap[a.itemId], s.date) * qty;
      return { item: it, qty, price: U.num(a.price), amount, rate, taxable, tax: r2(amount - taxable), cost, free: amount === 0 };
    });
    const accTotal = r2(acc.reduce((t, a) => t + a.amount, 0));
    const accCost = acc.reduce((t, a) => t + a.cost, 0);

    const rate = bike ? U.num(bike.gst) : 18;
    const hsn = (model && model.hsn) || (bike && bike.hsn) || '';
    const vehIncl = r2(onRoad - rto - ins - hyp - accTotal);
    const vehTaxable = r2(vehIncl / (1 + rate / 100));
    const vehTax = r2(vehIncl - vehTaxable);

    // Tax lines grouped by rate (for invoice + GSTR-1)
    const lines = [{ kind: 'vehicle', hsn, rate, qty: 1, taxable: vehTaxable, tax: vehTax, value: vehIncl, desc: bike ? C.bikeName(bike) : '' }]
      .concat(acc.filter((a) => a.amount > 0).map((a) => ({ kind: 'acc', hsn: a.item.hsn, rate: a.rate, qty: a.qty, taxable: a.taxable, tax: a.tax, value: a.amount, desc: a.item.name })));
    // One split rule everywhere (invoice, GSTR-1 HSN, GSTR-3B): CGST = half the line tax
    // rounded to paise, SGST = the rest. Invoice totals are sums of the lines.
    lines.forEach((l) => {
      if (inter) { l.igst = l.tax; l.cgst = 0; l.sgst = 0; }
      else { l.igst = 0; l.cgst = r2(l.tax / 2); l.sgst = r2(l.tax - l.cgst); }
    });
    const taxableTotal = r2(lines.reduce((t, l) => t + l.taxable, 0));
    const taxTotal = r2(lines.reduce((t, l) => t + l.tax, 0));
    const igst = r2(lines.reduce((t, l) => t + l.igst, 0));
    const cgst = r2(lines.reduce((t, l) => t + l.cgst, 0));
    const sgst = r2(lines.reduce((t, l) => t + l.sgst, 0));
    const invoiceValue = r2(vehIncl + accTotal);

    const cost = bike ? C.bikeCost(bike) : { forProfit: 0, total: 0, taxable: 0, itc: true };
    const rtoPaid = s.rtoPaid === '' || s.rtoPaid == null ? rto : U.num(s.rtoPaid);
    const insPaid = s.insPaid === '' || s.insPaid == null ? ins : U.num(s.insPaid);
    const passMargin = r2((rto - rtoPaid) + (ins - insPaid));
    const loan = s.payMode === 'finance' ? U.num(s.loanAmount) : 0;
    const received = s.disbReceived === '' || s.disbReceived == null ? null : U.num(s.disbReceived);
    const shortfall = s.payMode === 'finance' && received != null ? r2(loan - received) : 0;
    const disbPending = s.payMode === 'finance' && received == null ? loan : 0;
    const profit = r2(taxableTotal - cost.forProfit - accCost + passMargin - shortfall);

    let listOnRoad = null, overList = null;
    if (model && U.num(model.exShowroom)) {
      listOnRoad = U.num(model.exShowroom) + U.num(model.rto) + U.num(model.insurance) + (s.payMode === 'finance' ? U.num(model.hyp || 500) : 0);
      overList = r2(onRoad - accTotal - listOnRoad);
    }
    return { bike, model, inter, rto, ins, hyp, onRoad, acc, accTotal, accCost, rate, hsn, vehIncl, vehTaxable, vehTax, lines,
      taxableTotal, taxTotal, igst, cgst, sgst, invoiceValue, cost, rtoPaid, insPaid, passMargin, loan, received, shortfall, disbPending,
      profit, listOnRoad, overList, downPayment: s.payMode === 'finance' ? U.num(s.downPayment) : onRoad };
  };

  C.nextInvoiceNo = (dateIso) => {
    const fy = U.fy(dateIso || U.today());
    const seqs = D().sales.filter((s) => s.fy === fy).map((s) => s.seq || 0);
    const seq = (seqs.length ? Math.max(...seqs) : 0) + 1;
    return { fy, seq, invNo: `${D().settings.invPrefix || 'INV'}/${fy}/${String(seq).padStart(4, '0')}` };
  };

  C.salesIn = (ym) => D().sales.filter((s) => !s.cancelled && U.month(s.date) === ym).sort((a, b) => a.date.localeCompare(b.date) || (a.seq - b.seq));

  // Supplier account: invoices (Dr) less payments, credit notes and finance payouts routed to the supplier (Cr).
  C.supplierLedger = (supplierId) => {
    const rows = [];
    D().purchases.filter((p) => !supplierId || p.supplierId === supplierId).forEach((p) => rows.push({ date: p.date, kind: 'Invoice', ref: p.invNo, dr: C.purchaseCalc(p).total, cr: 0 }));
    D().supplierPayments.filter((p) => !supplierId || p.supplierId === supplierId).forEach((p) => rows.push({ date: p.date, kind: p.type === 'credit' ? 'Credit note' : 'Payment', ref: p.ref || p.mode || '', dr: 0, cr: U.num(p.amount), notes: p.notes }));
    D().sales.filter((s) => !s.cancelled && s.payMode === 'finance' && s.disbTo === 'supplier' && s.disbReceived !== '' && s.disbReceived != null && (!supplierId || s.disbSupplierId === supplierId || (!s.disbSupplierId && D().suppliers[0] && D().suppliers[0].id === supplierId)))
      .forEach((s) => rows.push({ date: s.disbDate || s.date, kind: 'Finance payout', ref: `${s.financier || ''} · ${s.customer.name}`, dr: 0, cr: U.num(s.disbReceived) }));
    rows.sort((a, b) => a.date.localeCompare(b.date));
    let bal = 0; rows.forEach((r) => { bal = r2(bal + r.dr - r.cr); r.bal = bal; });
    return { rows, balance: bal };
  };

  C.monthStats = (ym) => {
    const accMap = C.accStock();
    const sales = C.salesIn(ym).map((s) => ({ s, c: C.saleCalc(s, accMap) }));
    const sum = (f) => r2(sales.reduce((t, x) => t + f(x), 0));
    const expenses = D().expenses.filter((e) => U.month(e.date) === ym);
    const supplierCharges = D().purchases.filter((p) => U.month(p.date) === ym).reduce((t, p) => t + U.num(p.otherCharges) * (p.itcClaimable === false ? 1 + U.num(p.otherGst) / 100 : 1), 0);
    const expTotal = r2(expenses.reduce((t, e) => t + U.num(e.amount), 0) + supplierCharges);
    const gross = sum((x) => x.c.profit);
    const outputTax = sum((x) => x.c.taxTotal);
    const itc = r2(D().purchases.filter((p) => U.month(p.date) === ym && p.itcClaimable !== false).reduce((t, p) => t + C.purchaseCalc(p).gst, 0)
      + D().accPurchases.filter((a) => U.month(a.date) === ym && a.gstBill).reduce((t, a) => t + U.num(a.gstAmount), 0));
    return {
      sales, count: sales.length, onRoad: sum((x) => x.c.onRoad), taxable: sum((x) => x.c.taxableTotal), gross, expTotal,
      net: r2(gross - expTotal), outputTax, itc, gstPayable: r2(outputTax - itc),
      cash: sales.filter((x) => x.s.payMode === 'cash').length, finance: sales.filter((x) => x.s.payMode === 'finance').length
    };
  };

  C.stockSummary = () => {
    const st = C.inStock();
    const buckets = [
      { key: '0–30 days', min: 0, max: 30, n: 0, value: 0 },
      { key: '31–60 days', min: 31, max: 60, n: 0, value: 0 },
      { key: '61–90 days', min: 61, max: 90, n: 0, value: 0 },
      { key: '90+ days', min: 91, max: 1e9, n: 0, value: 0 }
    ];
    let value = 0;
    st.forEach((b) => {
      const d = U.days(b.entryDate), c = C.bikeCost(b).total; value += c;
      const k = buckets.find((x) => d >= x.min && d <= x.max); k.n++; k.value += c;
    });
    return { count: st.length, value: r2(value), buckets };
  };

  C.monthsWithData = () => {
    const set = new Set();
    D().sales.forEach((s) => set.add(U.month(s.date)));
    D().purchases.forEach((p) => set.add(U.month(p.date)));
    return [...set].filter(Boolean).sort();
  };

  // Things that need attention — the "red flags".
  C.alerts = () => {
    const out = [];
    const st = D().settings;
    const noGstin = D().purchases.filter((p) => p.buyerGstinShown === false);
    if (noGstin.length) {
      const gst = noGstin.reduce((t, p) => t + C.purchaseCalc(p).gst, 0);
      out.push({ level: 'critical', title: `${noGstin.length} purchase invoice${noGstin.length > 1 ? 's' : ''} without your GSTIN`, text: `GST credit at risk until the supplier re-issues them with ${st.gstin || 'your GSTIN'}: ${noGstin.map((p) => p.invNo).join(', ')}`, amount: gst, href: '#/purchases' });
    }
    const accMap = C.accStock();
    D().sales.filter((s) => !s.cancelled).forEach((s) => {
      const c = C.saleCalc(s, accMap);
      if (c.shortfall > 0.5) out.push({ level: 'serious', title: `Finance short-paid — ${s.customer.name}`, text: `${s.financier || 'Financier'} paid ${U.rs(c.received)} against ${U.rs(c.loan)} loan (${s.invNo}).`, amount: c.shortfall, href: `#/sale/${s.id}` });
      if (c.disbPending > 0) {
        const d = U.days(s.date);
        out.push({ level: d > 10 ? 'serious' : 'warning', title: `Disbursement pending ${d} day${d === 1 ? '' : 's'} — ${s.customer.name}`, text: `${s.financier || 'Financier'} · ${s.invNo}`, amount: c.disbPending, href: `#/sale/${s.id}` });
      }
      if (c.vehIncl <= 0) out.push({ level: 'critical', title: `Charges exceed on-road price — ${s.customer.name}`, text: 'RTO + insurance + accessories are more than the amount collected. Check the sale.', amount: null, href: `#/sale/${s.id}` });
      else if (c.profit < 0) out.push({ level: 'serious', title: `Sold at a loss — ${s.customer.name}`, text: `${C.bikeName(c.bike)} · ${s.invNo}`, amount: c.profit, href: `#/sale/${s.id}` });
    });
    const old = C.inStock().filter((b) => U.days(b.entryDate) > 60);
    if (old.length) out.push({ level: 'warning', title: `${old.length} bike${old.length > 1 ? 's' : ''} in stock for over 60 days`, text: 'Capital is stuck — consider pushing these first.', amount: old.reduce((t, b) => t + C.bikeCost(b).total, 0), href: '#/stock' });
    const est = D().purchases.filter((p) => p.estimated);
    if (est.length) out.push({ level: 'warning', title: 'Estimated purchase cost in use', text: `${est.map((p) => p.invNo).join(', ')} — enter the real invoice to make profit exact.`, amount: null, href: '#/purchases' });
    const dup = {};
    D().bikes.forEach((b) => { const k = (b.chassis || '').toUpperCase().trim(); if (k) dup[k] = (dup[k] || 0) + 1; });
    const dups = Object.keys(dup).filter((k) => dup[k] > 1);
    if (dups.length) out.push({ level: 'critical', title: 'Duplicate chassis numbers', text: dups.join(', '), amount: null, href: '#/stock' });
    const last = st.lastBackup;
    if (!S.isEmpty() && (!last || U.days(last) > 7)) out.push({ level: 'info', title: last ? `Last backup ${U.days(last)} days ago` : 'No backup taken yet', text: 'Data lives only in this browser. Download a backup file and keep it safe.', amount: null, action: 'backup' });
    const order = { critical: 0, serious: 1, warning: 2, info: 3 };
    return out.sort((a, b) => order[a.level] - order[b.level]);
  };

  window.C = C;
})();
