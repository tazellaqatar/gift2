import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const domain = 'tazella-gift-cards';
const files = [];

function walk(dir, rel = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (['tests', 'node_modules', 'vendor', '.git', 'languages'].includes(entry.name)) continue;
      walk(full, relPath);
    } else if (entry.name.endsWith('.php')) {
      files.push({ full, relPath });
    }
  }
}
walk(root);
files.sort((a, b) => a.relPath.localeCompare(b.relPath));

// Escapes a PHP single-quoted literal body into a PO msgid.
function phpToPo(body) {
  return body.replace(/\\\\/g, '\\').replace(/\\'/g, "'");
}

function poString(text) {
  // Keep the msgid readable, but never break the PO syntax.
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
}

const calls = ['esc_html__', 'esc_attr__', '__', 'esc_html_e', 'esc_attr_e', '_e', '_x'];
const collected = new Map();

for (const file of files) {
  const lines = fs.readFileSync(file.full, 'utf8').split('\n');
  lines.forEach((line, index) => {
    for (const name of calls) {
      const pattern = new RegExp(`\\b${name}\\(\\s*'((?:\\\\.|[^'\\\\])*)'`, 'g');
      let match;
      while ((match = pattern.exec(line)) !== null) {
        const msgid = phpToPo(match[1]);
        if (!msgid) continue;
        if (!collected.has(msgid)) collected.set(msgid, []);
        collected.get(msgid).push(`${file.relPath}:${index + 1}`);
      }
    }
  });
}

const ids = [...collected.keys()].sort((a, b) => a.localeCompare(b));
const header = `# Copyright (C) 2026 Tazella
# This file is distributed under the GPL-2.0-or-later license.
msgid ""
msgstr ""
"Project-Id-Version: Tazella Gift Cards 0.2.4\\n"
"Report-Msgid-Bugs-To: https://giftcards-jade.vercel.app/en/plug-in-integrations\\n"
"POT-Creation-Date: 2026-12-01T00:00:00+00:00\\n"
"MIME-Version: 1.0\\n"
"Content-Type: text/plain; charset=UTF-8\\n"
"Content-Transfer-Encoding: 8bit\\n"
"PO-Revision-Date: 2026-12-01T00:00:00+00:00\\n"
"Last-Translator: Tazella <dev@tazella.com.qa>\\n"
"Language-Team: Tazella\\n"
"Language: en\\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\\n"
"X-Generator: scripts/make-pot.mjs\\n"
"X-Domain: ${domain}\\n"
`;

const body = ids
  .map((id) => {
    const refs = collected.get(id);
    return `#: ${refs.join(' ')}\nmsgid "${poString(id)}"\nmsgstr ""\n`;
  })
  .join('\n');

const outDir = path.join(root, 'languages');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `${domain}.pot`);
fs.writeFileSync(outFile, `${header}\n${body}`);
console.log(`Wrote ${path.relative(process.cwd(), outFile)}: ${ids.length} strings from ${files.length} PHP files`);
