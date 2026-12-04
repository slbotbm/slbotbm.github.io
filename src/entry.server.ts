import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as HttpServerResponse from 'effect/http/HttpServerResponse';
import * as HtmlServer from 'effect/ui/html/HtmlServer';
import { document } from 'virtual:effect/ui/document';
import { pageEntries, siteDocuments } from './build/documents.ts';
import type { Page } from './domain/content.ts';
import { ContentLive, PostRepository } from './services/content.ts';
import { App } from './ui/App.ts';

const Pages = HttpRouter.use((router) => Effect.gen(function* () {
  const { posts } = yield* PostRepository;
  const pages = new Map(pageEntries(posts));
  const documents = siteDocuments(posts);
  yield* router.add('GET', '/*', (request) => Effect.gen(function* () {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const file = pathname.slice(1);
    if (Object.hasOwn(documents, file)) {
      return HttpServerResponse.text(documents[file], {
        contentType: file.endsWith('.xml') ? 'application/xml' : 'text/plain',
      });
    }
    const canonical = pathname.endsWith('/') ? pathname : `${pathname}/`;
    const knownPage = pages.get(canonical);
    if (knownPage && pathname !== canonical) {
      return HttpServerResponse.empty({ status: 301, headers: { location: canonical } });
    }
    const page: Page = knownPage ?? { _tag: 'NotFound' };
    const rendered = yield* HtmlServer.renderToHtml(App, { page });
    // A renderer error must fail prerendering, rather than publish an empty page.
    if (rendered.failures.length > 0) {
      yield* Effect.logError('Page rendering failed', canonical, rendered.failures);
      return HttpServerResponse.text('Page rendering failed', { status: 500 });
    }
    // The official document helper embeds state for hydration. Static pages
    // have no client root, so omit that script and its unused data.
    const html = document({ ...rendered, state: {} }).replace(
      '<script type="application/json" id="state">{}</script>', '',
    );
    return HttpServerResponse.text(html, {
      contentType: 'text/html', status: knownPage ? 200 : 404,
    });
  }));
}));

export default Pages.pipe(Layer.provide(ContentLive));

export const prerender = Effect.gen(function* () {
  const { posts } = yield* PostRepository;
  return [...pageEntries(posts).map(([path]) => path), '/404'];
}).pipe(Effect.provide(ContentLive));
