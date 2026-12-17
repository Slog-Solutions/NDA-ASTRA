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

const isDevaChar = (cp: number) => (cp >= 0x0900 && cp <= 0x097f) || cp === 0x200c || cp === 0x200d || (cp >= 0xa8e0 && cp <= 0xa8ff) || (cp >= 0x1cd0 && cp <= 0x1cf9);
/**
 * Split text into runs that each use ONE font: Devanagari characters (incl. ZWJ/ZWNJ and danda) use Noto Sans Devanagari,
 * everything else (Latin, digits, punctuation, dashes) uses Inter. The Devanagari font subset has no Latin glyphs and Inter has
 * no Devanagari glyphs, so a single font per cell/line produced missing-glyph boxes. Whitespace follows the preceding run so
 * conjuncts/matras are never separated from their base letter (they stay inside one run and are shaped together by fontkit).
 */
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
/** Glyph coverage of the bundled Inter face, read through PDFKit's own font loader (no extra dependency). */
function interCoverage() {
  if (!latinFont) {
    const probe = new PDFDocument();
    probe.registerFont("reg", FONT_REG);
    latinFont = (probe.font("reg") as unknown as { _font: { font: { hasGlyphForCodePoint(cp: number): boolean } } })._font.font;
  }
  return latinFont;
}
/**
 * Make non-Devanagari text safe for the bundled (latin-subset) Inter font: common symbols get an ASCII equivalent and any other
 * character without a glyph becomes "?" instead of a silent missing-glyph box (found by visual inspection of the dossier).
 */
export function latinSafe(text: string): string {
  const cov = interCoverage();
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (isDevaChar(cp) || cp < 0x20 || cov.hasGlyphForCodePoint(cp)) { out += ch; continue; }
    out += ARROWS[ch] ?? "?";
  }
  return out;
}

export interface Column { key: string; label: string; width?: number }
export interface TableDoc {
  title: string;
  subtitle?: string;
  /** printed on every page; used for "not an official document" notices */
  notice?: string;
  meta?: Record<string, string>;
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
/** Neutralise spreadsheet formula injection in CSV/XLSX text cells. */
const safeText = (s: string) => (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s);

export function toCsv(d: TableDoc): Buffer {
  const q = (s: string) => `"${safeText(s).replace(/"/g, '""')}"`;
  const lines = [d.columns.map((c) => q(c.label)).join(",")];
  for (const r of d.rows) lines.push(d.columns.map((c) => q(cell(r[c.key]))).join(","));
  return Buffer.from("﻿" + lines.join("\r\n"), "utf8"); // BOM so Excel reads Hindi correctly
}

export async function toXlsx(d: TableDoc): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "NDA-ERMS";
  const ws = wb.addWorksheet(d.title.slice(0, 30).replace(/[\\/*?:[\]]/g, " "));
  ws.addRow([d.title]).font = { bold: true, size: 14 };
  if (d.subtitle) ws.addRow([safeText(d.subtitle)]).font = { size: 11 };
  if (d.meta) for (const [k, v] of Object.entries(d.meta)) ws.addRow([`${k}: ${safeText(String(v ?? ""))}`]).font = { size: 10 };
  if (d.notice) ws.addRow([d.notice]).font = { italic: true, color: { argb: "FFB00020" } };
  ws.addRow([]);
  const head = ws.addRow(d.columns.map((c) => c.label));
  const headerRow = head.number;
  head.font = { bold: true };
  head.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7D4A2" } }; });
  for (const r of d.rows) ws.addRow(d.columns.map((c) => { const v = r[c.key]; return typeof v === "number" ? v : safeText(cell(v)); }));
  d.columns.forEach((c, i) => { ws.getColumn(i + 1).width = c.width ?? Math.min(40, Math.max(c.label.length + 2, 12)); });
  // long values wrap inside the cell instead of being clipped; printing fits every column on one landscape page width
  ws.eachRow((row, n) => { if (n > headerRow) row.eachCell((c) => { c.alignment = { wrapText: true, vertical: "top", horizontal: typeof c.value === "number" ? "right" : "left" }; }); });
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

let devaFace: string | null = null;
/** Devanagari font embedded in HTML exports (base64) so Hindi renders on machines without it, fully offline. */
const devaFontFace = () => (devaFace ??= `@font-face{font-family:"NDA Devanagari";src:url(data:font/woff;base64,${fs.readFileSync(FONT_DEVA).toString("base64")}) format("woff");unicode-range:U+0900-097F,U+200C-200D}`);

export function toHtml(d: TableDoc): Buffer {
  const meta = d.meta ? Object.entries(d.meta).map(([k, v]) => `<div><b>${esc(k)}:</b> ${esc(v)}</div>`).join("") : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(d.title)}</title>
<style>
${devaFontFace()}
@page{size:A4 landscape;margin:14mm}
body{font:12px/1.4 "NDA Devanagari",system-ui,"Noto Sans Devanagari",sans-serif;color:#101923;margin:24px}
h1{font-size:18px;margin:0 0 2px}h2{font-size:12px;font-weight:400;color:#555;margin:0 0 8px}
.notice{border:1px solid #b00020;color:#b00020;padding:6px 10px;margin:8px 0;font-weight:600}
.meta{display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 10px;color:#333}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}
th{background:#e7d4a2}tr:nth-child(even) td{background:#faf7f0}thead{display:table-header-group}
</style></head><body>
<h1>${esc(d.title)}</h1>${d.subtitle ? `<h2>${esc(d.subtitle)}</h2>` : ""}
${d.notice ? `<div class="notice">${esc(d.notice)}</div>` : ""}<div class="meta">${meta}</div>
<table><thead><tr>${d.columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead>
<tbody>${d.rows.map((r) => `<tr>${d.columns.map((c) => `<td>${esc(cell(r[c.key]))}</td>`).join("")}</tr>`).join("")}</tbody></table>
<p style="color:#666;margin-top:12px">Rows: ${d.rows.length}</p></body></html>`;
  return Buffer.from(html, "utf8");
}

export function toPdf(d: TableDoc): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 30, bufferPages: true, info: { Title: d.title, Producer: "NDA-ERMS" } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.registerFont("reg", FONT_REG);
    doc.registerFont("bold", FONT_BOLD);
    doc.registerFont("deva", FONT_DEVA);
    doc.registerFont("devabold", FONT_DEVA_BOLD);
    /** Draw one line of mixed-script text with per-run fonts; trims with an ellipsis (never inside a conjunct) to fit `width`. */
    const mixed = (text: string, x: number, y: number, o: { size: number; bold?: boolean; width?: number }) => {
      const fontFor = (deva: boolean) => (deva ? (o.bold ? "devabold" : "deva") : o.bold ? "bold" : "reg");
      const measure = (t: string) => fontRuns(t).reduce((w, r) => w + doc.font(fontFor(r.deva)).fontSize(o.size).widthOfString(r.text), 0);
      let t = latinSafe(text);
      if (o.width && measure(t) > o.width) {
        const chars = [...t];
        while (chars.length && measure(chars.join("") + "…") > o.width) chars.pop();
        while (chars.length && isDevaChar(chars[chars.length - 1]!.codePointAt(0)!) && /[\u093e-\u094f\u0900-\u0903\u094d\u200d]/.test(chars[chars.length - 1]!)) chars.pop(); // do not cut after a matra/virama
        t = chars.join("") + "…";
      }
      let cx = x;
      for (const r of fontRuns(t)) {
        doc.font(fontFor(r.deva)).fontSize(o.size).text(r.text, cx, y, { lineBreak: false });
        cx += doc.widthOfString(r.text);
      }
      return cx;
    };
    const usable = doc.page.width - 60;
    const total = d.columns.reduce((s, c) => s + (c.width ?? 14), 0);
    const widths = d.columns.map((c) => ((c.width ?? 14) / total) * usable);
    const header = () => {
      let y = 30;
      doc.fillColor("#50131E"); mixed(d.title, 30, y, { size: 15, bold: true, width: usable }); y += 20;
      if (d.subtitle) { doc.fillColor("#444"); mixed(d.subtitle, 30, y, { size: 9, width: usable }); y += 13; }
      if (d.notice) { doc.fillColor("#B00020"); mixed(d.notice, 30, y, { size: 8.5, bold: true, width: usable }); y += 12; }
      if (d.meta) { doc.fillColor("#222"); mixed(Object.entries(d.meta).map(([k, v]) => `${k}: ${v}`).join("   |   "), 30, y, { size: 8.5, width: usable }); y += 12; }
      doc.x = 30; doc.y = y;
      doc.moveDown(0.5);
    };
    const row = (vals: string[], bold: boolean, fill?: string) => {
      const y = doc.y;
      const h = 15;
      if (y + h > doc.page.height - 40) { doc.addPage(); header(); return row(vals, bold, fill); }
      if (fill) doc.rect(30, y, usable, h).fill(fill);
      let x = 30;
      vals.forEach((v, i) => {
        doc.fillColor("#101923");
        mixed(v, x + 3, y + 4, { size: 8, bold, width: widths[i]! - 6 });
        x += widths[i]!;
      });
      doc.moveTo(30, y + h).lineTo(30 + usable, y + h).strokeColor("#CCCCCC").lineWidth(0.4).stroke();
      doc.y = y + h;
    };
    header();
    row(d.columns.map((c) => c.label), true, "#E7D4A2");
    d.rows.forEach((r, i) => row(d.columns.map((c) => cell(r[c.key])), false, i % 2 ? "#FAF7F0" : undefined));
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // writing in the bottom margin must not spawn an extra blank page
      doc.font("reg").fontSize(7.5).fillColor("#666").text(`NDA-ERMS · generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} · page ${i + 1}/${pages.count}`, 30, doc.page.height - 24, { width: usable, align: "right", lineBreak: false });
      doc.page.margins.bottom = bottom;
    }
    doc.end();
  });
}

export async function toDocx(d: TableDoc): Promise<Buffer> {
  const mk = (t: string, bold = false) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t, bold, size: 16 })] })] });
  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: d.columns.map((c) => mk(c.label, true)) }),
      ...d.rows.map((r) => new TableRow({ children: d.columns.map((c) => mk(cell(r[c.key]))) })),
    ],
  });
  const doc = new Document({
    creator: "NDA-ERMS", title: d.title,
    sections: [{
      properties: { page: { size: { orientation: "landscape" as never } } },
      children: [
        new Paragraph({ text: d.title, heading: HeadingLevel.HEADING_1 }),
        ...(d.subtitle ? [new Paragraph(d.subtitle)] : []),
        ...(d.notice ? [new Paragraph({ children: [new TextRun({ text: d.notice, bold: true, color: "B00020" })] })] : []),
        table,
      ],
    }],
  });
  return Packer.toBuffer(doc);
}

export async function render(d: TableDoc, format: Format): Promise<Buffer> {
  switch (format) {
    case "json": return Buffer.from(JSON.stringify(d, null, 2));
    case "csv": return toCsv(d);
    case "xlsx": return toXlsx(d);
    case "html": return toHtml(d);
    case "pdf": return toPdf(d);
    case "docx": return toDocx(d);
  }
}
