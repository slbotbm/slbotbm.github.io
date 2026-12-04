import * as Context from 'effect/Context';
import * as Data from 'effect/Data';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type { Root, RootContent } from 'hast';
import { find, html } from 'property-information';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import type { ContentNode } from '../domain/content.ts';

export class ContentError extends Data.TaggedError('ContentError')<{
  readonly path: string;
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class MarkdownCompiler extends Context.Service<MarkdownCompiler, {
  readonly compile: (source: string, path: string) => Effect.Effect<ReadonlyArray<ContentNode>, ContentError>;
}>()('site/MarkdownCompiler') {}

// Only parser-produced nodes are rendered; raw HTML in Markdown is omitted.
const compileNodes = (nodes: ReadonlyArray<RootContent>): ReadonlyArray<ContentNode> =>
  nodes.flatMap((node): Array<ContentNode> => {
    if (node.type === 'text') return [{ _tag: 'Text', value: node.value }];
    if (node.type !== 'element') return [];
    const attributes: Record<string, string> = {};
    for (const [key, value] of Object.entries(node.properties)) {
      if (value === undefined || value === null || value === false) continue;
      attributes[find(html, key).attribute] = Array.isArray(value)
        ? value.join(' ')
        : value === true ? '' : String(value);
    }
    return [{
      _tag: 'Element', tagName: node.tagName, attributes,
      children: compileNodes(node.children),
    }];
  });

export const MarkdownLive = Layer.sync(MarkdownCompiler, () => {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype)
    .use(rehypeKatex)
    .use(rehypeHighlight, { detect: false });

  return {
    compile: (source, path) => Effect.tryPromise({
      try: async () => compileNodes((await processor.run(processor.parse(source)) as Root).children),
      catch: (cause) => new ContentError({ path, message: 'Could not compile Markdown', cause }),
    }).pipe(Effect.withSpan('content.compile', { attributes: { path } })),
  };
});
