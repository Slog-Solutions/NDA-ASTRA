import { createRequire } from "node:module";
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
  if (d.notice) ws.addRow([d.notice]).font = { italic: true, color: { argb: "FFB00020" } };
  ws.addRow([]);
  const head = ws.addRow(d.columns.map((c) => c.label));
  head.font = { bold: true };
  head.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7D4A2" } }; });
  for (const r of d.rows) ws.addRow(d.columns.map((c) => { const v = r[c.key]; return typeof v === "number" ? v : safeText(cell(v)); }));
  d.columns.forEach((c, i) => { ws.getColumn(i + 1).width = c.width ?? Math.min(40, Math.max(c.label.length + 2, 12)); });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function toHtml(d: TableDoc): Buffer {
  const meta = d.meta ? Object.entries(d.meta).map(([k, v]) => `<div><b>${esc(k)}:</b> ${esc(v)}</div>`).join("") : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(d.title)}</title>
<style>
@page{size:A4 landscape;margin:14mm}
body{font:12px/1.4 system-ui,"Noto Sans Devanagari",sans-serif;color:#101923;margin:24px}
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
    const hasDeva = (s: string) => /[ऀ-ॿ]/.test(s);
    const usable = doc.page.width - 60;
    const total = d.columns.reduce((s, c) => s + (c.width ?? 14), 0);
    const widths = d.columns.map((c) => ((c.width ?? 14) / total) * usable);
    const header = () => {
      doc.font("bold").fontSize(15).fillColor("#50131E").text(d.title, 30, 30);
      if (d.subtitle) doc.font("reg").fontSize(9).fillColor("#444").text(d.subtitle);
      if (d.notice) doc.font("bold").fontSize(8.5).fillColor("#B00020").text(d.notice);
      if (d.meta) doc.font("reg").fontSize(8.5).fillColor("#222").text(Object.entries(d.meta).map(([k, v]) => `${k}: ${v}`).join("   |   "));
      doc.moveDown(0.5);
    };
    const row = (vals: string[], bold: boolean, fill?: string) => {
      const y = doc.y;
      const h = 15;
      if (y + h > doc.page.height - 40) { doc.addPage(); header(); return row(vals, bold, fill); }
      if (fill) doc.rect(30, y, usable, h).fill(fill);
      let x = 30;
      vals.forEach((v, i) => {
        doc.fillColor("#101923").font(bold ? "bold" : hasDeva(v) ? "deva" : "reg").fontSize(8);
        doc.text(v, x + 3, y + 4, { width: widths[i]! - 6, height: h - 4, ellipsis: true, lineBreak: false });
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
      doc.font("reg").fontSize(7.5).fillColor("#666").text(`NDA-ERMS · generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} · page ${i + 1}/${pages.count}`, 30, doc.page.height - 24, { width: usable, align: "right", lineBreak: false });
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
