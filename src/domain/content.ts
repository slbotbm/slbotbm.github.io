import * as Schema from 'effect/Schema';

// Markdown is compiled into nodes before Effect UI renders each static page.
export type ContentNode =
  | { readonly _tag: 'Text'; readonly value: string }
  | {
      readonly _tag: 'Element';
      readonly tagName: string;
      readonly attributes: Readonly<Record<string, string>>;
      readonly children: ReadonlyArray<ContentNode>;
    };

export const ContentNode: Schema.Codec<ContentNode> = Schema.suspend(() =>
  Schema.Union([
    Schema.TaggedStruct('Text', { value: Schema.String }),
    Schema.TaggedStruct('Element', {
      tagName: Schema.String,
      attributes: Schema.Record(Schema.String, Schema.String),
      children: Schema.Array(ContentNode),
    }),
  ]),
);

const NonEmptyString = Schema.String.check(Schema.isMinLength(1));

export const Frontmatter = Schema.Struct({
  title: NonEmptyString,
  description: NonEmptyString,
  pubDate: Schema.DateFromString,
  updatedDate: Schema.optionalKey(Schema.DateFromString),
  heroImage: Schema.optionalKey(NonEmptyString),
});

export const PostSummary = Schema.Struct({
  slug: Schema.String,
  title: Schema.String,
  description: Schema.String,
  pubDate: Schema.String,
  pubDateLabel: Schema.String,
  updatedDate: Schema.optionalKey(Schema.String),
  updatedDateLabel: Schema.optionalKey(Schema.String),
  heroImage: Schema.optionalKey(Schema.String),
});
export type PostSummary = typeof PostSummary.Type;

export const Post = Schema.Struct({
  ...PostSummary.fields,
  body: Schema.Array(ContentNode),
});
export type Post = typeof Post.Type;

export const Page = Schema.Union([
  Schema.TaggedStruct('Home', { posts: Schema.Array(PostSummary) }),
  Schema.TaggedStruct('Posts', { posts: Schema.Array(PostSummary) }),
  Schema.TaggedStruct('About', {}),
  Schema.TaggedStruct('Post', { post: Post }),
  Schema.TaggedStruct('NotFound', {}),
]);
export type Page = typeof Page.Type;

export const postPath = (slug: string) => `/blog/${slug.split('/').map(encodeURIComponent).join('/')}/`;
