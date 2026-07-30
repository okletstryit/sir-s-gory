import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import react from "@astrojs/react";

const repositoryName = process.env.GITHUB_REPOSITORY?.split("/")[1];
const base = process.env.SITE_BASE
  ?? (process.env.GITHUB_ACTIONS && repositoryName ? `/${repositoryName}` : "/");
const site = process.env.SITE_URL ?? "http://localhost:4321";

function prefixInternalLinks({ base }) {
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;

  return (tree) => {
    const visit = (node) => {
      const href = node?.properties?.href;
      if (
        typeof href === "string"
        && href.startsWith("/")
        && normalizedBase !== "/"
        && !href.startsWith(normalizedBase)
      ) {
        node.properties.href = `${normalizedBase}${href.replace(/^\/+/, "")}`;
      }

      node?.children?.forEach(visit);
    };

    visit(tree);
  };
}

const coordinatePattern = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

function coordinateAnchorId(lat, lng) {
  return `geo:${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function linkCoordinatesToMap() {
  return (tree) => {
    const visit = (node, insideLink = false) => {
      if (!Array.isArray(node?.children)) return;

      const nextInsideLink = insideLink || node.tagName === "a";
      node.children = node.children.map((child) => {
        if (
          !nextInsideLink
          && child?.type === "element"
          && child.tagName === "code"
          && child.children?.length === 1
          && child.children[0]?.type === "text"
        ) {
          const match = child.children[0].value.match(coordinatePattern);
          if (match) {
            const lat = Number(match[1]);
            const lng = Number(match[2]);

            if (
              Number.isFinite(lat)
              && Number.isFinite(lng)
              && Math.abs(lat) <= 90
              && Math.abs(lng) <= 180
            ) {
              return {
                type: "element",
                tagName: "a",
                properties: {
                  className: ["geo-coordinate-link"],
                  href: `#${coordinateAnchorId(lat, lng)}`,
                  ariaLabel: `Показать координаты ${lat}, ${lng} на карте`,
                },
                children: [child],
              };
            }
          }
        }

        visit(child, nextInsideLink);
        return child;
      });
    };

    visit(tree);
  };
}

export default defineConfig({
  output: "static",
  site,
  base,
  markdown: {
    processor: unified({
      rehypePlugins: [
        linkCoordinatesToMap,
        [prefixInternalLinks, { base }],
      ],
    }),
  },
  integrations: [react()],
  vite: {
    ssr: {
      noExternal: ["leaflet"],
    },
  },
});
