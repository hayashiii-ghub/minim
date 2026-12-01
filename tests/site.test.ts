import { expect, test } from "vite-plus/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const site = join(import.meta.dirname, "..");

test("公開物は正本の公開URLを使う静的ファイルだけになる", () => {
  expect(readdirSync(join(site, "public")).sort()).toEqual([
    "favicon.ico",
    "favicon.png",
    "favicon.svg",
    "og-minim.png",
    "robots.txt",
    "sitemap.xml",
  ]);
  const html = readFileSync(join(site, "index.html"), "utf8");
  const { homepage } = JSON.parse(
    readFileSync(join(import.meta.dirname, "../plugin.json"), "utf8"),
  ) as {
    homepage: string;
  };
  expect(html).toContain(`<link rel="canonical" href="${homepage}" />`);
  expect(html).toContain(`<meta property="og:url" content="${homepage}" />`);
  expect(html).toContain(`<meta property="og:image" content="${homepage}og-minim.png" />`);
  expect(html).toContain('<meta property="og:image:type" content="image/png" />');
  expect(html).toContain('<meta property="og:image:width" content="1200" />');
  expect(html).toContain('<meta property="og:image:height" content="630" />');
  expect(html).toContain('<meta property="og:image:alt" content="minim — UI with agents." />');
  expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
  expect(html).toContain('<meta name="twitter:title" content="minim" />');
  expect(html).toContain(
    '<meta name="twitter:description" content="AIとのやりとりのための、11の短い約束。" />',
  );
  expect(html).toContain(`<meta name="twitter:image" content="${homepage}og-minim.png" />`);
  expect(html).toContain('<meta name="twitter:image:alt" content="minim — UI with agents." />');
  expect(html).not.toContain("<script");
  expect(readFileSync(join(site, "public/robots.txt"), "utf8")).toContain(`${homepage}sitemap.xml`);
  expect(readFileSync(join(site, "public/sitemap.xml"), "utf8")).toContain(
    `<loc>${homepage}</loc>`,
  );
  const image = readFileSync(join(site, "public/og-minim.png"));
  expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(image.readUInt32BE(16)).toBe(1200);
  expect(image.readUInt32BE(20)).toBe(630);
  for (const file of ["favicon.svg", "favicon.png", "favicon.ico"])
    expect(html).toContain(`href="/${file}"`);
  const svg = readFileSync(join(site, "public/favicon.svg"), "utf8");
  expect(svg).toContain("<path");
  expect(svg).not.toMatch(/<text\b|font-family/u);
  expect(html).not.toContain("data:image/svg+xml");
});
