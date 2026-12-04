import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '../consts.ts';
import { postPath, type Page, type Post } from '../domain/content.ts';

export const escapeXml = (text: string) => text.replace(/[<>&"']/g, (char) => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
})[char]!);

export const pageEntries = (posts: ReadonlyArray<Post>): ReadonlyArray<readonly [string, Page]> => {
  const summaries = posts.map(({ body: _body, ...summary }) => summary);
  return [
    ['/', { _tag: 'Home', posts: summaries }],
    ['/blog/', { _tag: 'Posts', posts: summaries }],
    ['/about/', { _tag: 'About' }],
    ...posts.map((post) => [postPath(post.slug), { _tag: 'Post', post }] as const),
  ];
};

export const siteDocuments = (posts: ReadonlyArray<Post>): Readonly<Record<string, string>> => {
  const url = (path: string) => escapeXml(new URL(path, SITE_URL).href);
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${escapeXml(SITE_TITLE)}</title><description>${escapeXml(SITE_DESCRIPTION)}</description>
<link>${url('/')}</link><language>en</language>
<atom:link href="${url('/rss.xml')}" rel="self" type="application/rss+xml"/>
${posts.map((post) => `<item><title>${escapeXml(post.title)}</title><description>${escapeXml(post.description)}</description><link>${url(postPath(post.slug))}</link><guid isPermaLink="true">${url(postPath(post.slug))}</guid><pubDate>${new Date(post.pubDate).toUTCString()}</pubDate></item>`).join('\n')}
</channel></rss>`;
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pageEntries(posts).map(([path, page]) => `<url><loc>${url(path)}</loc>${page._tag === 'Post' ? `<lastmod>${page.post.updatedDate ?? page.post.pubDate}</lastmod>` : ''}</url>`).join('\n')}
</urlset>`;
  return {
    'rss.xml': rss,
    'sitemap-0.xml': sitemap,
    'sitemap-index.xml': `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${url('/sitemap-0.xml')}</loc></sitemap></sitemapindex>`,
    'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap-index.xml\n`,
    '.nojekyll': '',
  };
};
