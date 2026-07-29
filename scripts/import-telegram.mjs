import { load } from "cheerio";
import TurndownService from "turndown";
import {
  mkdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const channel = process.env.TELEGRAM_CHANNEL ?? "sir_s_gory";
const contentDir = path.join(root, "src/content/posts");
const mediaRoot = path.join(root, "public/media");
const brandDir = path.join(root, "public/brand");
const statePath = path.join(root, ".import-state.json");

const series = [
  {
    slug: "сербия",
    country: "Сербия",
    firstId: 1410,
    lastId: 1579,
    before: 1590,
    exclude: new Set([1495]),
  },
  {
    slug: "черногория",
    country: "Черногория",
    firstId: 5409,
    lastId: 5634,
    before: 5640,
    exclude: new Set([5633]),
  },
];

const turndown = new TurndownService({
  bulletListMarker: "–",
  emDelimiter: "_",
  strongDelimiter: "**",
});

turndown.addRule("telegramBreak", {
  filter: "br",
  replacement: () => "\n",
});

turndown.addRule("telegramCode", {
  filter: "code",
  replacement: (content) => `\`${content.trim()}\``,
});

function normalizeTag(value) {
  return value
    .replace(/^#/, "")
    .replace(/@[\w_]+$/u, "")
    .trim()
    .toLocaleLowerCase("ru-RU");
}

function tagPath(tag) {
  return `/tags/${encodeURIComponent(tag)}/`;
}

function uniquePairs(pairs) {
  const seen = new Set();
  return pairs.filter(([lat, lng]) => {
    const key = `${lat},${lng}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractCoordinates(text) {
  const matches = [
    ...text.matchAll(
      /(?<!\d)(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})(?!\d)/gu,
    ),
  ];

  return uniquePairs(
    matches
      .map((match) => [Number(match[1]), Number(match[2])])
      .filter(([lat, lng]) => (
        lat >= -90
        && lat <= 90
        && lng >= -180
        && lng <= 180
      )),
  );
}

function cleanText(value) {
  return value
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function makeTitle(text) {
  const normalized = cleanText(text)
    .replace(/^VIEW IN TELEGRAM\s*/i, "")
    .replace(/^[\d:]+\s+This media is not supported in your browser\s*/i, "");
  const firstParagraph = normalized.split(/\n\n+/)[0] ?? normalized;
  const firstSentence = firstParagraph.match(/^.{12,105}?[.!?](?:\s|$)/u)?.[0]
    ?? firstParagraph;
  const title = firstSentence
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/u, "")
    .trim();

  return title.length > 92
    ? `${title.slice(0, 89).trimEnd()}…`
    : title;
}

function makeExcerpt(text) {
  const value = cleanText(text).replace(/\s+/g, " ");
  return value.length > 230
    ? `${value.slice(0, 227).trimEnd()}…`
    : value;
}

function safeJson(value) {
  return JSON.stringify(value).replace(/\u2028|\u2029/g, "");
}

async function fetchHtml(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; SirSGoryArchive/1.0)",
      "Accept-Language": "ru,en;q=0.8",
    },
  });

  if (!response.ok) {
    throw new Error(`Telegram returned ${response.status} for ${url}`);
  }

  return response.text();
}

function resolveMediaUrl(url) {
  if (url.startsWith("//")) return `https:${url}`;
  return url;
}

function collectMediaUrls($, wrap) {
  const urls = [];

  wrap.find(".tgme_widget_message_photo_wrap").each((_, element) => {
    const style = $(element).attr("style") ?? "";
    const match = style.match(/background-image:url\(['"]?([^'")]+)['"]?\)/u);
    if (match?.[1]) urls.push(resolveMediaUrl(match[1]));
  });

  wrap.find("video[poster]").each((_, element) => {
    const poster = $(element).attr("poster");
    if (poster) urls.push(resolveMediaUrl(poster));
  });

  return [...new Set(urls)];
}

function parsePage(html) {
  const $ = load(html);
  const posts = [];

  $(".tgme_widget_message_wrap").each((_, node) => {
    const wrap = $(node);
    const message = wrap.find(".js-widget_message").first();
    const dataPost = message.attr("data-post");
    const time = wrap.find("time[datetime]").last().attr("datetime");
    const textNode = wrap.find(".tgme_widget_message_text.js-message_text").first();

    if (!dataPost || !time || !textNode.length) return;

    const id = Number(dataPost.split("/").at(-1));
    const date = time.slice(0, 10);
    const tags = [];
    const textClone = textNode.clone();

    textClone.find('a[href*="?q=%23"]').each((__, anchor) => {
      const element = $(anchor);
      const tag = normalizeTag(element.text());
      if (!tag) return;
      tags.push(tag);
      element.attr("href", tagPath(tag));
    });

    textClone.find("a").each((__, anchor) => {
      const element = $(anchor);
      const href = element.attr("href");
      if (href?.startsWith("/") && !href.startsWith("/tags/")) {
        element.attr("href", `https://t.me${href}`);
      }
    });

    const plainText = cleanText(textNode.text());
    const locations = extractCoordinates(plainText);

    posts.push({
      id,
      date,
      time,
      title: makeTitle(plainText),
      excerpt: makeExcerpt(plainText),
      plainText,
      body: cleanText(turndown.turndown(textClone.html() ?? "")),
      tags: [...new Set(tags)],
      locations,
      mediaUrls: collectMediaUrls($, wrap),
      telegramUrl: `https://t.me/${channel}/${id}`,
    });
  });

  const before = Number($("[data-before]").first().attr("data-before"));
  return { posts, before: Number.isFinite(before) ? before : undefined };
}

async function downloadMedia(post) {
  if (!post.mediaUrls.length) return [];

  const targetDir = path.join(mediaRoot, String(post.id));
  await mkdir(targetDir, { recursive: true });

  return Promise.all(
    post.mediaUrls.map(async (url, index) => {
      const response = await fetch(url, {
        headers: { Referer: "https://t.me/" },
      });
      if (!response.ok) {
        console.warn(`Skipping media ${url}: ${response.status}`);
        return null;
      }

      const contentType = response.headers.get("content-type") ?? "";
      const extension = contentType.includes("png")
        ? "png"
        : contentType.includes("webp")
          ? "webp"
          : "jpg";
      const fileName = `${String(index + 1).padStart(2, "0")}.${extension}`;
      await writeFile(
        path.join(targetDir, fileName),
        Buffer.from(await response.arrayBuffer()),
      );
      return `/media/${post.id}/${fileName}`;
    }),
  ).then((items) => items.filter(Boolean));
}

function toMarkdown(post, images) {
  const locations = post.locations.map(([lat, lng], index) => ({
    lat,
    lng,
    label: post.locations.length > 1
      ? `${post.title} · точка ${index + 1}`
      : post.title,
  }));

  return `---
telegramId: ${post.id}
title: ${safeJson(post.title)}
date: ${safeJson(post.date)}
publishedAt: ${safeJson(post.time)}
country: ${safeJson(post.country)}
series: ${safeJson(post.series)}
telegramUrl: ${safeJson(post.telegramUrl)}
excerpt: ${safeJson(post.excerpt)}
tags: ${safeJson(post.tags)}
locations: ${safeJson(locations)}
images: ${safeJson(images)}
---

${post.body}
`;
}

async function importLogo() {
  const html = await fetchHtml(`https://t.me/s/${channel}`);
  const $ = load(html);
  const logoUrl = $('meta[property="og:image"]').attr("content");
  if (!logoUrl) return;

  const response = await fetch(resolveMediaUrl(logoUrl));
  if (!response.ok) return;

  await mkdir(brandDir, { recursive: true });
  await writeFile(
    path.join(brandDir, "channel-avatar.jpg"),
    Buffer.from(await response.arrayBuffer()),
  );
}

async function main() {
  await Promise.all([
    mkdir(contentDir, { recursive: true }),
    mkdir(mediaRoot, { recursive: true }),
    importLogo(),
  ]);

  const collected = new Map();

  for (const item of series) {
    let cursor = item.before;
    let reachedStart = false;

    while (cursor && !reachedStart) {
      const url = `https://t.me/s/${channel}?before=${cursor}`;
      console.log(`Reading ${item.country}: ${url}`);
      const { posts, before } = parsePage(await fetchHtml(url));

      for (const post of posts) {
        if (post.id < item.firstId) reachedStart = true;
        if (
          post.id >= item.firstId
          && post.id <= item.lastId
          && !item.exclude.has(post.id)
        ) {
          collected.set(post.id, {
            ...post,
            country: item.country,
            series: item.slug,
            tags: [...new Set([...post.tags, item.slug])],
          });
        }
      }

      if (!before || before >= cursor) break;
      cursor = before;
    }
  }

  const posts = [...collected.values()].sort((a, b) => a.id - b.id);
  for (const post of posts) {
    console.log(`Importing ${post.id}: ${post.title}`);
    const images = await downloadMedia(post);
    await writeFile(
      path.join(contentDir, `${post.id}.md`),
      toMarkdown(post, images),
      "utf8",
    );
  }

  let previous = {};
  try {
    previous = JSON.parse(await readFile(statePath, "utf8"));
  } catch {
    // First import.
  }

  await writeFile(
    statePath,
    `${JSON.stringify({
      ...previous,
      channel,
      series: series.map((item) => ({
        slug: item.slug,
        firstId: item.firstId,
        lastId: item.lastId,
      })),
      importedAt: new Date().toISOString(),
      postIds: posts.map((post) => post.id),
    }, null, 2)}\n`,
  );

  console.log(`Done: ${posts.length} posts imported.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
