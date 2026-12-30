// ai/render.mjs 회귀 테스트. 생성기나 ai/ 구조를 고치면 함께 돌린다.
//   node --test ai/render.test.mjs
// - ai/ 를 임시 폴더에 복사해 실행한다. 레포의 생성물(AGENTS.md, skill 사본)을 건드리지 않기 위해서다.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const AI_DIR = dirname(fileURLToPath(import.meta.url));
const temps = [];

after(() => temps.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), "ai-render-"));
  temps.push(root);
  cpSync(AI_DIR, join(root, "ai"), { recursive: true });
  return root;
}

function render(root, ...args) {
  return spawnSync("node", [join(root, "ai/render.mjs"), ...args], { encoding: "utf8" });
}

function writeSkill(root, name, frontmatter) {
  mkdirSync(join(root, "ai/skills", name), { recursive: true });
  writeFileSync(join(root, "ai/skills", name, "SKILL.md"), `---\n${frontmatter}\n---\n\n본문\n`);
}

test("지침 세 개와 skill 사본 두 벌을 만들고, 다시 확인하면 통과한다", () => {
  const root = makeRoot();
  assert.equal(render(root).status, 0);

  const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
  assert.match(agents, /^<!-- GENERATED FILE/);
  assert.doesNotMatch(agents, /\{\{>/);
  assert.match(readFileSync(join(root, "CLAUDE.md"), "utf8"), /^@AGENTS\.md$/m);
  assert.match(readFileSync(join(root, "GEMINI.md"), "utf8"), /^@\.\/AGENTS\.md$/m);

  for (const out of [".claude/skills", ".agents/skills"]) {
    const skill = readFileSync(join(root, out, "spec/SKILL.md"), "utf8");
    // 도구들이 첫 줄의 --- 로 frontmatter 를 찾으므로 생성 표시는 frontmatter 뒤에 있어야 한다.
    assert.match(skill, /^---\nname: spec\n/);
    assert.match(skill, /\n---\n<!-- GENERATED FILE/);
  }

  const check = render(root, "--check");
  assert.equal(check.status, 0, check.stdout + check.stderr);
});

test("생성물을 직접 고치면 --check 가 실패하고, 다시 생성하면 원본대로 돌아온다", () => {
  const root = makeRoot();
  render(root);
  writeFileSync(join(root, "AGENTS.md"), "직접 고침\n");

  const check = render(root, "--check");
  assert.equal(check.status, 1);
  assert.match(check.stdout, /원본과 다름: AGENTS\.md/);
  assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), "직접 고침\n");

  render(root);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /^<!-- GENERATED FILE/);
});

test("원본에서 지운 skill 은 --check 가 잡고, 생성하면 사본 폴더째 지운다", () => {
  const root = makeRoot();
  render(root);
  mkdirSync(join(root, ".agents/skills/old"), { recursive: true });
  writeFileSync(join(root, ".agents/skills/old/SKILL.md"), "예전 skill\n");

  const check = render(root, "--check");
  assert.equal(check.status, 1);
  assert.match(check.stdout, /원본에 없음: \.agents\/skills\/old\/SKILL\.md/);

  assert.equal(render(root).status, 0);
  assert.equal(existsSync(join(root, ".agents/skills/old")), false);
});

test("skill 이름이 폴더와 다르거나 description 이 없으면 아무것도 쓰지 않고 실패한다", () => {
  const root = makeRoot();
  writeSkill(root, "my-skill", "name: other-name\ndescription: 설명");
  const mismatch = render(root);
  assert.equal(mismatch.status, 1);
  assert.match(mismatch.stderr, /폴더 이름과 다릅니다/);
  assert.equal(existsSync(join(root, "AGENTS.md")), false);

  writeSkill(root, "my-skill", "name: my-skill");
  assert.match(render(root).stderr, /description 이 없습니다/);
});

test("따옴표 없는 frontmatter 값에 `: ` 가 있으면 실패하고, 따옴표로 감싸면 통과한다", () => {
  const root = makeRoot();
  writeSkill(root, "my-skill", "name: my-skill\ndescription: 예: 이런 설명");
  const broken = render(root);
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /따옴표로 감싸세요/);

  writeSkill(root, "my-skill", 'name: my-skill\ndescription: "예: 이런 설명"');
  assert.equal(render(root).status, 0);
});

test("partial 이 없으면 실패한다", () => {
  const root = makeRoot();
  rmSync(join(root, "ai/partials/purpose.md"));
  const result = render(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /없는 partial: partials\/purpose\.md/);
});
