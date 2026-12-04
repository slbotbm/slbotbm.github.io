import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Layer from 'effect/Layer';
import * as Path from 'effect/Path';
import * as Schema from 'effect/Schema';
import * as Yaml from 'effect/encoding/Yaml';
import * as NodeServices from '@effect/platform-node/NodeServices';
import { Frontmatter, type Post } from '../domain/content.ts';
import { ContentError, MarkdownCompiler, MarkdownLive } from './markdown.ts';

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
});

export const parsePost = (source: string, path: string, slug: string) => Effect.gen(function* () {
  const compiler = yield* MarkdownCompiler;
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  if (!match) {
    return yield* new ContentError({ path, message: 'Expected YAML frontmatter between --- delimiters' });
  }
  const raw = yield* Effect.fromResult(Yaml.parse(match[1])).pipe(
    Effect.mapError((cause) => new ContentError({ path, message: 'Invalid YAML frontmatter', cause })),
  );
  // Legacy English dates otherwise use the build machine's local timezone.
  const normalizeDate = (value: unknown) => typeof value === 'string' && /^[A-Za-z]+ \d{1,2} \d{4}$/.test(value)
    ? `${value} UTC` : value;
  const input = typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? { ...raw,
        pubDate: normalizeDate('pubDate' in raw ? raw.pubDate : undefined),
        ...('updatedDate' in raw ? { updatedDate: normalizeDate(raw.updatedDate) } : {}),
      }
    : raw;
  const metadata = yield* Schema.decodeUnknownEffect(Frontmatter, { errors: 'all' })(input).pipe(
    Effect.mapError((cause) => new ContentError({ path, message: 'Invalid post metadata', cause })),
  );
  const body = yield* compiler.compile(source.slice(match[0].length), path);
  return {
    slug, title: metadata.title, description: metadata.description,
    pubDate: metadata.pubDate.toISOString(),
    pubDateLabel: dateFormatter.format(metadata.pubDate),
    ...(metadata.updatedDate ? {
      updatedDate: metadata.updatedDate.toISOString(),
      updatedDateLabel: dateFormatter.format(metadata.updatedDate),
    } : {}),
    ...(metadata.heroImage ? { heroImage: metadata.heroImage } : {}),
    body,
  } satisfies Post;
});

export const loadPosts = (directory = 'src/content/blog') => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = path.resolve(directory);
  const files = yield* fs.readDirectory(root, { recursive: true });
  const unsupported = files.find((file) => file.endsWith('.mdx'));
  if (unsupported) {
    return yield* new ContentError({ path: unsupported, message: 'Use .md with Effect UI components instead of MDX' });
  }
  const posts = yield* Effect.forEach(files.filter((file) => file.endsWith('.md')).sort(), (file) => {
    const fullPath = path.join(root, file);
    const slug = file.replaceAll(path.sep, '/').replace(/\.md$/, '').split('/')
      .map((part) => part.toLowerCase().replace(/[^\p{L}\p{N}_-]/gu, '-').replace(/^-+|-+$/g, ''))
      .join('/');
    return fs.readFileString(fullPath).pipe(
      Effect.flatMap((source) => parsePost(source, fullPath, slug)),
    );
  }, { concurrency: 8 });
  const slugs = new Set<string>();
  for (const post of posts) {
    if (!post.slug || post.slug.split('/').some((part) => !part) || slugs.has(post.slug)) {
      return yield* new ContentError({ path: root, message: `Empty or duplicate post slug: ${post.slug}` });
    }
    slugs.add(post.slug);
  }
  posts.sort((a, b) => b.pubDate.localeCompare(a.pubDate) || a.slug.localeCompare(b.slug));
  yield* Effect.logInfo(`Validated and compiled ${posts.length} post(s)`);
  return posts;
}).pipe(
  Effect.mapError((cause) => cause instanceof ContentError
    ? cause
    : new ContentError({ path: directory, message: 'Could not read post content', cause })),
  Effect.withSpan('content.load'),
);

export class PostRepository extends Context.Service<PostRepository, {
  readonly posts: ReadonlyArray<Post>;
}>()('site/PostRepository') {}

export const ContentLive = Layer.effect(PostRepository,
  loadPosts().pipe(Effect.map((posts) => ({ posts }))),
).pipe(Layer.provide(Layer.merge(NodeServices.layer, MarkdownLive)));
