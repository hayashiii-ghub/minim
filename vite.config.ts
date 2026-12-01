import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // テストは Node で配布物とファイルを確かめるだけなので、Worker を起動しない。
  plugins: process.env.VITEST ? [] : [cloudflare()],
  server: { host: "0.0.0.0", port: 8793 },
  lint: { options: { typeAware: true, typeCheck: true } },
});
