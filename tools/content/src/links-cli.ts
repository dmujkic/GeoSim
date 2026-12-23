import { appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { checkLinks, collectLinks, formatLinkReport } from './links';
import { loadContent } from './loader';

const { bundle } = await loadContent(fileURLToPath(new URL('../../../content/', import.meta.url)));
if (!bundle) throw new Error('The content does not load; run "npm run content:check"');
const results = await checkLinks(collectLinks(bundle));
const report = formatLinkReport(results);
console.log(report);
const summary = process.env['GITHUB_STEP_SUMMARY'];
if (summary) await appendFile(summary, `${report}\n`);
process.exitCode = results.some((r) => r.status === 'dead') ? 1 : 0;
