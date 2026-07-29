import { getCollection, type CollectionEntry } from "astro:content";

export type Post = CollectionEntry<"posts">;

export function withBase(path: string) {
  if (
    !path
    || path.startsWith("#")
    || path.startsWith("data:")
    || /^(?:[a-z]+:)?\/\//i.test(path)
  ) {
    return path;
  }

  const base = import.meta.env.BASE_URL.endsWith("/")
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;

  if (base !== "/" && path.startsWith(base)) return path;
  return `${base}${path.replace(/^\/+/, "")}`;
}

export async function getPosts() {
  return (await getCollection("posts"))
    .sort((a, b) => b.data.publishedAt.localeCompare(a.data.publishedAt));
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export function tagUrl(tag: string) {
  return withBase(`/tags/${encodeURIComponent(tag)}/`);
}

export function postUrl(id: string) {
  return withBase(`/posts/${id}/`);
}

export function seriesUrl(slug: string) {
  return withBase(`/series/${encodeURIComponent(slug)}/`);
}

export function pluralRu(value: number, forms: [string, string, string]) {
  const mod100 = value % 100;
  const mod10 = value % 10;

  if (mod100 >= 11 && mod100 <= 19) return forms[2];
  if (mod10 === 1) return forms[0];
  if (mod10 >= 2 && mod10 <= 4) return forms[1];
  return forms[2];
}

export function getTags(posts: Post[]) {
  const tags = new Map<string, number>();

  for (const post of posts) {
    for (const tag of post.data.tags) {
      tags.set(tag, (tags.get(tag) ?? 0) + 1);
    }
  }

  return [...tags.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ru"));
}
