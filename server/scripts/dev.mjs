#!/usr/bin/env node
/**
 * Development runner for the API.
 *
 * Nest's dependency injection reads `design:paramtypes` from the decorator
 * metadata that the TypeScript compiler emits (`emitDecoratorMetadata`).
 * `tsx`/esbuild does NOT emit that metadata, so `tsx watch src/main.ts` boots
 * the app with `undefined` constructor dependencies (e.g. JwtAuthGuard's
 * Reflector) and every guarded request fails. This runner therefore compiles
 * with `tsc` and runs the compiled output instead: `tsc --watch` rebuilds on
 * change and `node --watch` restarts the server when `dist` changes.
 */
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const npx = isWindows ? 'npx.cmd' : 'npx';

// Fail fast on a real type error instead of starting against stale output.
const initialBuild = spawnSync(npx, ['tsc', '-p', 'tsconfig.json'], {
  cwd: serverDir,
  stdio: 'inherit',
  shell: isWindows,
});
if (initialBuild.status !== 0) process.exit(initialBuild.status ?? 1);

const children = [];
const run = (command, args) => {
  const child = spawn(command, args, { cwd: serverDir, stdio: 'inherit', shell: isWindows });
  children.push(child);
  return child;
};

run(npx, ['tsc', '-p', 'tsconfig.json', '--watch', '--preserveWatchOutput']);
run(process.execPath, ['--watch', 'dist/main.js']);

let stopping = false;
const stop = (code) => {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  setTimeout(() => process.exit(code), 300).unref();
};

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
for (const child of children) {
  child.on('exit', (code) => {
    if (!stopping) stop(code ?? 1);
  });
}
