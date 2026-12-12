(function () {
  const V = window.V = window.V || {}; V.handlers = V.handlers || {};
  const h = U.h;

  const welcome = () => `
    <div class="page-head"><div><h1>Welcome to Showroom Desk</h1><p>Stock, sales, customer invoices and GST returns, all on this laptop. Nothing is sent to the internet.</p></div></div>
    <div class="grid g2">
      <div class="card card-pad stack">
        <h2 style="margin:0;font-size:17px">Try it with sample data</h2>
        <p style="margin:0;color:var(--ink-2)">Loads made-up data (35 bikes, supplier invoices, a price list and 14 sales) so you can explore every screen. Erase it from Settings when you start with your own data.</p>
        <div><button class="btn primary" data-action="load-sample">Load sample data</button></div>
      </div>
      <div class="card card-pad stack">
        <h2 style="margin:0;font-size:17px">Start fresh</h2>
        <ol class="steps">
          <li><span>Fill in your business details and GSTIN in <a href="#/settings">Settings</a>.</span></li>
          <li><span>Add the models you sell in the <a href="#/prices">Price list</a> (or paste from Excel).</span></li>
          <li><span>Enter each supplier invoice in <a href="#/purchases">Purchases</a>. Its bikes go into stock.</span></li>
          <li><span>Record a sale and print the customer invoice from <a href="#/sales">Sales</a>.</span></li>
        </ol>
      </div>
    </div>`;
  V.handlers['load-sample'] = async () => {
    if (!S.isEmpty() && !(await U.confirm('Replace all data?', 'This replaces everything currently entered with the sample data. Your business settings are kept.', 'Replace'))) return;
    if (!loadSampleData()) { App.render(); return; }
    App.resetDrafts(); App.month = App.defaultMonth(); U.toast('Sample data loaded'); App.render();
  };

  let chartFns = {};
  const fitCharts = () => {
    document.querySelectorAll('[data-chart]').forEach((box) => {
      const fn = chartFns[box.dataset.chart]; if (!fn) return;
      const cw = Math.max(280, Math.floor(box.clientWidth));
      if (Math.abs(cw - Number(box.dataset.w)) > 4) { box.innerHTML = fn(cw); box.dataset.w = cw; }
    });
  };

  const tile = (label, value, foot, cls = '') => `<div class="card tile ${cls}"><div class="label">${label}</div><div class="value">${value}</div><div class="foot">${foot || ''}</div></div>`;

  V.dashboard = {
    title: () => 'Dashboard',
    html() {
      if (S.isEmpty()) return welcome();
      const ym = App.month;
      const m = C.monthStats(ym);
      const prev = C.monthStats(U.addMonth(ym, -1));
      const stock = C.stockSummary();
      const sup = C.supplierLedger();
      const pendingFin = S.data.sales.filter((s) => !s.cancelled).reduce((t, s) => t + C.saleCalc(s).disbPending, 0);
      const alerts = C.alerts();
      const delta = (cur, old, money) => {
        if (!old) return '<span>No sales last month</span>';
        const d = cur - old; const cls = d >= 0 ? 'up' : 'down';
        return `<span class="${cls}">${d >= 0 ? '▲' : '▼'} ${money ? U.rs(Math.abs(d)) : Math.abs(d)}</span> vs ${U.monthLabel(U.addMonth(ym, -1))}`;
      };

      // daily bikes sold
      const days = U.monthEnd(ym);
      const perDay = Array.from({ length: days }, (_, i) => ({ label: String(i + 1), value: 0, tipLabel: `${i + 1} ${U.monthLabel(ym)}` }));
      m.sales.forEach(({ s }) => { perDay[+s.date.slice(8, 10) - 1].value++; });
      const ranked = m.sales.map(({ s, c }) => ({ label: `${s.customer.name}`, sub: c.bike ? C.bikeName(c.bike) : '', value: Math.round(c.profit), s, c })).sort((a, b) => b.value - a.value);
      const colors = ['var(--ramp-1)', 'var(--ramp-2)', 'var(--ramp-3)', 'var(--ramp-4)'];
      const byModel = {};
      C.inStock().forEach((b) => { const k = C.bikeName(b); byModel[k] = byModel[k] || { n: 0, oldest: 0, value: 0 }; byModel[k].n++; byModel[k].value += C.bikeCost(b).total; byModel[k].oldest = Math.max(byModel[k].oldest, U.days(b.entryDate)); });
      const modelRows = Object.entries(byModel).sort((a, b) => b[1].oldest - a[1].oldest || b[1].n - a[1].n);

      // First paint uses an estimate; mount() then redraws each chart at its card's real width.
      const w = Math.max(320, Math.min(760, (document.getElementById('main').clientWidth - 72) * 0.58 - 40));
      chartFns = {
        daily: (cw) => CH.columns(perDay, { width: cw, ariaLabel: 'Bikes sold per day', valueFmt: (v) => `${v} bike${v === 1 ? '' : 's'}` }),
        profit: (cw) => CH.hbars(ranked, { width: cw, ariaLabel: 'Profit per bike' })
      };

      return `
      <div class="page-head">
        <div><h1>Dashboard</h1><p>${h(S.data.settings.bizName)} · profit is shown before GST (GST is collected for the government)</p></div>
        <div class="head-actions"><a class="btn primary" href="#/sale/new"><span class="i i-plus"></span>New sale</a></div>
      </div>
      <div class="filters">${App.monthPicker()}<span class="muted" style="color:var(--ink-3)">Every figure below is for ${U.monthLong(ym)} unless it says otherwise.</span></div>

      <div class="hero-row">
        <div class="card hero">
          <div class="label">Gross profit · ${U.monthLabel(ym)}</div>
          <div class="value ${m.gross < 0 ? 'neg' : ''}">${U.rs(m.gross)}</div>
          <div class="meta">
            <span><b>${m.count}</b> bikes sold</span>
            <span>Expenses <b>${U.rs(m.expTotal)}</b></span>
            <span>Net <b class="${m.net < 0 ? 'neg' : ''}">${U.rs(m.net)}</b></span>
          </div>
        </div>
        <div class="tiles">
          ${tile('Bikes sold', m.count, delta(m.count, prev.count))}
          ${tile('Collected on-road', U.compact(m.onRoad), `${m.cash} cash · ${m.finance} finance`)}
          ${tile('Avg profit per bike', m.count ? U.rs(m.gross / m.count) : '—', m.count ? `${(m.gross / (m.taxable || 1) * 100).toFixed(1)}% of taxable sales` : '')}
          ${tile('Bikes in stock', stock.count, `${U.compact(stock.value)} at cost · today`)}
          ${tile('Payable to supplier', U.compact(sup.balance), 'All suppliers · today')}
          ${tile('Pending from financiers', U.compact(pendingFin), 'Loan payouts not yet received · today')}
        </div>
      </div>

      <div class="dash-grid">
        <div class="card c7">
          <div class="card-head"><div><h3>Bikes sold per day</h3><div class="sub">${U.monthLong(ym)}</div></div>
            <button class="view-toggle" data-action="toggle-table" data-target="tbl-daily">View as table</button></div>
          <div class="card-body">
            <div data-chart="daily" data-w="${w}">${chartFns.daily(w)}</div>
            <div id="tbl-daily" hidden class="table-wrap"><table class="t"><thead><tr><th>Date</th><th class="n">Bikes</th></tr></thead><tbody>
              ${perDay.filter((d) => d.value).map((d) => `<tr><td>${h(d.tipLabel)}</td><td class="n">${d.value}</td></tr>`).join('') || '<tr><td colspan="2" class="muted">No sales</td></tr>'}</tbody></table></div>
          </div>
        </div>
        <div class="card c5">
          <div class="card-head"><div><h3>Needs attention</h3><div class="sub">All months · ${alerts.length} item${alerts.length === 1 ? '' : 's'}</div></div></div>
          <div class="card-body"><div class="alerts">
            ${alerts.length ? alerts.slice(0, 7).map((a) => `
              <div class="alert ${a.level}">
                <span class="i ${a.level === 'info' ? 'i-info' : 'i-alert'}" aria-hidden="true"></span>
                <div><div class="t">${h(a.title)} <span class="pill ${a.level === 'critical' ? 'crit' : a.level === 'info' ? 'accent' : 'warn'}">${a.level === 'critical' ? 'Critical' : a.level === 'serious' ? 'Serious' : a.level === 'warning' ? 'Check' : 'Tip'}</span></div>
                <div class="d">${h(a.text)} ${a.href ? `<a href="${a.href}">Open</a>` : ''}${a.action ? `<button class="btn sm" style="margin-top:6px" data-action="${a.action}">Download backup</button>` : ''}</div></div>
                <div class="amt">${a.amount != null ? U.rs(a.amount) : ''}</div>
              </div>`).join('') : '<div class="callout good"><span class="i i-check"></span>Nothing needs attention.</div>'}
            ${alerts.length > 7 ? `<div class="muted" style="padding-top:8px;color:var(--ink-3)">+ ${alerts.length - 7} more</div>` : ''}
          </div></div>
        </div>

        <div class="card c7">
          <div class="card-head"><div><h3>Profit on each bike sold</h3><div class="sub">Sale value before GST, minus purchase cost, accessories, finance short-payments and RTO/insurance margin</div></div>
            <button class="view-toggle" data-action="toggle-table" data-target="tbl-profit">View as table</button></div>
          <div class="card-body">
            ${ranked.length ? `<div data-chart="profit" data-w="${w}">${chartFns.profit(w)}</div>` : '<div class="empty">No sales this month.</div>'}
            <div id="tbl-profit" hidden class="table-wrap"><table class="t"><thead><tr><th>Customer</th><th>Model</th><th class="n">Sale before GST</th><th class="n">Cost</th><th class="n">Profit</th></tr></thead><tbody>
              ${ranked.map((r) => `<tr class="click" data-href="#/sale/${r.s.id}"><td>${h(r.label)}</td><td>${h(r.sub)}</td><td class="n">${U.rs(r.c.taxableTotal)}</td><td class="n">${U.rs(r.c.cost.forProfit + r.c.accCost)}</td><td class="n ${r.value < 0 ? 'neg' : ''}">${U.rs(r.value)}</td></tr>`).join('')}</tbody></table></div>
          </div>
        </div>
        <div class="card c5">
          <div class="card-head"><div><h3>Stock age</h3><div class="sub">${stock.count} bikes · ${U.rs(stock.value)} at cost · today</div></div><a class="view-toggle" href="#/stock">All stock</a></div>
          <div class="card-body">
            ${CH.segments(stock.buckets, colors, U.compact)}
            <div class="table-wrap" style="margin-top:14px;max-height:260px;overflow:auto"><table class="t"><thead><tr><th>Model</th><th class="n">In stock</th><th class="n">Oldest</th></tr></thead><tbody>
              ${modelRows.map(([k, v]) => `<tr><td>${h(k)}</td><td class="n">${v.n}</td><td class="n">${v.oldest} d</td></tr>`).join('')}</tbody></table></div>
          </div>
        </div>

        <div class="card c12">
          <div class="card-head"><div><h3>${U.monthLong(ym)} at a glance</h3><div class="sub">GST shown is an estimate. Confirm input credit against your GSTR-2B.</div></div><a class="btn sm" href="#/gst"><span class="i i-gst"></span>GST returns</a></div>
          <div class="card-body table-wrap"><table class="t"><tbody>
            <tr><td>Sales before GST (taxable value)</td><td class="n">${U.rs(m.taxable)}</td><td class="muted">Vehicle + accessories billed on customer invoices</td></tr>
            <tr><td>Gross profit</td><td class="n strong">${U.rs(m.gross)}</td><td class="muted">After purchase cost, accessory cost, finance short-payments</td></tr>
            <tr><td>Expenses</td><td class="n">${U.rs(m.expTotal)}</td><td class="muted">Freight on supplier invoices + expenses entered</td></tr>
            <tr><td>Net profit</td><td class="n strong ${m.net < 0 ? 'neg' : ''}">${U.rs(m.net)}</td><td></td></tr>
            <tr><td>GST collected on sales</td><td class="n">${U.rs(m.outputTax)}</td><td class="muted">Output tax</td></tr>
            <tr><td>GST paid on purchases (input credit)</td><td class="n">${U.rs(m.itc)}</td><td class="muted">Only invoices marked claimable, dated this month</td></tr>
            <tr><td>Estimated GST to pay</td><td class="n strong">${U.rs(Math.max(0, m.gstPayable))}</td><td class="muted">${m.gstPayable < 0 ? `Credit carried forward ${U.rs(-m.gstPayable)}` : ''}</td></tr>
          </tbody></table></div>
        </div>
      </div>`;
    },
    mount() { fitCharts(); }
  };
})();
