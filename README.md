# DP #6 · 실행 타임라인 & 인계 보드

Design Project #6 팀(6인)의 1주일 실행 일정, 작업물 교환, 인계 현황을 **모든 팀원이 실시간으로 공유**하는 웹 보드입니다.
로그인 없이 사이트에 들어와 **내 이름을 선택**하면 바로 작업할 수 있습니다.

- 사이트: `https://jheroorehj.github.io/HCI-course-timetable/` (GitHub Pages 배포 후)
- 구성: 정적 HTML + Tailwind CDN (빌드 없음) · 데이터 공유: Supabase (실시간 DB + 파일 저장소)

---

## 팀원 사용법

1. 사이트에 들어가면 **"내 이름을 선택하고 시작하세요"** 창이 뜹니다 → 내 이름 클릭.
   (접속할 때마다 먼저 이름을 선택합니다. 목록에 이름이 없으면 팀장에게 배정을 요청하세요.)
2. **내 할 일 · 인계 현황**: 오늘/내일 작업, 밀린 작업, 받을 인계, 넘길 인계가 모여 있습니다.
3. **타임테이블**: 작업을 끝내면 체크 → 팀 전체 진행률에 바로 반영되고 누가 체크했는지 남습니다.
4. **인계 카드** 클릭 →
   - 보내는 사람: 작업물(링크 또는 50MB 이하 파일) 올리기 → **전달 완료로 표시**
   - 받는 사람: 작업물 확인 → **받았어요 · 수령 확인** (문제가 있으면 코멘트로 요청)
   - 오른쪽 위 복사 버튼으로 해당 인계의 링크를 팀 채팅에 공유할 수 있습니다.
5. **공유 자료실**: 인계와 상관없는 참고 자료도 올려 둡니다. 큰 영상 원본은 Google Drive에 올리고 링크로 공유하세요.
6. **팀 활동 기록**: 누가 언제 무엇을 했는지 자동으로 쌓입니다.

## 팀장 사용법 (팀 구성)

- 이름 선택에서 **장영웅(팀장)** 을 선택하면 상단에 **[팀 구성]** 버튼이 생깁니다.
- 역할별로 **팀원 이름**을 입력하고 저장하면 모든 팀원 화면에 즉시 반영되고, 그 이름이 이름 선택 목록에 나타납니다.
- 이름을 비우면 다시 "미배정"이 됩니다. 역할 설명도 여기서 수정할 수 있습니다.
- 배정 전까지는 화면에 "기획 담당", "편집 담당" 같은 역할명이 대신 표시됩니다.

> 로그인이 없으므로 기술적으로는 누구나 팀장을 선택할 수 있습니다. 사이트 주소는 팀 채팅 안에서만 공유하세요.

---

## 배포 세팅 (최초 1회, 팀장)

### 1) 공유 서버 연결 — Supabase (무료)

설정 전에는 **로컬 미리보기 모드**로 동작합니다(이 브라우저에만 저장, 팀 공유 안 됨).

1. https://supabase.com → New project 생성 (Region: Northeast Asia (Seoul) 권장)
2. 왼쪽 **SQL Editor** → New query → [`supabase/schema.sql`](supabase/schema.sql) 내용을 모두 붙여넣고 **Run**
   (테이블 6개, 실시간 동기화, 파일 저장 버킷 `deliverables`가 만들어집니다)
3. **Project Settings → API** 에서 `Project URL`과 `anon public` 키를 복사해 [`config.js`](config.js)에 넣기:
   ```js
   window.DP6_CONFIG = {
     SUPABASE_URL: 'https://xxxx.supabase.co',
     SUPABASE_ANON_KEY: 'eyJ...',
   };
   ```
   anon 키는 공개용이라 커밋해도 됩니다. **`service_role` 키는 절대 넣지 마세요.**
4. 커밋 & push → 상단 상태 표시가 **"실시간 공유 중"**(초록 점)이면 성공.

### 2) 사이트 배포 — GitHub Pages

`main` 브랜치에 push하면 [`.github/workflows/pages.yml`](.github/workflows/pages.yml)이 자동 배포합니다.

1. 저장소 **Settings → Pages → Build and deployment → Source: GitHub Actions** 선택
2. `main`에 push (또는 Actions 탭에서 *Deploy to GitHub Pages* 수동 실행)
3. 배포 주소: `https://<계정>.github.io/HCI-course-timetable/`

> 무료 플랜에서 GitHub Pages는 **공개(public) 저장소**에서만 동작합니다.

### 3) 팀원 초대 (코드 수정/인계용, 선택)

사이트 사용만 할 팀원은 주소만 있으면 됩니다. 일정 자체를 고칠 팀원은
**Settings → Collaborators → Add people** 로 초대하세요.

---

## 유지보수 · 인계 가이드

| 바꾸고 싶은 것 | 수정 위치 |
| --- | --- |
| 일정·작업 내용·인계 단계·마감일 | [`js/data.js`](js/data.js) (`MEMBER_TASKS`, `HANDOFFS`, `DAYS`, `PROJECT`) → push |
| 팀원 이름·역할 | 사이트의 **[팀 구성]** (코드 수정 불필요) |
| 화면/동작 | [`js/app.js`](js/app.js), [`index.html`](index.html) |
| 저장소 연결 방식 | [`js/store.js`](js/store.js) |
| DB 구조 | [`supabase/schema.sql`](supabase/schema.sql) |

- 체크 ID는 `멤버ID_d일차`(예: `m2_d3`) 형식입니다. `MEMBER_TASKS`의 `day`를 바꾸면 기존 체크가 다른 작업에 붙을 수 있으니 주의하세요.
- 로컬에서 확인: `python3 -m http.server` 실행 후 `http://localhost:8000` 접속 (ES module이라 파일을 더블클릭해서 열면 동작하지 않습니다).
