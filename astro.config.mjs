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

export default defineConfig({
  output: "static",
  site,
  base,
  markdown: {
    processor: unified({
      rehypePlugins: [[prefixInternalLinks, { base }]],
    }),
  },
  integrations: [react()],
  vite: {
    ssr: {
      noExternal: ["leaflet"],
    },
  },
});
