// Prints the derived historical start of a phase as YAML: npm run content:derive-start -- 2
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { loadContent } from './loader';
import { deriveStart } from './derive-start';

const phaseId = Number(process.argv[2]);
const { bundle, issues } = await loadContent(fileURLToPath(new URL('../../../content/', import.meta.url)));
if (!bundle || !Number.isInteger(phaseId) || phaseId < 2) {
  console.error(issues.map((i) => i.message).join('\n') || 'Usage: content:derive-start -- <phase number, 2 or more>');
  process.exit(1);
}
process.stdout.write(stringify({ historicalStart: deriveStart(bundle, phaseId) }, { flowLevel: 3 }));
