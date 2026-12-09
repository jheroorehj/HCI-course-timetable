// 일정·인계의 "구조" 데이터. 일정 자체를 바꾸려면 이 파일을 수정 후 push 하세요.
// (체크 상태·이름·작업물·코멘트 같은 진행 데이터는 Supabase에 저장되어 팀 전체에 실시간 공유됩니다.)

export const PROJECT = {
  title: '1주일 실행 타임라인과 인계 보드',
  start: '2026-12-07', // DAY 1 (KST)
  deadline: '2026-12-13T23:59:00+09:00',
  deadlineLabel: '12/13 (일) 23:59',
  finalLabel: '12/14 (월)',
  submitNote:
    '발표 슬라이드 원본 · PDF 변환본 · Figma(.fig) · 홍보 영상(.mp4) → 12/13(일) 23:59 전 이루리 업로드 (용량 초과 시 최우혁 교수님 이메일 제출)',
};

export const TRACKS = {
  design:   { id: 'design',   name: '디자인·발표', short: '디자인', color: '#4b6ca8' },
  plan:     { id: 'plan',     name: '기획·대본',   short: '기획',   color: '#7a68a6' },
  film:     { id: 'film',     name: '촬영·연기',   short: '촬영',   color: '#a66e3e' },
  edit:     { id: 'edit',     name: '영상 편집',   short: '편집',   color: '#3f7f7f' },
  qa:       { id: 'qa',       name: 'QA·제출',     short: 'QA',     color: '#527d4f' },
  deadline: { id: 'deadline', name: '핵심 마감',   short: '마감',   color: '#b4443f' },
};

// 작업 흐름: 같은 색 = 같은 결과물을 위해 함께 소통하며 진행하는 업무 묶음 (중채도, 흰 배경 대비 3:1 이상)
export const STREAMS = {
  figma:     { id: 'figma',     name: '디자인 확정',   short: '디자인',   color: '#4f6fae' },
  story:     { id: 'story',     name: '시나리오·콘티', short: '기획·콘티', color: '#7d66b0' },
  shoot:     { id: 'shoot',     name: '촬영',          short: '촬영',     color: '#b0743a' },
  edit:      { id: 'edit',      name: '영상 편집',     short: '편집',     color: '#3d8a87' },
  deck:      { id: 'deck',      name: '발표 자료',     short: '발표자료', color: '#5e8c52' },
  rehearsal: { id: 'rehearsal', name: '리허설·Q&A',    short: '리허설',   color: '#a35d84' },
};

export const DAYS = [
  { stream: 'figma', label: '12/7 (월)',  sub: 'DAY 1',            gate: 'QA 정리 · 시나리오 착수',               track: 'qa' },
  { stream: 'story', label: '12/8 (화)',  sub: 'DAY 2',            gate: '시나리오 완성',                          track: 'plan' },
  { stream: 'figma', label: '12/9 (수)',  sub: 'DAY 3 · 설계 마감', gate: 'Figma 완료 · 콘티/대본/연출 완성',       track: 'deadline' },
  { stream: 'shoot', label: '12/10 (목)', sub: 'DAY 4 · 촬영 준비', gate: '촬영 준비 · 슬라이드 구조 설계',         track: 'film' },
  { stream: 'shoot', label: '12/11 (금)', sub: 'DAY 5 · 촬영일',    gate: '홍보 영상 현장 촬영 · 발표 소스 인계',   track: 'film' },
  { stream: 'edit', label: '12/12 (토)', sub: 'DAY 6 · 영상 마감', gate: '영상 편집·최종 렌더링 · 슬라이드 제작', track: 'edit' },
  { stream: 'deck', label: '12/13 (일)', sub: '23:59 제출 마감',   gate: '발표자료 완성 · 리허설 · 23:59 제출',   track: 'deadline', emphasis: 'dark' },
  { stream: 'rehearsal', label: '12/14 (월)', sub: '최종 발표 D-DAY',   gate: 'Early-Bird 최종 발표',                   track: 'deadline', emphasis: 'red' },
];

// name이 비어 있으면 "미배정" — 팀장이 사이트의 [팀 구성] 화면에서 이름을 배정합니다.
// label은 배정 전까지 화면에 대신 표시되는 역할명입니다.
// 표의 줄 순서: 팀장 → QA(디자인 확정을 팀장과 함께) → 기획 → 주연 → 촬영 → 편집
export const DEFAULT_MEMBERS = [
  { id: 'm0', name: '장영웅', label: '팀장',     role: '팀장·디자인·발표·감독', leader: true },
  { id: 'm5', name: '',       label: 'QA 담당',   role: 'QA·시연 캡처·최종 제출' },
  { id: 'm1', name: '',       label: '기획 담당', role: '시나리오·콘티·대본·Q&A' },
  { id: 'm2', name: '',       label: '주연 담당', role: '주연·나레이션·음향' },
  { id: 'm3', name: '',       label: '촬영 담당', role: '조연·스마트폰 촬영' },
  { id: 'm4', name: '',       label: '편집 담당', role: '영상 편집·UI 합성' },
];

// link: true → 다음 날 작업과 이어지는 업무 (마감·인계까지 한 줄로 연결해 표시)
export const MEMBER_TASKS = {
  m0: [
    { day: 0, stream: 'figma', link: true, track: 'design',   text: '역할 확정 및 QA 수정 범위 파악' },
    { day: 1, stream: 'figma', link: true, track: 'design',   text: 'DP #5 피드백 반영 Figma 수정 / 시나리오 컨펌' },
    { day: 2, stream: 'figma', track: 'deadline', text: 'Figma 디자인 수정 최종 완료 / 콘티·대본·연출 협의 확정', handoffTo: ['m1', 'm4', 'm5'] },
    { day: 3, stream: 'deck', track: 'design',   text: '슬라이드 구조 설계 (15분 발표 흐름)' },
    { day: 4, stream: 'shoot', track: 'film',     text: '홍보 영상 현장 총괄 디렉팅' },
    { day: 5, stream: 'deck', link: true, track: 'design',   text: '발표자료(슬라이드) 집중 제작 / 영상 1차본 피드백' },
    { day: 6, stream: 'deck', track: 'deadline', text: '발표자료 최종 완성 / 리허설' },
    { day: 7, stream: 'rehearsal', track: 'deadline', text: '15분 Early-Bird 본 발표 및 Q&A 대응' },
  ],
  // 기획: 시나리오 → 콘티를 촬영·편집 담당과 함께 만든다
  m1: [
    { day: 0, stream: 'story', link: true, track: 'plan',     text: '2분 홍보 영상 시나리오 초안 작성' },
    { day: 1, stream: 'story', link: true, track: 'deadline', text: '홍보 영상 시나리오 최종 완성', handoffLabel: '전원' },
    { day: 2, stream: 'story', track: 'deadline', text: '콘티·대본·연출안 최종 완성 (편집 담당과 공동 확정)', handoffTo: ['m2', 'm3'] },
    { day: 3, stream: 'deck', link: true, track: 'plan',     text: '최종 Figma 기반 발표 대본 초안 작성' },
    { day: 4, stream: 'deck', track: 'plan',     text: '발표 대본 + 5분 Q&A 시트 완성', handoffTo: ['m0'] },
  ],
  m2: [
    { day: 0, stream: 'story', link: true, track: 'film',     text: '시나리오 방향 확인' },
    { day: 1, stream: 'story', link: true, track: 'film',     text: '완성 시나리오 숙지 / BGM·효과음 서치' },
    { day: 2, stream: 'story', track: 'plan',     text: '콘티·대본 리딩 및 연출 협의 완료' },
    { day: 4, stream: 'shoot', track: 'film',     text: '주연 현장 촬영 / 나레이션·음향 소스 전달', handoffTo: ['m4'] },
    { day: 5, stream: 'edit', track: 'edit',     text: '편집 중 음향·나레이션 보완 대응' },
  ],
  // 촬영: 스마트폰 촬영이라 장비 준비 대신 기획 담당과 장면·장소·콘티를 함께 맞춘다
  m3: [
    { day: 0, stream: 'story', link: true, track: 'plan',     text: '기획 담당과 시나리오 장면 협의 (스마트폰으로 찍을 수 있는 장면 확인)' },
    { day: 1, stream: 'story', link: true, track: 'film',     text: '시나리오 기준 촬영 장소·소품 확인' },
    { day: 2, stream: 'story', track: 'plan',     text: '기획 담당과 콘티 기반 촬영 순서·동선 확정' },
    { day: 3, stream: 'shoot', link: true, track: 'film',     text: '금요일 촬영 준비: 장소·동선·촬영 순서 최종 확인' },
    { day: 4, stream: 'shoot', track: 'film',     text: '스마트폰 현장 촬영 / 원본 푸티지 전달', handoffTo: ['m4'] },
    { day: 5, stream: 'edit', track: 'film',     text: '편집 요청 시 보충 촬영' },
  ],
  // 편집: 기획 의도와 편집 의도가 맞는 콘티를 기획 담당과 함께 확정한다
  m4: [
    { day: 0, stream: 'story', link: true, track: 'edit',     text: '레퍼런스 분석 · 기획 담당과 영상 방향 공유' },
    { day: 1, stream: 'story', link: true, track: 'edit',     text: '시나리오 검토 · 기획 담당과 편집 톤 합의' },
    { day: 2, stream: 'story', track: 'deadline', text: '기획 담당과 콘티 공동 확정 (컷 길이·전환·자막) / 편집 템플릿 세팅' },
    { day: 3, stream: 'edit', link: true, track: 'edit',     text: 'UI 캡처 수령 · 편집 템플릿과 UI 합성 화면 미리 작업' },
    { day: 4, stream: 'edit', link: true, track: 'edit',     text: '합성 화면 완성 · 밤에 촬영본·나레이션 수령' },
    { day: 5, stream: 'edit', track: 'deadline', text: '1차 편집 → 팀장 피드백 반영 → 최종 .mp4 렌더링', handoffTo: ['m0', 'm5'] },
    { day: 6, stream: 'deck', track: 'edit',     text: '슬라이드 내 영상 재생·오디오 최종 테스트' },
  ],
  m5: [
    { day: 0, stream: 'figma', track: 'qa',       text: 'DP #5 휴리스틱 평가 피드백 정리', handoffTo: ['m0'] },
    { day: 1, stream: 'figma', link: true, track: 'qa',       text: '추가 사용자 테스트 여부 확인 및 준비' },
    { day: 2, stream: 'figma', track: 'qa',       text: '수정 완료 Figma 최종 확인' },
    { day: 3, stream: 'edit', track: 'qa',       text: '영상 합성용 UI 화면 캡처 전달', handoffTo: ['m4'] },
    { day: 4, stream: 'deck', track: 'qa',       text: 'DP #5 Before/After + 과업 시연 GIF 전달', handoffTo: ['m0'] },
    { day: 5, stream: 'deck', link: true, track: 'qa',       text: '제출 파일 4종 포맷 사전 검수' },
    { day: 6, stream: 'deck', track: 'deadline', text: '슬라이드·PDF·.fig·.mp4 패키징 및 23:59 이루리 제출' },
  ],
};

export const HANDOFFS = [
  { step: '01', stream: 'figma', day: 0, time: '12/7 (월) 밤', track: 'qa', from: ['m5'], to: ['m0'],
    deliverable: 'DP #5 휴리스틱 평가 피드백 정리표', next: '화~수 Figma 디자인 수정' },
  { step: '02', stream: 'story', day: 1, time: '12/8 (화) 밤', track: 'plan', from: ['m1'], to: ['m0', 'm2', 'm3', 'm4', 'm5'], toLabel: '전원',
    deliverable: '2분 홍보 영상 시나리오 최종 완성본', next: '수 콘티·대본·연출 완성 및 장소 섭외' },
  { step: '03', stream: 'story', day: 2, time: '12/9 (수) 밤', track: 'deadline', from: ['m0', 'm1', 'm4'], to: ['m2', 'm3', 'm5'],
    deliverable: '최종 Figma 링크 + 콘티·대본·연출안 확정본', next: '목 현장 촬영, UI 캡처, 발표 대본 착수' },
  { step: '04', stream: 'shoot', day: 4, time: '12/11 (금) 밤', track: 'film', from: ['m2', 'm3', 'm5'], to: ['m4'],
    deliverable: '촬영 원본 푸티지 + 나레이션/음향 (UI 캡처는 목요일 먼저)', next: '토 1차 편집 → 피드백 → 최종 렌더링' },
  { step: '05', stream: 'deck', day: 4, time: '12/11 (금) 밤', track: 'design', from: ['m1', 'm5'], to: ['m0'],
    deliverable: '발표 대본·Q&A 시트 + Before/After·시연 GIF', next: '토~일 발표 슬라이드 집중 제작' },
  { step: '06', stream: 'edit', day: 5, time: '12/12 (토) 밤', track: 'edit', from: ['m4'], to: ['m0', 'm5'],
    deliverable: '최종 렌더링 홍보 영상 (.mp4)', next: '일 발표자료 삽입, 리허설, 제출 패키징' },
  { step: '07', stream: 'deck', day: 6, time: '12/13 (일) 23:59 전', track: 'deadline', from: ['m0', 'm5'], to: [], toLabel: '이루리 제출 (4종)',
    deliverable: '슬라이드 원본 + PDF + Figma(.fig) + 영상(.mp4)', next: '12/14 (월) 15분 Early-Bird 최종 발표' },
];

export const HANDOFF_STATUS = {
  waiting:  { label: '대기' },
  sent:     { label: '전달됨' },
  received: { label: '수령 완료' },
};

// 과업 상세 설명 (카드를 누르면 나오는 패널). key = '멤버ID-일차(0~7)'
// do: 해야 할 일 단계, due: 마감 시각을 따로 적어야 할 때만
export const TASK_DETAILS = {
  'm0-0': { do: ['팀원별 역할을 최종 확정하고 사이트 [팀 구성]에서 이름을 배정', 'QA 담당의 DP #5 휴리스틱 피드백 정리표(STEP 1)를 받아 수정할 화면과 우선순위 결정', '12/9까지 끝낼 Figma 수정 범위를 팀에 공유'] },
  'm0-1': { do: ['우선순위가 높은 이슈부터 Figma 화면 수정', '기획 담당의 시나리오 최종본을 검토하고 당일 컨펌 (수정 요청은 인계 코멘트로)'] },
  'm0-2': { do: ['Figma 수정을 마무리하고 최종 링크를 STEP 3 인계에 등록', '기획 담당과 콘티·대본·연출안을 최종 확정', '편집·QA 담당에게 영상 합성과 UI 캡처에 쓸 화면 범위 전달'] },
  'm0-3': { do: ['15분 발표 흐름(문제 → 과정 → 결과 → 시연) 목차와 슬라이드 구조 설계', '금요일 촬영 콘티·동선을 촬영 담당과 최종 점검'] },
  'm0-4': { do: ['콘티 순서대로 촬영을 진행하며 컷마다 OK 여부 판단', '촬영 담당과 동선·타임테이블을 현장에서 맞춤', '누락되거나 다시 찍을 컷 목록을 정리해 편집 담당에게 공유', '기획 담당의 대본·Q&A 시트와 QA 담당의 Before/After·시연 GIF(STEP 5) 수령 확인'] },
  'm0-5': { do: ['받은 대본·GIF를 반영해 슬라이드 본문과 시각 자료 집중 제작', '편집 담당의 영상 1차본을 보고 수정 요청을 바로 전달 (토요일 안에 최종 렌더링되도록)'] },
  'm0-6': { do: ['최종 영상(.mp4)을 슬라이드에 넣고 재생 확인', '리허설로 15분 발표 흐름과 시간 점검 후 수정 반영', '슬라이드 원본·PDF를 QA 담당에게 넘겨 23:59 제출 전에 패키징'], due: '12/13 (일) 23:59 제출 전' },
  'm0-7': { do: ['15분 Early-Bird 본 발표 진행', 'Q&A 직접 대응 (기획 담당의 Q&A 시트 참고)'], due: '12/14 (월) 발표' },

  'm1-0': { do: ['2분 홍보 영상의 장면·내레이션·자막 구성 초안 작성', '주연·촬영 담당과 장면을 실제로 찍을 수 있는지 확인', '팀장에게 방향 확인 받기'] },
  'm1-1': { do: ['피드백을 반영한 시나리오 최종본 완성', 'STEP 2 인계에 올려 전원에게 공유'] },
  'm1-2': { do: ['편집 담당과 함께 컷별 콘티(구도·대사·컷 길이·전환·자막)를 기획 의도와 편집 의도가 맞게 확정', '대본과 연출 포인트 완성', '주연·촬영 담당과 리딩해 실제 촬영 가능 여부 확인', '확정본을 STEP 3 인계에 등록'] },
  'm1-3': { do: ['최종 Figma를 기준으로 15분 발표 대본 초안 작성', '팀장의 슬라이드 구조와 흐름 맞추기'] },
  'm1-4': { do: ['예상 질문 10개 이상과 답변 정리', '발표 대본과 Q&A 시트를 STEP 5 인계로 팀장에게 전달'] },

  'm2-0': { do: ['기획 담당의 시나리오 초안 방향 확인', '연기와 내레이션 톤에 대한 의견 전달'] },
  'm2-1': { do: ['완성된 시나리오 숙지', '저작권 문제가 없는 BGM·효과음 후보를 3개 이상 찾아 자료실에 공유'] },
  'm2-2': { do: ['기획·촬영·편집 담당과 콘티·대본 리딩', '대사 타이밍과 연출 수정 사항을 메모해 기획 담당과 확정'] },
  'm2-4': { do: ['주연 촬영 (목요일 일정 불가로 금요일로 이동)', '내레이션 녹음 및 음향 소스 정리', '원본 음원을 STEP 4 인계로 편집 담당에게 전달'] },

  'm3-0': { do: ['기획 담당의 시나리오 초안을 보고 장면별로 스마트폰으로 찍을 수 있는지 의견 전달', '필요한 장소·소품 후보를 기획 담당과 함께 정리'] },
  'm3-1': { do: ['시나리오 장면별 촬영 장소와 소품 확인 (스마트폰 촬영 기준, 조명·소음 확인)', '기획 담당과 장면별 장소 확정'] },
  'm3-2': { do: ['기획 담당과 콘티를 보며 컷별 촬영 순서·동선 확정', '주연 담당·팀장과 공유'] },
  'm3-3': { do: ['금요일 촬영 장소 사용 가능 여부와 시간 재확인', '콘티 기준 촬영 순서·동선을 팀장·주연 담당과 최종 확인', '스마트폰 배터리·저장 공간 확보'] },
  'm3-4': { do: ['스마트폰으로 현장 촬영 (가로 화면, 같은 해상도·프레임으로 통일)', '촬영 원본을 바로 백업', '원본 푸티지를 STEP 4 인계로 편집 담당에게 전달'] },

  'm4-0': { do: ['예시 영상(YouMote)의 컷 길이·자막·전환 방식 분석', '분석 결과를 기획 담당과 공유해 영상 방향 맞추기'] },
  'm4-1': { do: ['시나리오를 편집 관점에서 검토 (길이·장면 전환)', '기획 담당과 편집 톤(속도·자막 스타일·색감) 합의'] },
  'm4-2': { do: ['기획 담당과 콘티를 함께 확정: 기획 의도와 편집 의도(컷 길이·전환·자막)가 일치하도록', '편집 프로젝트와 자막·UI 합성 템플릿 준비', '확정 콘티를 STEP 3 인계에 함께 등록'], due: '12/9 (수) 밤' },
  'm4-3': { do: ['QA 담당의 UI 캡처(목요일 전달) 수령', '편집 프로젝트·자막 템플릿 준비, Figma UI 합성 화면을 촬영 전에 미리 제작'] },
  'm4-4': { do: ['UI 합성 화면 완성', '밤에 촬영본·나레이션(STEP 4) 수령, 빠진 소스는 즉시 요청'] },
  'm4-5': { do: ['촬영본 1차 컷 편집·자막·음향 믹싱·UI 합성', '1차본을 팀장에게 공유해 피드백 받기', '피드백 반영 후 최종 .mp4 렌더링, STEP 6 인계로 팀장·QA 담당에게 전달'] },
  'm4-6': { do: ['발표 PC에서 슬라이드 속 영상 재생과 음량 최종 테스트'] },

  'm5-0': { do: ['DP #5 휴리스틱 평가 결과를 이슈·심각도·수정안 표로 정리', 'STEP 1 인계로 팀장에게 전달'] },
  'm5-1': { do: ['추가 사용자 테스트가 필요한지 판단', '필요하면 테스트 과업과 참가자 준비'] },
  'm5-2': { do: ['팀장이 수정한 Figma가 피드백을 반영했는지 체크리스트로 확인'] },
  'm5-3': { do: ['영상 합성용 UI 화면을 고해상도로 캡처', 'STEP 4 인계로 편집 담당에게 전달'] },
  'm5-4': { do: ['DP #5 Before/After 비교와 과업 시연 GIF 제작', 'STEP 5 인계로 팀장에게 전달'] },
  'm5-5': { do: ['제출 파일 4종(슬라이드 원본, PDF, .fig, .mp4) 형식과 용량 사전 점검', '이루리 업로드 용량 제한 확인'] },
  'm5-6': { do: ['4종 파일을 패키징해 이루리에 업로드', '용량 초과 시 최우혁 교수님께 이메일 제출'], due: '12/13 (일) 23:59' },
  'm2-5': { do: ['편집 담당이 요청하면 내레이션 재녹음·음향 보완'] },
  'm3-5': { do: ['편집 담당이 요청한 누락 컷을 스마트폰으로 보충 촬영 (토요일 오전 중)'] },
};

// 이번 주 멘토링 가능 시간 (팀장이 받은 시간표 그대로, 수·목). B의 5시~7시 30분은 오후(17:00~19:30)
// 목요일 1A·1B '수업 끝난 이후 ~ 11시'는 시작 시각이 정해지지 않아 '수업 후'로 표기
// 각 팀원은 칸마다 대면 가능 / 비대면만 / 불가 중 하나를 고른다. 대면 가능 = 비대면도 가능
export const MENTOR_OPEN_TO_ALL = false; // false: 팀장만 보임 (미리보기). 공지 후 true로 바꾸면 전원에게 보임
const A_SLOTS = [['1A', '15:00', '15:30'], ['2A', '15:30', '16:00'], ['3A', '16:00', '16:30'], ['4A', '16:30', '17:00'], ['5A', '17:00', '17:30'], ['6A', '17:30', '18:00']];
const B_LATE = [['4B', '17:00', '17:30'], ['5B', '17:30', '18:00'], ['6B', '18:00', '18:30'], ['7B', '18:30', '19:00'], ['8B', '19:00', '19:30']];
const B_MORNING = [['1B', '09:10', '09:40'], ['2B', '09:40', '10:10'], ['3B', '10:10', '10:40']];
export const MENTOR_DAYS = [
  { id: 'wed', label: '수', groups: { A: A_SLOTS, B: [...B_MORNING, ...B_LATE] } },
  { id: 'thu', label: '목', groups: {
    A: [['1A', '수업 후', '11:00'], ['2A', '11:00', '11:30'], ['3A', '15:00', '15:30'], ['4A', '15:30', '16:00']],
    B: [['1B', '수업 후', '11:00'], ['2B', '17:00', '17:30'], ['3B', '17:30', '18:00'], ['4B', '18:00', '18:30'], ['5B', '18:30', '19:00'], ['6B', '19:00', '19:30']],
  } },
]
// 칸 id: '요일-코드' (예: tue-4B)
export const MENTOR_SLOT_IDS = MENTOR_DAYS.flatMap((d) => Object.values(d.groups).flat().map(([code]) => `${d.id}-${code}`));
