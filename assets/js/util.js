/* Small helpers shared by every screen. */
(function () {
  const U = {};

  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // HTML-escape anything that came from the user.
  U.h = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  U.num = (v) => {
    if (v === '' || v == null) return 0;
    const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[₹,\s]/g, ''));
    return isFinite(n) ? n : 0;
  };
  // Round half away from zero, the same way for positive and negative amounts.
  U.r2 = (n) => { n = U.num(n); return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100 || 0; };

  const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.rs = (n) => '₹' + inr0.format(Math.round(U.num(n)));
  U.rs2 = (n) => '₹' + inr2.format(U.num(n));
  U.n0 = (n) => inr0.format(Math.round(U.num(n)));
  U.n2 = (n) => inr2.format(U.num(n));
  U.signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + U.rs(Math.abs(n));
  U.compact = (n) => {
    const a = Math.abs(n), s = n < 0 ? '−' : '';
    if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
    if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L';
    if (a >= 1e3) return s + '₹' + (a / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
    return s + '₹' + Math.round(a);
  };

  // Dates are stored as ISO yyyy-mm-dd strings.
  U.today = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  U.MON = MON;
  U.isDate = (iso) => {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  };
  U.fdate = (iso) => {
    if (!U.isDate(iso)) return '—';
    const [y, m, d] = iso.split('-');
    return `${d} ${MON[+m - 1]} ${y}`;
  };
  U.gstDate = (iso) => { // dd-Mmm-yyyy, the GSTR-1 template format
    if (!U.isDate(iso)) return '';
    const [y, m, d] = iso.split('-');
    return `${d}-${MON[+m - 1]}-${y}`;
  };
  U.month = (iso) => (iso || '').slice(0, 7);
  U.monthLabel = (ym) => { const [y, m] = ym.split('-'); return `${MON[+m - 1]} ${y}`; };
  U.monthLong = (ym) => {
    const L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const [y, m] = ym.split('-'); return `${L[+m - 1]} ${y}`;
  };
  U.addMonth = (ym, k) => {
    let [y, m] = ym.split('-').map(Number);
    m += k; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; }
    return `${y}-${String(m).padStart(2, '0')}`;
  };
  U.days = (fromIso, toIso) => {
    if (!U.isDate(fromIso)) return 0;
    if (toIso && !U.isDate(toIso)) toIso = null;
    const a = new Date(fromIso + 'T00:00:00'), b = new Date((toIso || U.today()) + 'T00:00:00');
    return Math.max(0, Math.round((b - a) / 86400000));
  };
  U.fy = (iso) => { // "26-27"
    if (!U.isDate(iso)) iso = U.today();
    const [y, m] = iso.split('-').map(Number);
    const s = m >= 4 ? y : y - 1;
    return `${String(s).slice(2)}-${String(s + 1).slice(2)}`;
  };
  U.monthEnd = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };

  // Indian-system amount in words.
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
  const three = (n) => (n >= 100 ? ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : '');
  U.words = (amount) => {
    let n = Math.floor(Math.abs(amount));
    const paise = Math.round((Math.abs(amount) - n) * 100);
    if (n === 0 && !paise) return 'Zero Only';
    const parts = [];
    const cr = Math.floor(n / 1e7); n %= 1e7;
    const lk = Math.floor(n / 1e5); n %= 1e5;
    const th = Math.floor(n / 1e3); n %= 1e3;
    if (cr) parts.push(two(cr) + ' Crore');
    if (lk) parts.push(two(lk) + ' Lakh');
    if (th) parts.push(two(th) + ' Thousand');
    if (n) parts.push(three(n));
    let s = 'Rupees ' + parts.join(' ');
    if (paise) s += ' and ' + two(paise) + ' Paise';
    return s + ' Only';
  };

  // ---- UI bits ----
  U.toast = (msg) => {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<span class="i i-check" aria-hidden="true"></span>';
    el.appendChild(document.createTextNode(msg));
    document.getElementById('toasts').appendChild(el);
    setTimeout(() => el.remove(), 2600);
  };

  U.modal = ({ title, body, actions }) => {
    const d = document.getElementById('modal');
    d.innerHTML = `<form method="dialog" class="modal-form">
      <div class="modal-head"><h2>${U.h(title)}</h2>
      <button class="btn icon" value="cancel" formnovalidate aria-label="Close"><span class="i i-x"></span></button></div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot">${actions || '<button class="btn" value="cancel">Close</button>'}</div></form>`;
    d.showModal();
    return d;
  };
  U.confirm = (title, text, okLabel = 'Delete') => new Promise((res) => {
    const d = U.modal({
      title, body: `<p style="margin:0;color:var(--ink-2)">${U.h(text)}</p>`,
      actions: `<button class="btn" value="cancel">Cancel</button><button class="btn primary" value="ok">${U.h(okLabel)}</button>`
    });
    d.addEventListener('close', () => res(d.returnValue === 'ok'), { once: true });
  });

  // Tooltip shared by all charts. Content built with textContent (labels are user data).
  const tip = () => document.getElementById('tooltip');
  U.showTip = (evt, value, label, color) => {
    const t = tip();
    t.replaceChildren();
    const v = document.createElement('div'); v.className = 'tv'; v.textContent = value;
    const l = document.createElement('div'); l.className = 'tl';
    if (color) { const i = document.createElement('i'); i.style.background = color; l.appendChild(i); }
    l.appendChild(document.createTextNode(label));
    t.append(v, l);
    t.hidden = false;
    let x, y;
    if (evt.clientX != null && evt.type !== 'focus' && evt.type !== 'focusin') { x = evt.clientX; y = evt.clientY; }
    else { const r = evt.target.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top; }
    const w = t.offsetWidth, hgt = t.offsetHeight;
    t.style.left = Math.min(window.innerWidth - w - 8, x + 12) + 'px';
    t.style.top = Math.max(8, y - hgt - 10) + 'px';
  };
  U.hideTip = () => { tip().hidden = true; };

  U.download = (filename, blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  // Parse rows pasted from Excel (tab separated).
  U.parsePaste = (text) => text.split(/\r?\n/).map((r) => r.split('\t').map((c) => c.trim())).filter((r) => r.some((c) => c));

  window.U = U;
})();
