import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSite } from "../site/build.ts";

test("公開物は本文とリンクを保ち、正本の公開URLを使う静的ファイルだけになる", () => {
  const output = mkdtempSync(join(tmpdir(), "minim-site-"));
  try {
    buildSite(output);
    expect(readdirSync(output).sort()).toEqual([
      "favicon.ico", "favicon.png", "favicon.svg", "index.html", "og-minim.png", "robots.txt", "sitemap.xml",
    ]);
    const html = readFileSync(join(output, "index.html"), "utf8");
    const template = readFileSync(join(import.meta.dir, "../site/index.html"), "utf8");
    const { homepage } = JSON.parse(readFileSync(join(import.meta.dir, "../plugin.json"), "utf8")) as {
      homepage: string;
    };
    expect(html.match(/<body>[\s\S]*<\/body>/u)?.[0]).toBe(template.match(/<body>[\s\S]*<\/body>/u)?.[0]);
    expect(html).toContain(`<link rel="canonical" href="${homepage}">`);
    expect(html).toContain(`<meta property="og:url" content="${homepage}">`);
    expect(html).toContain(`<meta property="og:image" content="${homepage}og-minim.png">`);
    expect(html).toContain('<meta property="og:image:type" content="image/png">');
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:image:height" content="630">');
    expect(html).toContain('<meta property="og:image:alt" content="minim — UI with agents.">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain('<meta name="twitter:title" content="minim">');
    expect(html).toContain('<meta name="twitter:description" content="AIとのやりとりのための、11の短い約束。">');
    expect(html).toContain(`<meta name="twitter:image" content="${homepage}og-minim.png">`);
    expect(html).toContain('<meta name="twitter:image:alt" content="minim — UI with agents.">');
    expect(html).not.toContain("{{SITE_URL}}");
    expect(html).not.toContain("<script");
    expect(readFileSync(join(output, "robots.txt"), "utf8")).toContain(`${homepage}sitemap.xml`);
    expect(readFileSync(join(output, "sitemap.xml"), "utf8")).toContain(`<loc>${homepage}</loc>`);
    const sourceImage = readFileSync(join(import.meta.dir, "../site/public/og-minim.png"));
    const image = readFileSync(join(output, "og-minim.png"));
    expect(image).toEqual(sourceImage);
    expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(image.readUInt32BE(16)).toBe(1200);
    expect(image.readUInt32BE(20)).toBe(630);
    for (const file of ["favicon.svg", "favicon.png", "favicon.ico"]) {
      const sourceIcon = readFileSync(join(import.meta.dir, "../site/public", file));
      expect(html).toContain(`href="/${file}"`);
      expect(readFileSync(join(output, file))).toEqual(sourceIcon);
    }
    const svg = readFileSync(join(output, "favicon.svg"), "utf8");
    expect(svg).toContain("<path");
    expect(svg).not.toMatch(/<text\b|font-family/u);
    expect(html).not.toContain("data:image/svg+xml");
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});
