// .githooks/pre-commit 회귀 테스트. 임시 저장소에서 실제 git commit 으로 시험한다.
//   node --test scripts/git-hooks.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const repos = [];
after(() => repos.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const git = (repo, ...args) => spawnSync("git", args, { cwd: repo, encoding: "utf8" });

function write(repo, path, text) {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
}

function makeRepo() {
  const repo = mkdtempSync(join(tmpdir(), "git-hooks-"));
  repos.push(repo);
  git(repo, "init", "-q");
  git(repo, "config", "user.email", "test@example.com");
  git(repo, "config", "user.name", "test");
  git(repo, "config", "commit.gpgsign", "false");
  cpSync(join(ROOT, ".githooks"), join(repo, ".githooks"), { recursive: true });
  cpSync(join(ROOT, "ai"), join(repo, "ai"), { recursive: true });
  cpSync(join(ROOT, ".gitignore"), join(repo, ".gitignore"));
  spawnSync("node", ["ai/render.mjs"], { cwd: repo });
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "기준");
  git(repo, "config", "core.hooksPath", ".githooks");
  return repo;
}

function commit(repo, ...paths) {
  // .gitignore 를 넘기는 경우까지 시험하려고 -f 를 쓴다.
  git(repo, "add", "-f", ...paths);
  return git(repo, "commit", "-m", "변경");
}

for (const path of [".env", ".env.local", ".dev.vars", ".dev.vars.staging", "src/.env.production", "auth.json", "src/storageState.json", "cookies.txt"]) {
  test(`비밀값·세션 파일을 막는다: ${path}`, () => {
    const repo = makeRepo();
    write(repo, path, "dummy\n");
    const result = commit(repo, path);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /비밀값·로그인 세션 파일/);
  });
}

for (const path of ["photos/현장 1/계단.jpg", "runs/2027-01-04/post.html"]) {
  test(`고객 사진·실행 결과를 막는다: ${path}`, () => {
    const repo = makeRepo();
    write(repo, path, "dummy\n");
    const result = commit(repo, path);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /고객 건물 사진/);
  });
}

test("생성물을 직접 고치면 막는다", () => {
  const repo = makeRepo();
  write(repo, "AGENTS.md", "직접 고침\n");
  const result = commit(repo, "AGENTS.md");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ai\/ 원본과 다릅니다/);
});

test("원본만 스테이징하면 막고, 생성물까지 넣으면 통과한다", () => {
  const repo = makeRepo();
  write(repo, "ai/partials/purpose.md", "## 목적\n\n바뀐 목적\n");
  spawnSync("node", ["ai/render.mjs"], { cwd: repo });
  assert.match(commit(repo, "ai/partials/purpose.md").stderr, /일부만 스테이징/);
  const result = commit(repo, "ai", "AGENTS.md", "CLAUDE.md", "GEMINI.md");
  assert.equal(result.status, 0, result.stderr);
});

test("일반 파일과 .dev.vars.example 은 커밋된다", () => {
  const repo = makeRepo();
  write(repo, ".dev.vars.example", "ANTHROPIC_API_KEY=\n");
  write(repo, "content/메모.md", "메모\n");
  const result = commit(repo, ".dev.vars.example", "content/메모.md");
  assert.equal(result.status, 0, result.stderr);
});
