import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';

/** After a build, writes dist/sw.js with a list of every file the app needs offline. */
export function offline(): Plugin {
  let outDir = 'dist';
  return {
    name: 'offline-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      // The worker build also calls this; only the finished app has index.html.
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
        .map((entry) => join(entry.parentPath, entry.name))
        .sort();
      if (!files.some((file) => file.endsWith('index.html'))) return;

      // Any change to any file gives the cache a new name, which replaces the old one.
      const hash = createHash('sha256');
      for (const file of files) hash.update(readFileSync(file));
      const urls = files.map((file) => `/${relative(outDir, file).replaceAll('\\', '/')}`);

      const script = readFileSync('sw.template.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(urls, null, 2));
      writeFileSync(join(outDir, 'sw.js'), script);
    },
  };
}
