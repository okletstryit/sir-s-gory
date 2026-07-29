import { getPosts, postUrl, withBase } from "../../lib/content";

export const prerender = true;

export async function GET() {
  const posts = await getPosts();
  const records = posts.map((post) => ({
    id: post.id,
    url: postUrl(post.id),
    title: post.data.title,
    excerpt: post.data.excerpt,
    date: new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(post.data.date)),
    country: post.data.country,
    tags: post.data.tags,
    image: post.data.images[0] ? withBase(post.data.images[0]) : undefined,
    pointCount: post.data.locations.length,
  }));

  return new Response(JSON.stringify({ records }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
