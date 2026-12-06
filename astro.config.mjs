// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://aviral07-code.github.io",
  integrations: [mdx(), sitemap({ filter: (page) => !page.includes("/404") })],
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  build: { inlineStylesheets: "always" },
  devToolbar: { enabled: false },
});
