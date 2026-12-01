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

## 開発

Docker Desktopを起動し、リポジトリのルートでDocker Composeの `dev`（[`compose.yaml`](compose.yaml)）から実行します。

```sh
docker compose run --rm dev bun install --frozen-lockfile
docker compose run --rm dev bun run check
docker compose run --rm dev bun run test
docker compose run --rm --service-ports dev bun run cf:dev   # http://localhost:8793
```

サイトは `main` へのマージで <https://minim.shigoto.dev/> に公開されます。手動の公開とCloudflareの設定は [AGENTS.md](AGENTS.md) にあります。
