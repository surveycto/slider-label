#!/usr/bin/env node
/*
 * Package source/ into the two published bundles:
 *
 *   slider-label.fieldplugin.zip   -> appearance custom-slider-label(...)
 *   slider.fieldplugin.zip         -> appearance custom-slider(...)
 *
 * The two zips are byte-identical apart from their names; the plug-in reads the
 * appearance token at runtime to apply each name's historical defaults.
 *
 *   node build.mjs
 *
 * Uses the system `zip` (macOS/Linux). All files go at the zip root, dotfiles
 * are skipped, and manifest.version is printed so you remember to bump it.
 *
 * The build is reproducible: files are copied to a staging folder with a fixed
 * date (2026-01-01 00:00 UTC) and mode 644, added in name order, and zipped
 * with TZ=UTC, so a fresh checkout gives byte-identical zips whatever the
 * checkout's file times, permissions or time zone.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'source');
const manifest = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'));
const files = fs.readdirSync(src).filter(f => !f.startsWith('.') && fs.statSync(path.join(src, f)).isFile()).sort();

for (const required of ['manifest.json', 'template.html', 'style.css', 'script.js']) {
  if (!files.includes(required)) { console.error('missing ' + required); process.exit(1); }
}
for (const ext of [...(manifest.externalCss || []), ...(manifest.externalJs || [])]) {
  if (!files.includes(ext)) { console.error('manifest references missing file ' + ext); process.exit(1); }
}

// Stage the files with normalised times and modes.
const FIXED_TIME = new Date('2026-01-01T00:00:00Z');
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'slider-build-'));
for (const f of files) {
  const dest = path.join(stage, f);
  fs.copyFileSync(path.join(src, f), dest);
  fs.chmodSync(dest, 0o644);
  fs.utimesSync(dest, FIXED_TIME, FIXED_TIME);
}

try {
  for (const name of ['slider-label', 'slider']) {
    const out = path.join(root, name + '.fieldplugin.zip');
    if (fs.existsSync(out)) fs.unlinkSync(out);
    const r = spawnSync('zip', ['-q', '-X', out, ...files], { cwd: stage, stdio: 'inherit', env: { ...process.env, TZ: 'UTC' } });
    if (r.status !== 0) { console.error('zip failed for ' + name); process.exit(1); }
    console.log(`${name}.fieldplugin.zip  v${manifest.version}  ${fs.statSync(out).size} bytes  (${files.length} files)`);
  }
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
