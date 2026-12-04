import * as Schema from 'effect/Schema';
import * as Head from 'effect/ui/Head';
import * as Html from 'effect/ui/html/Html';
import * as HtmlHead from 'effect/ui/html/HtmlHead';
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '../consts.ts';
import { Page, postPath, type PostSummary } from '../domain/content.ts';
import { renderContent } from './markdown.ts';

const postList = (h: Html.H<never>, posts: ReadonlyArray<PostSummary>) =>
  h.ul.class('post-list').children(...posts.map((post) =>
    h.li.key(post.slug).children(
      h.time.attr('datetime', post.pubDate).children(post.pubDateLabel),
      h.a.attr('href', postPath(post.slug)).children(post.title),
    ),
  ));

const pagePath = (page: Page): string => {
  switch (page._tag) {
    case 'Home': return '/';
    case 'Posts': return '/blog/';
    case 'About': return '/about/';
    case 'Post': return postPath(page.post.slug);
    case 'NotFound': return '/404.html';
  }
};

const pageTitle = (page: Page): string => {
  switch (page._tag) {
    case 'Home': return SITE_TITLE;
    case 'Posts': return `Posts · ${SITE_TITLE}`;
    case 'About': return `About · ${SITE_TITLE}`;
    case 'Post': return page.post.title;
    case 'NotFound': return `Page not found · ${SITE_TITLE}`;
  }
};

export const App = Html.component({
  name: 'Site',
  props: Schema.Struct({ page: Page }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: ({ props: { page } }) => {
    const description = page._tag === 'Post' ? page.post.description
      : page._tag === 'About' ? 'About Rimuksh Kansal' : SITE_DESCRIPTION;
    const url = new URL(pagePath(page), SITE_URL).href;
    return [
      Head.title(pageTitle(page)),
      HtmlHead.lang('en'),
      HtmlHead.meta({ name: 'description', content: description }),
      HtmlHead.meta({ name: 'generator', content: 'Effect UI' }),
      HtmlHead.meta({ property: 'og:type', content: page._tag === 'Post' ? 'article' : 'website' }),
      HtmlHead.meta({ property: 'og:url', content: url }),
      HtmlHead.meta({ property: 'og:title', content: pageTitle(page) }),
      HtmlHead.meta({ property: 'og:description', content: description }),
      HtmlHead.meta({ name: 'twitter:card', content: 'summary_large_image' }),
      HtmlHead.link({ rel: 'canonical', href: url }),
      HtmlHead.link({ rel: 'sitemap', href: '/sitemap-index.xml' }),
      HtmlHead.link({ rel: 'alternate', type: 'application/rss+xml', href: '/rss.xml' }),
      ...(page._tag === 'NotFound' ? [HtmlHead.meta({ name: 'robots', content: 'noindex' })] : []),
    ];
  },
  view: (h) => {
    const { page } = h.props;
    const active = page._tag === 'Home' ? '/' : page._tag === 'About' ? '/about/'
      : page._tag === 'NotFound' ? '' : '/blog/';
    const navigation = h.header(h.nav.attr('aria-label', 'Main navigation').children(
      h.a.class('site-title').attr('href', '/').children(SITE_TITLE),
      h.div.class('links').children(...[
        ['/', 'Home'], ['/blog/', 'Posts'], ['/about/', 'About'],
      ].map(([href, label]) => h.a.attr('href', href)
        .attr('aria-current', active === href ? 'page' : undefined)
        .class(active === href && 'active').children(label))),
    ));
    const content = () => {
      switch (page._tag) {
        case 'Home': return h.main(
          h.h1('Welcome'), h.p('This is my site for various stuff.'),
          h.h2('Recent posts'), postList(h, page.posts),
        );
        case 'Posts': return h.main(h.h1('Posts'), postList(h, page.posts));
        case 'About': return h.main(h.h1('About'), h.p('Nothing here yet.'));
        case 'NotFound': return h.main(
          h.h1('Page not found'), h.p('This page does not exist.'), h.a.attr('href', '/').children('Return home'),
        );
        case 'Post': return h.main.class('post').children(h.article(
          ...(page.post.heroImage ? [h.div.class('hero-image').children(
            h.img.attr('src', page.post.heroImage).attr('alt', '').attr('width', '1020'),
          )] : []),
          h.div.class('prose').children(
            h.div.class('title').children(
              h.div.class('date').children(
                h.time.attr('datetime', page.post.pubDate).children(page.post.pubDateLabel),
                ...(page.post.updatedDate && page.post.updatedDateLabel ? [h.div.class('last-updated-on').children(
                  'Last updated on ', h.time.attr('datetime', page.post.updatedDate)
                    .children(page.post.updatedDateLabel),
                )] : []),
              ),
              h.h1(page.post.title), h.hr,
            ),
            ...page.post.body.map((node) => renderContent(h, node)),
          ),
        ));
      }
    };
    return h.div(navigation, content());
  },
});
