#!/usr/bin/env node
// Generates docs/database/ERD.md (Mermaid) and a model/constraint inventory from prisma/schema.prisma.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const schema = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map((m) => ({ name: m[1], body: m[2] }));
const names = new Set(models.map((m) => m.name));
const edges = [];
const inv = [];
for (const m of models) {
  let uniques = 0, idx = 0, fks = 0;
  for (const line of m.body.split("\n")) {
    const t = line.trim();
    if (t.startsWith("@@unique") || /@unique\b/.test(t)) uniques++;
    if (t.startsWith("@@index")) idx++;
    const rel = t.match(/^(\w+)\s+(\w+)(\?|\[\])?\s+.*@relation\(.*fields:\s*\[(\w+)\]/);
    if (rel && names.has(rel[2])) { fks++; edges.push({ child: m.name, parent: rel[2], field: rel[4], optional: rel[3] === "?" }); }
  }
  inv.push({ model: m.name, fields: m.body.split("\n").filter((l) => /^\s+\w+\s+\w/.test(l) && !l.trim().startsWith("@@") && !l.trim().startsWith("//") && !l.trim().startsWith("///")).length, fks, uniques, idx });
}
const enums = [...schema.matchAll(/^enum (\w+) \{([\s\S]*?)^\}/gm)].map((m) => `- **${m[1]}**: ${m[2].trim().split(/\s+/).join(", ")}`);
let md = `# Entity-relationship diagram (generated)\n\nSource: \`prisma/schema.prisma\` · ${models.length} models · ${edges.length} foreign keys. Regenerate: \`node infra/scripts/gen-erd.mjs\`.\n\n\`\`\`mermaid\nerDiagram\n`;
for (const e of edges) md += `  ${e.parent} ${e.optional ? "|o" : "||"}--o{ ${e.child} : "${e.field}"\n`;
md += "```\n\n## Model inventory\n\n| Model | Fields | Foreign keys | Unique constraints | Indexes |\n|---|--:|--:|--:|--:|\n";
for (const i of inv) md += `| ${i.model} | ${i.fields} | ${i.fks} | ${i.uniques} | ${i.idx} |\n`;
md += `\n## Enumerations\n\n${enums.join("\n")}\n`;
fs.mkdirSync(path.join(root, "docs/database"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/database/ERD.md"), md);
console.log(`wrote docs/database/ERD.md (${models.length} models, ${edges.length} FKs)`);
