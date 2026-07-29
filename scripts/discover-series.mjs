import { load } from "cheerio";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const channel = process.env.TELEGRAM_CHANNEL ?? "sir_s_gory";
const cutoff = process.env.CUTOFF_DATE ?? "2024-07-30";
const outputPath = path.join(root, ".series-discovery.json");

function cleanText(value) {
  return value
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeTag(value) {
  return value
    .replace(/^#/, "")
    .replace(/@[\w_]+$/u, "")
    .trim()
    .toLocaleLowerCase("ru-RU");
}

function extractCoordinates(text) {
  return [...text.matchAll(
    /(?<!\d)(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})(?!\d)/gu,
  )].map((match) => [Number(match[1]), Number(match[2])]);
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

    const tags = [];
    textNode.find('a[href*="?q=%23"]').each((__, anchor) => {
      const tag = normalizeTag($(anchor).text());
      if (tag) tags.push(tag);
    });

    const text = cleanText(textNode.text());
    posts.push({
      id: Number(dataPost.split("/").at(-1)),
      date: time.slice(0, 10),
      publishedAt: time,
      tags: [...new Set(tags)],
      coordinates: extractCoordinates(text),
      text,
    });
  });

  const before = Number($("[data-before]").first().attr("data-before"));
  return { posts, before: Number.isFinite(before) ? before : undefined };
}

async function main() {
  const collected = new Map();
  let cursor;
  let reachedCutoff = false;
  let page = 0;

  while (!reachedCutoff) {
    const url = cursor
      ? `https://t.me/s/${channel}?before=${cursor}`
      : `https://t.me/s/${channel}`;
    const { posts, before } = parsePage(await fetchHtml(url));
    page += 1;

    for (const post of posts) {
      if (post.date < cutoff) reachedCutoff = true;
      if (post.date >= cutoff) collected.set(post.id, post);
    }

    console.log(
      `Page ${page}: ${posts.at(0)?.date ?? "—"} → ${posts.at(-1)?.date ?? "—"}`
    );

    if (!before || before >= (cursor ?? Number.POSITIVE_INFINITY)) break;
    cursor = before;
  }

  const posts = [...collected.values()].sort((a, b) => a.id - b.id);
  await writeFile(
    outputPath,
    `${JSON.stringify({ channel, cutoff, discoveredAt: new Date().toISOString(), posts }, null, 2)}\n`,
  );

  console.log(`Saved ${posts.length} posts to ${outputPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
