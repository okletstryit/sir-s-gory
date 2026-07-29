import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const posts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/posts" }),
  schema: z.object({
    telegramId: z.number(),
    title: z.string(),
    date: z.string(),
    publishedAt: z.string(),
    country: z.string(),
    series: z.string(),
    telegramUrl: z.url(),
    excerpt: z.string(),
    tags: z.array(z.string()),
    locations: z.array(z.object({
      lat: z.number(),
      lng: z.number(),
      label: z.string(),
    })),
    images: z.array(z.string()),
  }),
});

export const collections = { posts };
