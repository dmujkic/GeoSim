import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FeatureCollection, MultiPolygon } from 'geojson';
import mapshaper from 'mapshaper';
import { parse } from 'yaml';
import { compareYM, type MapUnit } from '@geosim/engine';
import { selectUnits, type CShapesProperties, type ShapeAt } from './cshapes';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const RAW_FILE = join(root, '.cache', 'cshapes', 'CShapes-2.0.geojson');
const PHASES_DIR = join(root, 'content', 'phases');
const MAP_UNITS_FILE = join(root, 'content', 'map-units.yaml');
const OUT_DIR = join(root, 'projects', 'app', 'public', 'map');

/** Reads `start:` and `end:` from each phase file; the content tools validate the full format. */
async function phaseRanges(): Promise<{ file: string; from: string; to: string }[]> {
  const files = (await readdir(PHASES_DIR)).filter((f) => f.endsWith('.yaml')).sort();
  return Promise.all(
    files.map(async (file) => {
      const text = await readFile(join(PHASES_DIR, file), 'utf8');
      const from = /^start: (\d{4}-\d{2})$/m.exec(text)?.[1];
      const to = /^end: (\d{4}-\d{2})$/m.exec(text)?.[1];
      if (!from || !to) throw new Error(`${file}: no start/end month`);
      return { file, from, to };
    }),
  );
}

/** The earlier borders the content's map units draw during `from`..`to` (`shapeAt`); the content tools validate the file. */
async function shapesFor(from: string, to: string): Promise<ShapeAt[]> {
  const { units } = parse(await readFile(MAP_UNITS_FILE, 'utf8')) as { units: MapUnit[] };
  return units
    .filter((u) => u.shapeAt && compareYM(u.from ?? '0000-01', to) <= 0 && compareYM(from, u.to ?? '9999-12') <= 0)
    .map((u) => ({ gwcode: u.gwcode, month: u.shapeAt! }));
}

const raw = JSON.parse(await readFile(RAW_FILE, 'utf8')) as FeatureCollection<MultiPolygon, CShapesProperties>;
await mkdir(OUT_DIR, { recursive: true });

// One file per phase, named after its years (the app's mapUrlFor uses the same name).
for (const { from, to } of await phaseRanges()) {
  const units = selectUnits(raw.features, from, to, await shapesFor(from, to));
  const outFile = join(OUT_DIR, `borders-${from.slice(0, 4)}-${to.slice(0, 4)}.topo.json`);
  const dir = await mkdtemp(join(tmpdir(), 'geosim-map-'));
  try {
    // The input file name becomes the TopoJSON object name: "borders".
    const input = join(dir, 'borders.geojson');
    await writeFile(input, JSON.stringify({ type: 'FeatureCollection', features: units }));
    await mkdir(dirname(outFile), { recursive: true });
    await mapshaper.runCommands(`-i "${input}" -simplify 5% keep-shapes -o format=topojson quantization=100000 "${outFile}"`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  console.log(`Wrote ${units.length} map units (${from}..${to}) to ${outFile}`);
}
