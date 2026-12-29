import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const articles = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string().max(45),
    description: z.string().min(40).max(130),
    order: z.number(),
    group: z.enum(['申告が必要か', '準備と期限', '事業として続ける', '控除で損をしない']),
    updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    answer: z.string(),
    tool: z.enum(['hantei', 'zeigaku', 'iryohi']).optional(),
    ads: z.array(z.string()).default([]),
    sources: z.array(z.object({ name: z.string(), url: z.url() })).min(1),
  }),
});
export const collections = { articles };
