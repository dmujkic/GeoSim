import { fileURLToPath } from 'node:url';
import { runCli } from './run';

const root = new URL('../../../', import.meta.url);

process.exitCode = await runCli(process.argv.slice(2), {
  contentDir: fileURLToPath(new URL('content/', root)),
  outFile: fileURLToPath(new URL('dist/content/content.json', root)),
});
