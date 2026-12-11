import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

async function main() {
  const shared = {
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['electron'],
    sourcemap: false,
    logLevel: 'info'
  };

  await Promise.all([
    build({
      ...shared,
      entryPoints: [path.join(root, 'src/main/index.ts')],
      outfile: path.join(root, 'dist/main/index.cjs')
    }),
    build({
      ...shared,
      entryPoints: [path.join(root, 'src/preload/shell-preload.ts')],
      outfile: path.join(root, 'dist/preload/shell-preload.cjs')
    }),
    build({
      ...shared,
      entryPoints: [path.join(root, 'src/preload/game-observer-preload.ts')],
      outfile: path.join(root, 'dist/preload/game-observer-preload.cjs')
    })
  ]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
