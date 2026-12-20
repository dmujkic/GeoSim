import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FeatureCollection, MultiPolygon } from 'geojson';
import mapshaper from 'mapshaper';
import { selectUnits, type CShapesProperties } from './cshapes';

const FROM = '1945-09';
const TO = '1949-12';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const RAW_FILE = join(root, '.cache', 'cshapes', 'CShapes-2.0.geojson');
const OUT_FILE = join(root, 'projects', 'app', 'public', 'map', 'borders-1945-1949.topo.json');

const raw = JSON.parse(await readFile(RAW_FILE, 'utf8')) as FeatureCollection<MultiPolygon, CShapesProperties>;
const units = selectUnits(raw.features, FROM, TO);

const dir = await mkdtemp(join(tmpdir(), 'geosim-map-'));
try {
  // The input file name becomes the TopoJSON object name: "borders".
  const input = join(dir, 'borders.geojson');
  await writeFile(input, JSON.stringify({ type: 'FeatureCollection', features: units }));
  await mkdir(dirname(OUT_FILE), { recursive: true });
  await mapshaper.runCommands(`-i "${input}" -simplify 5% keep-shapes -o format=topojson quantization=100000 "${OUT_FILE}"`);
} finally {
  await rm(dir, { recursive: true, force: true });
}
console.log(`Wrote ${units.length} map units (${FROM}..${TO}) to ${OUT_FILE}`);
