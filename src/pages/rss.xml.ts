import type { APIRoute } from 'astro';
import { site, url } from '../site';
import { getPosts, postUrl } from '../lib/posts';

function xml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export const GET: APIRoute = async ({ site: origin }) => {
  const absolute = (path: string) => xml(new URL(path, origin).href);
  const items = (await getPosts()).map(post => {
    const link = absolute(postUrl(post));
    return `<item>
      <title>${xml(post.data.title)}</title>
      <description>${xml(post.data.description)}</description>
      <category>${xml(post.data.category)}</category>
      <link>${link}</link>
      <guid>${link}</guid>
      <pubDate>${post.data.date.toUTCString()}</pubDate>
    </item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>${xml(site.title)}</title>
  <link>${absolute(url())}</link>
  <description>${xml(site.bio)}</description>
  <language>zh-CN</language>
  ${items.join('\n')}
</channel></rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
