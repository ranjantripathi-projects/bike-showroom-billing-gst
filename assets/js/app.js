/* Router, navigation and global event wiring. */
(function () {
  const A = window.App = window.App || {};
  const V = window.V = window.V || {};

  const NAV = [
    { group: 'Overview' },
    { id: 'dashboard', label: 'Dashboard', icon: 'i-dash' },
    { group: 'Daily work' },
    { id: 'sales', label: 'Sales & invoices', icon: 'i-sale', match: ['sale', 'invoice'] },
    { id: 'stock', label: 'Bike stock', icon: 'i-stock' },
    { id: 'purchases', label: 'Purchases', icon: 'i-buy', match: ['purchase'] },
    { id: 'accessories', label: 'Accessories', icon: 'i-acc' },
    { id: 'expenses', label: 'Expenses', icon: 'i-exp' },
    { group: 'Compliance & setup' },
    { id: 'gst', label: 'GST returns', icon: 'i-gst' },
    { id: 'prices', label: 'Price list', icon: 'i-price' },
    { id: 'settings', label: 'Settings & backup', icon: 'i-set' }
  ];

  A.month = null;
  A.defaultMonth = () => {
    const ms = S.data.sales.map((s) => U.month(s.date)).sort();
    return ms.length ? ms[ms.length - 1] : U.month(U.today());
  };

  A.go = (hash) => { if (location.hash === hash) A.render(); else location.hash = hash; };

  const renderNav = (route) => {
    const crit = C.alerts().filter((a) => a.level === 'critical' || a.level === 'serious').length;
    document.getElementById('nav').innerHTML = NAV.map((n) => {
      if (n.group) return `<div class="nav-group">${n.group}</div>`;
      const on = route === n.id || (n.match || []).includes(route);
      const badge = n.id === 'dashboard' && crit ? `<span class="badge" aria-label="${crit} alerts">${crit}</span>` : '';
      return `<a href="#/${n.id}" class="${on ? 'active' : ''}" ${on ? 'aria-current="page"' : ''}><span class="i ${n.icon}" aria-hidden="true"></span>${n.label}${badge}</a>`;
    }).join('');
    document.getElementById('brandName').textContent = S.data.settings.bizName || 'Showroom Desk';
  };

  // Forms keep an unsaved draft while you stay on them. Leaving the page (or restoring,
  // erasing or loading sample data) throws the draft away so it can't resurface later.
  let current = null;
  A.resetDrafts = () => { Object.values(V).forEach((v) => { if (v && typeof v.leave === 'function') v.leave(); }); };

  const loadBanner = () => {
    if (!S.loadError) return '';
    return `<div class="callout crit" role="alert" style="margin-bottom:16px"><span class="i i-alert"></span><span><b>Your saved data could not be opened.</b> ${U.h(S.loadError)}
      ${S.readOnlyUntilRestore ? ' Saving is paused so nothing gets overwritten.' : ''}
      <span class="head-actions" style="margin-top:8px">${S.unreadableRaw ? '<button class="btn sm" data-action="dl-unreadable">Download the unreadable copy</button>' : ''}<a class="btn sm primary" href="#/settings">Restore a backup</a></span></span></div>`;
  };

  A.render = () => {
    const parts = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/');
    const route = parts[0], param = parts[1];
    if (!A.month) A.month = A.defaultMonth();
    const view = V[route] || V.dashboard;
    const key = route + '/' + (param || '');
    if (current && current.key !== key && current.view.leave) current.view.leave();
    current = { key, view };
    renderNav(route);
    const main = document.getElementById('main');
    U.hideTip();
    main.innerHTML = loadBanner() + view.html(param);
    if (view.mount) view.mount(param);
    document.title = `${(view.title && view.title(param)) || 'Showroom Desk'} · ${S.data.settings.bizName || 'Showroom Desk'}`;
  };

  // Month picker shared by Dashboard, Sales and GST.
  A.monthPicker = () => `<div class="month-pick" role="group" aria-label="Month">
      <button data-action="month" data-k="-1" aria-label="Previous month"><span class="i i-left"></span></button>
      <span class="label">${U.monthLong(A.month)}</span>
      <button data-action="month" data-k="1" aria-label="Next month"><span class="i i-right"></span></button>
    </div>`;

  const applyTheme = () => {
    const t = S.data.settings.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = t;
  };

  // ---- global events ----
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) {
      const row = e.target.closest('tr[data-href]');
      if (row && !e.target.closest('a,button,input,select')) A.go(row.dataset.href);
      return;
    }
    const act = el.dataset.action;
    if (act === 'month') { A.month = U.addMonth(A.month, +el.dataset.k); A.render(); }
    else if (act === 'toggle-theme') {
      const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      if (S.readOnlyUntilRestore) document.documentElement.dataset.theme = t; // don't nag; just switch for now
      else { S.commit((D) => { D.settings.theme = t; }); applyTheme(); }
      A.render();
    }
    else if (act === 'backup') { if (S.backup()) U.toast('Backup downloaded'); A.render(); }
    else if (act === 'dl-unreadable') S.downloadUnreadable();
    else if (act === 'toggle-table') {
      const box = document.getElementById(el.dataset.target);
      if (box) { const show = box.hidden; box.hidden = !show; el.textContent = show ? 'Hide table' : 'View as table'; }
    }
    else if (V.handlers && V.handlers[act]) V.handlers[act](el, e);
  });
  document.addEventListener('keydown', (e) => {
    const row = e.target.closest && e.target.closest('tr[data-href]');
    if (row && e.key === 'Enter' && e.target === row) A.go(row.dataset.href);
    else if (e.key === 'Enter' && e.target.matches && e.target.matches('tr[data-action]')) e.target.click();
  });

  // Tooltips for chart marks.
  const tipTarget = (e) => e.target.closest && e.target.closest('[data-tip-v]');
  const onTip = (e) => {
    const t = tipTarget(e);
    if (!t) { if (e.type !== 'pointermove') U.hideTip(); return; }
    U.showTip(e, t.dataset.tipV, t.dataset.tipL, t.dataset.tipC || getComputedStyle(document.documentElement).getPropertyValue('--series-1'));
  };
  document.addEventListener('pointermove', (e) => { if (tipTarget(e)) onTip(e); else U.hideTip(); });
  document.addEventListener('focusin', onTip);
  document.addEventListener('focusout', U.hideTip);

  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if ((location.hash || '#/dashboard').startsWith('#/dashboard') || location.hash === '') A.render(); }, 150); });
  window.addEventListener('hashchange', () => { A.render(); document.getElementById('main').focus({ preventScroll: true }); window.scrollTo(0, 0); });

  S.load();
  applyTheme();
  A.render();
})();
