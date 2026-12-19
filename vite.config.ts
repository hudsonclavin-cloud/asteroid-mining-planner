import { defineConfig } from 'vite';
import { execFileSync } from 'child_process';
import { resolve } from 'path';
import { copyFileSync, createReadStream, mkdirSync, writeFileSync } from 'fs';

export default defineConfig({
  root: '.',
  base: '/asteroid-mining-planner/',
  publicDir: 'textures',   // serves textures/ as static assets
  // SS9.27 item 2.2: the return grid export names the source commit it was built from.
  define: {
    __ASTER_BUILD_ID__: JSON.stringify(
      execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: __dirname }).toString().trim(),
    ),
  },
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        root: resolve(__dirname, 'index.html'),
        legacy: resolve(__dirname, 'legacy/index.html'),
        v2Index: resolve(__dirname, 'v2/index.html'),
        earthMoonV2: resolve(__dirname, 'v2/earth-moon/index.html'),
        innerSolarSystemV2: resolve(__dirname, 'v2/inner-solar-system/index.html'),
        aboutV2: resolve(__dirname, 'v2/about/index.html'),
        porkchopV2: resolve(__dirname, 'v2/porkchop/index.html'),
        solarSystemV2: resolve(__dirname, 'v2/solar-system/index.html'),
        compareV2: resolve(__dirname, 'v2/compare/index.html'),
      },
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  // Allow JS files during incremental TS migration (Stage 4+)
  esbuild: {
    target: 'es2020',
  },
  plugins: [
    {
      name: 'copy-physics-worker',
      writeBundle() {
        mkdirSync(resolve(__dirname, 'docs'), { recursive: true });
        copyFileSync(
          resolve(__dirname, 'legacy/physics.worker.js'),
          resolve(__dirname, 'docs/legacy/physics.worker.js')
        );
        // INV-040: the legacy page's NHATS list ships as a committed snapshot, copied byte-for-byte.
        for (const name of ['nhats-snapshot.json', 'nhats-snapshot.provenance.json']) {
          copyFileSync(resolve(__dirname, 'legacy', name), resolve(__dirname, 'docs/legacy', name));
        }
      },
    },
    {
      name: 'copy-lambert-screen-cache',
      writeBundle() {
        mkdirSync(resolve(__dirname, 'docs'), { recursive: true });
        copyFileSync(
          resolve(__dirname, 'tests/fixtures/v2/lambert-screen-cache.json'),
          resolve(__dirname, 'docs/lambert-screen-cache.json')
        );
      },
      configureServer(server) {
        server.middlewares.use('/asteroid-mining-planner/lambert-screen-cache.json', (_req, res) => {
          createReadStream(resolve(__dirname, 'tests/fixtures/v2/lambert-screen-cache.json'))
            .on('error', () => {
              res.statusCode = 404;
              res.end('cache not found');
            })
            .on('open', () => {
              res.setHeader('Content-Type', 'application/json');
            })
            .pipe(res);
        });
      },
    },
    {
      name: 'copy-fidelity-tier-assignments',
      writeBundle() {
        mkdirSync(resolve(__dirname, 'docs'), { recursive: true });
        copyFileSync(
          resolve(__dirname, 'tools/slice18-research/tier-sizing-per-body.json'),
          resolve(__dirname, 'docs/tier-sizing-per-body.json'),
        );
      },
      configureServer(server) {
        server.middlewares.use('/asteroid-mining-planner/tier-sizing-per-body.json', (_req, res) => {
          createReadStream(resolve(__dirname, 'tools/slice18-research/tier-sizing-per-body.json'))
            .on('error', () => { res.statusCode = 404; res.end('tier artifact not found'); })
            .on('open', () => { res.setHeader('Content-Type', 'application/json'); })
            .pipe(res);
        });
      },
    },
    {
      name: 'copy-nojekyll',
      writeBundle() {
        mkdirSync(resolve(__dirname, 'docs'), { recursive: true });
        // Create an empty .nojekyll file in docs/ so GitHub Pages does not
        // apply Jekyll processing to the published static asset tree.
        writeFileSync(resolve(__dirname, 'docs/.nojekyll'), '');
      },
    },
  ],
});
