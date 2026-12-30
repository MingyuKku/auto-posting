#!/usr/bin/env node
// ai/ 의 원본으로 도구별 지침·skill 사본을 만든다.
//   node ai/render.mjs          생성물을 쓴다
//   node ai/render.mjs --check  쓰지 않고, 생성물이 원본과 다르면 목록을 출력하고 exit 1
//
// - templates/*.tmpl 의 `{{> partials/x.md }}` 를 펼쳐 루트의 AGENTS.md(Codex), CLAUDE.md(Claude Code), GEMINI.md(Gemini CLI)를 만든다.
//   CLAUDE.md·GEMINI.md 는 AGENTS.md 를 import 하고 도구 전용 내용만 덧붙인다.
// - skills/<이름>/ 을 .claude/skills/(Claude Code)와 .agents/skills/(Codex·Gemini CLI)에 복사한다.
//   두 도구가 서로의 폴더를 읽지 않아서 사본을 둔다. 심볼릭 링크는 Windows 체크아웃·도구별 링크 처리 차이로 깨질 수 있어 쓰지 않는다.
// - 생성 폴더(.claude/skills, .agents/skills)는 통째로 생성물이다. 원본에서 지운 파일은 사본에서도 지운다.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AI_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(AI_DIR, "..");

const DOCS = ["AGENTS.md", "CLAUDE.md", "GEMINI.md"];
const SKILL_OUTPUTS = [".claude/skills", ".agents/skills"];

const DOC_HEADER =
  "<!-- GENERATED FILE: 직접 수정 금지. 원본은 ai/partials·ai/templates 이며, 수정 후 `node ai/render.mjs` 를 실행하세요. -->\n";
const skillHeader = (name) =>
  `<!-- GENERATED FILE: 직접 수정 금지. 원본은 ai/skills/${name}/SKILL.md 이며, 수정 후 \`node ai/render.mjs\` 를 실행하세요. -->\n`;

const PARTIAL_RE = /\{\{>\s*([^}]+?)\s*\}\}/g;
// Agent Skills 명세(agentskills.io): 소문자·숫자·하이픈, 1~64자, 폴더 이름과 같아야 한다. description 은 1~1024자.
const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// 결과는 `/` 로 이은 상대 경로다. 운영체제와 무관하게 같은 키로 비교하기 위해서다.
function listFiles(dir, prefix = "") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return listFiles(join(dir, entry.name), rel);
      return entry.isFile() && entry.name !== ".DS_Store" ? [rel] : [];
    })
    .sort();
}

function renderDoc(name) {
  const template = readFileSync(join(AI_DIR, "templates", `${name}.tmpl`), "utf8");
  const body = template.replace(PARTIAL_RE, (_, rel) => {
    const path = join(AI_DIR, rel);
    if (!existsSync(path)) throw new Error(`없는 partial: ${rel} (templates/${name}.tmpl)`);
    return readFileSync(path, "utf8").trimEnd();
  });
  return DOC_HEADER + body.trimEnd() + "\n";
}

// 스칼라 한 줄짜리 frontmatter 만 다룬다. 여러 줄 값이 필요해지면 그때 파서를 바꾼다.
function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return null;
  const fields = {};
  for (const line of match[1].split("\n")) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const quoted = /^(["']).*\1$/.test(kv[2]);
    // 따옴표 없는 값의 `: ` 는 YAML 에서 오류다. 느슨하게 읽는 도구가 있어도 다른 도구는 skill 을 버릴 수 있다.
    if (!quoted && kv[2].includes(": ")) throw new Error(`${kv[1]} 값에 \`: \` 가 있으면 따옴표로 감싸세요`);
    fields[kv[1]] = quoted ? kv[2].slice(1, -1) : kv[2];
  }
  return { fields, end: match[0].length };
}

function validateSkill(name, text) {
  let fm;
  try {
    fm = parseFrontmatter(text);
  } catch (error) {
    return [`${name}/SKILL.md: ${error.message}`];
  }
  if (!fm) return [`${name}/SKILL.md: frontmatter 가 없습니다`];
  const errors = [];
  const { name: declared, description } = fm.fields;
  if (declared !== name) errors.push(`${name}/SKILL.md: name(${declared ?? "없음"})이 폴더 이름과 다릅니다`);
  if (!SKILL_NAME_RE.test(name) || name.length > 64) errors.push(`${name}: skill 이름은 소문자·숫자·하이픈 64자 이내입니다`);
  if (!description) errors.push(`${name}/SKILL.md: description 이 없습니다`);
  else if (description.length > 1024) errors.push(`${name}/SKILL.md: description 이 1024자를 넘습니다(${description.length}자)`);
  return errors;
}

// 생성 표시는 frontmatter 뒤에 넣는다. 도구들이 첫 줄의 `---` 로 frontmatter 를 찾기 때문이다.
function renderSkillMd(name, text) {
  const { end } = parseFrontmatter(text);
  return text.slice(0, end) + skillHeader(name) + text.slice(end);
}

// 경로(루트 기준) → 기대 내용
function expectedOutputs() {
  const outputs = new Map();
  const errors = [];

  for (const doc of DOCS) outputs.set(doc, renderDoc(doc));

  const skillsDir = join(AI_DIR, "skills");
  for (const rel of listFiles(skillsDir)) {
    const [name, ...rest] = rel.split("/");
    let text = readFileSync(join(skillsDir, rel), "utf8");
    if (rest.join("/") === "SKILL.md") {
      errors.push(...validateSkill(name, text));
      if (errors.length) continue;
      text = renderSkillMd(name, text);
    }
    for (const out of SKILL_OUTPUTS) outputs.set(`${out}/${rel}`, text);
  }
  for (const name of existsSync(skillsDir) ? readdirSync(skillsDir) : []) {
    if (name !== ".DS_Store" && !existsSync(join(skillsDir, name, "SKILL.md"))) errors.push(`${name}: SKILL.md 가 없습니다`);
  }
  return { outputs, errors };
}

function main() {
  const check = process.argv.includes("--check");
  let outputs, errors;
  try {
    ({ outputs, errors } = expectedOutputs());
  } catch (error) {
    errors = [error.message];
  }
  if (errors.length) {
    errors.forEach((e) => console.error(`[ai render] ${e}`));
    return 1;
  }

  const changed = [];
  for (const [rel, text] of outputs) {
    const path = join(ROOT, rel);
    const current = existsSync(path) ? readFileSync(path, "utf8") : null;
    if (current === text) continue;
    changed.push(rel);
    if (!check) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
  }

  const stale = SKILL_OUTPUTS.flatMap((out) =>
    listFiles(join(ROOT, out)).map((rel) => `${out}/${rel}`),
  ).filter((rel) => !outputs.has(rel));
  if (!check) {
    for (const rel of stale) rmSync(join(ROOT, rel));
    // 비게 된 skill 폴더도 지운다.
    for (const out of SKILL_OUTPUTS) {
      const dir = join(ROOT, out);
      if (!existsSync(dir)) continue;
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const sub = join(dir, entry.name);
        if (entry.isDirectory() && listFiles(sub).length === 0) rmSync(sub, { recursive: true, force: true });
      }
    }
  }

  const label = check ? "[ai check]" : "[ai render]";
  if (changed.length === 0 && stale.length === 0) {
    console.log(`${label} 생성물이 원본과 같습니다.`);
    return 0;
  }
  changed.forEach((rel) => console.log(`${label} ${check ? "원본과 다름" : "썼음"}: ${rel}`));
  stale.forEach((rel) => console.log(`${label} ${check ? "원본에 없음" : "지웠음"}: ${rel}`));
  if (check) {
    console.log(`${label} ai/ 를 고친 뒤 \`node ai/render.mjs\` 를 실행하세요. 생성물을 직접 고쳤다면 그 내용을 ai/ 로 옮기세요.`);
    return 1;
  }
  return 0;
}

process.exitCode = main();
