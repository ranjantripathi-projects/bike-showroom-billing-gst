/* Tiny SVG charts. Single-series marks use slot 1; hover/focus tooltips via data-tip-* attributes. */
(function () {
  const h = U.h;
  const CH = {};

  const niceMax = (v) => {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / p;
    const n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return n * p;
  };
  const tickFmt = (v, money) => {
    if (!money) return U.n0(v);
    return Math.abs(v) >= 10000 ? U.compact(v).replace('₹', '') : U.n0(v);
  };
  // Rounded data-end, square at baseline (vertical bar growing up).
  const colPath = (x, y, w, hgt, r) => {
    r = Math.min(r, w / 2, hgt);
    return `M${x},${y + hgt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt}Z`;
  };
  // Horizontal bar: square at the zero line, rounded at its end (dir = 1 right, -1 left).
  const barPath = (x0, y, len, hgt, dir, r) => {
    r = Math.min(r, hgt / 2, len);
    if (dir > 0) return `M${x0},${y}H${x0 + len - r}Q${x0 + len},${y} ${x0 + len},${y + r}V${y + hgt - r}Q${x0 + len},${y + hgt} ${x0 + len - r},${y + hgt}H${x0}Z`;
    return `M${x0},${y}H${x0 - len + r}Q${x0 - len},${y} ${x0 - len},${y + r}V${y + hgt - r}Q${x0 - len},${y + hgt} ${x0 - len + r},${y + hgt}H${x0}Z`;
  };

  /* Column chart — one series, e.g. bikes sold per day. data: [{label, value, tipLabel}] */
  CH.columns = (data, { width = 640, height = 210, money = false, valueFmt = (v) => U.n0(v), ariaLabel = '' } = {}) => {
    const padL = 36, padR = 8, padT = 16, padB = 26;
    const pw = width - padL - padR, ph = height - padT - padB;
    const max = niceMax(Math.max(1, ...data.map((d) => d.value)));
    const ticks = [0, max / 2, max];
    const band = pw / Math.max(1, data.length);
    const bw = Math.max(3, Math.min(24, band - 4));
    let s = `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${h(ariaLabel)}">`;
    ticks.forEach((t) => {
      const y = padT + ph - (t / max) * ph;
      s += `<line class="grid-line" x1="${padL}" x2="${width - padR}" y1="${y}" y2="${y}"/>`;
      s += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end">${h(tickFmt(t, money))}</text>`;
    });
    s += `<line class="axis-line" x1="${padL}" x2="${width - padR}" y1="${padT + ph}" y2="${padT + ph}"/>`;
    const every = Math.ceil(data.length / 10);
    let peak = -1; data.forEach((d, i) => { if (peak < 0 || d.value > data[peak].value) peak = i; });
    data.forEach((d, i) => {
      const x = padL + i * band + (band - bw) / 2;
      const bh = (d.value / max) * ph;
      const y = padT + ph - bh;
      s += `<g class="mark" tabindex="${d.value ? 0 : -1}" data-tip-v="${h(valueFmt(d.value))}" data-tip-l="${h(d.tipLabel || d.label)}">`;
      s += `<rect class="hit" x="${padL + i * band}" y="${padT}" width="${band}" height="${ph}"/>`;
      if (bh > 0) s += `<path class="bar" d="${colPath(x, y, bw, bh, 4)}"/>`;
      s += `</g>`;
      if (i % every === 0 || i === data.length - 1) s += `<text x="${x + bw / 2}" y="${height - 8}" text-anchor="middle">${h(d.label)}</text>`;
    });
    if (peak >= 0 && data[peak].value > 0) {
      const d = data[peak], x = padL + peak * band + band / 2, y = padT + ph - (d.value / max) * ph;
      s += `<text class="val" x="${x}" y="${y - 5}" text-anchor="middle">${h(valueFmt(d.value))}</text>`;
    }
    return s + '</svg>';
  };

  /* Horizontal ranked bars, can be negative (loss shown in critical red, with sign). data: [{label, value, sub}] */
  CH.hbars = (data, { width = 640, ariaLabel = '', valueFmt = U.rs } = {}) => {
    const row = 30, bh = 16, padT = 6, labelW = Math.min(230, width * 0.38), valW = 70;
    const height = padT * 2 + data.length * row;
    const minV = Math.min(0, ...data.map((d) => d.value)), maxV = Math.max(0, ...data.map((d) => d.value));
    const span = (maxV - minV) || 1;
    const plotW = width - labelW - valW - 8;
    const x0 = labelW + (-minV / span) * plotW;
    let s = `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${h(ariaLabel)}">`;
    s += `<line class="zero" x1="${x0}" x2="${x0}" y1="${padT}" y2="${height - padT}"/>`;
    data.forEach((d, i) => {
      const y = padT + i * row + (row - bh) / 2;
      const len = Math.abs(d.value) / span * plotW;
      const neg = d.value < 0;
      s += `<g class="mark" tabindex="0" data-tip-v="${h(valueFmt(d.value))}" data-tip-l="${h(d.label + (d.sub ? ' · ' + d.sub : ''))}">`;
      s += `<rect class="hit" x="0" y="${padT + i * row}" width="${width}" height="${row}"/>`;
      s += `<text x="${labelW - 10}" y="${y + bh - 3}" text-anchor="end">${h(d.label.length > 30 ? d.label.slice(0, 29) + '…' : d.label)}</text>`;
      if (len > 0.5) s += `<path class="bar${neg ? ' neg' : ''}" d="${barPath(x0, y, len, bh, neg ? -1 : 1, 4)}"/>`;
      const tx = neg ? Math.max(x0 + 6, x0 + 6) : x0 + len + 6;
      s += `<text class="val" x="${neg ? x0 + 6 : tx}" y="${y + bh - 3}">${h(valueFmt(d.value))}</text>`;
      s += `</g>`;
    });
    return s + '</svg>';
  };

  /* Tall segmented bar (one whole split into ordered parts) + legend. parts: [{key, n, value}] */
  CH.segments = (parts, colors, fmt) => {
    const total = parts.reduce((t, p) => t + p.n, 0);
    if (!total) return '<div class="muted">No bikes in stock.</div>';
    let bar = '<div class="segbar" role="img" aria-label="Stock by age">';
    parts.forEach((p, i) => {
      if (!p.n) return;
      const pct = p.n / total * 100;
      const lab = pct >= 9 ? `${p.n}` : '';
      // The two lightest ramp steps need dark text to reach 4.5:1 contrast; the darker two keep white.
      bar += `<div tabindex="0" style="flex:${p.n} 1 0;background:${colors[i]};${i <= 1 ? 'color:#0b0b0b' : ''}" data-tip-v="${h(p.n + ' bikes · ' + fmt(p.value))}" data-tip-l="${h(p.key)}" data-tip-c="${colors[i]}">${lab}</div>`;
    });
    bar += '</div><div class="legend">';
    parts.forEach((p, i) => { bar += `<span><i style="background:${colors[i]}"></i>${h(p.key)}</span>`; });
    return bar + '</div>';
  };

  window.CH = CH;
})();
