import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categories } from './site';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string().trim().min(1),
    date: z.coerce.date(),
    category: z.enum(categories),
    description: z.string().trim().min(1),
    cover: z.string().optional(),
  }),
});

export const collections = { posts };
