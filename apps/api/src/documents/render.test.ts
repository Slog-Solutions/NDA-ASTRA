import { describe, expect, it } from "vitest";
import { render, type TableDoc } from "./render.js";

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
});
