import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson';
const root = fileURLToPath(new URL('../../../', import.meta.url));
export const RAW_FILE = join(root, '.cache', 'cshapes', 'CShapes-2.0.geojson');

const exists = await access(RAW_FILE).then(
  () => true,
  () => false,
);
if (exists) {
  console.log(`Already downloaded: ${RAW_FILE}`);
} else {
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`);
  await mkdir(dirname(RAW_FILE), { recursive: true });
  await writeFile(RAW_FILE, Buffer.from(await res.arrayBuffer()));
  console.log(`Downloaded ${SOURCE} to ${RAW_FILE}`);
}
