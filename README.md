# minim

少ない入力と読みやすい返答で、AIとの会話を進めるプラグイン。
絵文字付きの見出し、進み具合、次の行動の選択肢を添えます。

[サイト](https://minim.shigoto.dev/) · [プロンプト全文](minim.md) · [MIT](LICENSE)

## 使い方

使っているエージェントに、次の文を渡してください。

```text
https://github.com/hayashiii-ghub/minim
このリポジトリのAGENTS.mdを読んで、今使っているエージェントでminimを常に使えるように設定して。
```

更新・解除もエージェントに頼めます。手順は[AGENTS.md](AGENTS.md)。
返答はモデルや他の指示にも左右されます。

## サイトの開発と公開

Cloudflareの本番構成は `minim.shigoto.dev` → `minim-site` です。mode省略・`preview`は独自ドメインを持たない `minim-site-preview`、明示した `production`だけが本番Workerと独自ドメインを対象にします。既存の `bun run build` が作る `site/dist/` を配信します。

Node.js 26.13.1（`.node-version`）/ Bun 1.4.5（`.bun-version`・`packageManager`）と、Docker Composeの `dev`（[`compose.yaml`](compose.yaml)、image `dev-environment:0.3.0`。作り方は `hayashiii-ghub/dotfiles` の `dev-environment/`）を使います。cf 1.0.0-rc.5とWrangler 4.168.0は `package.json` と `bun.lock` で固定しています。Docker Desktopを起動し、リポジトリのルートから実行します。

```sh
docker compose run --rm dev bun install --frozen-lockfile
docker compose run --rm dev bun run check
docker compose run --rm dev bun run test
docker compose run --rm dev bun run cf:check
docker compose run --rm --service-ports dev bun run cf:dev
```

確認先は `http://localhost:8793`。依存とcacheは名前付きvolume（`node_modules`・`home`）に保存します。開発サーバーはCtrl+Cで止まり、containerも消えます。

手動の公開もDockerの中のcf（`package.json` の依存に入っている版）で行います。初回は `docker compose run --rm dev node node_modules/cf/bin/cf auth login --no-browser` で表示されるコードをブラウザで承認します（ログイン情報はこの案件の `home` volumeだけに残ります）。

| 対象 | build | 公開 |
| --- | --- | --- |
| プレビュー | `docker compose run --rm dev bun run cf:build` | `docker compose run --rm dev node node_modules/cf/bin/cf deploy --prebuilt --worker minim-site-preview` |
| 本番 | `docker compose run --rm dev bun run cf:build:production` | `docker compose run --rm dev node node_modules/cf/bin/cf deploy --prebuilt --mode production --worker minim-site` |

両modeは同じ `.cloudflare/output/` を上書きするため、公開直前に対象のmodeで再buildし、`config.json` の `buildContext.mode` と `worker.config.json` のWorker名・独自ドメインを確認します。cf 1.0.0-rc.5は明示したmodeの不一致を拒否しますが、省略時はBuild Outputのmodeをそのまま使うため、公開時は上の `--worker` も明示します。本番の公開は独自ドメインの設定も適用するため、Cloudflare DNSの有効化と既存レコード・証明書の状態を確認してから実行します。

Cloudflare Buildsの自動公開は `main` だけを対象にし、ルート `/` で実行します。Node.jsとBunは `.node-version` と `packageManager` から決まる（26.13.1・1.4.5）ので、ダッシュボードに `NODE_VERSION` / `BUN_VERSION` を置きません。buildは `bun run check && bun run test && bun run cf:build:production`、deployは `node node_modules/cf/bin/cf deploy --prebuilt --mode production --worker minim-site` です。接続だけで有効化済みとは扱わず、trigger設定と実行結果を確認します。
