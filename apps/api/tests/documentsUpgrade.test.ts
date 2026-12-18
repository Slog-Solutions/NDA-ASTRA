import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, login, makeFixture, makeUser, publishedRunFor } from "./helpers.js";

describe("Documents & Registers Upgrade", () => {
  let admin: Awaited<ReturnType<typeof login>>;
  let assessmentId: string;
  let runId: string;
  let cadetId: string;
  let historyId: string;
  let historySha: string;

  beforeAll(async () => {
    await bootRbac();
    const fx = await makeFixture();
    assessmentId = fx.assessment.id;
    cadetId = fx.cadets[0]!.id;

    // Set Hindi name on test cadet in isolated test DB to verify Devanagari rendering
    await prisma.cadet.update({
      where: { id: cadetId },
      data: { fullName: "Vansh Gupta", fullNameHindi: "वंश गुप्ता" },
    });

    const u = await makeUser("SUPER_ADMIN", fx.t, "docadmin");
    admin = await login(u.username);

    // Record a marks entry for marks-register
    await prisma.marksEntry.create({
      data: {
        assessmentId,
        cadetId,
        marks: 42,
        status: "SUBMITTED",
        enteredById: fx.facultyA.userId,
      },
    });

    // Create a published run + subject/semester/cumulative results
    const { run, pub } = await publishedRunFor([cadetId], fx.cls.id);
    runId = run.id;

    await prisma.subjectResult.create({
      data: {
        runId,
        cadetId,
        subjectId: fx.subject.id,
        credits: 3,
        percent: 84,
        grade: "A",
        gradePoint: 9,
        isPass: true,
      },
    });
    await prisma.semesterResult.create({
      data: {
        runId,
        cadetId,
        sgpa: 9.0,
      },
    });
    await prisma.cumulativeResult.create({
      data: {
        runId,
        cadetId,
        cgpa: 9.0,
      },
    });
    await prisma.resultPublicationVersion.updateMany({
      where: { publicationId: pub.id, cadetId },
      data: {
        payload: {
          sgpa: 9.0,
          cgpa: 9.0,
          subjects: [
            {
              subject: `ITEST-SUB-${fx.t}`,
              subjectName: "itest subject",
              credits: 3,
              percent: 84,
              grade: "A",
              gradePoint: 9,
              isPass: true,
            },
          ],
        },
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("catalog exposes 5 active documents and keeps migration/adbd explicitly blocked", async () => {
    const res = await admin.get("/api/v1/documents");
    expect(res.status).toBe(200);
    const items = res.body.items as Array<{ code: string; blocked?: string }>;
    expect(items.map((i) => i.code)).toEqual([
      "marks-register",
      "grades-register",
      "tabulation",
      "transcript",
      "dossier",
      "migration",
      "adbd",
    ]);
    expect(items.find((i) => i.code === "migration")?.blocked).toContain("Template not supplied");
    expect(items.find((i) => i.code === "adbd")?.blocked).toContain("ADBD policy not supplied");
  });

  it("supports non-mutating ?preview=true HTML previews with Devanagari & institutional header", async () => {
    const beforeGen = await prisma.generatedDocument.count();
    const beforeTx = await prisma.transcriptRecord.count({ where: { cadetId } });
    const beforeDos = await prisma.cadetDossier.count({ where: { cadetId } });

    const endpoints = [
      `/api/v1/documents/marks-register?assessmentId=${assessmentId}&format=html&preview=true`,
      `/api/v1/documents/grades-register?runId=${runId}&format=html&preview=true`,
      `/api/v1/documents/tabulation?runId=${runId}&format=html&preview=true`,
      `/api/v1/documents/transcript/${cadetId}?format=html&preview=true`,
      `/api/v1/documents/dossier/${cadetId}?format=html&preview=true`,
    ];

    for (const url of endpoints) {
      const res = await admin.get(url);
      expect(res.status).toBe(200);
      expect(res.headers["x-document-preview"]).toBe("true");
      expect(res.text).toContain("NATIONAL DEFENCE ACADEMY, KHADAKWASLA, PUNE");
      expect(res.text).toContain("Vansh Gupta");
    }

    expect(await prisma.generatedDocument.count()).toBe(beforeGen);
    expect(await prisma.transcriptRecord.count({ where: { cadetId } })).toBe(beforeTx);
    expect(await prisma.cadetDossier.count({ where: { cadetId } })).toBe(beforeDos);
  });

  it("generates all 5 active documents across pdf, xlsx, docx, csv, and html", async () => {
    const binaryParser = (res: any, callback: (err: Error | null, body: Buffer) => void) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => callback(null, Buffer.concat(chunks)));
    };

    const docs = [
      `/api/v1/documents/marks-register?assessmentId=${assessmentId}`,
      `/api/v1/documents/grades-register?runId=${runId}`,
      `/api/v1/documents/tabulation?runId=${runId}`,
      `/api/v1/documents/transcript/${cadetId}?_=1`,
      `/api/v1/documents/dossier/${cadetId}?_=1`,
    ];

    for (const base of docs) {
      // PDF
      const pdf = await admin.agent.get(`${base}&format=pdf`).buffer(true).parse(binaryParser);
      expect(pdf.status).toBe(200);
      expect(pdf.headers["content-type"]).toContain("application/pdf");
      expect(pdf.headers["x-document-sha256"]).toBeTruthy();
      expect((pdf.body as Buffer).subarray(0, 5).toString("utf8")).toBe("%PDF-");

      // XLSX
      const xlsx = await admin.agent.get(`${base}&format=xlsx`).buffer(true).parse(binaryParser);
      expect(xlsx.status).toBe(200);
      expect((xlsx.body as Buffer).subarray(0, 2).toString("utf8")).toBe("PK");

      // DOCX
      const docx = await admin.agent.get(`${base}&format=docx`).buffer(true).parse(binaryParser);
      expect(docx.status).toBe(200);
      expect((docx.body as Buffer).subarray(0, 2).toString("utf8")).toBe("PK");

      // CSV
      const csv = await admin.get(`${base}&format=csv`);
      expect(csv.status).toBe(200);
      expect(csv.text).toContain(base.includes("/transcript/") ? "itest subject" : "Vansh Gupta");

      // HTML
      const html = await admin.get(`${base}&format=html`);
      expect(html.status).toBe(200);
      expect(html.text).toContain("NATIONAL DEFENCE ACADEMY, KHADAKWASLA, PUNE");
    }

    // Check Devanagari in tabulation & dossier HTML
    const tabHtml = await admin.get(`/api/v1/documents/tabulation?runId=${runId}&format=html`);
    expect(tabHtml.text).toContain("वंश गुप्ता");
    const dosHtml = await admin.get(`/api/v1/documents/dossier/${cadetId}?format=html`);
    expect(dosHtml.text).toContain("वंश गुप्ता");
  });

  it("lists retained history and downloads archived historical version by id", async () => {
    const hist = await admin.get("/api/v1/documents/history");
    expect(hist.status).toBe(200);
    const items = hist.body.items as Array<{ id: string; sha256: string; retained: boolean }>;
    expect(items.length).toBeGreaterThan(0);
    const firstRetained = items.find((i) => i.retained);
    expect(firstRetained).toBeDefined();
    historyId = firstRetained!.id;
    historySha = firstRetained!.sha256;

    const dl = await admin.get(`/api/v1/documents/history/${historyId}/download`);
    expect(dl.status).toBe(200);
    expect(dl.headers["x-document-sha256"]).toBe(historySha);
  });
});
