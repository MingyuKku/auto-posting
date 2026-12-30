# 하네스 관리

이 레포에서 AI 코딩 에이전트(Claude Code, Codex, Gemini CLI)가 따르는 지침·skill·권한·훅의 구조와, 아직 도입하지 않은 항목을 기록합니다.
`work_projects` 레포의 하네스를 이 레포에 맞게 줄여 가져왔습니다.

## 원본과 생성물

지침과 skill은 `ai/`에만 쓰고, 도구별 파일은 `node ai/render.mjs`로 만듭니다. 생성물을 직접 고치면 다음 생성 때 사라집니다.

| 원본 | 생성물 | 읽는 도구 |
| :--- | :--- | :--- |
| `ai/partials/*.md`, `ai/templates/AGENTS.md.tmpl` | `AGENTS.md` | Codex (나머지는 아래 파일이 import) |
| `ai/templates/CLAUDE.md.tmpl` | `CLAUDE.md` | Claude Code |
| `ai/templates/GEMINI.md.tmpl` | `GEMINI.md` | Gemini CLI |
| `ai/skills/<이름>/` | `.claude/skills/`, `.agents/skills/` | Claude Code / Codex·Gemini CLI |

## 구성

| 파일 | 역할 |
| :--- | :--- |
| `ai/render.mjs`, `ai/render.test.mjs` | 생성기와 회귀 테스트 |
| `.githooks/pre-commit` | 모든 도구·사람 공통 커밋 검사: `.env*`·`.dev.vars`, 로그인 세션 파일, `photos/`·`runs/`, 생성물 불일치를 막음. `git config core.hooksPath .githooks`로 켬 |
| `scripts/git-hooks.test.mjs` | `pre-commit` 회귀 테스트. 임시 저장소에서 실제 커밋으로 시험 |
| `.claude/settings.json` | (Claude Code) 생성물 편집·비밀값 읽기·force push 금지, 설치·삭제·하네스 수정은 확인 |

## 작성 원칙

- `AGENTS.md`(생성 결과)는 구조와 이유에 집중하고 최대 80줄로 유지합니다. 절차는 skill로 뺍니다.
- 도구가 잡을 수 있는 규칙은 문서에 쓰지 않고 린트·훅에 맡깁니다. 꼭 지켜야 하는 것은 권한이나 훅으로 강제합니다.
- 규칙을 처음부터 많이 만들지 않습니다. 같은 실수가 반복되면 그때 더합니다.
- 글의 문체 규칙은 하네스가 아니라 `content/style.md`에 둡니다. 에이전트가 아니라 글 생성 프롬프트가 읽는 내용입니다.

## 도입 대기

시점이 오면 도입하고, 도입한 행은 지우고 "구성" 표로 옮깁니다. 원본은 `work_projects` 레포에 있습니다.

| 시점 | 항목 | 바꿀 점 |
| :--- | :--- | :--- |
| `package.json`을 만들 때(스펙 T1) | `scripts/verify.sh`, `.claude/hooks/format-and-check.sh`, `.claude/hooks/verify-on-stop.sh`, `scripts/claude-hooks.test.mjs` | 하위 패키지가 아니라 루트 하나가 대상이다. 검사 목록은 typecheck·lint·format:check·test |
| 〃 | `pre-commit`의 Prettier·ESLint 검사 | 〃 |
| 〃 | 네이버 접속 금지 검사 | `src/`에 네이버 로그인·글쓰기 주소가 있으면 실패하는 테스트를 만든다 |

## 도입하지 않은 것

| 항목 | 이유 |
| :--- | :--- |
| 원본 보호 훅(`guard-originals.sh`), `PORTING.md` | 읽기 전용 원본이 없다. 결정은 `DECISIONS.md`에 적는다 |
| 리뷰 에이전트, CI | 개발자가 한 명이고 배포를 손으로 한다. 배포 실수가 생기면 다시 본다 |
