import { resolve } from 'node:path';
import * as Effect from 'effect/Effect';
import { plugin } from 'effect/ui/html/HtmlServerVite';
import { defineConfig, type Plugin } from 'vite';
import { siteDocuments } from './src/build/documents.ts';
import { SITE_URL } from './src/consts.ts';
import { ContentLive, PostRepository } from './src/services/content.ts';

const contentPlugin = (): Plugin => ({
  name: 'site-content',
  async generateBundle() {
    if (this.environment.name !== 'client') return;
    const documents = await Effect.runPromise(Effect.gen(function* () {
      const { posts } = yield* PostRepository;
      return siteDocuments(posts);
    }).pipe(Effect.provide(ContentLive)));
    for (const [fileName, source] of Object.entries(documents)) {
      this.emitFile({ type: 'asset', fileName, source });
    }
  },
  configureServer(server) {
    const contentDirectory = resolve('src/content/blog');
    server.watcher.add(contentDirectory);
    const reload = (file: string) => {
      if (!file.startsWith(`${contentDirectory}/`)) return;
      // Markdown is read through FileSystem, so invalidate the server entry too.
      const ssr = server.environments.ssr;
      ssr.moduleGraph.invalidateAll();
      server.ws.send({ type: 'full-reload' });
    };
    server.watcher.on('add', reload).on('change', reload).on('unlink', reload);
  },
});

export default defineConfig({
  base: '/',
  plugins: [contentPlugin(), plugin({ entry: '/src/entry.server.ts', origin: SITE_URL })],
});
