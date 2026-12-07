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
  { stream: 'shoot', label: '12/10 (목)', sub: 'DAY 4 · 촬영일',    gate: '홍보 영상 현장 촬영',                    track: 'film' },
  { stream: 'edit', label: '12/11 (금)', sub: 'DAY 5 · 소스 인계', gate: '영상 1차 편집 · 발표 소스 인계',         track: 'edit' },
  { stream: 'deck', label: '12/12 (토)', sub: 'DAY 6',            gate: '영상 최종 마감 · 슬라이드 제작',         track: 'design' },
  { stream: 'deck', label: '12/13 (일)', sub: '23:59 제출 마감',   gate: '발표자료 완성 · 리허설 · 23:59 제출',   track: 'deadline', emphasis: 'dark' },
  { stream: 'rehearsal', label: '12/14 (월)', sub: '최종 발표 D-DAY',   gate: 'Early-Bird 최종 발표',                   track: 'deadline', emphasis: 'red' },
];

// name이 비어 있으면 "미배정" — 팀장이 사이트의 [팀 구성] 화면에서 이름을 배정합니다.
// label은 배정 전까지 화면에 대신 표시되는 역할명입니다.
export const DEFAULT_MEMBERS = [
  { id: 'm0', name: '장영웅', label: '팀장',     role: '팀장·디자인·발표·감독', leader: true },
  { id: 'm1', name: '',       label: '기획 담당', role: '시나리오·콘티·대본·Q&A' },
  { id: 'm2', name: '',       label: '주연 담당', role: '주연·나레이션·음향·타임키핑' },
  { id: 'm3', name: '',       label: '촬영 담당', role: '조연·촬영·현장 진행' },
  { id: 'm4', name: '',       label: '편집 담당', role: '영상 편집·UI 합성' },
  { id: 'm5', name: '',       label: 'QA 담당',   role: 'QA·시연 캡처·최종 제출' },
];

// link: true → 다음 날 작업과 이어지는 업무 (마감·인계까지 한 줄로 연결해 표시)
export const MEMBER_TASKS = {
  m0: [
    { day: 0, stream: 'figma', link: true, track: 'design',   text: '역할 확정 및 QA 수정 범위 파악' },
    { day: 1, stream: 'figma', link: true, track: 'design',   text: 'DP #5 피드백 반영 Figma 수정 / 시나리오 컨펌' },
    { day: 2, stream: 'figma', track: 'deadline', text: 'Figma 디자인 수정 최종 완료 / 콘티·대본·연출 협의 확정', handoffTo: ['m1', 'm4', 'm5'] },
    { day: 3, stream: 'shoot', track: 'film',     text: '홍보 영상 현장 총괄 디렉팅' },
    { day: 4, stream: 'deck', link: true, track: 'design',   text: '슬라이드 구조 설계 및 소스 수령' },
    { day: 5, stream: 'deck', link: true, track: 'design',   text: '발표자료(슬라이드) 집중 제작 / 영상 1차본 피드백' },
    { day: 6, stream: 'deck', track: 'deadline', text: '발표자료 최종 완성 / 저녁 전체 리허설' },
    { day: 7, stream: 'rehearsal', track: 'deadline', text: '15분 Early-Bird 본 발표 진행' },
  ],
  m1: [
    { day: 0, stream: 'story', link: true, track: 'plan',     text: '2분 홍보 영상 시나리오 초안 작성' },
    { day: 1, link: true, stream: 'story', track: 'deadline', text: '홍보 영상 시나리오 최종 완성', handoffLabel: '전원' },
    { day: 2, stream: 'story', track: 'deadline', text: '콘티·대본·연출안 최종 완성', handoffTo: ['m2', 'm3', 'm4'] },
    { day: 3, stream: 'deck', link: true, track: 'plan',     text: '최종 Figma 기반 발표 대본 초안 작성' },
    { day: 4, stream: 'deck', track: 'plan',     text: '발표 대본 + 5분 Q&A 시트 완성', handoffTo: ['m0'] },
    { day: 5, stream: 'rehearsal', link: true, track: 'plan',     text: 'Q&A 예상 답변 보완 및 숙지' },
    { day: 6, stream: 'rehearsal', link: true, track: 'plan',     text: '전체 리허설 참여 및 대본 미세 수정' },
    { day: 7, stream: 'rehearsal', track: 'deadline', text: 'Q&A 공동 대응' },
  ],
  m2: [
    { day: 0, stream: 'story', link: true, track: 'film',     text: '시나리오 방향 확인' },
    { day: 1, stream: 'story', link: true, track: 'film',     text: '완성 시나리오 숙지 / BGM·효과음 서치' },
    { day: 2, stream: 'story', track: 'plan',     text: '콘티·대본 리딩 및 연출 협의 완료' },
    { day: 3, stream: 'shoot', track: 'film',     text: '주연 현장 촬영 / 나레이션·음향 소스 전달', handoffTo: ['m4'] },
    { day: 4, stream: 'edit', track: 'edit',     text: '편집 중 음향·나레이션 보완 대응' },
    { day: 5, stream: 'rehearsal', link: true, track: 'plan',     text: '리허설 타임키핑 체크리스트 준비' },
    { day: 6, stream: 'rehearsal', track: 'deadline', text: '전체 리허설 15분 타임키핑·영상 타이밍 체크' },
    { day: 7, stream: 'rehearsal', track: 'deadline', text: 'Q&A 공동 대응' },
  ],
  m3: [
    { day: 0, stream: 'shoot', track: 'film',     text: '촬영 장비(카메라·삼각대·마이크) 점검' },
    { day: 1, stream: 'story', link: true, track: 'film',     text: '시나리오 기준 촬영 장소·소품 섭외' },
    { day: 2, stream: 'story', track: 'plan',     text: '콘티 기반 촬영 동선·타임테이블 확정' },
    { day: 3, stream: 'shoot', track: 'film',     text: '조연 연기 및 현장 촬영 / 원본 푸티지 전달', handoffTo: ['m4'] },
    { day: 4, stream: 'edit', track: 'film',     text: '추가 컷 필요 시 보충 촬영 대응' },
    { day: 5, stream: 'rehearsal', link: true, track: 'plan',     text: 'Q&A 예상 질문 숙지' },
    { day: 6, stream: 'rehearsal', link: true, track: 'plan',     text: '전체 리허설 참여' },
    { day: 7, stream: 'rehearsal', track: 'deadline', text: 'Q&A 공동 대응' },
  ],
  m4: [
    { day: 0, stream: 'story', link: true, track: 'edit',     text: '예시 영상(YouMote) 레퍼런스 분석' },
    { day: 1, stream: 'story', link: true, track: 'edit',     text: '시나리오 확인 및 편집 톤 합의' },
    { day: 2, stream: 'story', track: 'edit',     text: '콘티·연출 협의 / 편집 프로젝트·UI 합성 템플릿 세팅' },
    { day: 3, stream: 'edit', link: true, track: 'edit',     text: '밤 촬영본·나레이션·UI 캡처 일괄 수령' },
    { day: 4, stream: 'edit', link: true, track: 'edit',     text: '1차 컷 편집·자막·음향 믹싱·Figma UI 합성' },
    { day: 5, stream: 'edit', track: 'deadline', text: '피드백 반영 및 최종 .mp4 렌더링', handoffTo: ['m0', 'm5'] },
    { day: 6, stream: 'deck', track: 'edit',     text: '슬라이드 내 영상 재생·오디오 최종 테스트' },
    { day: 7, stream: 'rehearsal', track: 'deadline', text: 'Q&A 공동 대응' },
  ],
  m5: [
    { day: 0, stream: 'figma', track: 'qa',       text: 'DP #5 휴리스틱 평가 피드백 정리', handoffTo: ['m0'] },
    { day: 1, stream: 'figma', link: true, track: 'qa',       text: '추가 사용자 테스트 여부 확인 및 준비' },
    { day: 2, stream: 'figma', track: 'qa',       text: '수정 완료 Figma 최종 확인' },
    { day: 3, stream: 'edit', track: 'qa',       text: '영상 합성용 UI 화면 캡처 전달', handoffTo: ['m4'] },
    { day: 4, stream: 'deck', track: 'qa',       text: 'DP #5 Before/After + 과업 시연 GIF 전달', handoffTo: ['m0'] },
    { day: 5, stream: 'deck', link: true, track: 'qa',       text: '제출 파일 4종 포맷 사전 검수' },
    { day: 6, stream: 'deck', track: 'deadline', text: '슬라이드·PDF·.fig·.mp4 패키징 및 23:59 이루리 제출' },
    { day: 7, stream: 'rehearsal', track: 'deadline', text: 'Q&A 공동 대응' },
  ],
};

export const HANDOFFS = [
  { step: '01', stream: 'figma', day: 0, time: '12/7 (월) 밤', track: 'qa', from: ['m5'], to: ['m0'],
    deliverable: 'DP #5 휴리스틱 평가 피드백 정리표', next: '화~수 Figma 디자인 수정' },
  { step: '02', stream: 'story', day: 1, time: '12/8 (화) 밤', track: 'plan', from: ['m1'], to: ['m0', 'm2', 'm3', 'm4', 'm5'], toLabel: '전원',
    deliverable: '2분 홍보 영상 시나리오 최종 완성본', next: '수 콘티·대본·연출 완성 및 장소 섭외' },
  { step: '03', stream: 'story', day: 2, time: '12/9 (수) 밤', track: 'deadline', from: ['m0', 'm1'], to: ['m2', 'm3', 'm4', 'm5'],
    deliverable: '최종 Figma 링크 + 콘티·대본·연출안 확정본', next: '목 현장 촬영, UI 캡처, 발표 대본 착수' },
  { step: '04', stream: 'shoot', day: 3, time: '12/10 (목) 밤', track: 'film', from: ['m2', 'm3', 'm5'], to: ['m4'],
    deliverable: '촬영 원본 푸티지 + 나레이션/음향 + UI 캡처', next: '금~토 1차 컷 편집 및 Figma UI 합성' },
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
  'm0-3': { do: ['콘티 순서대로 촬영을 진행하며 컷마다 OK 여부 판단', '촬영 담당과 동선·타임테이블을 현장에서 맞춤', '누락되거나 다시 찍을 컷 목록을 정리해 편집 담당에게 공유'] },
  'm0-4': { do: ['15분 발표 흐름(문제 → 과정 → 결과 → 시연) 목차 설계', '기획 담당의 대본·Q&A 시트와 QA 담당의 Before/After·시연 GIF(STEP 5) 수령 확인'] },
  'm0-5': { do: ['슬라이드 본문과 시각 자료 집중 제작', '편집 담당의 영상 1차본을 보고 수정 요청을 당일 전달'] },
  'm0-6': { do: ['최종 영상(.mp4)을 슬라이드에 넣고 재생 확인', '저녁 전체 리허설을 진행하고 수정 사항 반영', '슬라이드 원본·PDF를 QA 담당에게 넘겨 23:59 제출 전에 패키징'], due: '12/13 (일) 23:59 제출 전' },
  'm0-7': { do: ['15분 Early-Bird 본 발표 진행', 'Q&A 공동 대응을 이끌고 답변 담당 배분'], due: '12/14 (월) 발표' },

  'm1-0': { do: ['2분 홍보 영상의 장면·내레이션·자막 구성 초안 작성', '주연·촬영 담당과 장면을 실제로 찍을 수 있는지 확인', '팀장에게 방향 확인 받기'] },
  'm1-1': { do: ['피드백을 반영한 시나리오 최종본 완성', 'STEP 2 인계에 올려 전원에게 공유'] },
  'm1-2': { do: ['컷별 콘티(구도·대사·소요 시간), 대본, 연출 포인트 완성', '주연·촬영·편집 담당과 리딩하며 실제 촬영 가능 여부 협의', '확정본을 STEP 3 인계에 등록'] },
  'm1-3': { do: ['최종 Figma를 기준으로 15분 발표 대본 초안 작성', '팀장의 슬라이드 구조와 흐름 맞추기'] },
  'm1-4': { do: ['예상 질문 10개 이상과 답변 정리', '발표 대본과 Q&A 시트를 STEP 5 인계로 팀장에게 전달'] },
  'm1-5': { do: ['Q&A 답변 보완, 질문별 답변 담당 나누기', '답변 근거 자료의 위치 정리'] },
  'm1-6': { do: ['전체 리허설에 참여해 대본 타이밍 확인', '수정한 최종 대본을 팀에 공유'] },
  'm1-7': { do: ['Q&A에서 맡은 질문 답변'], due: '12/14 (월) 발표' },

  'm2-0': { do: ['기획 담당의 시나리오 초안 방향 확인', '연기와 내레이션 톤에 대한 의견 전달'] },
  'm2-1': { do: ['완성된 시나리오 숙지', '저작권 문제가 없는 BGM·효과음 후보를 3개 이상 찾아 자료실에 공유'] },
  'm2-2': { do: ['기획·촬영·편집 담당과 콘티·대본 리딩', '대사 타이밍과 연출 수정 사항을 메모해 기획 담당과 확정'] },
  'm2-3': { do: ['주연 촬영', '내레이션 녹음 및 음향 소스 정리', '원본 음원을 STEP 4 인계로 편집 담당에게 전달'] },
  'm2-4': { do: ['편집 담당이 요청하면 내레이션 재녹음·음향 보완'] },
  'm2-5': { do: ['15분 발표의 구간별 시간표(타임키핑 체크리스트) 작성'] },
  'm2-6': { do: ['리허설에서 구간별 시간을 기록하고 초과 구간 피드백', '영상 재생 타이밍 확인'], due: '12/13 (일) 저녁 리허설' },
  'm2-7': { do: ['Q&A에서 맡은 질문 답변'], due: '12/14 (월) 발표' },

  'm3-0': { do: ['카메라·삼각대·마이크·배터리·메모리 점검', '부족한 장비는 대여 예약'] },
  'm3-1': { do: ['시나리오 장면별 촬영 장소 확보와 사용 허가', '필요한 소품 목록 작성 후 준비', '기획 담당과 장면별 장소 확인'] },
  'm3-2': { do: ['콘티 기준으로 컷별 촬영 순서·이동 동선·시간표 확정', '주연 담당·팀장과 공유'] },
  'm3-3': { do: ['조연 연기와 현장 촬영 진행', '촬영 원본을 바로 백업', '원본 푸티지를 STEP 4 인계로 편집 담당에게 전달'] },
  'm3-4': { do: ['편집 담당이 요청한 누락 컷 보충 촬영'] },
  'm3-5': { do: ['Q&A 예상 질문과 답변 숙지'] },
  'm3-6': { do: ['전체 리허설 참여'] },
  'm3-7': { do: ['Q&A에서 맡은 질문 답변'], due: '12/14 (월) 발표' },

  'm4-0': { do: ['예시 영상(YouMote)의 컷 길이·자막·전환 방식 분석'] },
  'm4-1': { do: ['시나리오 확인', '기획 담당과 편집 톤(속도·자막 스타일·색감) 합의'] },
  'm4-2': { do: ['콘티·연출 협의에 참여해 편집에 필요한 컷 확인', '편집 프로젝트와 자막·UI 합성 템플릿 준비'] },
  'm4-3': { do: ['촬영본·나레이션·UI 캡처(STEP 4)를 받았는지 확인', '빠진 소스가 있으면 즉시 요청'] },
  'm4-4': { do: ['1차 컷 편집, 자막, 음향 믹싱, Figma UI 합성', '1차본을 팀장에게 공유해 피드백 받기'] },
  'm4-5': { do: ['피드백을 반영해 최종 .mp4 렌더링', 'STEP 6 인계로 팀장·QA 담당에게 전달'] },
  'm4-6': { do: ['발표 PC에서 슬라이드 속 영상 재생과 음량 최종 테스트'] },
  'm4-7': { do: ['Q&A에서 맡은 질문 답변'], due: '12/14 (월) 발표' },

  'm5-0': { do: ['DP #5 휴리스틱 평가 결과를 이슈·심각도·수정안 표로 정리', 'STEP 1 인계로 팀장에게 전달'] },
  'm5-1': { do: ['추가 사용자 테스트가 필요한지 판단', '필요하면 테스트 과업과 참가자 준비'] },
  'm5-2': { do: ['팀장이 수정한 Figma가 피드백을 반영했는지 체크리스트로 확인'] },
  'm5-3': { do: ['영상 합성용 UI 화면을 고해상도로 캡처', 'STEP 4 인계로 편집 담당에게 전달'] },
  'm5-4': { do: ['DP #5 Before/After 비교와 과업 시연 GIF 제작', 'STEP 5 인계로 팀장에게 전달'] },
  'm5-5': { do: ['제출 파일 4종(슬라이드 원본, PDF, .fig, .mp4) 형식과 용량 사전 점검', '이루리 업로드 용량 제한 확인'] },
  'm5-6': { do: ['4종 파일을 패키징해 이루리에 업로드', '용량 초과 시 최우혁 교수님께 이메일 제출'], due: '12/13 (일) 23:59' },
  'm5-7': { do: ['Q&A에서 맡은 질문 답변'], due: '12/14 (월) 발표' },
};
