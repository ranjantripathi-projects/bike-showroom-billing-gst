/* Sample data: two months of purchases, stock and sales for an imaginary showroom.
   Every business, person, vehicle, price and number here is made up. */
(function () {
  // [id, name, hsn, gst%, exShowroom, rto, insurance]
  const MODELS = [
    ['moped_k', 'Veloro Mule 100 (Kick)', '87112039', 18, 45000, 5500, 5800],
    ['moped_s', 'Veloro Mule 100 (Self)', '87112039', 18, 56000, 6600, 6000],
    ['glide_drum', 'Veloro Glide 110 Drum', '87112019', 18, 77000, 8700, 6500],
    ['glide_disc', 'Veloro Glide 110 Disc', '87112019', 18, 86000, 9600, 6600],
    ['glide_125', 'Veloro Glide 125', '87112019', 18, 92000, 10200, 6700],
    ['city_es', 'Veloro City 100', '87112029', 18, 63000, 7300, 6100],
    ['road_110', 'Veloro Roadster 110', '87112029', 18, 72000, 8200, 6600],
    ['sprint_drum', 'Veloro Sprint 125 Drum', '87112029', 18, 85000, 9500, 6700],
    ['sprint_disc', 'Veloro Sprint 125 Disc', '87112029', 18, 94000, 10400, 6800],
    ['apex_160', 'Veloro Apex 160', '87112029', 18, 120000, 13000, 11200],
    ['volt', 'Veloro Volt (EV)', '87116020', 5, 120000, 1000, 5600]
  ];

  // purchase: [id, invNo, date, buyerGstinShown, estimated, freightBeforeGst]
  const PURCHASES = [
    ['p1', 'ED/26-27/0101', '2026-10-05', true],
    ['p2', 'ED/26-27/0102', '2026-10-08', false],
    ['p3', 'ED/26-27/0115', '2026-10-19', true],
    ['p4', 'ED/26-27/0128', '2026-10-27', undefined, true],
    ['f1', 'FREIGHT/001', '2026-11-03', undefined, false, 1500],
    ['p5', 'ED/26-27/0151', '2026-11-16', true],
    ['p6', 'ED/26-27/0164', '2026-11-24', false]
  ];

  // Each purchase's bikes, as [modelId, colour]. Serial numbers run in this order.
  const LOTS = {
    p1: [['moped_s', 'Green'], ['moped_s', 'Black'], ['moped_k', 'Black'], ['moped_k', 'Red'], ['glide_drum', 'Blue'],
      ['glide_disc', 'Grey'], ['city_es', 'Black'], ['city_es', 'Silver'], ['road_110', 'Black'], ['sprint_drum', 'Black']],
    p2: [['sprint_disc', 'Red'], ['apex_160', 'White'], ['apex_160', 'Black'], ['glide_125', 'White'], ['volt', 'Black'],
      ['moped_k', 'Black'], ['moped_s', 'Red'], ['sprint_drum', 'Red']],
    p3: [['glide_drum', 'Black'], ['glide_disc', 'Blue'], ['city_es', 'Blue'], ['sprint_disc', 'Black'], ['road_110', 'Red'],
      ['moped_s', 'Grey'], ['glide_125', 'Green']],
    p4: [['moped_s', 'Blue'], ['moped_s', 'Black'], ['apex_160', 'Black']],
    p5: [['volt', 'White'], ['sprint_drum', 'Black'], ['glide_disc', 'White']],
    p6: [['sprint_disc', 'Neon'], ['apex_160', 'Red'], ['glide_drum', 'Grey'], ['city_es', 'Black']]
  };

  // [date, customer, regSN, payMode, financier, downPayment, discount, received, disbDate, notes]
  const SALES = [
    ['2026-11-02', 'Test Customer 01', 1, 'finance', 'Sample Finance', 12000, 0, 'full', '2026-11-12', ''],
    ['2026-11-04', 'Test Customer 02', 5, 'finance', 'Example Credit', 15000, 0, 'full', '2026-11-15', ''],
    ['2026-11-05', 'Test Customer 03', 11, 'finance', 'Example Credit', 20000, 0, 'full', '2026-11-18', ''],
    ['2026-11-06', 'Test Customer 04', 12, 'cash', '', 0, 1000, null, '', ''],
    ['2026-11-07', 'Test Customer 05', 15, 'finance', 'Sample Finance', 25000, 0, 'full', '2026-11-20', ''],
    ['2026-11-09', 'Test Customer 06', 6, 'finance', 'Example Credit', 22000, 0, 1200, '2026-11-19', 'Financier paid ₹1,200 less than the loan amount.'],
    ['2026-11-11', 'Test Customer 07', 7, 'cash', '', 0, 500, null, '', ''],
    ['2026-11-13', 'Test Customer 08', 3, 'finance', 'Sample Finance', 10000, 0, 'full', '2026-11-25', ''],
    ['2026-11-17', 'Test Customer 09', 14, 'finance', 'Sample Finance', 24000, 0, 'full', '2026-11-28', ''],
    ['2026-11-19', 'Test Customer 10', 9, 'cash', '', 0, 0, null, '', ''],
    ['2026-11-21', 'Test Customer 11', 29, 'finance', 'Sample Finance', 35000, 0, 'full', '2026-12-01', ''],
    ['2026-11-24', 'Test Customer 12', 2, 'cash', '', 0, 500, null, '', ''],
    ['2026-11-26', 'Test Customer 13', 19, 'finance', 'Example Credit', 18000, 0, 'full', '2026-12-04', ''],
    ['2026-11-29', 'Test Customer 14', 22, 'finance', 'Sample Finance', 30000, 0, null, '', '']
  ];

  const DEALER_MARGIN = 0.07;
  const FREIGHT_GST = 18;
  const pad = (n, len) => String(n).padStart(len, '0');
  const modelRow = (id) => MODELS.find((m) => m[0] === id);
  const costBeforeGst = ([, , , gst, ex]) => U.r2(ex / (1 + gst / 100) * (1 - DEALER_MARGIN));

  const buildBikes = () => PURCHASES.flatMap(([pid, , date]) => (LOTS[pid] || []).map(([mid, colour]) => ({ pid, date, mid, colour })))
    .map(({ pid, date, mid, colour }, i) => {
      const sn = i + 1, m = modelRow(mid);
      return { id: 'b' + sn, regSn: sn, purchaseId: pid, modelId: mid, chassis: 'SAMPLE' + pad(sn, 11), engine: 'ENG' + pad(sn, 8),
        colour, bikeTaxable: costBeforeGst(m), accTaxable: 0, gst: m[3], hsn: m[2], entryDate: date };
    });

  const buildPurchases = (bikes) => PURCHASES.map(([id, invNo, date, shown, est, freight]) => {
    const lines = bikes.filter((b) => b.purchaseId === id).reduce((t, b) => t + b.bikeTaxable * (1 + b.gst / 100), 0);
    const printedTotal = Math.round(lines + (freight || 0) * (1 + FREIGHT_GST / 100));
    return {
      id, invNo, date, supplierId: 'ex', printedTotal, buyerGstinShown: shown, itcClaimable: true, estimated: !!est,
      otherCharges: freight || 0, otherGst: freight ? FREIGHT_GST : 0,
      notes: est ? 'Invoice not available yet — line costs are estimates.' : (freight ? 'Freight charge.' : '')
    };
  });

  // Builds the sample in a separate object and swaps it in with one save. Returns true if saved.
  window.loadSampleData = function () {
    const keep = S.data.settings || {};
    const D = { version: 1 };
    // Keep business details already entered in Settings; a blank install gets the sample showroom's.
    D.settings = keep.bizName || keep.gstin
      ? Object.assign(S.blankSettings(), keep)
      : Object.assign(S.blankSettings(), {
        bizName: 'Sample Motors', tagline: 'Two-wheeler showroom (sample data)', address: '12 Example Road, Sample Nagar, Uttar Pradesh',
        gstin: '09AAAAA0000A1Z5', stateCode: '09', stateName: 'Uttar Pradesh', invPrefix: 'SM', theme: keep.theme || null, lastBackup: keep.lastBackup || null
      });
    D.models = MODELS.map(([id, name, hsn, gst, ex, rto, ins]) => ({ id, name, hsn, gst, exShowroom: ex, rto, insurance: ins, hyp: 500 }));
    D.suppliers = [{ id: 'ex', name: 'Example Distributors LLP', gstin: '09BBBBB0000B1Z5', address: '34 Placeholder Street, Sample Nagar' }];
    D.bikes = buildBikes();
    D.purchases = buildPurchases(D.bikes);
    D.supplierPayments = [
      { id: 'pay1', date: '2026-10-03', supplierId: 'ex', type: 'payment', amount: 1500000, mode: 'Bank transfer', ref: 'SAMPLE-PAY-1', notes: 'Advance' },
      { id: 'pay2', date: '2026-11-30', supplierId: 'ex', type: 'credit', amount: 10000, mode: '', ref: 'SAMPLE-CN-1', notes: 'Credit note' }
    ];
    D.accItems = [
      { id: 'acc_seat', name: 'Seat cover', hsn: '87141090', gst: 18, sellPrice: 600 },
      { id: 'acc_guard', name: 'Leg / crash guard', hsn: '87141090', gst: 18, sellPrice: 1200 }
    ];
    D.accPurchases = [];
    D.expenses = [];
    D.sales = [];
    SALES.forEach(([date, name, sn, mode, fin, dp, discount, received, recDate, notes], i) => {
      const b = D.bikes[sn - 1];
      const m = D.models.find((x) => x.id === b.modelId);
      const hyp = mode === 'finance' ? m.hyp : 0;
      const onRoad = m.exShowroom + m.rto + m.insurance + hyp - discount;
      const loan = mode === 'finance' ? onRoad - dp : 0;
      // received: 'full' = the whole loan, a number = paid short by that much, null = not received yet.
      const disbReceived = received == null ? '' : (received === 'full' ? loan : loan - received);
      const fy = U.fy(date);
      const seq = D.sales.filter((x) => x.fy === fy).length + 1;
      D.sales.push({
        id: 's' + (i + 1), invNo: `${D.settings.invPrefix || 'INV'}/${fy}/${pad(seq, 4)}`, seq, fy, date, bikeId: b.id,
        customer: { name, relation: '', address: 'Sample Nagar, Uttar Pradesh', phone: '', gstin: '', stateCode: '09' },
        payMode: mode, financier: fin, downPayment: dp, loanAmount: loan, onRoad,
        rto: m.rto, insurance: m.insurance, hyp,
        rtoPaid: '', insPaid: '', accessories: [],
        disbReceived, disbDate: recDate, disbTo: mode === 'finance' ? 'supplier' : 'me', disbSupplierId: 'ex',
        notes, cancelled: false
      });
    });
    return S.replace(D);
  };
})();
