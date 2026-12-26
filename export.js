/* Makes the Excel and PDF files for Reports. No outside library needed. */

/* ---------- Excel (.xlsx) ----------
   sheets: [{ name, widths: [..], rows: [[cell, ..]] }]
   A cell is text, a number, { money: n }, { day: ms }, { time: ms } or { bold: text }. */
function makeXlsx(sheets) {
  const x = v => String(v ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const serial = ms => (ms + 8 * 36e5) / 864e5 + 25569;      // Manila time
  const cell = (c, ref) => {
    if (c === null || c === undefined || c === '') return '';
    if (typeof c === 'number') return `<c r="${ref}"><v>${c}</v></c>`;
    if (c.money !== undefined) return `<c r="${ref}" s="2"><v>${c.money}</v></c>`;
    if (c.day !== undefined) return `<c r="${ref}" s="3"><v>${Math.floor(serial(c.day))}</v></c>`;
    if (c.time !== undefined) return `<c r="${ref}" s="4"><v>${serial(c.time)}</v></c>`;
    const bold = typeof c === 'object'; return `<c r="${ref}" t="inlineStr"${bold ? ' s="1"' : ''}><is><t xml:space="preserve">${x(bold ? c.bold : c)}</t></is></c>`;
  };
  const top = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pkg = 'http://schemas.openxmlformats.org/package/2006';
  const files = {
    '[Content_Types].xml': `${top}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${top}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${top}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${top}<Relationships xmlns="${pkg}/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${top}<styleSheet xmlns="${main}"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;₱&quot;#,##0"/><numFmt numFmtId="165" formatCode="mmm\\ d\\,\\ yyyy"/><numFmt numFmtId="166" formatCode="mmm\\ d\\,\\ yyyy\\ h:mm\\ AM/PM"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>${[164, 165, 166].map(n => `<xf numFmtId="${n}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = `${top}<worksheet xmlns="${main}"><cols>${s.widths.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${s.rows.map((r, n) => `<row r="${n + 1}">${r.map((c, k) => cell(c, col(k) + (n + 1))).join('')}</row>`).join('')}</sheetData></worksheet>`; });
  return new Blob([zip(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
/* A plain zip without compression, which Excel accepts. */
function zip(files) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const bytes = l => { const out = []; l.forEach(([v, n]) => { for (let i = 0; i < n; i++) out.push(v >>> (8 * i) & 255); }); return new Uint8Array(out); };
  const enc = new TextEncoder(), parts = [], index = []; let at = 0;
  Object.entries(files).forEach(([name, text]) => {
    const n = enc.encode(name), d = enc.encode(text), info = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    parts.push(bytes([[0x04034b50, 4], ...info]), n, d);
    index.push(bytes([[0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), n);
    at += 30 + n.length + d.length;
  });
  const size = index.reduce((s, b) => s + b.length, 0), count = Object.keys(files).length;
  const all = [...parts, ...index, bytes([[0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size, 4], [at, 4], [0, 2]])];
  const out = new Uint8Array(all.reduce((s, b) => s + b.length, 0)); let p = 0; all.forEach(b => { out.set(b, p); p += b.length; });
  return out;
}

/* ---------- PDF, A4, ready to print ----------
   doc: { title, sub, color: '#rrggbb', big: [[label, value], ..], tables: [{ title, head: [..], widths: [..], rows: [[..]] }] }
   Columns after the first are aligned to the right. widths are shares of the page. */
function makePdf(doc) {
  const R = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
  const B = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
  const W = 595, H = 842, M = 44, pages = []; let c, y;
  // Letters this font has, plus the peso sign, which is drawn by hand
  const clean = t => [...String(t ?? '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"')].map(ch => ch === '₱' || (ch >= ' ' && ch <= '~') || (ch >= '\u00a1' && ch <= '\u00ff') ? ch : ch.normalize('NFD').replace(/[^\x20-\x7e]/g, '') || '?').join('');
  const width = (t, s, b) => [...t].reduce((n, ch) => n + (ch === '₱' ? (b ? B : R)[48] : (b ? B : R)[(ch.charCodeAt(0) < 127 ? ch : ch.normalize('NFD')[0]).charCodeAt(0) - 32] || 556), 0) * s / 1000;
  const ink = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
  const text = (t, px, py, s, { bold = false, right = false, color = '#14203a' } = {}) => {
    t = clean(t); if (right) px -= width(t, s, bold);
    c.push(`${ink(color)} rg ${ink(color)} RG BT /F${bold ? 2 : 1} ${s} Tf ${px.toFixed(2)} ${(H - py).toFixed(2)} Td (${t.replace(/₱/g, 'P').replace(/[\\()]/g, '\\$&')}) Tj ET`);
    let at = px; for (const ch of t) { const w = width(ch, s, bold); if (ch === '₱') c.push(`${(s * .055).toFixed(2)} w ${[.56, .43].map(k => `${(at - s * .03).toFixed(2)} ${(H - py + s * k).toFixed(2)} m ${(at + w * 1.02).toFixed(2)} ${(H - py + s * k).toFixed(2)} l S`).join(' ')}`); at += w; }
  };
  const cut = (t, s, max) => { t = clean(t); if (width(t, s) <= max) return t; while (t && width(t + '...', s) > max) t = t.slice(0, -1); return t + '...'; };
  const line = (py, color = '#d5dbe6') => c.push(`${ink(color)} RG .7 w ${M} ${H - py} m ${W - M} ${H - py} l S`);
  const newPage = () => { c = []; pages.push(c); y = M + 10; };
  newPage();
  c.push(`${ink(doc.color)} rg 0 ${H - 96} ${W} 96 re f`);
  text(doc.title, M, 48, 22, { bold: true, color: '#ffffff' }); text(doc.sub, M, 72, 11, { color: '#ffffff' });
  y = 132; doc.big.forEach(([l, v], i) => { const px = M + i * (W - 2 * M) / doc.big.length; text(l, px, y, 9.5, { color: '#56617a' }); text(v, px, y + 24, 18, { bold: true }); }); y += 58;
  doc.tables.forEach(t => {
    const full = W - 2 * M, sum = t.widths.reduce((a, b) => a + b, 0), w = t.widths.map(v => v / sum * full);
    const row = (r, opt) => { let px = M; r.forEach((v, i) => { i ? text(v, px + w[i], y, 9.5, { right: true, ...opt }) : text(cut(v, 9.5, w[0] - 8), px, y, 9.5, opt); px += w[i]; }); };
    const top = () => { row(t.head, { color: '#56617a' }); line(y + 6, '#8b95a9'); y += 20; };
    if (y > H - 130) newPage();
    text(t.title, M, y, 13, { bold: true }); y += 20; top();
    t.rows.forEach(r => { if (y > H - 62) { newPage(); top(); } row(r, { bold: r.bold }); line(y + 6); y += 19; });
    y += 20;
  });
  pages.forEach((p, i) => { c = p; text(doc.foot, M, H - 28, 8.5, { color: '#56617a' }); text(`Page ${i + 1} of ${pages.length}`, W - M, H - 28, 8.5, { right: true, color: '#56617a' }); });
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`, ...['Helvetica', 'Helvetica-Bold'].map(f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)];
  pages.forEach((p, i) => { const s = p.join('\n'); objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); });
  let out = '%PDF-1.4\n'; const at = objects.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), start = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new Blob([Uint8Array.from(out, ch => ch.charCodeAt(0))], { type: 'application/pdf' });
}

/* Gives the file to the person. Returns false when this browser would not take it. */
async function saveFile(filename, blob) {
  if (window.claude && window.claude.use) {
    const d = await window.claude.use('downloads'); if (!d) return false;
    try { await d.save({ filename, data: blob }); return true; } catch (e) { return false; }
  }
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
