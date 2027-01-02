import { expect, test } from "vite-plus/test";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { outputs, repoRoot, skillFiles } from "../scripts/generate.ts";

const codexRoot = join(repoRoot, "dist/codex/minim");
const claudeRoot = join(repoRoot, "dist/claude/minim");
const prompt = readFileSync(join(repoRoot, "minim.md"), "utf8");
type HookGroup = { matcher: string; hooks: { type: string; command: string }[] };
const registration = JSON.parse(readFileSync(join(codexRoot, "hooks/hooks.json"), "utf8")) as {
  hooks: { SessionStart: HookGroup[] };
};

function commandsFor(source: string): string[] {
  return registration.hooks.SessionStart.filter((group) =>
    new RegExp(group.matcher).test(source),
  ).flatMap((group) =>
    group.hooks.filter((hook) => hook.type === "command").map((hook) => hook.command),
  );
}

function withPlugin(run: (plugin: string, cwd: string) => void): void {
  const temporary = mkdtempSync(join(tmpdir(), "minim-hook-"));
  try {
    const plugin = join(temporary, "with spaces", "minim");
    cpSync(codexRoot, plugin, { recursive: true });
    run(plugin, temporary);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

function runHook(command: string, plugin: string, cwd: string) {
  return spawnSync("bash", ["-c", command], {
    cwd,
    env: { ...process.env, PLUGIN_ROOT: plugin },
    encoding: "utf8",
  });
}

test("正本から生成される配布物がバイト単位で一致する", () => {
  for (const [path, content] of outputs()) {
    expect(readFileSync(path)).toEqual(Buffer.from(content, "utf8"));
  }
});

test("サイトの本文がminim.mdと一致する", () => {
  const html = readFileSync(join(repoRoot, "index.html"), "utf8");
  const items = [...html.matchAll(/<div class="src">([\s\S]*?)<\/div>/gu)].map(
    (match) => match[1] ?? "",
  );
  const lines = prompt.trimEnd().split("\n");
  expect(lines.every((line) => line.startsWith("- "))).toBe(true);
  expect(items.map((item) => item.replace(/\s+/gu, " ").trim())).toEqual(lines);
});

test("Cursorの登録先ルールが本文を常時適用する", () => {
  const cursorRoot = join(repoRoot, "dist/cursor/minim");
  const manifest = JSON.parse(
    readFileSync(join(cursorRoot, ".cursor-plugin/plugin.json"), "utf8"),
  ) as {
    rules: string;
  };
  const rule = readFileSync(join(cursorRoot, manifest.rules, "minim.mdc"), "utf8");
  const match = rule.match(/^---\n([\s\S]*?)\n---\n\n([\s\S]*)$/u);
  expect(match?.[1]?.split("\n")).toContain("alwaysApply: true");
  expect(match?.[2]).toBe(prompt);
});

test("Codexの登録と各開始イベントが空白入りパスでも本文へ接続する", () => {
  const marketplace = JSON.parse(
    readFileSync(join(repoRoot, ".agents/plugins/marketplace.json"), "utf8"),
  ) as {
    plugins: { name: string; source: { source: string; path: string } }[];
  };
  const entry = marketplace.plugins.find((plugin) => plugin.name === "minim");
  expect(entry?.source.source).toBe("local");
  expect(resolve(repoRoot, entry?.source.path ?? "")).toBe(codexRoot);
  const commands = new Set<string>();
  for (const source of ["startup", "resume", "clear", "compact"]) {
    const matching = commandsFor(source);
    expect(matching.length).toBeGreaterThan(0);
    matching.forEach((command) => commands.add(command));
  }
  expect(commandsFor("not-startup")).toEqual([]);
  withPlugin((plugin, cwd) => {
    for (const command of commands) {
      const result = runHook(command, plugin, cwd);
      expect(result.status).toBe(0);
      expect(result.stdout).toBe(`<minim>\n${prompt}\n</minim>\n`);
      expect(result.stderr).toBe("");
    }
  });
});

test("Codexの本文が欠落または空なら失敗を知らせる", () => {
  const commands = commandsFor("startup");
  expect(commands.length).toBeGreaterThan(0);
  withPlugin((plugin, cwd) => {
    const body = join(plugin, "minim.md");
    unlinkSync(body);
    for (const missing of [true, false]) {
      if (!missing) writeFileSync(body, "");
      for (const command of commands) {
        const result = runHook(command, plugin, cwd);
        expect(result.status).not.toBe(0);
        expect(result.stdout).toBe("");
        expect(result.stderr).toContain("本文を読めません");
      }
    }
  });
});

test("Claude Codeの登録とフックが空白入りパスでも本文へ接続する", () => {
  const marketplace = JSON.parse(
    readFileSync(join(repoRoot, ".claude-plugin/marketplace.json"), "utf8"),
  ) as { plugins: { name: string; source: string }[] };
  const entry = marketplace.plugins.find((plugin) => plugin.name === "minim");
  expect(resolve(repoRoot, entry?.source ?? "")).toBe(claudeRoot);
  const { hooks } = JSON.parse(readFileSync(join(claudeRoot, "hooks/hooks.json"), "utf8")) as {
    hooks: { SessionStart: HookGroup[] };
  };
  const command = hooks.SessionStart[0]?.hooks[0]?.command ?? "";
  const temporary = mkdtempSync(join(tmpdir(), "minim-hook-"));
  try {
    const plugin = join(temporary, "with spaces", "minim");
    cpSync(claudeRoot, plugin, { recursive: true });
    const result = spawnSync("bash", ["-c", command], {
      cwd: temporary,
      env: { ...process.env, CLAUDE_PLUGIN_ROOT: plugin },
      encoding: "utf8",
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`<minim>\n${prompt}\n</minim>\n`);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

test("スキルは名前と説明を持ち、中のファイルがすべての配布物に入る", () => {
  const source = join(repoRoot, "skills");
  for (const name of readdirSync(source).filter((entry) => entry !== ".DS_Store")) {
    const skill = readFileSync(join(source, name, "SKILL.md"), "utf8");
    expect(skill).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .+\\n---\\n`, "u"));
  }
  const files = skillFiles(source);
  expect(files).toContain("ai-team/scripts/ask.sh");
  for (const agent of ["agy", "claude", "codex", "cursor"]) {
    const copy = join(repoRoot, "dist", agent, "minim/skills");
    expect(skillFiles(copy)).toEqual(files);
    for (const path of files) {
      expect(readFileSync(join(copy, path))).toEqual(readFileSync(join(source, path)));
    }
  }
});

// 偽のrexが、states を1回に1行ずつ返す（最後の行はくり返す）。jqとsleepも偽物なので、Rexもjqも要らない
function ask(states: string[], args: string[], input = "", env = {}) {
  const temporary = mkdtempSync(join(tmpdir(), "minim ask-"));
  try {
    const stub = (name: string, body: string) =>
      writeFileSync(join(temporary, name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 });
    stub(
      "rex",
      `cd "\${0%/*}"
if [[ $1 == send ]]; then cat >sent; exit; fi
head -1 states
if (($(wc -l <states) > 1)); then sed 1d states >rest; mv rest states; fi`,
    );
    stub("jq", "cat");
    stub("sleep", "");
    writeFileSync(join(temporary, "states"), states.join("\n") + "\n");
    const result = spawnSync("bash", [join(claudeRoot, "skills/ai-team/scripts/ask.sh"), ...args], {
      env: { ...process.env, PATH: `${temporary}:${process.env.PATH}`, ...env },
      input,
      encoding: "utf8",
    });
    const sent = skillFiles(temporary).includes("sent")
      ? readFileSync(join(temporary, "sent"), "utf8")
      : undefined;
    return { ...result, sent };
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
const times = (count: number, state: string): string[] => Array<string>(count).fill(state);

test("ask.shは頼む文をそのまま送り、止まりきってから状態を返す", () => {
  const text = "1行目 \"二重\" '一重' $HOME `date` \\n\n  2行目（PMより）";
  const states = [
    // 送る前（5回）と、送る直前の時刻。送ったあとも2回は前のdoneのまま
    ...times(8, "done 1"),
    "working 2",
    "working 2",
    // 一度止まって、すぐ動き出す
    "done 3",
    "done 3",
    "working 4",
    "error 5",
  ];
  const result = ask(states, ["send", "b"], text);
  expect(result.stderr).toBe("");
  expect(result.stdout).toBe("error\n");
  expect(result.status).toBe(0);
  expect(result.sent).toBe(text);
  expect(ask(states, ["send", "b", text]).sent).toBe(text);
});

test("ask.shは送れない・届かない・時間切れを、0以外で知らせる", () => {
  for (const state of ["working 1", "blocked 1", "null null"]) {
    const busy = ask([state], ["send", "b", "頼み"]);
    expect(busy.status).not.toBe(0);
    expect(busy.stderr).toContain("送っていない");
    expect(busy.sent).toBeUndefined();
  }
  // 止まったと見たあと、送る直前に動き出した
  expect(ask([...times(5, "done 1"), "working 2"], ["send", "b", "頼み"]).sent).toBeUndefined();
  const lost = ask(["done 1"], ["send", "b", "頼み"]);
  expect(lost.status).not.toBe(0);
  expect(lost.stdout).toBe("");
  expect(lost.stderr).toContain("届いたか確かめられない");
  const late = ask([...times(6, "idle 1"), "working 2"], ["send", "b", "頼み"], "", {
    ASK_TIMEOUT: "9",
  });
  expect(late.status).not.toBe(0);
  expect(late.stderr).toContain("時間切れ");
  expect(ask(["idle 1"], ["send", "b"]).status).not.toBe(0);
});
