# エージェント向け

説明は `README.md`、作業指示は `AGENTS.md` に集約し、別の説明文書は作成前に確認する。

## 導入・更新・解除

- 対象環境・導入範囲を確認する。導入は生成済みの `dist/` を使い、Bunや開発依存を追加しない。
- Codexはプラグイン・SessionStartフック対応版とbashが必要。導入は次の2行。更新は `codex plugin marketplace upgrade minim` の後に2行目を実行する。

```sh
codex plugin marketplace add hayashiii-ghub/minim
codex plugin add minim@minim
```

- Codexの解除は `codex plugin remove minim@minim`。配布一覧も外す依頼なら `codex plugin marketplace remove minim`。
- Claude Codeの導入は次の2行。フックが本文を会話の最初に渡し、スキルは要るときに読まれる。自動の更新は `/plugin` のMarketplacesでminimを選んでオンにする。手動の更新は `claude plugin marketplace update minim` と `claude plugin update minim@minim`、解除は `claude plugin uninstall minim@minim`。

```sh
claude plugin marketplace add hayashiii-ghub/minim
claude plugin install minim@minim
```

- Antigravity CLIの導入と更新は `agy plugin install <このリポジトリのdist/agy/minimの実フォルダ>`、解除は `agy plugin uninstall minim`。リンクで置いたプラグインは読まれない。
- Grok Buildはフックの出力を会話に渡さない。本文は `~/.grok/rules/minim.md` を、手元にあるこのリポジトリの `minim.md` へのリンクにして渡す。スキルは、Claude Codeに入れたminimから読まれる。Claude Codeを使わないときは `grok plugin install hayashiii-ghub/minim#dist/claude/minim --trust` で入れる。
- Cursorは `dist/cursor/minim/` を `~/.cursor/plugins/local/minim/` へ実ファイルで配置する。同じファイルシステムに一時コピーを作り、旧登録を `~/.cursor/plugins/backups/` へ退避して入れ替える。失敗時は復元し、シンボリックリンクの参照先には触れない。
- Cursorの更新は同じ手順。解除は登録先のminimだけを外し、バックアップ・他の設定を残す。ローカルプラグインの許可と `Developer: Reload Window` を確認する。
- 本文・版・フックの接続を確認して新しい会話を案内する。実際の会話への適用確認と、配置・接続検査は区別する。

## 開発・公開

- 本文の正本は `minim.md`。平易な約束だけを短く保ち、作業手順を足さない。手順は `skills/<名前>/SKILL.md` に置き、使う場面が違うときだけ分ける。同じフォルダの中のファイルも、すべて配布物に入る。実行の印は写らないので、スクリプトは `bash <道筋>` で呼ぶ。どちらにも、個人の名前・手元のパス・案件名を書かない。サイト `index.html` の本文と、`plugin.json` の `homepage`（公開URL）もこれに揃える。
- 配布情報は `plugin.json`（Agent Plugins形式）、接続は `adapters/codex/hooks/`（Claude Code用は変数名だけ変えて同じ物を使う）、生成は `scripts/generate.ts` で編集する。`dist/`・`.agents/plugins/marketplace.json`・`.claude-plugin/marketplace.json` は生成物なので直接編集しない。本文かスキルを変えて公開するときは、`plugin.json` の `version` を上げる（上げないと、導入ずみのClaude Codeに届かない）。
- サイトは直下の `index.html` と `public/` を Vite+（`vite.config.ts`）で組み、cf が `cloudflare.config.ts` を読んで公開する。公開URLは `index.html`、`public/robots.txt`、`public/sitemap.xml`、`cloudflare.config.ts` に直接書いてあり、テストが `plugin.json` の `homepage` との一致を確かめる。
- 作業はDocker Composeの `dev` で行う（`docker compose run --rm dev bun install --frozen-lockfile` から）。変更後は `bun run generate`、`bun run check`（生成物の照合と `vp check` の整形・lint・型）、`bun run test`（Vitest）、`bun run build`。整形のずれは `vp check --fix` で直す。画面は `--service-ports` 付きの `bun run dev`（`http://localhost:8793`）で確かめ、終わったら止める。
- 公開は `main` へのマージでWorkers Buildsが行う（`minim-site` → `minim.shigoto.dev`、本番のworkers.devは閉じている）。`--mode preview` は独自ドメインなしの `minim-site-preview`（Viteはmodeを省くとproductionとして組む）。手動で公開するときは対象modeで再buildし、`--worker` を明示して `node node_modules/cf/bin/cf deploy --prebuilt` を使う。
