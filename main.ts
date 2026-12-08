// Derby Under Lights — the entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// into /output (or MAKEFUN_OUTPUT_DIR when set) and writes /output/dossier.json
// with the vendored make.fun library. The game itself is plain static files
// under game/, so the copy is the whole hand-in. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's reference/gate.json): only
// text_max_bytes shapes the dossier's bytes; the others refuse an entry the
// scorer would refuse, so a local run fails loudly instead of silently.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outDir, { recursive: true });
  // Clear any stale output first, so a re-run is byte-identical to a fresh
  // one even when files were removed from the repository since last time.
  rmSync(join(outDir, 'game'), { recursive: true, force: true });
  rmSync(join(outDir, 'screenshots'), { recursive: true, force: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  try {
    const dossierPath = join(outDir, 'dossier.json');
    writeFileSync(dossierPath, buildDossier(outDir, dossierCaps));
    console.log(`main.ts: wrote ${dossierPath} (${statSync(dossierPath).size.toLocaleString('en-US')} bytes), game/ and screenshots/`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error('main.ts: no dossier.json written — the entry is refused:');
    console.error(`  ${err.message}`);
    console.error('  Check game/ (at most 993 files, 48 MiB, index.html under 1 MiB),');
    console.error('  screenshots/ (3 or 4 images, each under 256 KiB, long side at most 1280),');
    console.error('  and that every script or media reference stays inside game/.');
    process.exitCode = 1;
    return;
  }
}

handIn();
