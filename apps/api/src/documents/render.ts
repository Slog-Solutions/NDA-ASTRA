import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";

const require = createRequire(import.meta.url);
const fontDir = (pkg: string) => path.join(path.dirname(require.resolve(`${pkg}/package.json`)), "files");
// Fonts are bundled from node_modules — nothing is fetched at runtime.
const FONT_REG = path.join(fontDir("@fontsource/inter"), "inter-latin-400-normal.woff");
const FONT_BOLD = path.join(fontDir("@fontsource/inter"), "inter-latin-700-normal.woff");
const FONT_DEVA = path.join(fontDir("@fontsource/noto-sans-devanagari"), "noto-sans-devanagari-devanagari-400-normal.woff");
const FONT_DEVA_BOLD = path.join(fontDir("@fontsource/noto-sans-devanagari"), "noto-sans-devanagari-devanagari-700-normal.woff");

function findCrestPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), "apps/web/public/assets/nda-crest.png"),
    path.resolve(process.cwd(), "../web/public/assets/nda-crest.png"),
    path.resolve(process.cwd(), "../../apps/web/public/assets/nda-crest.png"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const isDevaChar = (cp: number) =>
  (cp >= 0x0900 && cp <= 0x097f) || cp === 0x200c || cp === 0x200d || (cp >= 0xa8e0 && cp <= 0xa8ff) || (cp >= 0x1cd0 && cp <= 0x1cf9);

export function fontRuns(text: string): { text: string; deva: boolean }[] {
  const runs: { text: string; deva: boolean }[] = [];
  let deva = false;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const d: boolean = isDevaChar(cp) ? true : /\s/.test(ch) ? deva : false;
    if (runs.length && runs[runs.length - 1]!.deva === d) runs[runs.length - 1]!.text += ch;
    else runs.push({ text: ch, deva: d });
    deva = d;
  }
  return runs;
}

const ARROWS: Record<string, string> = { "→": "->", "←": "<-", "↔": "<->", "⇒": "=>", "•": "-", "✓": "Y", "✗": "X" };
let latinFont: { hasGlyphForCodePoint(cp: number): boolean } | null = null;
function interCoverage() {
  if (!latinFont) {
    const probe = new PDFDocument();
    probe.registerFont("reg", FONT_REG);
    latinFont = (probe.font("reg") as unknown as { _font: { font: { hasGlyphForCodePoint(cp: number): boolean } } })._font.font;
  }
  return latinFont;
}

export function latinSafe(text: string): string {
  const cov = interCoverage();
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (isDevaChar(cp) || cp < 0x20 || cov.hasGlyphForCodePoint(cp)) {
      out += ch;
      continue;
    }
    out += ARROWS[ch] ?? "?";
  }
  return out;
}

export interface Column {
  key: string;
  label: string;
  width?: number;
  align?: "left" | "center" | "right";
}

export interface KeyVal {
  label: string;
  value: string;
}

export interface DocSection {
  heading: string;
  meta?: KeyVal[];
  columns: Column[];
  rows: Record<string, unknown>[];
  summary?: KeyVal[];
}

export interface TableDoc {
  title: string;
  subtitle?: string;
  institution?: string;
  department?: string;
  docRef?: string;
  layout?: "portrait" | "landscape";
  /** printed on every page; used for "not an official document" notices */
  notice?: string;
  meta?: Record<string, string>;
  identity?: KeyVal[];
  summary?: KeyVal[];
  sections?: DocSection[];
  signatures?: string[];
  columns: Column[];
  rows: Record<string, unknown>[];
}

export type Format = "json" | "csv" | "xlsx" | "html" | "pdf" | "docx";
export const FORMATS: Format[] = ["json", "csv", "xlsx", "html", "pdf", "docx"];
export const MIME: Record<Format, string> = {
  json: "application/json",
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  html: "text/html; charset=utf-8",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const cell = (v: unknown) => (v === null || v === undefined ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeText = (s: string) => (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s);

export function toCsv(d: TableDoc): Buffer {
  const q = (s: string) => `"${safeText(s).replace(/"/g, '""')}"`;
  const lines = [d.columns.map((c) => q(c.label)).join(",")];
  for (const r of d.rows) lines.push(d.columns.map((c) => q(cell(r[c.key]))).join(","));
  return Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8");
}

export async function toXlsx(d: TableDoc): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "NDA-ASTRA";
  const ws = wb.addWorksheet(d.title.slice(0, 30).replace(/[\\/*?:[\]]/g, " "));
  ws.addRow([d.institution ?? "NATIONAL DEFENCE ACADEMY, KHADAKWASLA, PUNE"]).font = { bold: true, size: 12, color: { argb: "FF50131E" } };
  ws.addRow([d.title]).font = { bold: true, size: 14 };
  if (d.subtitle) ws.addRow([safeText(d.subtitle)]).font = { size: 11 };
  if (d.docRef) ws.addRow([`Document Ref: ${safeText(d.docRef)}`]).font = { size: 10 };
  if (d.identity?.length) {
    for (const kv of d.identity) ws.addRow([`${kv.label}: ${safeText(kv.value)}`]).font = { size: 10 };
  }
  if (d.meta) for (const [k, v] of Object.entries(d.meta)) ws.addRow([`${k}: ${safeText(String(v ?? ""))}`]).font = { size: 10 };
  if (d.notice) ws.addRow([d.notice]).font = { italic: true, bold: true, color: { argb: "FFB00020" } };
  ws.addRow([]);

  const addSectionTable = (cols: Column[], rows: Record<string, unknown>[], heading?: string) => {
    if (heading) {
      const hr = ws.addRow([heading]);
      hr.font = { bold: true, size: 11, color: { argb: "FF50131E" } };
    }
    const head = ws.addRow(cols.map((c) => c.label));
    const headerRow = head.number;
    head.font = { bold: true, color: { argb: "FF231A17" } };
    head.eachCell((c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7D4A2" } };
      c.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
    });
    for (const r of rows) {
      const row = ws.addRow(cols.map((c) => { const v = r[c.key]; return typeof v === "number" ? v : safeText(cell(v)); }));
      row.eachCell((c) => {
        c.alignment = { wrapText: true, vertical: "top", horizontal: typeof c.value === "number" ? "right" : "left" };
      });
    }
    cols.forEach((c, i) => {
      const curW = ws.getColumn(i + 1).width ?? 0;
      ws.getColumn(i + 1).width = Math.max(curW, c.width ?? Math.min(40, Math.max(c.label.length + 3, 12)));
    });
    return headerRow;
  };

  if (d.sections?.length) {
    for (const sec of d.sections) {
      addSectionTable(sec.columns, sec.rows, sec.heading);
      if (sec.summary?.length) {
        ws.addRow(sec.summary.map((s) => `${s.label}: ${s.value}`)).font = { bold: true, size: 10 };
      }
      ws.addRow([]);
    }
  } else {
    const hRow = addSectionTable(d.columns, d.rows);
    ws.views = [{ state: "frozen", ySplit: hRow }];
  }

  if (d.summary?.length) {
    ws.addRow([]);
    const sr = ws.addRow(["SUMMARY"]);
    sr.font = { bold: true, size: 11, color: { argb: "FF50131E" } };
    for (const kv of d.summary) ws.addRow([kv.label, safeText(kv.value)]).font = { bold: true, size: 10 };
  }

  ws.pageSetup = { orientation: d.layout ?? "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

let devaFace: string | null = null;
const devaFontFace = () =>
  (devaFace ??= `@font-face{font-family:"NDA Devanagari";src:url(data:font/woff;base64,${fs.readFileSync(FONT_DEVA).toString("base64")}) format("woff");unicode-range:U+0900-097F,U+200C-200D}`);

let crestB64: string | null | undefined;
function getCrestDataUri(): string | null {
  if (crestB64 !== undefined) return crestB64;
  const p = findCrestPath();
  crestB64 = p ? `data:image/png;base64,${fs.readFileSync(p).toString("base64")}` : null;
  return crestB64;
}

export function toHtml(d: TableDoc): Buffer {
  const crest = getCrestDataUri();
  const inst = d.institution ?? "NATIONAL DEFENCE ACADEMY, KHADAKWASLA, PUNE";
  const dept = d.department ?? "Examination & Result Management System · Academic Branch";
  const kvHtml = (items?: KeyVal[]) =>
    items?.length
      ? `<div class="kv-grid">${items.map((kv) => `<div class="kv"><span class="k">${esc(kv.label)}:</span> <span class="v">${esc(kv.value || "—")}</span></div>`).join("")}</div>`
      : "";
  const meta = d.meta
    ? `<div class="meta">${Object.entries(d.meta).map(([k, v]) => `<div><b>${esc(k)}:</b> ${esc(v)}</div>`).join("")}</div>`
    : "";
  const tableHtml = (cols: Column[], rows: Record<string, unknown>[]) =>
    `<table><thead><tr>${cols.map((c) => `<th style="text-align:${c.align ?? "left"}">${esc(c.label)}</th>`).join("")}</tr></thead>
     <tbody>${rows.map((r) => `<tr>${cols.map((c) => { const v = cell(r[c.key]); return `<td style="text-align:${c.align ?? "left"}">${v ? esc(v) : "—"}</td>`; }).join("")}</tr>`).join("")}</tbody></table>`;

  const bodyContent = d.sections?.length
    ? d.sections
      .map(
        (sec) => `
          <section class="sec">
            <h3>${esc(sec.heading)}</h3>
            ${kvHtml(sec.meta)}
            ${tableHtml(sec.columns, sec.rows)}
            ${kvHtml(sec.summary)}
          </section>`
      )
      .join("")
    : tableHtml(d.columns, d.rows);

  const sigHtml = d.signatures?.length
    ? `<div class="sigs">${d.signatures.map((s) => `<div class="sig"><div class="line"></div><div>${esc(s)}</div></div>`).join("")}</div>`
    : "";

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(d.title)}</title>
<style>
${devaFontFace()}
@page{size:A4 ${d.layout ?? "landscape"};margin:12mm}
body{font:12px/1.45 "NDA Devanagari",system-ui,"Noto Sans Devanagari",sans-serif;color:#1F1714;margin:20px;background:#fff}
.hdr{display:flex;align-items:center;gap:14px;border-bottom:2.5px solid #50131E;padding-bottom:10px;margin-bottom:10px}
.hdr img{height:52px;width:auto}
.hdr .inst{font-size:11px;font-weight:700;letter-spacing:.08em;color:#50131E;text-transform:uppercase}
.hdr .dept{font-size:11px;color:#5C4533}
.hdr h1{font-size:17px;margin:2px 0;color:#231A17}
.hdr .sub{font-size:11.5px;color:#5C4533}
.hdr .ref{margin-left:auto;text-align:right;font-size:10.5px;color:#5C4533}
.notice{border:1px solid #B00020;background:#FFF5F5;color:#B00020;padding:6px 10px;margin:8px 0;font-weight:700;font-size:11px}
.kv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:6px 16px;background:#FAF6EE;border:1px solid #DFCBB5;padding:8px 12px;margin:8px 0;border-radius:4px}
.kv .k{font-weight:700;color:#5C4533;font-size:11px}.kv .v{color:#1F1714;font-size:11.5px}
.meta{display:flex;gap:16px;flex-wrap:wrap;margin:6px 0 10px;color:#4A3B32;font-size:11px}
.sec{margin:14px 0}.sec h3{font-size:13px;color:#50131E;border-bottom:1px solid #DFCBB5;padding-bottom:3px;margin:0 0 6px}
table{border-collapse:collapse;width:100%;margin-top:4px}
th,td{border:1px solid #CBBBA6;padding:5px 7px;font-size:11px}
th{background:#E7D4A2;color:#231A17;font-weight:700}
tr:nth-child(even) td{background:#FCF9F5}
thead{display:table-header-group}
.sigs{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:24px;margin-top:28px;padding-top:10px}
.sig{text-align:center;font-size:10.5px;color:#5C4533}.sig .line{border-top:1px solid #5C4533;margin-bottom:4px;height:22px}
.ftr{margin-top:14px;font-size:10px;color:#6B5B51;border-top:1px solid #E8DDCE;padding-top:6px;display:flex;justify-content:space-between}
</style></head><body>
<div class="hdr">
  ${crest ? `<img src="${crest}" alt="NDA Crest" />` : ""}
  <div>
    <div class="inst">${esc(inst)}</div>
    <div class="dept">${esc(dept)}</div>
    <h1>${esc(d.title)}</h1>
    ${d.subtitle ? `<div class="sub">${esc(d.subtitle)}</div>` : ""}
  </div>
  ${d.docRef ? `<div class="ref"><b>Ref:</b> ${esc(d.docRef)}<br/><b>Generated:</b> ${esc(new Date().toISOString().slice(0, 16).replace("T", " "))}</div>` : ""}
</div>
${d.notice ? `<div class="notice">${esc(d.notice)}</div>` : ""}
${kvHtml(d.identity)}
${meta}
${bodyContent}
${d.summary?.length ? `<div class="sec"><h3>Summary</h3>${kvHtml(d.summary)}</div>` : ""}
${sigHtml}
<div class="ftr"><span>NDA ASTRA · Offline Institutional Document Engine</span><span>Total rows: ${d.sections ? d.sections.reduce((n, s) => n + s.rows.length, 0) : d.rows.length}</span></div>
</body></html>`;
  return Buffer.from(html, "utf8");
}

export function toPdf(d: TableDoc): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const layout = d.layout ?? "landscape";
    const doc = new PDFDocument({
      size: "A4",
      layout,
      margin: 28,
      bufferPages: true,
      info: { Title: d.title, Producer: "NDA-ASTRA" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.registerFont("reg", FONT_REG);
    doc.registerFont("bold", FONT_BOLD);
    doc.registerFont("deva", FONT_DEVA);
    doc.registerFont("devabold", FONT_DEVA_BOLD);

    const mixed = (text: string, x: number, y: number, o: { size: number; bold?: boolean; width?: number }) => {
      const fontFor = (deva: boolean) => (deva ? (o.bold ? "devabold" : "deva") : o.bold ? "bold" : "reg");
      const measure = (t: string) =>
        fontRuns(t).reduce((w, r) => w + doc.font(fontFor(r.deva)).fontSize(o.size).widthOfString(r.text), 0);
      let t = latinSafe(text);
      if (o.width && measure(t) > o.width) {
        const chars = [...t];
        while (chars.length && measure(chars.join("") + "…") > o.width) chars.pop();
        while (
          chars.length &&
          isDevaChar(chars[chars.length - 1]!.codePointAt(0)!) &&
          /[\u093e-\u094f\u0900-\u0903\u094d\u200d]/.test(chars[chars.length - 1]!)
        ) {
          chars.pop();
        }
        t = chars.join("") + "…";
      }
      let cx = x;
      for (const r of fontRuns(t)) {
        doc.font(fontFor(r.deva)).fontSize(o.size).text(r.text, cx, y, { lineBreak: false });
        cx += doc.widthOfString(r.text);
      }
      return cx;
    };

    const margin = 28;
    const usable = doc.page.width - margin * 2;
    const crestPath = findCrestPath();

    const drawHeader = (continued = false) => {
      let y = margin;
      let textX = margin;
      if (!continued && crestPath) {
        try {
          doc.image(crestPath, margin, y, { height: 34 });
          textX = margin + 42;
        } catch {
          textX = margin;
        }
      }
      doc.fillColor("#50131E");
      mixed(d.institution ?? "NATIONAL DEFENCE ACADEMY, KHADAKWASLA, PUNE", textX, y, {
        size: continued ? 9 : 10,
        bold: true,
        width: usable - (textX - margin),
      });
      y += continued ? 12 : 13;
      doc.fillColor("#231A17");
      mixed(d.title + (continued ? " (cont.)" : ""), textX, y, {
        size: continued ? 11 : 14,
        bold: true,
        width: usable - (textX - margin),
      });
      y += continued ? 14 : 18;
      if (!continued && d.subtitle) {
        doc.fillColor("#5C4533");
        mixed(d.subtitle, textX, y, { size: 9, width: usable - (textX - margin) });
        y += 12;
      }
      if (d.notice) {
        doc.fillColor("#B00020");
        mixed(d.notice, margin, y, { size: 8, bold: true, width: usable });
        y += 11;
      }
      doc.moveTo(margin, y).lineTo(margin + usable, y).strokeColor("#50131E").lineWidth(1.1).stroke();
      y += 6;
      if (!continued && d.identity?.length) {
        const cols = 2;
        const colW = usable / cols;
        for (let i = 0; i < d.identity.length; i += cols) {
          if (y + 13 > doc.page.height - 40) { doc.addPage(); y = drawHeader(true); }
          doc.rect(margin, y, usable, 13).fill("#FAF6EE");
          for (let c = 0; c < cols; c++) {
            const kv = d.identity[i + c];
            if (!kv) continue;
            doc.fillColor("#5C4533");
            const endX = mixed(`${kv.label}: `, margin + c * colW + 4, y + 3, { size: 8, bold: true, width: colW / 2 });
            doc.fillColor("#1F1714");
            mixed(kv.value || "—", endX, y + 3, { size: 8, width: margin + (c + 1) * colW - endX - 4 });
          }
          y += 13;
        }
        y += 4;
      }
      if (!continued && d.meta && Object.keys(d.meta).length) {
        doc.fillColor("#4A3B32");
        mixed(
          Object.entries(d.meta)
            .map(([k, v]) => `${k}: ${v}`)
            .join("  |  "),
          margin,
          y,
          { size: 8, width: usable }
        );
        y += 13;
      }
      doc.x = margin;
      doc.y = y;
      return y;
    };

    const drawTable = (cols: Column[], rows: Record<string, unknown>[], heading?: string) => {
      const totalW = cols.reduce((s, c) => s + (c.width ?? 14), 0);
      const widths = cols.map((c) => ((c.width ?? 14) / totalW) * usable);

      const drawHeadRow = () => {
        if (doc.y + 18 > doc.page.height - 40) {
          doc.addPage();
          drawHeader(true);
        }
        const y = doc.y;
        doc.rect(margin, y, usable, 16).fill("#E7D4A2");
        let x = margin;
        cols.forEach((c, i) => {
          doc.fillColor("#231A17");
          mixed(c.label, x + 3, y + 4, { size: 8, bold: true, width: widths[i]! - 6 });
          x += widths[i]!;
        });
        doc.moveTo(margin, y + 16).lineTo(margin + usable, y + 16).strokeColor("#8C7A6B").lineWidth(0.5).stroke();
        doc.y = y + 16;
      };

      if (heading) {
        if (doc.y + 34 > doc.page.height - 40) { doc.addPage(); drawHeader(true); }
        doc.fillColor("#50131E");
        mixed(heading, margin, doc.y + 2, { size: 10, bold: true, width: usable });
        doc.y += 16;
      }
      drawHeadRow();

      rows.forEach((r, idx) => {
        const h = 15;
        if (doc.y + h > doc.page.height - 40) {
          doc.addPage();
          drawHeader(true);
          drawHeadRow();
        }
        const y = doc.y;
        if (idx % 2 === 1) doc.rect(margin, y, usable, h).fill("#FAF7F0");
        let x = margin;
        cols.forEach((c, i) => {
          doc.fillColor("#1F1714");
          const v = cell(r[c.key]) || "—";
          mixed(v, x + 3, y + 4, { size: 8, bold: false, width: widths[i]! - 6 });
          x += widths[i]!;
        });
        doc.moveTo(margin, y + h).lineTo(margin + usable, y + h).strokeColor("#E0D5C1").lineWidth(0.4).stroke();
        doc.y = y + h;
      });
    };

    const drawKvStrip = (items?: KeyVal[], title?: string) => {
      if (!items?.length) return;
      if (doc.y + 28 > doc.page.height - 40) { doc.addPage(); drawHeader(true); }
      doc.y += 6;
      if (title) {
        doc.fillColor("#50131E");
        mixed(title, margin, doc.y, { size: 9, bold: true, width: usable });
        doc.y += 13;
      }
      doc.rect(margin, doc.y, usable, 15).fill("#FAF6EE");
      doc.fillColor("#1F1714");
      mixed(items.map((kv) => `${kv.label}: ${kv.value}`).join("   |   "), margin + 4, doc.y + 4, {
        size: 8,
        bold: true,
        width: usable - 8,
      });
      doc.y += 18;
    };

    drawHeader(false);
    if (d.sections?.length) {
      for (const sec of d.sections) {
        if (sec.meta?.length) drawKvStrip(sec.meta);
        drawTable(sec.columns, sec.rows, sec.heading);
        if (sec.summary?.length) drawKvStrip(sec.summary);
        doc.y += 6;
      }
    } else {
      drawTable(d.columns, d.rows);
    }
    drawKvStrip(d.summary, "SUMMARY");

    if (d.signatures?.length) {
      if (doc.y + 46 > doc.page.height - 40) { doc.addPage(); drawHeader(true); }
      doc.y += 22;
      const sigW = usable / d.signatures.length;
      d.signatures.forEach((s, idx) => {
        const sx = margin + idx * sigW + 8;
        const w = sigW - 16;
        doc.moveTo(sx, doc.y).lineTo(sx + w, doc.y).strokeColor("#5C4533").lineWidth(0.6).stroke();
        doc.fillColor("#5C4533");
        mixed(s, sx, doc.y + 4, { size: 7.5, width: w });
      });
    }

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc
        .font("reg")
        .fontSize(7.5)
        .fillColor("#666")
        .text(
          `${d.docRef ? `${d.docRef} · ` : ""}NDA ASTRA · generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} · page ${i + 1}/${pages.count}`,
          margin,
          doc.page.height - 22,
          { width: usable, align: "right", lineBreak: false }
        );
      doc.page.margins.bottom = bottom;
    }
    doc.end();
  });
}

export async function toDocx(d: TableDoc): Promise<Buffer> {
  const mk = (t: string, bold = false) =>
    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t, bold, size: 18 })] })] });
  const buildTable = (cols: Column[], rows: Record<string, unknown>[]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ tableHeader: true, children: cols.map((c) => mk(c.label, true)) }),
        ...rows.map((r) => new TableRow({ children: cols.map((c) => mk(cell(r[c.key]) || "—")) })),
      ],
    });

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      children: [new TextRun({ text: d.institution ?? "NATIONAL DEFENCE ACADEMY, KHADAKWASLA, PUNE", bold: true, size: 22, color: "50131E" })],
    }),
    new Paragraph({ text: d.title, heading: HeadingLevel.HEADING_1 }),
    ...(d.subtitle ? [new Paragraph(d.subtitle)] : []),
    ...(d.notice ? [new Paragraph({ children: [new TextRun({ text: d.notice, bold: true, color: "B00020" })] })] : []),
    ...(d.identity?.map((kv) => new Paragraph({ children: [new TextRun({ text: `${kv.label}: `, bold: true }), new TextRun(kv.value)] })) ?? []),
  ];

  if (d.sections?.length) {
    for (const sec of d.sections) {
      children.push(new Paragraph({ text: sec.heading, heading: HeadingLevel.HEADING_2 }));
      children.push(buildTable(sec.columns, sec.rows));
      if (sec.summary?.length) {
        children.push(new Paragraph({ children: [new TextRun({ text: sec.summary.map((s) => `${s.label}: ${s.value}`).join(" | "), bold: true })] }));
      }
    }
  } else {
    children.push(buildTable(d.columns, d.rows));
  }
  if (d.summary?.length) {
    children.push(new Paragraph({ text: "Summary", heading: HeadingLevel.HEADING_2 }));
    for (const kv of d.summary) {
      children.push(new Paragraph({ children: [new TextRun({ text: `${kv.label}: `, bold: true }), new TextRun(kv.value)] }));
    }
  }

  const doc = new Document({
    creator: "NDA-ASTRA",
    title: d.title,
    sections: [
      {
        properties: { page: { size: { orientation: (d.layout ?? "landscape") as never } } },
        children,
      },
    ],
  });
  return Packer.toBuffer(doc);
}

export async function render(d: TableDoc, format: Format): Promise<Buffer> {
  switch (format) {
    case "json":
      return Buffer.from(JSON.stringify(d, null, 2));
    case "csv":
      return toCsv(d);
    case "xlsx":
      return toXlsx(d);
    case "html":
      return toHtml(d);
    case "pdf":
      return toPdf(d);
    case "docx":
      return toDocx(d);
  }
}
