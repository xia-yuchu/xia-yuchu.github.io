import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from '../site';
import { countWords, minutes } from './text';

export type Post = CollectionEntry<'posts'>;

export async function getPosts() {
  return (await getCollection('posts')).sort((a,b) =>
    b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id, 'zh-CN'));
}

export const postUrl = (post: Post) => url('posts/' + post.id + '/');
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
export const dateLabel = (date: Date) => isoDate(date).replaceAll('-', '.');

export const plainText = (post: Post) => (post.body ?? '')
  .replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1')
  .replace(/^```.*$/gm, '')
  .replace(/[#>*_`~]/g, '')
  .replace(/\s+/g, ' ').trim();
export const readingTime = (post: Post) => Math.max(1, minutes(countWords(plainText(post))));
