## 구조

- `specs/`: 기능 단위 스펙(`spec` skill로 작성). 구현 전에 `specs/weekly-post.md`를 먼저 읽는다.
- `DECISIONS.md`: 확정한 결정과 미해결 질문(`S-n`).
- `content/`: 글 생성에 들어가는 데이터. `business.md`(업체 사실의 유일한 근거), `style.md`(문체·금지 표현), `posts.json`(기존 글. DB의 초기 이력).
- `src/`: 웹페이지와 서버 코드. 아직 없다(스펙의 T1에서 만든다).
- `photos/`: 로컬 시험용 사진. 고객 건물이 찍혀 있어 커밋하지 않는다.
- `ai/`: AI 에이전트 지침·skill의 원본. `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.claude/skills/`, `.agents/skills/`는 여기서 생성된다. 하네스(지침, `ai/`, `.claude/`, `.githooks/`)를 고칠 때와 `src/`를 처음 만들 때 `ai/README.md`를 먼저 읽고, 시점이 된 도입 대기 항목을 도입한다.
