# auto-posting

청소업체 엔제이클린 사장님이 혼자 쓰는 블로그 글 페이지입니다. 작업 사진을 올려 두면 매주 네이버 블로그 글 한 편을 발행 직전 상태로 만들고, 사장님이 복사해 직접 발행합니다.

**현재 상태(2026-12-30):** 설계 단계이며 스펙의 T0(네이버로 옮기기 시험)를 하는 중입니다. 실행할 수 있는 서비스 코드는 아직 없습니다.

## 이어서 할 일

1. 아이폰에서 `trial/t0-naver-upload/steps.html`(단계별 화면)을 시험합니다. 볼 것: 앱을 오가도 쓰던 글이 남는지, 사진이 붙여넣은 글 바로 뒤에 들어가는지, 할 만한지. 결과는 `DECISIONS.md`의 S-1에 적고 휴대폰 방식을 정합니다. 네이버에서 등록과 저장은 누르지 않습니다.
2. PC로 옮긴 글을 비공개 발행해 사진이 계속 보이는지 확인합니다.
3. 안드로이드에서 같은 시험을 합니다.
4. 시험이 끝나면 올려 둔 시험 페이지(Cloudflare Worker `post-trial`)와 `trial/` 폴더를 지웁니다.
5. T1(프로젝트 골격)을 시작하기 전에 설치할 라이브러리를 보고하고 승인받습니다.

시험 페이지를 다시 올리거나 지울 때는 Cloudflare 로그인(`npx wrangler login`)이 필요합니다.

```bash
npx wrangler deploy --assets trial/t0-naver-upload --name post-trial --compatibility-date 2026-12-01
npx wrangler delete --name post-trial
```

## 문서

- `specs/weekly-post.md`: 화면, 동작, 시험 방법, 태스크 순서
- `DECISIONS.md`: 확정한 결정과 미해결 질문
- `content/`: 업체 정보, 문체 규칙, 기존 글 이력
- `AGENTS.md`: AI 에이전트 지침. `ai/`에서 생성되므로 직접 고치지 않습니다(`ai/README.md` 참고).

## 처음 클론했을 때

```bash
git config core.hooksPath .githooks
```
