import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const outputDirectory = join(import.meta.dir, "dist");

export function buildSite(output = outputDirectory): void {
  const { homepage } = JSON.parse(readFileSync(join(import.meta.dir, "../plugin.json"), "utf8")) as {
    homepage: string;
  };
  const siteUrl = new URL(homepage);
  if (siteUrl.protocol !== "https:" || siteUrl.pathname !== "/" || siteUrl.search || siteUrl.hash) {
    throw new Error("plugin.jsonのhomepageにはHTTPSのサイトURLを指定してください");
  }
  const template = readFileSync(join(import.meta.dir, "index.html"), "utf8");
  const html = template.replaceAll("{{SITE_URL}}", siteUrl.href);
  mkdirSync(output, { recursive: true });
  for (const file of ["og-minim.png", "favicon.svg", "favicon.png", "favicon.ico"]) {
    copyFileSync(join(import.meta.dir, "public", file), join(output, file));
  }
  writeFileSync(join(output, "index.html"), html);
  writeFileSync(join(output, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`);
  writeFileSync(join(output, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${siteUrl}</loc></url></urlset>\n`);
}

if (import.meta.main) {
  buildSite();
  console.log("Static site ready: site/dist/index.html");
}
