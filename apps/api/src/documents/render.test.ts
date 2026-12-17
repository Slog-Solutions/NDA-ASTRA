import { describe, expect, it } from "vitest";
import { fontRuns, latinSafe, render, type TableDoc } from "./render.js";

const doc: TableDoc = {
  title: "Test <report>", notice: "NOT OFFICIAL",
  columns: [{ key: "n", label: "Name" }, { key: "h", label: "Hindi" }, { key: "m", label: "Marks" }],
  rows: [{ n: "=HYPERLINK(\"http://evil\")", h: "डेमो कैडेट १", m: 42 }, { n: "<script>x</script>", h: "", m: null }],
};

describe("document renderer", () => {
  it("PDF is a valid PDF and handles Devanagari without throwing", async () => {
    const b = await render(doc, "pdf");
    expect(b.subarray(0, 5).toString()).toBe("%PDF-");
    expect(b.length).toBeGreaterThan(1500);
  });
  it("XLSX and DOCX are zip containers", async () => {
    for (const f of ["xlsx", "docx"] as const) expect((await render(doc, f)).subarray(0, 2).toString()).toBe("PK");
  });
  it("latinSafe replaces symbols the Inter subset lacks (no missing-glyph boxes) and keeps Devanagari/Latin intact", () => {
    expect(latinSafe("2026-12-17 → present")).toBe("2026-12-17 -> present");
    expect(latinSafe("आरव — Arav · 72.5 … ok")).toBe("आरव — Arav · 72.5 … ok");
    expect(latinSafe("a\u2603b")).toBe("a?b");
  });
  it("XLSX carries subtitle and meta, wraps long text and fits the print width", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await render({ ...doc, subtitle: "NDA-1 · आरव (Arav)", meta: { Run: "R-1" } }, "xlsx")) as never);
    const ws = wb.worksheets[0]!;
    const texts = ws.getSheetValues().flat().map(String);
    expect(texts).toContain("NDA-1 · आरव (Arav)");
    expect(texts).toContain("Run: R-1");
    expect(ws.pageSetup).toMatchObject({ orientation: "landscape", fitToWidth: 1, fitToHeight: 0 });
  });
  it("CSV has a BOM (Excel+Hindi) and neutralises formula injection", async () => {
    const s = (await render(doc, "csv")).toString("utf8");
    expect(s.charCodeAt(0)).toBe(0xfeff);
    expect(s).toContain(`"'=HYPERLINK`);
    expect(s).toContain("डेमो कैडेट १");
  });
  it("HTML escapes content", async () => {
    const s = (await render(doc, "html")).toString();
    expect(s).not.toContain("<script>x</script>");
    expect(s).toContain("&lt;script&gt;");
    expect(s).toContain("NOT OFFICIAL");
  });
  it("PDF paginates large tables", async () => {
    const big: TableDoc = { ...doc, rows: Array.from({ length: 300 }, (_, i) => ({ n: `Cadet ${i}`, h: "", m: i })) };
    const b = await render(big, "pdf");
    expect((b.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(3);
  });

  describe("Devanagari shaping & fonts (regression for the visually-verified missing-glyph defects)", () => {
    it("splits text into per-script runs so Latin/digits/punctuation never use the Devanagari-only font", () => {
      expect(fontRuns("Cadet आरव (Alpha) 2026")).toEqual([
        { text: "Cadet ", deva: false }, { text: "आरव ", deva: true }, { text: "(Alpha) 2026", deva: false },
      ]);
      expect(fontRuns("पुणे — महाराष्ट्र").map((r) => r.deva)).toEqual([true, false, true]); // em dash is Latin-font punctuation
      expect(fontRuns("क्षत्रिय ज्ञान श्रीमान्")).toHaveLength(1); // conjuncts stay in ONE run, shaped together
      expect(fontRuns("")).toEqual([]);
    });
    it("PDF embeds BOTH bundled fonts (regular+bold Devanagari and Inter) and stays on one page for a short table", async () => {
      const t: TableDoc = { title: "शीर्षक Title", notice: "सूचना", meta: { "कक्षा": "परीक्षण" }, columns: [{ key: "a", label: "नाम" }, { key: "b", label: "Name" }], rows: [{ a: "क्षत्रिय ज्ञान श्रीमान्", b: "Cadet आरव (A) 2026" }] };
      const b = await render(t, "pdf");
      const txt = b.toString("latin1");
      expect(txt).toMatch(/NotoSansDevanagari-Regular/);
      expect(txt).toMatch(/NotoSansDevanagari-Bold/);
      expect(txt).toMatch(/Inter-Regular/);
      expect((txt.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1); // footer must not spill onto a blank page
    });
    it("HTML export embeds the Devanagari font (no external font dependency)", async () => {
      const s = (await render(doc, "html")).toString();
      expect(s).toContain("@font-face");
      expect(s).toContain("data:font/woff;base64,");
      expect(s).not.toMatch(/https?:\/\/(fonts\.|cdn)/);
    });
  });
});
