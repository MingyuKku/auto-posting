## 핵심 명령

```bash
node ai/render.mjs                 # ai/ 원본을 고친 뒤 지침·skill 사본 생성 (--check 는 불일치만 확인)
node --test scripts/*.test.mjs ai/*.test.mjs   # 하네스(생성기 · git 훅) 회귀 테스트. 하네스를 고치면 실행
git config core.hooksPath .githooks            # 새로 클론했을 때 git 훅 켜기
```
