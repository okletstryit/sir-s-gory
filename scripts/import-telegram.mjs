import { load } from "cheerio";
import TurndownService from "turndown";
import {
  mkdir,
  readdir,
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
  {
    slug: "москва_глазами_туриста",
    country: "Россия",
    firstId: 5637,
    lastId: 5846,
    before: 5860,
    exclude: new Set([5765, 5787, 5825]),
  },
  {
    slug: "тоже_поволжье",
    country: "Россия",
    firstId: 5858,
    lastId: 5980,
    before: 5990,
    exclude: new Set([5911]),
  },
  {
    slug: "албания",
    country: "Албания",
    firstId: 5998,
    lastId: 6165,
    before: 6175,
    exclude: new Set(),
  },
  {
    slug: "галлотур",
    country: "Россия",
    firstId: 6182,
    lastId: 6456,
    before: 6465,
    exclude: new Set([6258, 6421, 6429, 6455]),
  },
  {
    slug: "садовое_кольцо",
    country: "Россия",
    firstId: 6495,
    lastId: 6617,
    before: 6625,
    exclude: new Set([6510, 6558, 6608, 6611, 6616]),
  },
  {
    slug: "плёс",
    country: "Россия",
    firstId: 6624,
    lastId: 6752,
    before: 6760,
    exclude: new Set([6704]),
  },
  {
    slug: "музейные_каникулы",
    country: "Россия",
    firstId: 6838,
    lastId: 7002,
    before: 7010,
    exclude: new Set([6871, 6880, 6889, 6951, 6983]),
  },
  {
    slug: "сибирь_начало",
    country: "Россия",
    firstId: 7012,
    lastId: 7272,
    before: 7280,
    exclude: new Set([7064, 7074, 7208, 7254]),
  },
  {
    slug: "красноярск",
    country: "Россия",
    firstId: 7406,
    lastId: 7615,
    before: 7625,
    exclude: new Set([7466, 7536, 7584]),
  },
  {
    slug: "большая_засечная_черта",
    country: "Россия",
    firstId: 7646,
    lastId: 7839,
    before: 7848,
    exclude: new Set([7662, 7703, 7706, 7746, 7799, 7835]),
  },
  {
    slug: "русский_север",
    country: "Россия",
    firstId: 7865,
    lastId: 8333,
    before: 8340,
    exclude: new Set([7874, 7921, 7980, 8047, 8090, 8164, 8205, 8262, 8330]),
  },
  {
    slug: "по_нерли",
    country: "Россия",
    firstId: 8343,
    lastId: 8431,
    before: 8440,
    exclude: new Set([8393]),
  },
  {
    slug: "волжско_уральская",
    country: "Россия",
    firstId: 8460,
    lastId: 8675,
    before: 8683,
    exclude: new Set([8500, 8567, 8607, 8626, 8631]),
  },
  {
    slug: "кндр",
    country: "КНДР",
    firstId: 8685,
    lastId: 8994,
    before: 9002,
    exclude: new Set([8723, 8797, 8855, 8919, 8989]),
  },
  {
    slug: "владивосток",
    country: "Россия",
    firstId: 9042,
    lastId: 9210,
    before: 9220,
    exclude: new Set([9072, 9131, 9200]),
  },
  {
    slug: "гатчина",
    country: "Россия",
    firstId: 9221,
    lastId: 9337,
    before: 9345,
    exclude: new Set([9233, 9288]),
  },
  {
    slug: "казань",
    country: "Россия",
    firstId: 9352,
    lastId: 9538,
    before: 9548,
    exclude: new Set([9393, 9448]),
  },
  {
    slug: "саудовская_аравия",
    country: "Саудовская Аравия",
    firstId: 9550,
    lastId: 9757,
    before: 9765,
    exclude: new Set([9613, 9621, 9651, 9667, 9715, 9731]),
  },
  {
    slug: "филиалы_музеев",
    country: "Россия",
    firstId: 9904,
    lastId: 10082,
    before: 10090,
    exclude: new Set([
      9911,
      9922,
      9942,
      9960,
      9961,
      9962,
      9965,
      9966,
      9975,
      9984,
      10005,
      10035,
      10045,
      10046,
      10051,
      10066,
      10076,
    ]),
  },
  {
    slug: "боровск",
    country: "Россия",
    firstId: 10165,
    lastId: 10286,
    before: 10295,
    exclude: new Set([10183, 10190, 10200, 10210, 10252, 10284]),
  },
  {
    slug: "мещёра",
    country: "Россия",
    firstId: 10354,
    lastId: 10466,
    before: 10475,
    exclude: new Set([10374, 10383, 10392, 10443]),
  },
  {
    slug: "тутаев",
    country: "Россия",
    firstId: 10527,
    lastId: 10584,
    before: 10592,
    exclude: new Set([10528, 10538, 10559, 10560, 10564]),
  },
];

const turndown = new TurndownService({
  bulletListMarker: "–",
  emDelimiter: "_",
  strongDelimiter: "**",
});

turndown.addRule("telegramBreak", {
  filter: "br",
  replacement: (_, node) => {
    if (node.previousSibling?.nodeName === "BR") return "";
    if (node.nextSibling?.nodeName === "BR") return "\n\n";
    if (
      ["BLOCKQUOTE", "DIV", "OL", "P", "PRE", "UL"].includes(
        node.previousSibling?.nodeName,
      )
      || ["BLOCKQUOTE", "DIV", "OL", "P", "PRE", "UL"].includes(
        node.nextSibling?.nodeName,
      )
    ) {
      return "\n\n";
    }
    return "\\\n";
  },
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

    textClone.find("b, em, i, span, strong").each((__, element) => {
      const inline = $(element);
      while (inline.contents().first().get(0)?.name === "br") {
        inline.before(inline.contents().first());
      }
      while (inline.contents().last().get(0)?.name === "br") {
        inline.after(inline.contents().last());
      }
      if (!inline.text().trim() && !inline.children().length) inline.remove();
    });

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

async function collectPosts({ quiet = false } = {}) {
  const collected = new Map();

  for (const item of series) {
    let cursor = item.before;
    let reachedStart = false;

    while (cursor && !reachedStart) {
      const url = `https://t.me/s/${channel}?before=${cursor}`;
      if (!quiet) console.log(`Reading ${item.country}: ${url}`);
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
            tags: [
              ...new Set([
                ...post.tags,
                normalizeTag(item.country.replace(/\s+/gu, "_")),
                item.slug,
              ]),
            ],
          });
        }
      }

      if (!before || before >= cursor) break;
      cursor = before;
    }
  }

  return [...collected.values()].sort((a, b) => a.id - b.id);
}

function splitMarkdown(markdown) {
  const match = markdown.match(
    /^(---\r?\n[\s\S]*?\r?\n---\r?\n)(?:\r?\n)?([\s\S]*?)\r?\n?$/u,
  );
  if (!match) return null;
  return { frontmatter: match[1], body: match[2] };
}

function comparableBody(value) {
  return value
    .replace(/\\\r?\n/gu, "\n")
    .replace(/^>\s*$/gmu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

async function repairPostBodies(posts, { write }) {
  let changed = 0;
  let unchanged = 0;
  const skipped = [];

  for (const post of posts) {
    const filePath = path.join(contentDir, `${post.id}.md`);
    let markdown;
    try {
      markdown = await readFile(filePath, "utf8");
    } catch {
      skipped.push(`${post.id} (file not found)`);
      continue;
    }

    const current = splitMarkdown(markdown);
    if (!current) {
      skipped.push(`${post.id} (invalid frontmatter)`);
      continue;
    }

    if (comparableBody(current.body) !== comparableBody(post.body)) {
      skipped.push(`${post.id} (content differs)`);
      continue;
    }

    if (current.body === post.body) {
      unchanged += 1;
      continue;
    }

    changed += 1;
    if (write) {
      await writeFile(
        filePath,
        `${current.frontmatter}\n${post.body}\n`,
        "utf8",
      );
    }
  }

  console.log(
    `${write ? "Updated" : "Would update"}: ${changed}; unchanged: ${unchanged}; skipped: ${skipped.length}.`,
  );
  if (skipped.length) {
    console.warn(`Skipped posts: ${skipped.join(", ")}`);
  }
}

async function downloadMedia(post) {
  if (!post.mediaUrls.length) return [];

  const targetDir = path.join(mediaRoot, String(post.id));
  await mkdir(targetDir, { recursive: true });

  try {
    const existing = (await readdir(targetDir))
      .filter((fileName) => /^\d{2}\.(?:jpe?g|png|webp)$/iu.test(fileName))
      .sort();
    if (existing.length === post.mediaUrls.length) {
      return existing.map((fileName) => `/media/${post.id}/${fileName}`);
    }
  } catch {
    // The directory is created above, but a fresh import may still race the FS.
  }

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
  if (process.argv.includes("--repair-breaks-only")) {
    const posts = await collectPosts({ quiet: true });
    await repairPostBodies(posts, {
      write: process.argv.includes("--write"),
    });
    return;
  }

  await Promise.all([
    mkdir(contentDir, { recursive: true }),
    mkdir(mediaRoot, { recursive: true }),
    importLogo(),
  ]);

  const posts = await collectPosts();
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
