import type { Post } from "./content";

export type SeriesInfo = {
  slug: string;
  title: string;
  country: string;
  posts: Post[];
  firstDate: string;
  lastDate: string;
  pointCount: number;
  cover?: string;
  excerpt: string;
};

const TITLES: Record<string, string> = {
  сербия: "Сербия",
  черногория: "Черногория",
  москва_глазами_туриста: "Москва глазами туриста",
  тоже_поволжье: "Тоже Поволжье",
  албания: "Албания",
  галлотур: "Галлотур",
  садовое_кольцо: "Садовое кольцо пешком",
  плёс: "Плёс в несезон",
  музейные_каникулы: "Московские музейные каникулы",
  сибирь_начало: "Сибирь: начало",
  красноярск: "Красноярск",
  большая_засечная_черта: "Большая засечная черта",
  русский_север: "Русский Север",
  по_нерли: "По Нерли",
  волжско_уральская: "Волжско-Уральская поездка",
  кндр: "КНДР",
  владивосток: "Владивосток",
  гатчина: "Гатчина",
  казань: "Казань",
  саудовская_аравия: "Саудовская Аравия",
  филиалы_музеев: "Филиалы больших музеев",
  боровск: "Боровск",
  мещёра: "Мещёрская вылазка",
  тутаев: "Тутаев",
};

export function seriesTitle(slug: string) {
  if (TITLES[slug]) return TITLES[slug];
  const value = slug.replace(/_/gu, " ");
  return value.charAt(0).toLocaleUpperCase("ru-RU") + value.slice(1);
}

export function getSeries(posts: Post[]): SeriesInfo[] {
  const grouped = new Map<string, Post[]>();

  for (const post of posts) {
    const current = grouped.get(post.data.series) ?? [];
    current.push(post);
    grouped.set(post.data.series, current);
  }

  return [...grouped.entries()]
    .map(([slug, reverseChronologicalPosts]) => {
      const chronologicalPosts = reverseChronologicalPosts
        .slice()
        .sort((a, b) => a.data.publishedAt.localeCompare(b.data.publishedAt));
      const first = chronologicalPosts[0];
      const last = chronologicalPosts.at(-1)!;
      const coverPost = chronologicalPosts.find((post) => post.data.images[0]);

      return {
        slug,
        title: seriesTitle(slug),
        country: first.data.country,
        posts: chronologicalPosts,
        firstDate: first.data.date,
        lastDate: last.data.date,
        pointCount: chronologicalPosts.reduce(
          (total, post) => total + post.data.locations.length,
          0,
        ),
        cover: coverPost?.data.images[0],
        excerpt: first.data.excerpt,
      };
    })
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}
