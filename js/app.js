import { PROJECT, TRACKS, STREAMS, DAYS, DEFAULT_MEMBERS, MEMBER_TASKS, HANDOFFS, HANDOFF_STATUS, TASK_DETAILS, MENTOR_DAYS, MENTOR_SLOT_IDS, MENTOR_OPEN_TO_ALL } from './data.js?v=__BUILD__';
import { createStore, TABLES } from './store.js?v=__BUILD__';

// ============================================================================
// Utilities
// ============================================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brk = (s) => esc(s).replace(/([·\/])/g, '$1\u200b');
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : null);
const MAX_UPLOAD_MB = 50;
// 기본 일정(data.js) 원본. 팀장 수정(task_edits)은 이 원본 위에 덧씌워 MEMBER_TASKS/TASK_DETAILS를 다시 만든다
const BASE_TASKS = JSON.parse(JSON.stringify(MEMBER_TASKS));
const BASE_DETAILS = JSON.parse(JSON.stringify(TASK_DETAILS));
const totalTasks = () => Object.values(MEMBER_TASKS).reduce((n, t) => n + t.length, 0);

// Lucide-style inline SVG icons (no emoji as icons)
const ICONS = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  circle: '<circle cx="12" cy="12" r="9"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  dot: '<circle cx="12" cy="12" r="4" fill="currentColor"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
};
const icon = (name, cls = 'w-4 h-4') =>
  `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

function toast(msg, ms = 2400) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), ms);
}

function relTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return '방금 전';
  if (s < 3600) return `${Math.round(s / 60)}분 전`;
  if (s < 86400) return `${Math.round(s / 3600)}시간 전`;
  return d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
const absTime = (iso) => (iso ? new Date(iso).toLocaleString('ko-KR') : '');

function todayIndex() {
  const start = new Date(`${PROJECT.start}T00:00:00+09:00`).getTime();
  return Math.floor((Date.now() - start) / 86400000);
}

// ============================================================================
// State
// ============================================================================
// 접속할 때마다 이름을 먼저 선택합니다. 마지막 선택은 버튼 강조용으로만 기억합니다.
const LAST_ME_KEY = 'dp6_last_me';
const state = {
  store: null,
  loaded: false,
  members: DEFAULT_MEMBERS.map((m) => ({ ...m })),
  checks: {},     // task_id -> { done, by, at }
  handoffs: {},   // step -> { status, sent_by, sent_at, received_by, received_at }
  items: [],
  comments: [],
  activity: [],
  me: null,
  guest: false,
  filterTrack: null,
  filterMember: null,
  focusCell: null,
  myPanel: false,
  requests: [],      // 추가 요청 (task_edits kind=request)
  overrides: {},     // 팀장 수정 (task_edits kind=override)
  editsReady: true,  // task_edits 테이블 사용 가능 여부
  editing: null,     // 상세 패널에서 수정 중인 업무 키
  mentoring: {},     // 멘토링 가능 시간 { 멤버: { slots } }
  mentorReady: true, // mentoring 테이블 사용 가능 여부
  mentorMode: 'me',  // 'me' | 'team'
  mentorBrush: 'f',  // 칠할 상태   // 카드를 눌러 관련 업무만 보는 중인 'm0-2' 형태의 키
  mobileDay: Math.min(Math.max(todayIndex(), 0), DAYS.length - 1),
  libFilter: 'all',
  openStep: null,
  lastFocus: null,
};

const getMember = (id) => state.members.find((m) => m.id === id);
const isAssigned = (m) => !!(m && m.name && m.name.trim());
const memberName = (id) => { const m = getMember(id); return m ? (isAssigned(m) ? m.name : m.label) : id; };
const meName = () => (state.me ? memberName(state.me) : '익명');
const isLeader = () => !!getMember(state.me)?.leader;
const hoStatus = (step) => state.handoffs[step]?.status || 'waiting';
const isDone = (taskId) => !!state.checks[taskId]?.done;
const chainEnd = (memberId, day) => {
  const tasks = MEMBER_TASKS[memberId] || [];
  let t = tasks.find((x) => x.day === day);
  while (t && t.link) t = tasks.find((x) => x.day === t.day + 1);
  return t;
};
// 반드시 지킬 마감: 12/13까지의 마감·인계. 12/14 발표 당일 업무는 일정 자체라 표시하지 않음
const isHard = (t) => t.day < DAYS.length - 1 && (t.track === 'deadline' || !!(t.handoffTo || t.handoffLabel));
const hardLabel = (t) => (t.track === 'deadline' ? '마감' : '인계 마감');
// 같은 날 같은 작업 흐름을 맡은 다른 사람 = 긴밀히 협의해야 하는 사람
const collaborators = (memberId, day) => {
  const t = (MEMBER_TASKS[memberId] || []).find((x) => x.day === day);
  if (!t) return [];
  return Object.keys(MEMBER_TASKS).filter((id) => id !== memberId && MEMBER_TASKS[id].some((x) => x.day === day && x.stream === t.stream));
};
// 체인 끝이 마감이거나, 그날 같은 흐름의 협업자가 마감을 지고 있으면 핵심 업무
const chainCritical = (memberId, day) => {
  const e = chainEnd(memberId, day);
  if (!e) return false;
  return isHard(e) || collaborators(memberId, e.day).some((id) => isHard(MEMBER_TASKS[id].find((x) => x.day === e.day)));
};
const isLinkedFromPrev = (memberId, day) => !!(MEMBER_TASKS[memberId] || []).find((x) => x.day === day - 1 && x.link);

// ============================================================================
// Data sync
// ============================================================================
async function loadTable(table) {
  const rows = await state.store.list(table);
  switch (table) {
    case 'members':
      state.members = DEFAULT_MEMBERS.map((m) => {
        const r = rows.find((x) => x.id === m.id);
        return r ? { ...m, name: r.name ?? m.name, role: r.role || m.role } : { ...m };
      });
      break;
    case 'checks':
      state.checks = Object.fromEntries(rows.map((r) => [r.task_id, r]));
      break;
    case 'handoffs':
      state.handoffs = Object.fromEntries(rows.map((r) => [r.step, r]));
      break;
    case 'items':
      state.items = rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
      break;
    case 'comments':
      state.comments = rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
      break;
    case 'activity':
      state.activity = rows;
      break;
    case 'task_edits':
      applyEdits(rows);
      break;
    case 'mentoring':
      state.mentoring = Object.fromEntries(rows.map((r) => [r.member, { ...r, slots: typeof r.slots === 'string' ? JSON.parse(r.slots) : (r.slots || {}) }]));
      break;
  }
}

const pending = new Set();
let reloadTimer = null;
function scheduleReload(table) {
  pending.add(table);
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(async () => {
    const tables = [...pending];
    pending.clear();
    try {
      await Promise.all(tables.map(loadTable));
      renderAll();
    } catch (e) {
      console.error(e);
    }
  }, 150);
}

async function log(text) {
  try { await state.store.insert('activity', { actor: meName(), text }); } catch (e) { console.warn(e); }
}

function requireMe() {
  if (state.me) return true;
  openMeModal();
  toast(state.guest ? '둘러보기 중에는 수정할 수 없습니다. 이름을 선택해 주세요.' : '먼저 본인 이름을 선택해 주세요.');
  return false;
}

// ============================================================================
// Actions
// ============================================================================
async function toggleCheck(memberId, task, done) {
  if (!requireMe()) { renderAll(); return; }
  const taskId = `${memberId}_d${task.day}`;
  const prev = state.checks[taskId];
  const row = { task_id: taskId, done, by: meName(), at: new Date().toISOString() };
  state.checks[taskId] = row; // optimistic
  renderAll();
  try {
    await state.store.upsert('checks', row);
    log(`${done ? '완료' : '완료 취소'} · ${memberName(memberId)} / ${DAYS[task.day].label} "${task.text}"`);
  } catch (e) {
    if (prev) state.checks[taskId] = prev; else delete state.checks[taskId];
    renderAll();
    toast(`저장 실패: ${e.message}`);
  }
}

async function saveTeam(rows) {
  if (!isLeader()) { toast('팀 구성은 팀장만 변경할 수 있습니다.'); return false; }
  const names = rows.map((r) => r.name).filter(Boolean);
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) { toast(`'${dup}' 이름이 중복됩니다. 구분되게 입력해 주세요.`); return false; }
  const changed = rows.filter((r) => {
    const m = getMember(r.id);
    return m.name !== r.name || m.role !== r.role;
  });
  if (!changed.length) { toast('변경된 내용이 없습니다.'); return true; }
  try {
    await Promise.all(changed.map((r) => state.store.upsert('members', { id: r.id, name: r.name, role: r.role, updated_at: new Date().toISOString() })));
    const summary = changed.map((r) => `${getMember(r.id).label} → ${r.name || '미배정'}`).join(', ');
    changed.forEach((r) => Object.assign(getMember(r.id), { name: r.name, role: r.role }));
    renderAll();
    log(`팀 구성 변경 · ${summary}`);
    toast('팀 구성을 저장했습니다. 팀원 화면에도 바로 반영됩니다.');
    return true;
  } catch (e) {
    toast(`저장 실패: ${e.message}`);
    return false;
  }
}

async function setHandoffStatus(step, status) {
  if (!requireMe()) return;
  const now = new Date().toISOString();
  const cur = state.handoffs[step] || { step };
  const row = { ...cur, step, status };
  if (status === 'sent') Object.assign(row, { sent_by: meName(), sent_at: now, received_by: null, received_at: null });
  if (status === 'received') Object.assign(row, { received_by: meName(), received_at: now, sent_by: row.sent_by || meName(), sent_at: row.sent_at || now });
  if (status === 'waiting') Object.assign(row, { sent_by: null, sent_at: null, received_by: null, received_at: null });
  const prev = state.handoffs[step];
  state.handoffs[step] = row;
  renderAll();
  try {
    await state.store.upsert('handoffs', row);
    log(`STEP ${+step} 인계 상태 → ${HANDOFF_STATUS[status].label}`);
    toast(`STEP ${+step}: ${HANDOFF_STATUS[status].label}`);
  } catch (e) {
    state.handoffs[step] = prev;
    renderAll();
    toast(`저장 실패: ${e.message}`);
  }
}

async function addItem({ step, title, url, file }, button) {
  if (!requireMe()) return false;
  const link = safeUrl(url);
  if (!file && !link) { toast('링크(https://…)를 입력하거나 파일을 선택해 주세요.'); return false; }
  if (file && file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    toast(`${MAX_UPLOAD_MB}MB 초과 파일은 Google Drive 등에 올린 뒤 링크로 공유해 주세요.`, 4000);
    return false;
  }
  const label = button?.innerHTML;
  if (button) { button.disabled = true; button.textContent = file ? '업로드 중…' : '저장 중…'; button.setAttribute('aria-busy', 'true'); }
  try {
    let row = { step: step || null, by: meName(), kind: 'link', url: link, title: title?.trim() || '' };
    if (file) {
      const up = await state.store.upload(file, step ? `step-${step}` : 'library');
      row = { ...row, kind: 'file', url: up.url, file_path: up.path, title: row.title || file.name, size: file.size };
    }
    if (!row.title) row.title = link;
    await state.store.insert('items', row);
    log(`작업물 공유 · ${step ? `STEP ${+step} · ` : ''}${row.title}`);
    toast('작업물을 공유했습니다.');
    return true;
  } catch (e) {
    toast(`업로드 실패: ${e.message}`, 4000);
    return false;
  } finally {
    if (button) { button.disabled = false; button.innerHTML = label; button.removeAttribute('aria-busy'); }
  }
}

async function deleteItem(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  if (!confirm(`"${item.title}" 을(를) 팀 자료에서 삭제할까요? 모든 팀원에게서 사라집니다.`)) return;
  try {
    if (item.file_path) await state.store.removeFile(item.file_path).catch(() => {});
    await state.store.remove('items', id);
    log(`작업물 삭제 · ${item.title}`);
  } catch (e) {
    toast(`삭제 실패: ${e.message}`);
  }
}

async function addComment(step, body) {
  if (!requireMe()) return false;
  try {
    await state.store.insert('comments', { step, author: meName(), body });
    log(`STEP ${+step} 코멘트 · "${body.slice(0, 40)}${body.length > 40 ? '…' : ''}"`);
    return true;
  } catch (e) {
    toast(`등록 실패: ${e.message}`);
    return false;
  }
}

async function resetChecks() {
  const done = Object.entries(MEMBER_TASKS).reduce((n, [id, ts]) => n + ts.filter((t) => isDone(`${id}_d${t.day}`)).length, 0); // 지금 있는 업무만 센다
  if (!done) { toast('초기화할 체크가 없습니다.'); return; }
  if (!confirm(`완료 체크 ${done}개를 모두 해제합니다.\n팀원 전체 화면에 반영됩니다. 계속할까요?`)) return;
  try {
    await state.store.clear('checks');
    state.checks = {};
    renderAll();
    log('타임테이블 체크 전체 초기화');
  } catch (e) {
    toast(`초기화 실패: ${e.message}`);
  }
}

// ============================================================================
// Render: header
// ============================================================================
function renderHeader() {
  $('project-title').textContent = PROJECT.title;
  $('deadline-label').textContent = PROJECT.deadlineLabel;
  $('final-label').textContent = PROJECT.finalLabel;
  $('submit-note').textContent = PROJECT.submitNote;

  const ms = new Date(PROJECT.deadline).getTime() - Date.now();
  if (ms > 0) {
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    $('countdown').textContent = `D-${d} · ${d}일 ${h}시간 ${m}분 남음`;
  } else {
    $('countdown').textContent = '제출 마감 지남';
  }

  const done = Object.entries(MEMBER_TASKS).reduce((n, [id, ts]) => n + ts.filter((t) => isDone(`${id}_d${t.day}`)).length, 0); // 지금 있는 업무만 센다
  const total = totalTasks();
  const pct = total ? Math.round((done / total) * 100) : 0;
  $('progress-count').textContent = `${done} / ${total} 작업 완료`;
  $('progress-percent').textContent = `${pct}%`;
  $('progress-bar').style.width = `${pct}%`;
  $('progress-track').setAttribute('aria-valuenow', pct);

  $('handoff-progress').innerHTML = HANDOFFS.map((h) => {
    const s = hoStatus(h.step);
    return `<a href="#step-${h.step}" class="seg seg-${s}" title="STEP ${+h.step} · ${HANDOFF_STATUS[s].label}" aria-label="STEP ${+h.step} ${HANDOFF_STATUS[s].label}">${s === 'received' ? icon('check', 'w-3.5 h-3.5') : +h.step}</a>`;
  }).join('');
  const counts = { waiting: 0, sent: 0, received: 0 };
  HANDOFFS.forEach((h) => counts[hoStatus(h.step)]++);
  $('handoff-legend').innerHTML = `
    <span class="inline-flex items-center gap-1.5"><span class="dot" style="background:var(--ok)"></span>수령 ${counts.received}</span>
    <span class="inline-flex items-center gap-1.5"><span class="dot" style="background:var(--accent-soft);box-shadow:inset 0 0 0 1px rgba(45,79,158,.35)"></span>전달 ${counts.sent}</span>
    <span class="inline-flex items-center gap-1.5"><span class="dot" style="background:#c8c5bc"></span>대기 ${counts.waiting}</span>`;

  $('me-label').textContent = state.me ? meName() : state.guest ? '둘러보기 중' : '이름 선택';
  $('team-btn').classList.toggle('hidden', !isLeader());
  $('reset-checks-btn').classList.toggle('hidden', !isLeader());
  $('me-btn').setAttribute('aria-label', state.me ? `현재 사용자 ${meName()}, 변경하기` : '사용자 선택');
}

// ============================================================================
// Render: my dashboard
// ============================================================================
function statusTag(step) {
  const s = hoStatus(step);
  const ic = s === 'received' ? 'check' : s === 'sent' ? 'send' : 'clock';
  return `<span class="tag tag-${s}">${icon(ic, 'w-3.5 h-3.5')}${HANDOFF_STATUS[s].label}</span>`;
}
const trackDot = (streamId, size = 8) => `<span class="dot" style="width:${size}px;height:${size}px;background:${STREAMS[streamId].color}" aria-hidden="true"></span>`;

function renderMe() {
  const body = $('me-body');
  const ti = todayIndex();
  const dayInRange = ti >= 0 && ti < DAYS.length;
  $('me-today-label').textContent = dayInRange ? `오늘은 ${DAYS[ti].label} · ${DAYS[ti].sub}` : ti < 0 ? '프로젝트 시작 전' : '프로젝트 종료';

  if (!state.me) {
    body.innerHTML = `
      <div class="well p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p class="text-[14px] t-2">둘러보기 중입니다. 이름을 선택하면 오늘 할 일, 받을 인계, 넘길 인계가 여기에 모입니다.</p>
        <button type="button" data-action="pick-me" class="btn btn-primary shrink-0">이름 선택</button>
      </div>`;
    return;
  }

  const tasks = MEMBER_TASKS[state.me] || [];
  const focusDay = dayInRange ? ti : ti < 0 ? 0 : DAYS.length - 1;
  const today = tasks.find((t) => t.day === focusDay);
  const next = tasks.find((t) => t.day === focusDay + 1);
  const overdue = tasks.filter((t) => t.day < focusDay && !isDone(`${state.me}_d${t.day}`));
  const incoming = HANDOFFS.filter((h) => h.to.includes(state.me) && hoStatus(h.step) !== 'received');
  const myReqs = state.requests.filter((r) => r.member === state.me).sort((a, b) => a.day - b.day);
  const outgoing = HANDOFFS.filter((h) => h.from.includes(state.me) && hoStatus(h.step) === 'waiting');

  const taskRow = (t, tag) => {
    const id = `${state.me}_d${t.day}`;
    const done = isDone(id);
    return `
      <div class="task ${done ? 'is-done' : ''}" style="padding:12px">
        <span class="flex items-start gap-3">
          <label class="check-hit" title="${done ? '완료 취소' : '완료로 표시'}"><input type="checkbox" class="task-checkbox !m-0" data-task-member="${state.me}" data-task-day="${t.day}" ${done ? 'checked' : ''} aria-label="${esc(t.text)}" /></label>
          <span class="min-w-0">
            <span class="flex flex-wrap items-center gap-2 text-[12px] t-3">${trackDot(t.stream)}<span>${esc(tag)}</span><span class="num">${DAYS[t.day].label}</span></span>
            <span class="task-text block mt-1" style="font-size:14px">${brk(t.text)}</span>
            ${isHard(t) ? `<span class="hard-tag mt-1.5 ${!done && t.day < todayIndex() ? 'is-late' : ''}">${icon('flag', 'w-3 h-3')}${!done && t.day < todayIndex() ? `${hardLabel(t)} 지남` : `${hardLabel(t)} · ${DAYS[t.day].label}`}</span>`
              : !done && t.day < todayIndex() ? `<span class="slip-tag mt-1.5">밀림 · ${(() => { const e = chainEnd(state.me, t.day); return e && e.day > t.day ? `${DAYS[e.day].label.split(' ')[0]} 마감 전까지` : '오늘 안에'; })()}</span>` : ''}
            ${(t.handoffTo || t.handoffLabel) ? `<span class="inline-flex items-center gap-1 mt-1 text-[12px] t-3">${icon('arrow', 'w-3 h-3')}${esc(t.handoffLabel || t.handoffTo.map(memberName).join(', '))}에게 인계</span>` : ''}
          </span>
        </span>
      </div>`;
  };

  const hoRow = (h, kind) => `
    <button type="button" data-open-step="${h.step}" class="task text-left" style="padding:12px;flex-direction:row;align-items:center">
      <span class="min-w-0 flex-1">
        <span class="block text-[12px] t-3"><span class="mono">STEP ${+h.step}</span> · ${esc(h.time)} · ${kind === 'in' ? `${esc(h.from.map(memberName).join(', '))}에게서` : `${esc(h.toLabel || h.to.map(memberName).join(', '))}에게`}</span>
        <span class="block mt-1 text-[14px] font-medium leading-snug">${esc(h.deliverable)}</span>
      </span>
      ${statusTag(h.step)}
    </button>`;

  const col = (title, count, content, empty) => `
    <div>
      <h3 class="flex items-baseline gap-2 text-[14px] font-bold mb-3">${title}${count != null ? `<span class="mono text-[12px] font-normal t-3">${count}</span>` : ''}</h3>
      <div class="space-y-2">${content || `<p class="text-[13px] t-3 py-3">${empty}</p>`}</div>
    </div>`;

  const unassigned = state.members.filter((m) => !isAssigned(m));
  const leaderNudge = isLeader() && unassigned.length ? `
    <div class="mb-6 px-4 py-3 rounded-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-3" style="background:var(--accent-soft)">
      <p class="text-[14px]"><span class="font-medium">역할 ${unassigned.length}개가 미배정입니다</span><span class="t-2"> · ${esc(unassigned.map((m) => m.label).join(', '))}. 배정하면 팀원이 자기 이름으로 들어올 수 있습니다.</span></p>
      <button type="button" data-action="team" class="btn btn-secondary btn-sm shrink-0">팀 구성</button>
    </div>` : '';

  const reqBlock = myReqs.length ? `
    <div class="mt-8">
      <h3 class="flex items-baseline gap-2 text-[14px] font-bold mb-1">요청받은 일<span class="mono text-[12px] font-normal t-3">${myReqs.filter((r) => !reqDone(r)).length}</span></h3>
      <ul class="divide-y divide-[var(--line)]">${myReqs.map((r) => requestRow(r)).join('')}</ul>
    </div>` : '';
  body.innerHTML = leaderNudge + `
    <div class="flex justify-end -mt-2 mb-4"><button type="button" data-action="open-req" class="btn btn-secondary btn-sm">${icon('send', 'w-3.5 h-3.5')}요청 보내기</button></div>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
      ${col('내 작업', null,
        [today && taskRow(today, dayInRange ? '오늘' : '해당일'), ...overdue.map((t) => taskRow(t, '밀린 작업')), next && taskRow(next, '내일')].filter(Boolean).join(''),
        '예정된 작업이 없습니다')}
      ${col('받을 인계', incoming.length, incoming.map((h) => hoRow(h, 'in')).join(''), '받을 인계를 모두 확인했습니다')}
      ${col('넘길 인계', outgoing.length, outgoing.map((h) => hoRow(h, 'out')).join(''), '넘길 인계를 모두 전달했습니다')}
    </div>${reqBlock}`;
}

// ============================================================================
// Render: filters + timeline
// ============================================================================
const chip = ({ active, label, attrs }) => `<button type="button" ${attrs} aria-pressed="${!!active}" class="chip">${label}</button>`;

function renderFilters() {
  $('track-filter-bar').innerHTML =
    chip({ active: !state.filterTrack, label: '전체', attrs: 'data-filter-track=""' }) +
    Object.values(STREAMS).map((t) => chip({ active: state.filterTrack === t.id, attrs: `data-filter-track="${t.id}"`, label: `${trackDot(t.id)}${t.name}` })).join('');

  $('member-filter-bar').innerHTML =
    chip({ active: !state.filterMember, label: '전체', attrs: 'data-filter-member=""' }) +
    state.members.map((m) => chip({ active: state.filterMember === m.id, label: esc(memberName(m.id)) + (m.id === state.me ? ' <span class="t-3 font-normal">(나)</span>' : ''), attrs: `data-filter-member="${m.id}"` })).join('');

  const parts = [];
  if (state.filterTrack) parts.push(STREAMS[state.filterTrack].name);
  if (state.filterMember) parts.push(memberName(state.filterMember));
  const sum = $('active-filter-summary');
  sum.textContent = parts.length ? `필터 · ${parts.join(' · ')}` : '';
  sum.classList.toggle('hidden', !parts.length);
}

function taskCard(memberId, t, { compact = false, focusable = false } = {}) {
  const id = `${memberId}_d${t.day}`;
  const c = state.checks[id];
  const done = !!c?.done;
  const st = STREAMS[t.stream];
  const ti = todayIndex();
  const hard = isHard(t);
  const late = !done && t.day < ti;
  const handoff = (t.handoffTo || t.handoffLabel)
    ? `<span class="inline-flex items-center gap-1">${icon('arrow', 'w-3 h-3')}${esc(t.handoffLabel || t.handoffTo.map(memberName).join(', '))}</span>` : '';
  const doneBy = done && c.by ? `<span class="inline-flex items-center gap-1" title="${esc(absTime(c.at))}">${icon('check', 'w-3 h-3')}${esc(c.by)}</span>` : '';
  let chain = '';
  if (t.link) {
    const end = chainEnd(memberId, t.day);
    chain = `<span class="chain-end inline-flex items-center gap-1" title="${esc(end.text)}까지 이어지는 업무">${icon('arrow', 'w-3 h-3')}${DAYS[end.day].label.split(' ')[0]}${end.day === DAYS.length - 1 ? ' 발표' : isHard(end) ? ` ${hardLabel(end)}` : ''}</span>`;
  }
  const co = t.day < DAYS.length - 1 ? collaborators(memberId, t.day) : [];
  const together = co.length
    ? `<span class="inline-flex items-center gap-1 text-[var(--text-2)]" title="함께 협의: ${esc(co.map(memberName).join(', '))}">${icon('users', 'w-3 h-3')}함께 ${co.length === 1 ? esc(memberName(co[0])) : `${co.length}명`}</span>` : '';
  const from = inboundFrom(memberId, t.day);
  const inbound = from.length
    ? `<span class="inline-flex items-center gap-1 text-[var(--text-2)]" title="${esc(from.map(memberName).join(', '))}에게서 받는 인계">${icon('inbox', 'w-3 h-3')}${esc(from.length > 2 ? `${memberName(from[0])} 외 ${from.length - 1}명` : from.map(memberName).join(', '))}</span>` : '';
  const flag = hard
    ? `<span class="hard-tag ${late ? 'is-late' : ''}" title="날짜를 넘기면 안 되는 마감">${icon('flag', 'w-3 h-3')}${late ? `${hardLabel(t)} 지남` : hardLabel(t)}</span>`
    : late ? `<span class="slip-tag" title="그날 끝낼 일이 밀렸습니다. 연결된 마감 전까지 끝내면 됩니다">밀림</span>` : '';
  return `
    <div class="task ${done ? 'is-done' : ''} ${hard ? 'is-hard' : ''} ${hard && late ? 'is-late' : ''} ${focusable ? 'is-focusable' : ''}" ${focusable ? `data-focus="${memberId}-${t.day}" tabindex="0" title="눌러서 관련 업무만 보기"` : ''}>
      <span class="flex items-start gap-2">
        <label class="check-hit" title="${done ? '완료 취소' : '완료로 표시'}"><input type="checkbox" class="task-checkbox !m-0" data-task-member="${memberId}" data-task-day="${t.day}" ${done ? 'checked' : ''} aria-label="${esc(memberName(memberId))} ${DAYS[t.day].label} ${esc(t.text)}${hard ? `, ${hardLabel(t)}` : ''}" /></label>
        <span class="task-text" ${compact ? 'style="font-size:14px"' : ''}>${brk(t.text)}</span>
      </span>
      <span class="task-meta">
        ${flag}
        <span class="inline-flex items-center gap-1.5">${trackDot(t.stream, 6)}${st.short}</span>
        ${together}${inbound}${chain || handoff}${doneBy}
      </span>
    </div>`;
}

// 인계 관계: 평소엔 카드에 글자로만("→ 받는 사람", "← 보낸 사람") 표시하고,
// 카드에 마우스를 올리거나 포커스했을 때만 그 카드의 인계 선을 그린다.
const handoffEdges = () => {
  const edges = [];
  state.members.forEach((m) => {
    (MEMBER_TASKS[m.id] || []).forEach((t) => {
      if (!(t.handoffTo || t.handoffLabel) || t.day >= DAYS.length - 1) return;
      const to = t.handoffTo || state.members.map((x) => x.id).filter((id) => id !== m.id);
      to.forEach((rid) => edges.push({ from: m.id, to: rid, day: t.day, stream: t.stream }));
    });
  });
  return edges;
};
const inboundFrom = (memberId, day) => handoffEdges().filter((e) => e.to === memberId && e.day + 1 === day).map((e) => e.from);

// 카드에 마우스를 올리거나 포커스하면, 선 대신 인계를 주고받는 카드만 강조하고 나머지는 흐리게 한다.
function drawHandoffLinks(key = null) {
  const body = $('swimlane-body');
  if (!body) return;
  body.querySelectorAll('.link-hl, .link-src, .link-dst, .link-co').forEach((c) => c.classList.remove('link-hl', 'link-src', 'link-dst', 'link-co'));
  if (!key) return;
  const [mid, dayStr] = key.split('-');
  const day = Number(dayStr);
  const edges = handoffEdges().filter((e) => (e.from === mid && e.day === day) || (e.to === mid && e.day + 1 === day));
  const co = day < DAYS.length - 1 ? collaborators(mid, day) : [];
  if (!edges.length && !co.length) return;
  co.forEach((id) => body.querySelector(`[data-cell="${id}-${day}"]`)?.classList.add('link-hl', 'link-co'));
  if (co.length) body.querySelector(`[data-cell="${key}"]`)?.classList.add('link-hl');
  edges.forEach((e) => {
    body.querySelector(`[data-cell="${e.from}-${e.day}"]`)?.classList.add('link-hl', 'link-src');
    body.querySelector(`[data-cell="${e.to}-${e.day + 1}"]`)?.classList.add('link-hl', 'link-dst');
  });
}
const linkHover = (e) => {
  const cell = e.target.closest?.('#swimlane-body [data-cell]');
  const key = cell?.dataset.cell || null;
  const body = $('swimlane-body');
  if (!body || state.focusCell || body.dataset.key === (key || '')) return;
  body.dataset.key = key || '';
  drawHandoffLinks(key);
};
document.addEventListener('mouseover', linkHover);
document.addEventListener('mouseover', (e) => {
  const card = e.target.closest?.('[data-focus]');
  if (card) showTip(card); else hideTip();
});
document.addEventListener('focusin', (e) => { if (e.target.matches?.('[data-focus]')) showTip(e.target); else hideTip(); });
window.addEventListener('scroll', hideTip, { passive: true });
document.addEventListener('focusin', linkHover);

// 오늘 열 배경: 묶음이 여러 날짜에 걸쳐도 오늘 위치가 보이도록 표 뒤에 깐다
function placeTodayBand(ti) {
  const body = $('swimlane-body');
  const head = $('day-header')?.children[ti + 1];
  body.querySelector('.today-band')?.remove();
  if (!head || ti < 0 || ti >= DAYS.length || !body.offsetParent) return;
  // 헤더 칸과 같은 기준(화면 좌표)으로 계산해야 열과 정확히 겹친다
  const hr = head.getBoundingClientRect(), br = body.getBoundingClientRect();
  const band = document.createElement('div');
  band.className = 'today-band';
  band.style.left = `${hr.left - br.left}px`;
  band.style.width = `${hr.width}px`;
  body.prepend(band);
}

// ---------------------------------------------------------------------------
// 타임테이블 선 레이아웃: 열·행 위치를 한 번만 측정하고, 모든 선을 같은 규칙으로 계산한다
//   열 k : 왼쪽 경계 L, 가운데 C, 오른쪽 경계 R  (날짜 헤더 칸 기준)
//   행 m : 가운데 Y                              (담당자 줄 기준)
//   타일 : 크기 TILE, 각 칸 정중앙
//   묶음 구분선 | : 열 경계 L 위 (CSS .cap-div)
//   인계 화살표   : 항상 보낸 타일 오른쪽 가운데에서 나와 받는 타일 왼쪽 가운데로 들어간다
//                   한 번만 꺾는다: 보낸 타일에서 BEND 떨어진 곳에서 세로로 내려가/올라가 받는 줄에서 직선으로 들어감
//                   이때 받는 타일 왼쪽의 묶음 구분선 |은 화살표가 지나가므로 그 화면에서만 숨긴다
//                   같은 날짜 사이를 지나는 다른 보낸 사람의 세로선은 LANE씩, 한 타일로 들어오는 여러 화살표는 FAN씩 벌린다
//   협업 점선     : 위 타일 아래 가운데 → 아래 타일 위 가운데 (바로 붙은 같은 흐름끼리만)
// ---------------------------------------------------------------------------
const LINE = { TILE: 44, BEND: 14, LANE: 8, FAN: 8, RADIUS: 6, HEAD: 8 };

function timelineLayout() {
  const body = $('swimlane-body');
  const box = body.getBoundingClientRect();
  const cols = [...$('day-header').children].slice(1).map((h) => {
    const r = h.getBoundingClientRect();
    return { L: r.left - box.left, C: r.left - box.left + r.width / 2, R: r.right - box.left };
  });
  const rows = {};
  body.querySelectorAll('.grid-tl[data-row]').forEach((row) => {
    const r = row.getBoundingClientRect();
    rows[row.dataset.row] = { T: r.top - box.top, Y: r.top - box.top + r.height / 2, B: r.bottom - box.top };
  });
  return { box, cols, rows };
}

// 꺾이는 점들을 같은 반경의 둥근 모서리로 잇는다
function roundedPath(pts, radius) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const inLen = Math.hypot(x - px, y - py), outLen = Math.hypot(nx - x, ny - y);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    const ax = x - ((x - px) / inLen) * r, ay = y - ((y - py) / inLen) * r;
    const bx = x + ((nx - x) / outLen) * r, by = y + ((ny - y) / outLen) * r;
    d += ` L${ax},${ay} Q${x},${y} ${bx},${by}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]},${last[1]}`;
}

function arrowHead([x, y], dir, color) {
  const h = LINE.HEAD, w = h * 0.7;
  const pts = { right: [[x - h, y - w], [x, y], [x - h, y + w]], down: [[x - w, y - h], [x, y], [x + w, y - h]], up: [[x - w, y + h], [x, y], [x + w, y + h]] }[dir];
  return `<path d="M${pts[0].join(',')} L${pts[1].join(',')} L${pts[2].join(',')} Z" fill="${color}"/>`;
}

function drawHandoffArrows(set) {
  const body = $('swimlane-body');
  const svg = $('handoff-arrows');
  if (!svg) return;
  if (!set || !body.offsetParent) { svg.innerHTML = ''; return; }
  const { box, cols, rows } = timelineLayout();
  svg.setAttribute('width', box.width);
  svg.setAttribute('height', box.height);
  const half = LINE.TILE / 2;
  const visible = (mid, day) => set.has(`${mid}-${day}`) && rows[mid];
  const midChain = (mid, day) => isLinkedFromPrev(mid, day) && visible(mid, day - 1);
  const out = [];

  // 1) 같은 날 협업 (점선)
  DAYS.forEach((_, day) => {
    if (day >= DAYS.length - 1) return;
    const col = state.members.map((m) => {
      const t = taskOf(m.id, day);
      return t && visible(m.id, day) ? { mid: m.id, stream: t.stream } : null;
    }).filter(Boolean);
    col.forEach((cur, i) => {
      const next = col[i + 1];
      if (!next || next.stream !== cur.stream) return;
      const x = cols[day].C, y1 = rows[cur.mid].Y + half, y2 = rows[next.mid].Y - half;
      const color = STREAMS[cur.stream].color;
      out.push(`<path d="M${x},${y1} V${y2}" stroke="${color}" stroke-width="2" stroke-dasharray="4 4" fill="none"/>
        <circle cx="${x}" cy="${y1}" r="3" fill="${color}"/><circle cx="${x}" cy="${y2}" r="3" fill="${color}"/>`);
    });
  });

  // 2) 인계 (화살표)
  const lanes = {};
  body.querySelectorAll('.cap-div.is-cut').forEach((d) => d.classList.remove('is-cut'));
  const shown = handoffEdges().filter((e) => visible(e.from, e.day) && visible(e.to, e.day + 1));
  // 한 타일로 들어오는 화살표들: 위에서 오는 순서대로 나란히
  const inbound = {};
  shown.forEach((e) => { (inbound[`${e.to}-${e.day + 1}`] ||= []).push(e); });
  Object.values(inbound).forEach((list) => list.sort((p, q) => rows[p.from].Y - rows[q.from].Y));
  shown.forEach((e) => {
    const A = cols[e.day], B = cols[e.day + 1];
    const R1 = rows[e.from], R2 = rows[e.to];
    const laneKey = `${e.day}:${e.from}`;
    if (!(laneKey in lanes)) lanes[laneKey] = Object.keys(lanes).filter((k) => k.startsWith(`${e.day}:`)).length;
    const sx = A.C + half, sy = R1.Y;
    const into = inbound[`${e.to}-${e.day + 1}`];
    const tx = B.C - half, ty = R2.Y + (into.indexOf(e) - (into.length - 1) / 2) * LINE.FAN;
    const off = lanes[laneKey] * LINE.LANE;
    const color = STREAMS[e.stream].color;
    const end = [tx, ty];
    const dir = 'right';
    const bx = sx + LINE.BEND + off;
    const pts = Math.abs(ty - sy) < 1 ? [[sx, sy], end] : [[sx, sy], [bx, sy], [bx, ty], end];
    if (midChain(e.to, e.day + 1)) body.querySelector(`.cap-div[data-div="${e.to}-${e.day + 1}"]`)?.classList.add('is-cut');
    // 화살촉 길이만큼 선을 짧게
    const tail = pts.slice();
    const [ex, ey2] = end;
    tail[tail.length - 1] = dir === 'right' ? [ex - LINE.HEAD + 1, ey2] : dir === 'down' ? [ex, ey2 - LINE.HEAD + 1] : [ex, ey2 + LINE.HEAD - 1];
    out.push(`<path d="${roundedPath(tail, LINE.RADIUS)}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${sx}" cy="${sy}" r="3.5" fill="${color}"/>${arrowHead(end, dir, color)}`);
  });
  svg.innerHTML = out.join('');
}

window.addEventListener('resize', () => requestAnimationFrame(() => { placeTodayBand(todayIndex()); drawHandoffArrows(visibleSet()); }));

// ---------------------------------------------------------------------------
// 과업 정보 (툴팁·상세 패널 공통)
// ---------------------------------------------------------------------------
const taskOf = (memberId, day) => (MEMBER_TASKS[memberId] || []).find((x) => x.day === day);
const handoffStepOf = (memberId, t) => HANDOFFS.find((h) => h.day === t.day && h.from.includes(memberId));
const inboundStepsOf = (memberId, t) => HANDOFFS.filter((h) => h.day + 1 === t.day && h.to.includes(memberId));
const dueOf = (memberId, t) => TASK_DETAILS[`${memberId}-${t.day}`]?.due
  || (isHard(t) ? (handoffStepOf(memberId, t)?.time || DAYS[t.day].label) : DAYS[t.day].label);

function taskInfo(memberId, t) {
  const detail = TASK_DETAILS[`${memberId}-${t.day}`] || { do: [] };
  const hard = isHard(t);
  const late = !isDone(`${memberId}_d${t.day}`) && t.day < todayIndex();
  const end = t.link ? chainEnd(memberId, t.day) : null;
  const endDue = end && end.day !== t.day ? dueOf(memberId, end) : null;
  const co = t.day < DAYS.length - 1 ? collaborators(memberId, t.day) : [];
  const fromIds = inboundFrom(memberId, t.day);
  const toIds = t.handoffTo || (t.handoffLabel ? state.members.map((m) => m.id).filter((id) => id !== memberId) : []);
  return { detail, hard, late, due: dueOf(memberId, t), end, endDue, co, fromIds, toIds, stream: STREAMS[t.stream] };
}

// 표 안의 작은 정사각 타일: 작업 흐름의 연한 색, 완료 체크·마감 깃발만. 내용은 툴팁/상세 패널에서
function miniCard(memberId, t) {
  const key = `${memberId}-${t.day}`;
  const done = isDone(`${memberId}_d${t.day}`);
  const info = taskInfo(memberId, t);
  const mine = memberId === state.me;
  return `
    <div class="task tile ${done ? 'is-done' : ''} ${info.hard ? 'is-hard' : ''} ${info.late && !done ? (info.hard ? 'is-late' : 'is-slip') : ''} ${mine ? 'is-mine' : ''}"
      style="--tile:${info.stream.color}" data-focus="${key}" tabindex="0" role="button"
      aria-label="${esc(memberName(memberId))} ${DAYS[t.day].label} ${esc(t.text)}${info.hard ? `, 마감 ${esc(info.due)}` : ''}${done ? ', 완료' : ''}">
      ${done ? icon('check', 'w-5 h-5') : info.hard ? icon('flag', 'w-4 h-4') : ''}
    </div>`;
}

// 모바일 날짜별 목록: 타일 + 제목 한 줄
function rowCard(memberId, t) {
  const done = isDone(`${memberId}_d${t.day}`);
  const info = taskInfo(memberId, t);
  return `<div class="row-card flex items-center gap-3">${miniCard(memberId, t)}
    <div class="min-w-0"><p class="text-[14px] leading-snug ${done ? 'line-through t-3' : ''}">${esc(t.text)}</p>
    ${info.hard ? `<p class="text-[12px] text-[var(--danger)] mt-0.5">마감 · ${esc(info.due)}</p>` : ''}</div></div>`;
}

// ----- tooltip -----
function showTip(card) {
  const tip = $('tip');
  const [mid, d] = card.dataset.focus.split('-');
  const t = taskOf(mid, Number(d));
  if (!tip) return;
  const reqs = requestsFor(mid, Number(d));
  if (!t) {
    if (!reqs.length) return;
    tip.innerHTML = `<p class="text-[12px] text-white/70">${esc(memberName(mid))} · ${DAYS[Number(d)].label} · 추가 요청</p>
      <ul class="mt-1 space-y-1 text-[13px]">${reqs.map((r) => `<li>${reqDone(r) ? '✓ ' : '· '}${esc(r.text)} <span class="text-white/60">(${esc(memberName(r.from_member))})</span></li>`).join('')}</ul>
      <p class="mt-2 text-[12px] text-white/60">눌러서 상세 보기</p>`;
  }
  const info = t ? taskInfo(mid, t) : null;
  const names = (ids) => ids.map(memberName).join(', ');
  if (t) {
  tip.innerHTML = `
    <p class="flex items-center gap-1.5 text-[12px] text-white/70"><span class="dot" style="background:${info.stream.color}"></span>${esc(info.stream.name)} · ${esc(memberName(mid))} · ${DAYS[t.day].label}</p>
    <p class="mt-1 text-[14px] font-medium leading-snug">${esc(t.text)}</p>
    <dl class="mt-2 grid grid-cols-[44px_1fr] gap-x-2 gap-y-1 text-[12px]">
      <dt class="text-white/60">${info.hard ? '마감' : '할 날'}</dt><dd>${info.hard ? `<span class="text-[#ffb4ae]">${esc(info.due)}</span>` : `${esc(info.due)}${info.endDue ? ` · 늦어도 ${esc(info.endDue)}` : ''}`}</dd>
      ${info.co.length ? `<dt class="text-white/60">함께</dt><dd>${esc(names(info.co))}</dd>` : ''}
      ${info.fromIds.length ? `<dt class="text-white/60">받음</dt><dd>${esc(names(info.fromIds))}</dd>` : ''}
      ${info.toIds.length ? `<dt class="text-white/60">넘김</dt><dd>${esc(t.handoffLabel || names(info.toIds))}</dd>` : ''}
      ${reqs.length ? `<dt class="text-white/60">요청</dt><dd>추가 요청 ${reqs.length}건</dd>` : ''}
    </dl>
    <p class="mt-2 text-[12px] text-white/60">눌러서 상세 보기</p>`;
  }
  tip.classList.remove('hidden');
  const r = card.getBoundingClientRect();
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  const x = Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, window.innerWidth - tw - 8));
  let y = r.bottom + 8;
  if (y + th > window.innerHeight - 8) y = r.top - th - 8;
  tip.style.left = `${x}px`;
  tip.style.top = `${Math.max(8, y)}px`;
}
function hideTip() { $('tip')?.classList.add('hidden'); }

// ----- detail panel (카드 클릭) -----
function taskDetailHTML(mid, t) {
  const info = taskInfo(mid, t);
  const done = isDone(`${mid}_d${t.day}`);
  const c = state.checks[`${mid}_d${t.day}`];
  const person = (id) => `<span class="font-medium">${esc(memberName(id))}</span><span class="t-3"> · ${esc(getMember(id)?.role || '')}</span>`;

  const coRows = info.co.map((id) => `<li class="py-2">${person(id)}<p class="text-[13px] t-2 mt-0.5">그날 할 일: ${esc(taskOf(id, t.day).text)}</p></li>`).join('');
  const inSteps = inboundStepsOf(mid, t);
  const fromRows = info.fromIds.map((id) => {
    const st = inSteps.find((h) => h.from.includes(id));
    return `<li class="py-2">${person(id)}
      <p class="text-[13px] t-2 mt-0.5">받을 것: ${esc(st?.deliverable || taskOf(id, t.day - 1)?.text || '')}${st ? ` · ${esc(st.time)}` : ''}</p>
      ${st ? `<button type="button" class="btn btn-ghost btn-sm -ml-3 mt-1" data-open-step="${st.step}">STEP ${+st.step} 인계 열기</button>` : ''}</li>`;
  }).join('');
  const outStep = handoffStepOf(mid, t);
  const toRow = info.toIds.length ? `<li class="py-2"><span class="font-medium">${esc(t.handoffLabel || info.toIds.map(memberName).join(', '))}</span>
      <p class="text-[13px] t-2 mt-0.5">넘길 것: ${esc(outStep?.deliverable || t.text)}${outStep ? ` · ${esc(outStep.time)}까지` : ''}</p>
      ${outStep ? `<button type="button" class="btn btn-ghost btn-sm -ml-3 mt-1" data-open-step="${outStep.step}">STEP ${+outStep.step} 인계 열기 · 작업물 올리기</button>` : ''}</li>` : '';
  const days = chainDays(mid, t.day);
  const chainRows = days.length > 1 ? days.map((d) => `<li class="flex gap-3 py-1.5 ${d === t.day ? 'font-medium' : 't-2'}"><span class="num w-12 shrink-0 ${d === t.day ? '' : 't-3'}">${DAYS[d].label.split(' ')[0]}</span><span>${esc(taskOf(mid, d).text)}</span></li>`).join('') : '';

  const dueBox = info.hard
    ? `<div class="rounded-[10px] px-4 py-3" style="background:var(--danger-soft);color:var(--danger)">
        <p class="flex items-center gap-1.5 text-[13px] font-medium">${icon('flag')}${info.late && !done ? '마감 지남' : '반드시 지킬 마감'}</p>
        <p class="mt-1 text-[16px] font-bold">${esc(info.due)}</p></div>`
    : `<div class="rounded-[10px] px-4 py-3 well">
        <p class="text-[13px] t-2">그날 끝낼 일${info.late && !done ? ' · <span class="text-[var(--warn)] font-medium">밀림</span>' : ''}</p>
        <p class="mt-1 text-[16px] font-bold">${esc(info.due)}</p>
        ${info.endDue ? `<p class="mt-1 text-[13px] t-2">밀리더라도 늦어도 <span class="font-medium text-[var(--text)]">${esc(info.endDue)}</span> 전까지</p>` : ''}</div>`;

  return `    <div class="px-5 py-4 space-y-5">
      <label class="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" class="task-checkbox" data-task-member="${mid}" data-task-day="${t.day}" ${done ? 'checked' : ''} />
        <span class="text-[14px]">${done ? `완료 · ${esc(c?.by || '')}` : '완료로 표시'}</span>
      </label>
      ${dueBox}
      <section>
        <h3 class="text-[14px] font-bold mb-2">해야 할 일</h3>
        <ol class="space-y-1.5 text-[14px] list-decimal pl-5">${info.detail.do.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      </section>
      ${coRows ? `<section><h3 class="text-[14px] font-bold">함께 작업·협의할 사람</h3><p class="text-[12px] t-3 mb-1">같은 날 같은 흐름(${esc(info.stream.name)})을 맡은 사람입니다. 진행 상황을 수시로 맞추세요.</p><ul class="divide-y divide-[var(--line)]">${coRows}</ul></section>` : ''}
      ${fromRows ? `<section><h3 class="text-[14px] font-bold">받는 인계</h3><p class="text-[12px] t-3 mb-1">이 작업을 하려면 먼저 받아야 합니다. 늦어지면 바로 연락하세요.</p><ul class="divide-y divide-[var(--line)]">${fromRows}</ul></section>` : ''}
      ${toRow ? `<section><h3 class="text-[14px] font-bold">넘기는 인계</h3><p class="text-[12px] t-3 mb-1">받는 사람의 다음 작업이 이 결과물에 달려 있습니다.</p><ul>${toRow}</ul></section>` : ''}
      ${chainRows ? `<section><h3 class="text-[14px] font-bold mb-1">이어지는 업무</h3><ol class="text-[13px]">${chainRows}</ol></section>` : ''}
    </div>`;
}

// 상세 패널: 내 타일을 누르거나(과업 1개) 내 이름을 누르면(내 과업 전체) 열린다
function renderTaskPanel() {
  const panel = $('task-panel');
  if (!panel) return;
  if (state.myPanel && state.me) {
    const tasks = MEMBER_TASKS[state.me] || [];
    const ti = todayIndex();
    panel.dataset.side = 'right';
    panel.classList.remove('hidden');
    panel.innerHTML = `
      <div class="sticky top-0 z-10 bg-[var(--card)] px-5 pt-5 pb-4 border-b border-[var(--line)] flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-[12px] t-3">내 과업 상세</p>
          <h2 id="task-panel-title" class="mt-1 text-[18px] font-bold">${esc(meName())}</h2>
          <p class="mt-1 text-[13px] t-3">${esc(getMember(state.me)?.role || '')}</p>
        </div>
        <button type="button" data-action="close-panel" class="btn btn-ghost btn-icon shrink-0" aria-label="상세 닫기">${icon('x', 'w-[18px] h-[18px]')}</button>
      </div>
      ${tasks.map((t) => `
        <details class="border-b border-[var(--line)] group" ${t.day === Math.max(0, Math.min(ti, DAYS.length - 1)) ? 'open' : ''}>
          <summary class="px-5 py-3 flex items-center gap-3 cursor-pointer list-none">
            ${miniCard(state.me, t).replace('tabindex="0" role="button"', 'tabindex="-1"').replace(/data-focus="[^"]*"/, '')}
            <span class="min-w-0 flex-1"><span class="block text-[12px] t-3">${DAYS[t.day].label}${t.day === ti ? ' · 오늘' : ''}</span>
              <span class="block text-[14px] font-medium leading-snug">${esc(t.text)}</span></span>
          </summary>
          ${taskDetailHTML(state.me, t)}
        </details>`).join('')}`;
    return;
  }
  const [mid, dStr] = (state.focusCell || '').split('-');
  const day = Number(dStr);
  const t = state.focusCell ? taskOf(mid, day) : null; // 누구의 타일이든 상세를 보여준다
  const reqs = state.focusCell ? requestsFor(mid, day) : [];
  if (!t && !reqs.length) { panel.classList.add('hidden'); return; }
  const info = t ? taskInfo(mid, t) : null;
  const editing = t && state.editing === state.focusCell && canEditTasks();
  panel.dataset.side = day >= 4 ? 'left' : 'right';
  panel.classList.remove('hidden');
  const reqSection = `<section class="px-5 py-4 border-t border-[var(--line)]">
      <div class="flex items-center justify-between gap-2"><h3 class="text-[14px] font-bold">추가 요청 <span class="mono text-[12px] font-normal t-3">${reqs.length}</span></h3>
        <button type="button" data-action="open-req" data-member="${mid}" data-day="${day}" class="btn btn-secondary btn-sm">${icon('send', 'w-3.5 h-3.5')}요청 보내기</button></div>
      ${reqs.length ? `<ul class="divide-y divide-[var(--line)] mt-1">${reqs.map((r) => requestRow(r)).join('')}</ul>` : '<p class="text-[13px] t-3 mt-2">이 날 추가된 요청이 없습니다.</p>'}
    </section>`;
  panel.innerHTML = `
    <div class="sticky top-0 z-10 bg-[var(--card)] px-5 pt-5 pb-4 border-b border-[var(--line)] flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="flex items-center gap-1.5 text-[12px] t-3">${info ? `<span class="dot" style="background:${info.stream.color}"></span>${esc(info.stream.name)} · ` : ''}${esc(memberName(mid))} · ${DAYS[day].label}</p>
        <h2 id="task-panel-title" class="mt-1 text-[18px] font-bold leading-snug">${t ? esc(t.text) : '추가 요청'}</h2>
        <p class="mt-1 text-[13px] t-3">${esc(getMember(mid)?.role || '')}${t && state.overrides[state.focusCell] ? ` · 팀장 수정됨` : ''}</p>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        ${t && canEditTasks() && !editing ? `<button type="button" data-action="edit-task" class="btn btn-secondary btn-sm">수정</button>` : ''}
        <button type="button" data-action="clear-focus" class="btn btn-ghost btn-icon" aria-label="상세 닫기">${icon('x', 'w-[18px] h-[18px]')}</button>
      </div>
    </div>
    ${t ? (editing ? taskEditFormHTML(mid, t) : taskDetailHTML(mid, t)) : ''}
    ${editing ? '' : reqSection}`;
}

// ---------------------------------------------------------------------------
// 팀장 업무 수정 · 추가 요청 (Supabase task_edits 테이블)
//   kind 'override' : id = '멤버-일차'. 기본 업무의 내용·흐름·마감·해야 할 일을 바꾸거나 숨김
//   kind 'request'  : id = uuid. 받는 사람(member)·날짜(day)에 추가되는 일. 완료는 checks 'req:<id>'
// ---------------------------------------------------------------------------
function applyEdits(rows) {
  state.requests = rows.filter((r) => r.kind === 'request').sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  const ov = Object.fromEntries(rows.filter((r) => r.kind === 'override').map((r) => [r.id, r]));
  state.overrides = ov;
  Object.keys(BASE_TASKS).forEach((id) => {
    MEMBER_TASKS[id] = BASE_TASKS[id].map((t) => {
      const o = ov[`${id}-${t.day}`];
      if (!o) return { ...t };
      if (o.hidden) return null;
      const track = o.hard === true ? 'deadline' : o.hard === false && t.track === 'deadline' ? 'plan' : t.track;
      return { ...t, text: o.text || t.text, stream: STREAMS[o.stream] ? o.stream : t.stream, track };
    }).filter(Boolean);
  });
  Object.keys(TASK_DETAILS).forEach((k) => delete TASK_DETAILS[k]);
  Object.entries(BASE_DETAILS).forEach(([k, v]) => { TASK_DETAILS[k] = { ...v, do: [...v.do] }; });
  Object.values(ov).forEach((o) => {
    if (o.hidden) return;
    const cur = TASK_DETAILS[o.id] || { do: [] };
    TASK_DETAILS[o.id] = {
      ...cur,
      do: o.steps ? o.steps.split('\n').map((x) => x.trim()).filter(Boolean) : cur.do,
      ...(o.due ? { due: o.due } : {}),
    };
  });
}

const requestsFor = (mid, day) => state.requests.filter((r) => r.member === mid && r.day === day);
const reqDone = (r) => isDone(`req:${r.id}`);
const canEditTasks = () => isLeader();
const canDeleteRequest = (r) => isLeader() || r.from_member === state.me;

function editsGuard() {
  if (state.editsReady) return true;
  toast('공유 서버에 업무 수정·요청 저장소가 아직 없습니다. 팀장이 Supabase에서 supabase/task_edits.sql을 실행하면 됩니다.', 6000);
  return false;
}

async function saveOverride(key, fields) {
  if (!requireMe() || !canEditTasks() || !editsGuard()) return false;
  const [member, d] = key.split('-');
  const row = { id: key, kind: 'override', member, day: Number(d), hidden: false, by: meName(), updated_at: new Date().toISOString(), ...fields };
  try {
    await state.store.upsert('task_edits', row);
    await loadTable('task_edits');
    renderAll();
    log(`업무 수정 · ${memberName(member)} / ${DAYS[Number(d)].label} "${row.text || ''}"`);
    toast('업무를 수정했습니다. 팀원 화면에도 바로 반영됩니다.');
    return true;
  } catch (e) { toast(`저장 실패: ${e.message}`); return false; }
}

async function resetOverride(key) {
  if (!canEditTasks() || !editsGuard()) return;
  try {
    await state.store.remove('task_edits', key);
    await loadTable('task_edits');
    state.editing = null;
    renderAll();
    toast('원래 업무로 되돌렸습니다.');
  } catch (e) { toast(`되돌리기 실패: ${e.message}`); }
}

async function sendRequest(fields) {
  if (!requireMe() || !editsGuard()) return false;
  // '팀원 전체'를 고르면 나를 뺀 모든 팀원에게 같은 요청을 한 건씩 넣는다 (각자 따로 체크·삭제)
  const all = fields.member === '__all__';
  const targets = all ? state.members.map((m) => m.id).filter((id) => id !== state.me) : [fields.member];
  const base = { kind: 'request', from_member: state.me, by: meName(), updated_at: new Date().toISOString(), hidden: false, ...fields };
  try {
    await Promise.all(targets.map((member, i) => state.store.insert('task_edits', {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${i}`, ...base, member,
    })));
    await loadTable('task_edits');
    renderAll();
    log(`요청 · ${all ? '팀원 전체' : memberName(targets[0])} / ${DAYS[base.day].label} "${base.text}"`);
    toast(all ? `팀원 ${targets.length}명의 할 일에 추가했습니다.` : `${memberName(targets[0])}님 할 일에 추가했습니다.`);
    return true;
  } catch (e) { toast(`보내기 실패: ${e.message}`); return false; }
}

async function deleteRequest(id) {
  const r = state.requests.find((x) => x.id === id);
  if (!r || !canDeleteRequest(r) || !editsGuard()) return;
  if (!confirm(`"${r.text}" 요청을 삭제할까요?`)) return;
  try {
    await state.store.remove('task_edits', id);
    await loadTable('task_edits');
    renderAll();
    log(`요청 삭제 · ${memberName(r.member)} / "${r.text}"`);
  } catch (e) { toast(`삭제 실패: ${e.message}`); }
}

async function toggleRequest(id, done) {
  if (!requireMe()) { renderAll(); return; }
  const taskId = `req:${id}`;
  const prev = state.checks[taskId];
  const row = { task_id: taskId, done, by: meName(), at: new Date().toISOString() };
  state.checks[taskId] = row;
  renderAll();
  try {
    await state.store.upsert('checks', row);
    const r = state.requests.find((x) => x.id === id);
    log(`${done ? '완료' : '완료 취소'} · 요청 "${r?.text || ''}"`);
  } catch (e) {
    if (prev) state.checks[taskId] = prev; else delete state.checks[taskId];
    renderAll();
    toast(`저장 실패: ${e.message}`);
  }
}

// 요청 한 줄 (상세 패널·내 할 일 공통)
function requestRow(r, { showWho = false } = {}) {
  const done = reqDone(r);
  const late = !done && r.day < todayIndex();
  return `<li class="py-2.5 flex items-start gap-3">
    <label class="check-hit" title="${done ? '완료 취소' : '완료로 표시'}"><input type="checkbox" class="task-checkbox req-checkbox !m-0" data-req="${esc(r.id)}" ${done ? 'checked' : ''} aria-label="${esc(r.text)} 완료" /></label>
    <div class="min-w-0 flex-1">
      <p class="text-[12px] t-3">${showWho ? `${esc(memberName(r.member))} · ` : ''}${DAYS[r.day].label} · ${esc(memberName(r.from_member))}의 요청</p>
      <p class="text-[14px] leading-snug mt-0.5 ${done ? 'line-through t-3' : ''}">${esc(r.text)}</p>
      ${r.steps ? `<p class="text-[13px] t-2 mt-1 whitespace-pre-wrap">${esc(r.steps)}</p>` : ''}
      ${r.hard ? `<span class="hard-tag mt-1.5 ${late ? 'is-late' : ''}">${icon('flag', 'w-3 h-3')}${late ? '마감 지남' : `마감 · ${esc(r.due || DAYS[r.day].label)}`}</span>` : ''}
    </div>
    ${canDeleteRequest(r) ? `<button type="button" data-del-req="${esc(r.id)}" class="btn btn-danger-ghost btn-icon shrink-0" aria-label="요청 삭제">${icon('trash')}</button>` : ''}
  </li>`;
}

// 팀장 수정 폼 (상세 패널 안)
function taskEditFormHTML(mid, t) {
  const key = `${mid}-${t.day}`;
  const o = state.overrides[key];
  const handoff = !!(t.handoffTo || t.handoffLabel);
  const detail = TASK_DETAILS[key] || { do: [] };
  return `<form id="edit-form" data-key="${key}" class="px-5 py-4 space-y-4" novalidate>
    <div>
      <label for="ed-text" class="field-label">업무 내용</label>
      <input id="ed-text" name="text" class="input" maxlength="120" value="${esc(t.text)}" required />
    </div>
    <div>
      <label for="ed-stream" class="field-label">작업 흐름</label>
      <select id="ed-stream" name="stream" class="select">${Object.values(STREAMS).map((st) => `<option value="${st.id}" ${st.id === t.stream ? 'selected' : ''}>${st.name}</option>`).join('')}</select>
    </div>
    <div class="space-y-2">
      <label class="flex items-center gap-2 text-[14px]"><input type="checkbox" class="task-checkbox" name="hard" ${t.track === 'deadline' ? 'checked' : ''} ${handoff ? 'disabled' : ''} /> 반드시 지킬 마감</label>
      ${handoff ? '<p class="text-[12px] t-3">인계가 있는 업무라 항상 마감으로 표시됩니다.</p>' : ''}
      <input name="due" class="input" maxlength="40" placeholder="마감 시각 (예: 12/10 (목) 밤)" value="${esc(o?.due || detail.due || '')}" />
    </div>
    <div>
      <label for="ed-steps" class="field-label">해야 할 일 <span class="hint">한 줄에 하나씩</span></label>
      <textarea id="ed-steps" name="steps" rows="5" class="textarea" maxlength="1000">${esc(detail.do.join('\n'))}</textarea>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <button type="submit" class="btn btn-primary">저장</button>
      <button type="button" data-action="cancel-edit" class="btn btn-ghost">취소</button>
      <span class="flex-1"></span>
      ${o ? `<button type="button" data-action="reset-task" data-key="${key}" class="btn btn-ghost btn-sm">원래대로</button>` : ''}
      <button type="button" data-action="hide-task" data-key="${key}" class="btn btn-danger-ghost btn-sm">이 업무 숨기기</button>
    </div>
  </form>`;
}

// 요청 보내기 모달
function openRequestModal({ member = null, day = null } = {}) {
  if (!requireMe()) return;
  state.lastFocus = document.activeElement;
  const ti = Math.min(Math.max(todayIndex(), 0), DAYS.length - 1);
  $('req-member').innerHTML = `<option value="__all__">팀원 전체 (나 제외)</option>` + state.members.map((m) => `<option value="${m.id}" ${m.id === (member || '') ? 'selected' : ''}>${esc(memberName(m.id))}${m.id === state.me ? ' (나)' : ''}</option>`).join('');
  $('req-day').innerHTML = DAYS.map((d, i) => `<option value="${i}" ${i === (day ?? ti) ? 'selected' : ''}>${d.label}</option>`).join('');
  $('req-form').reset();
  $('req-member').value = member || state.members.find((m) => m.id !== state.me)?.id || '';
  $('req-day').value = String(day ?? ti);
  const modal = $('req-modal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  setTimeout(() => $('req-text').focus(), 30);
}
function closeRequestModal() {
  const modal = $('req-modal');
  modal.classList.add('hidden'); modal.classList.remove('flex');
  state.lastFocus?.focus?.();
}

// ---------------------------------------------------------------------------
// 멘토링 가능 시간 (Supabase mentoring 테이블, 팀원 1명당 1행)
//   상태: f = 대면 가능(비대면도 가능), o = 비대면만, x = 불가, 없음 = 미응답
//   입력: 브러시를 고르고 칸을 누르거나 드래그해서 칠한다. 같은 상태 칸에서 시작하면 지우기(토글)
//         요일·A/B 줄 이름을 누르면 그 줄 전체를 칠한다. "남은 칸 모두"로 미응답 칸을 한 번에 채운다
// ---------------------------------------------------------------------------
const MENTOR_STATES = {
  f: { label: '대면 가능', short: '대면', note: '비대면도 가능' },
  o: { label: '비대면만', short: '비대면', note: '' },
  x: { label: '불가', short: '불가', note: '' },
};
const mentorVisible = () => MENTOR_OPEN_TO_ALL || isLeader();
const myMentor = () => state.mentoring[state.me]?.slots || {};

function setMentorSlots(updates) {
  if (!requireMe()) return;
  const cur = { ...myMentor() };
  Object.entries(updates).forEach(([id, v]) => { if (v) cur[id] = v; else delete cur[id]; });
  state.mentoring[state.me] = { member: state.me, slots: cur, by: meName() };
  renderMentor();
  clearTimeout(setMentorSlots._t);
  setMentorSlots._t = setTimeout(saveMentor, 500); // 드래그 중에는 모았다가 한 번에 저장
}

async function saveMentor() {
  if (!state.mentorReady) {
    toast('공유 서버에 멘토링 저장소가 아직 없습니다. 팀장이 Supabase에서 supabase/task_edits.sql을 실행하면 저장됩니다.', 6000);
    return;
  }
  const row = { member: state.me, slots: myMentor(), by: meName(), updated_at: new Date().toISOString() };
  try {
    await state.store.upsert('mentoring', row);
    state.mentorSavedAt = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const el = $('mentor-saved'); // 팀 집계 보기에서는 없음
    if (el) el.textContent = `저장됨 · ${state.mentorSavedAt}`;
  } catch (e) { toast(`저장 실패: ${e.message}`); }
}

// 칸 하나
function mentorCell(id, code, from, to, mode) {
  if (mode === 'team') {
    const votes = state.members.map((m) => state.mentoring[m.id]?.slots?.[id]);
    const f = votes.filter((v) => v === 'f').length;
    const any = votes.filter((v) => v === 'f' || v === 'o').length;
    const n = state.members.length;
    const answered = state.members.filter((m) => Object.keys(state.mentoring[m.id]?.slots || {}).length).length;
    const level = any === n ? 'all' : any >= Math.ceil(n * 0.7) ? 'most' : any ? 'some' : 'none';
    const who = state.members.map((m) => { const v = state.mentoring[m.id]?.slots?.[id]; return `${memberName(m.id)}: ${v ? MENTOR_STATES[v].label : '미응답'}`; }).join('\n');
    return `<div class="m-cell m-team m-${level}" title="${esc(`${code} ${from}–${to}\n${who}`)}">
      <span class="m-code">${code}</span><span class="m-time num">${from === '수업 후' ? `수업후~${to}` : from}</span>
      <span class="m-count num">${any}/${n}</span><span class="m-sub">대면 ${f}</span>
      ${answered < n ? '' : ''}
    </div>`;
  }
  const v = myMentor()[id];
  return `<button type="button" class="m-cell m-${v || 'none'}" data-mslot="${id}" aria-pressed="${!!v}"
      aria-label="${code} ${from}부터 ${to}까지, ${v ? MENTOR_STATES[v].label : '미응답'}">
      <span class="m-code">${code}</span><span class="m-time num" title="${from}–${to}">${from === '수업 후' ? `수업후~${to}` : from}</span>
      <span class="m-state">${v ? MENTOR_STATES[v].short : '·'}</span>
    </button>`;
}

function renderMentor() {
  const sec = $('sec-mentor');
  if (!sec) return;
  sec.classList.toggle('hidden', !mentorVisible());
  if (!mentorVisible()) return;
  $('mentor-preview-tag')?.classList.toggle('hidden', MENTOR_OPEN_TO_ALL);
  const mode = state.mentorMode;
  const mine = myMentor();
  const counts = { f: 0, o: 0, x: 0 };
  MENTOR_SLOT_IDS.forEach((id) => { const v = mine[id]; if (counts[v] != null) counts[v]++; }); // 지금 시간표에 있는 칸만 센다
  const blank = MENTOR_SLOT_IDS.length - counts.f - counts.o - counts.x;
  const answered = state.members.filter((m) => MENTOR_SLOT_IDS.some((id) => state.mentoring[m.id]?.slots?.[id]));

  $('mentor-tabs').innerHTML = `
    <button type="button" class="chip" data-mmode="me" aria-pressed="${mode === 'me'}">내 가능 시간</button>
    ${mentorVisible() ? `<button type="button" class="chip" data-mmode="team" aria-pressed="${mode === 'team'}">팀 집계 <span class="count">${answered.length}/${state.members.length}</span></button>` : ''}`;

  $('mentor-tools').innerHTML = mode === 'team' ? `
    <p class="text-[13px] t-2">칸마다 <span class="font-medium">가능 인원/전체</span>(대면 가능 + 비대면만)과 대면 가능 인원을 보여줍니다. 칸에 마우스를 올리면 사람별 응답이 나옵니다.</p>
    <p class="text-[13px] t-3 mt-1">응답: ${answered.length ? esc(answered.map((m) => memberName(m.id)).join(', ')) : '아직 없음'}${answered.length < state.members.length ? ` · 미응답: ${esc(state.members.filter((m) => !answered.includes(m)).map((m) => memberName(m.id)).join(', '))}` : ''}</p>` : `
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-[13px] t-3 w-10">브러시</span>
      ${['f', 'o', 'x', ''].map((k) => `<button type="button" class="chip m-brush m-b-${k || 'none'}" data-mbrush="${k}" aria-pressed="${state.mentorBrush === k}">${k ? MENTOR_STATES[k].label : '지우기'}</button>`).join('')}
    </div>
    <div class="flex flex-wrap items-center gap-2 mt-2">
      <span class="text-[13px] t-3 w-10">한 번에</span>
      <button type="button" class="btn btn-secondary btn-sm" data-mfill="x">남은 칸 모두 불가</button>
      <button type="button" class="btn btn-secondary btn-sm" data-mfill="f">남은 칸 모두 대면 가능</button>
      <button type="button" class="btn btn-ghost btn-sm" data-mfill="clear">전체 지우기</button>
      <span class="ml-auto text-[12px] t-3"><span id="mentor-saved">${state.mentorSavedAt ? `저장됨 · ${state.mentorSavedAt}` : ''}</span></span>
    </div>
    <p class="text-[13px] t-2 mt-3">대면 ${counts.f} · 비대면만 ${counts.o} · 불가 ${counts.x} · <span class="${blank ? 'text-[var(--warn)]' : ''}">미응답 ${blank}</span></p>`;

  // 팀 집계: 사람별 응답표 (누가 어느 칸을 골랐는지 한눈에)
  const cols = MENTOR_DAYS.flatMap((d) => Object.values(d.groups).flat().map(([code, from, to]) => ({ id: `${d.id}-${code}`, code, from, to, day: d.label })));
  $('mentor-people').innerHTML = mode !== 'team' ? '' : `
    <h3 class="text-[14px] font-bold mb-2">사람별 응답</h3>
    <table class="m-people">
      <thead><tr><th></th>${cols.map((c) => `<th title="${c.day} ${c.code} ${c.from}–${c.to}">${c.code}<br><span class="num">${c.from === '수업 후' ? '수업후' : c.from}</span></th>`).join('')}</tr></thead>
      <tbody>${state.members.map((m) => {
        const sl = state.mentoring[m.id]?.slots || {};
        return `<tr><th class="m-who">${esc(memberName(m.id))}${m.id === state.me ? ' <span class="t-3 font-normal">(나)</span>' : ''}</th>${cols.map((c) => {
          const v = sl[c.id];
          return `<td class="m-${v || 'none'}" title="${esc(memberName(m.id))} · ${c.code} ${c.from}–${c.to}: ${v ? MENTOR_STATES[v].label : '미응답'}">${v ? MENTOR_STATES[v].short : '·'}</td>`;
        }).join('')}</tr>`;
      }).join('')}</tbody>
    </table>`;

  $('mentor-grid').innerHTML = MENTOR_DAYS.map((d) => `
    <div class="m-day">
      <${mode === 'me' ? `button type="button" data-mrow="${d.id}"` : 'div'} class="m-day-label" ${mode === 'me' ? `title="${d.label}요일 전체에 브러시 적용"` : ''}>${d.label}</${mode === 'me' ? 'button' : 'div'}>
      <div class="m-groups">
        ${Object.entries(d.groups).map(([g, slots]) => `
          <div class="m-group">
            <${mode === 'me' ? `button type="button" data-mrow="${d.id}:${g}"` : 'div'} class="m-group-label" ${mode === 'me' ? `title="${d.label} ${g} 줄 전체에 브러시 적용"` : ''}>${g}</${mode === 'me' ? 'button' : 'div'}>
            <div class="m-cells">${slots.map(([code, from, to]) => mentorCell(`${d.id}-${code}`, code, from, to, mode)).join('')}</div>
          </div>`).join('')}
      </div>
    </div>`).join('');
}

// 드래그 칠하기 (마우스·터치 공통: pointermove 위치의 칸을 찾아 칠함)
function bindMentorDrag() {
  let painting = null; // { value, seen:Set }
  const paintAt = (x, y) => {
    const el = document.elementFromPoint(x, y)?.closest?.('[data-mslot]');
    if (!el || painting.seen.has(el.dataset.mslot)) return;
    painting.seen.add(el.dataset.mslot);
    setMentorSlots({ [el.dataset.mslot]: painting.value });
  };
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.('[data-mslot]');
    if (!el || e.button > 0) return;
    if (!requireMe()) return;
    e.preventDefault();
    const cur = myMentor()[el.dataset.mslot] || '';
    // 브러시와 같은 상태 칸에서 시작하면 이번 드래그는 지우기
    painting = { value: cur === state.mentorBrush ? '' : state.mentorBrush, seen: new Set() };
    paintAt(e.clientX, e.clientY);
  });
  document.addEventListener('pointermove', (e) => { if (painting) paintAt(e.clientX, e.clientY); });
  ['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, () => { painting = null; }));
}

function memberInfo(m, done, total) {
  const name = m.id === state.me
    ? `<button type="button" data-action="my-panel" class="text-[14px] font-bold truncate underline decoration-dotted underline-offset-4 hover:text-[var(--accent)] cursor-pointer" title="내 과업 상세 보기">${esc(m.name || m.label)}</button>`
    : isAssigned(m)
    ? `<span class="text-[14px] font-bold truncate">${esc(m.name)}</span>`
    : `<span class="text-[14px] font-medium t-3 truncate">${esc(m.label)}</span>`;
  const tags = [
    m.leader ? '<span class="tag">팀장</span>' : '',
    m.id === state.me ? '<span class="tag tag-me">나</span>' : '',
    !isAssigned(m) ? '<span class="tag tag-outline">미배정</span>' : '',
  ].join('');
  return `
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 min-w-0">${name}${tags}</div>
      <span class="mono text-[12px] ${done === total ? 'text-[var(--ok)]' : 't-3'}">${done}/${total}</span>
    </div>
    <div class="text-[12px] t-3 mt-1 leading-snug">${esc(m.role)}</div>`;
}

// 같은 사람의 이어진 업무(체인) 범위
function chainDays(memberId, day) {
  const tasks = MEMBER_TASKS[memberId] || [];
  let start = day, end = day;
  while (isLinkedFromPrev(memberId, start)) start--;
  while (tasks.find((x) => x.day === end)?.link) end++;
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

// 카드를 눌렀을 때 보여줄 관련 업무: 그 업무의 체인 + 체인과 주고받는 인계 카드
function focusSet(key) {
  const [mid, dayStr] = key.split('-');
  const days = chainDays(mid, Number(dayStr));
  const set = new Set(days.map((d) => `${mid}-${d}`));
  days.forEach((d) => { if (d < DAYS.length - 1) collaborators(mid, d).forEach((id) => set.add(`${id}-${d}`)); });
  handoffEdges().forEach((e) => {
    if (e.from === mid && days.includes(e.day)) set.add(`${e.to}-${e.day + 1}`);
    if (e.to === mid && days.includes(e.day + 1)) set.add(`${e.from}-${e.day}`);
  });
  return set;
}

// 현재 보이는 카드 집합 (null = 전부)
function visibleSet() {
  // 담당자를 골라 둔 상태에서는 타일을 눌러도 그 담당자의 작업만 보여준다
  if (state.focusCell && !state.filterMember) {
    const [fm, fd] = state.focusCell.split('-');
    return taskOf(fm, Number(fd)) ? focusSet(state.focusCell) : new Set([state.focusCell]);
  }
  if (!state.filterTrack && !state.filterMember) return null;
  const set = new Set();
  state.members.forEach((m) => {
    if (state.filterMember && state.filterMember !== m.id) return;
    (MEMBER_TASKS[m.id] || []).forEach((t) => {
      if (state.filterTrack && state.filterTrack !== t.stream) return;
      set.add(`${m.id}-${t.day}`);
    });
    if (!state.filterTrack) state.requests.filter((r) => r.member === m.id).forEach((r) => set.add(`${m.id}-${r.day}`));
  });
  return set;
}

function renderTimeline() {
  const ti = todayIndex();
  const set = visibleSet();
  const has = (key) => !set || set.has(key);
  const visDays = DAYS.map((_, i) => i); // 날짜 열은 항상 고정
  const visMembers = state.members.filter((m) => !set || DAYS.some((_, i) => set.has(`${m.id}-${i}`)));
  const cols = '';

  $('day-header').style.cssText = cols;
  $('day-header').innerHTML =
    `<div class="tl-sticky px-4 py-3 flex items-center justify-between text-[12px] t-3"><span>담당자</span><span>완료</span></div>` +
    visDays.map((i) => {
      const d = DAYS[i];
      const today = i === ti;
      const rest = d.sub.includes(' · ') ? d.sub.split(' · ').slice(1).join(' · ') : '';
      const sub = d.emphasis ? `<span class="text-[var(--danger)]">${esc(d.sub)}</span>`
        : today ? `<span class="text-[var(--accent)] font-medium">오늘${rest ? ` · ${esc(rest)}` : ''}</span>`
        : esc(d.sub);
      return `<div class="tl-cell px-3 py-3 text-center ${today ? 'is-today today-mark' : ''}" ${today ? 'aria-current="date"' : ''}>
        <div class="tl-head num ${today ? 'text-[var(--accent)]' : ''}">${d.label}</div>
        <div class="text-[12px] t-3 mt-0.5">${sub}</div></div>`;
    }).join('');

  $('gate-strip').style.cssText = cols;
  $('gate-strip').innerHTML =
    `<div class="tl-sticky px-4 py-3 text-[12px] t-3 flex items-center">핵심 목표</div>` +
    visDays.map((i) => { const d = DAYS[i]; return `<div class="tl-cell px-3 py-3 text-[12px] leading-snug t-2 flex items-start gap-1.5 ${i === ti ? 'is-today' : ''}"><span class="mt-1.5 inline-flex">${trackDot(d.stream, 6)}</span><span>${brk(d.gate)}</span></div>`; }).join('');

  $('swimlane-body').dataset.key = '';
  $('swimlane-body').innerHTML = `<svg id="handoff-arrows" class="handoff-arrows" aria-hidden="true"></svg>` + (visMembers.length ? visMembers.map((m) => {
    const tasks = MEMBER_TASKS[m.id] || [];
    const done = tasks.filter((t) => isDone(`${m.id}_d${t.day}`)).length;
    return `<div class="grid-tl" data-row="${m.id}" style="${cols}">
      <div class="tl-sticky px-4 py-3 flex flex-col justify-center" style="grid-row:1; grid-column:1">${memberInfo(m, done, tasks.length)}</div>
      ${(() => {
        // 모든 타일은 날짜 칸 정중앙에 고정하고, 마감까지 이어지는 묶음 테두리는 같은 줄에 겹쳐 뒤에 그린다
        const out = [];
        const focusCls = (d) => (state.focusCell === `${m.id}-${d}` ? 'is-focus' : '');
        let day = 0;
        while (day < DAYS.length) {
          const t = tasks.find((x) => x.day === day);
          if (!t || !has(`${m.id}-${day}`)) { day++; continue; }
          const run = [day];
          while (true) {
            const last = tasks.find((x) => x.day === run[run.length - 1]);
            const nd = run[run.length - 1] + 1;
            if (!last?.link || !tasks.find((x) => x.day === nd) || !has(`${m.id}-${nd}`)) break;
            run.push(nd);
          }
          if (run.length > 1) {
            const minor = !chainCritical(m.id, day);
            const allDone = run.every((d) => isDone(`${m.id}_d${d}`));
            const color = allDone ? '#b8b5ad' : STREAMS[t.stream].color;
            out.push(`<div class="tl-cap ${minor ? 'is-minor' : ''}" aria-hidden="true" style="grid-row:1; grid-column:${run[0] + 2} / ${run[run.length - 1] + 3}; --rail:${color}"></div>`);
            run.slice(1).forEach((d) => out.push(`<div class="cap-div" data-div="${m.id}-${d}" aria-hidden="true" style="grid-row:1; grid-column:${d + 2}; --rail:${color}"></div>`));
          }
          day += run.length;
        }
        DAYS.forEach((_, d) => {
          const t = tasks.find((x) => x.day === d);
          const key = `${m.id}-${d}`;
          const show = t && has(key);
          const reqs = requestsFor(m.id, d);
          const openReqs = reqs.filter((r) => !reqDone(r)).length;
          const reqBadge = reqs.length && has(key)
            ? (show
              ? `<span class="req-badge ${openReqs ? '' : 'is-done'}" data-focus="${key}" title="추가 요청 ${reqs.length}건">+${reqs.length}</span>`
              : `<div class="task tile tile-req ${openReqs ? '' : 'is-done'}" data-focus="${key}" tabindex="0" role="button" aria-label="${esc(memberName(m.id))} ${DAYS[d].label} 추가 요청 ${reqs.length}건">+${reqs.length}</div>`)
            : '';
          out.push(`<div class="tl-cell ${show || reqBadge ? focusCls(d) : ''}" style="grid-row:1; grid-column:${d + 2}; ${show ? `--rail:${STREAMS[t.stream].color}` : ''}" ${show ? `data-cell="${key}"` : ''}>${show ? miniCard(m.id, t) : ''}${reqBadge}</div>`);
        });
        return out.join('');
      })()}
    </div>`;
  }).join('') : `<p class="px-6 py-12 text-center text-[14px] t-3">조건에 맞는 업무가 없습니다.</p>`);
  if (state.focusCell) requestAnimationFrame(() => drawHandoffLinks(state.focusCell));
  requestAnimationFrame(() => { placeTodayBand(ti); drawHandoffArrows(set); });

  // Mobile day view
  $('day-tabs').innerHTML = DAYS.map((d, i) => {
    const active = i === state.mobileDay;
    const any = !set || state.members.some((m) => set.has(`${m.id}-${i}`));
    return `<button type="button" aria-pressed="${active}" data-mobile-day="${i}" class="chip shrink-0 flex-col !h-auto py-2 !gap-0 min-w-[76px] ${any ? '' : 'opacity-40'}">
      <span class="num text-[13px] font-medium">${d.label.split(' ')[0]}</span>
      <span class="text-[12px] ${active ? 'opacity-70' : 't-3'}">${i === ti ? '오늘' : d.label.split(' ')[1]}</span></button>`;
  }).join('');
  const d = DAYS[state.mobileDay];
  $('day-gate').innerHTML = `<p class="flex items-center gap-2 text-[13px] t-2">${trackDot(d.stream)}${esc(d.gate)}</p>`;
  const list = state.members.map((m) => {
    const t = (MEMBER_TASKS[m.id] || []).find((x) => x.day === state.mobileDay);
    if (!t || !has(`${m.id}-${t.day}`)) return '';
    return `<div>
      <div class="flex items-center gap-1.5 mb-1.5"><span class="text-[13px] font-bold">${esc(memberName(m.id))}</span>${m.id === state.me ? '<span class="tag tag-me">나</span>' : ''}<span class="text-[12px] t-3 truncate">${esc(m.role)}</span></div>
      ${rowCard(m.id, t)}</div>`;
  }).join('');
  $('day-list').innerHTML = list || `<p class="py-8 text-center text-[14px] t-3">이 날짜에는 해당 업무가 없습니다.</p>`;
}

// ============================================================================
// Render: handoffs
// ============================================================================
function renderHandoffs() {
  const shown = HANDOFFS.filter((h) => (!state.filterMember || h.from.includes(state.filterMember) || h.to.includes(state.filterMember)) && (!state.filterTrack || state.filterTrack === h.stream));
  $('handoff-grid').innerHTML = (shown.length ? '' : '<p class="col-span-full py-8 text-center text-[14px] t-3">조건에 맞는 인계가 없습니다.</p>') + shown.map((h) => {
    const s = hoStatus(h.step);
    const rec = state.handoffs[h.step] || {};
    const items = state.items.filter((i) => i.step === h.step).length;
    const comments = state.comments.filter((c) => c.step === h.step).length;
    const isSender = state.me && h.from.includes(state.me);
    const isReceiver = state.me && h.to.includes(state.me);
    const memberMatch = !state.filterMember || h.from.includes(state.filterMember) || h.to.includes(state.filterMember);
    const trackMatch = !state.filterTrack || state.filterTrack === h.stream;
    const myTurn = (isSender && s === 'waiting') || (isReceiver && s === 'sent');
    const names = (ids) => ids.map((id) => `<span class="${id === state.me ? 'text-[var(--accent)] font-medium' : ''}">${esc(memberName(id))}</span>`).join(', ');

    const footRight = myTurn
      ? `<span class="inline-flex items-center gap-1 text-[var(--accent)] font-medium">${isSender && s === 'waiting' ? '내가 넘길 차례' : '수령 확인 필요'}${icon('arrow', 'w-3.5 h-3.5')}</span>`
      : s === 'received' ? `<span class="truncate">${esc(rec.received_by || '')} · ${relTime(rec.received_at)}</span>`
      : s === 'sent' ? `<span class="truncate">${esc(rec.sent_by || '')} · ${relTime(rec.sent_at)}</span>` : '';

    return `<button type="button" id="card-${h.step}" data-open-step="${h.step}" aria-label="STEP ${+h.step} ${esc(h.deliverable)}, ${HANDOFF_STATUS[s].label}. 상세 열기"
      class="task text-left !p-5 !gap-4 ${myTurn ? 'is-myturn' : ''}" style="border-radius:12px">
      <span class="flex items-center justify-between gap-2 w-full">
        <span class="flex items-center gap-2 text-[12px] t-3">${trackDot(h.stream)}<span class="mono">STEP ${+h.step}</span><span>${esc(h.time)}</span></span>
        ${statusTag(h.step)}
      </span>
      <span class="block">
        <span class="block text-[15px] font-bold leading-snug">${esc(h.deliverable)}</span>
        <span class="flex flex-wrap items-center gap-1 mt-2 text-[13px] t-2">${names(h.from)} ${icon('arrow', 'w-3.5 h-3.5 t-3')} ${h.toLabel ? esc(h.toLabel) : names(h.to)}</span>
      </span>
      <span class="mt-auto pt-3 border-t border-[var(--line)] flex items-center justify-between gap-2 w-full text-[12px] t-3">
        <span class="flex items-center gap-3">
          <span class="inline-flex items-center gap-1">${icon('file', 'w-3.5 h-3.5')}<span class="mono">${items}</span></span>
          <span class="inline-flex items-center gap-1">${icon('msg', 'w-3.5 h-3.5')}<span class="mono">${comments}</span></span>
        </span>
        ${footRight}
      </span>
    </button>`;
  }).join('');
}

// ============================================================================
// Render: drawer
// ============================================================================
function itemRow(i, { showStep = false, boxed = true } = {}) {
  const url = safeUrl(i.url);
  const sizeMb = i.size ? ` · <span class="mono">${(i.size / 1048576).toFixed(1)}MB</span>` : '';
  return `<li class="flex items-start gap-3 ${boxed ? 'p-3 rounded-[10px] border border-[var(--line)]' : 'px-6 py-3'}">
    <span class="w-9 h-9 rounded-[8px] grid place-items-center shrink-0 t-2" style="background:var(--raised)">${icon(i.kind === 'file' ? 'file' : 'link')}</span>
    <span class="min-w-0 flex-1">
      ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="block text-[14px] font-medium break-all hover:text-[var(--accent)] hover:underline underline-offset-2">${esc(i.title || url)}</a>` : `<span class="block text-[14px] font-medium break-all">${esc(i.title)}</span>`}
      <span class="block text-[12px] t-3 mt-0.5">${showStep ? (i.step ? `<span class="mono">STEP ${+i.step}</span> · ` : '일반 자료 · ') : ''}${esc(i.by || '')} · <time datetime="${esc(i.created_at)}" title="${esc(absTime(i.created_at))}">${relTime(i.created_at)}</time>${sizeMb}</span>
    </span>
    <button type="button" data-delete-item="${esc(i.id)}" class="btn btn-danger-ghost btn-icon shrink-0" aria-label="${esc(i.title)} 삭제">${icon('trash')}</button>
  </li>`;
}

function itemForm(prefix) {
  return `
    <div>
      <label for="${prefix}-url" class="field-label">링크 <span class="hint">Drive, Figma, Notion 등</span></label>
      <input id="${prefix}-url" name="url" type="url" inputmode="url" placeholder="https://" class="input" />
    </div>
    <div>
      <label for="${prefix}-title" class="field-label">제목 <span class="hint">선택</span></label>
      <input id="${prefix}-title" name="title" type="text" maxlength="120" placeholder="시나리오 v3 최종" class="input" />
    </div>
    <div>
      <label for="${prefix}-file" class="field-label">또는 파일 <span class="hint">${MAX_UPLOAD_MB}MB 이하</span></label>
      <input id="${prefix}-file" name="file" type="file" class="file" />
    </div>
    <div class="flex justify-end">
      <button type="submit" class="btn btn-secondary">${icon('upload')}공유</button>
    </div>`;
}

function renderLibForm() {
  $('lib-form').innerHTML = `
    <div>
      <label for="lib-url" class="field-label">링크</label>
      <input id="lib-url" name="url" type="url" inputmode="url" placeholder="https://" class="input" />
    </div>
    <div>
      <label for="lib-title" class="field-label">제목 <span class="hint">선택</span></label>
      <input id="lib-title" name="title" type="text" maxlength="120" placeholder="발표 슬라이드 v2" class="input" />
    </div>
    <div>
      <label for="lib-step" class="field-label">연결할 인계</label>
      <select id="lib-step" name="step" class="select">
        <option value="">일반 자료</option>
        ${HANDOFFS.map((h) => `<option value="${h.step}">STEP ${+h.step}</option>`).join('')}
      </select>
    </div>
    <div class="md:col-span-3 flex flex-col sm:flex-row sm:items-end gap-3">
      <div class="flex-1 min-w-0">
        <label for="lib-file" class="field-label">또는 파일 <span class="hint">${MAX_UPLOAD_MB}MB 이하</span></label>
        <input id="lib-file" name="file" type="file" class="file" />
      </div>
      <button type="submit" class="btn btn-primary shrink-0">${icon('upload')}공유</button>
    </div>`;
}

function renderDrawer() {
  const step = state.openStep;
  if (!step) return;
  const h = HANDOFFS.find((x) => x.step === step);
  const s = hoStatus(step);
  const rec = state.handoffs[step] || {};
  const isSender = state.me && h.from.includes(state.me);
  const isReceiver = state.me && h.to.includes(state.me);

  $('drawer-head').innerHTML = `
    <div class="min-w-0">
      <p class="flex items-center gap-2 text-[12px] t-3">${trackDot(h.stream)}<span class="mono">STEP ${+h.step}</span><span>${esc(h.time)}</span></p>
      <h2 id="drawer-title" class="mt-1 text-[18px] font-bold leading-snug">${esc(h.deliverable)}</h2>
    </div>
    <div class="flex items-center gap-1 shrink-0">
      <button type="button" data-copy-link="${h.step}" class="btn btn-ghost btn-icon" aria-label="이 인계 링크 복사" title="링크 복사">${icon('copy')}</button>
      <button type="button" id="drawer-close" class="btn btn-ghost btn-icon" aria-label="닫기">${icon('x', 'w-[18px] h-[18px]')}</button>
    </div>`;

  const order = ['waiting', 'sent', 'received'];
  const stepper = order.map((key, idx) => {
    const reached = order.indexOf(s) >= idx;
    const current = s === key;
    const fill = !reached ? 'var(--raised)' : s === 'received' ? 'var(--ok)' : 'var(--accent)';
    return `<li class="flex-1 flex flex-col gap-2" ${current ? 'aria-current="step"' : ''}>
      <span class="w-full h-1 rounded-full" style="background:${fill}"></span>
      <span class="text-[13px] ${current ? 'font-bold' : reached ? 't-2' : 't-3'}">${HANDOFF_STATUS[key].label}</span>
    </li>`;
  }).join('');

  let primary = '';
  const hasItems = state.items.some((i) => i.step === step);
  if (s === 'waiting' && !hasItems) {
    primary = `<p class="text-[14px] t-2 px-4 py-3 rounded-[10px] well">먼저 아래 작업물 영역에 링크나 파일을 올린 뒤 전달 완료로 표시하세요.</p>
      <button type="button" data-set-status="sent" class="btn btn-ghost btn-sm -ml-3">작업물 없이 전달 완료로 표시</button>`;
  } else if (s === 'waiting') {
    primary = `<button type="button" data-set-status="sent" class="btn btn-primary btn-lg w-full">${icon('send')}전달 완료로 표시</button>
      <p class="text-[13px] t-3">${isSender ? '올린 작업물을 한 번 더 확인한 뒤 눌러 주세요.' : `보내는 사람 · ${esc(h.from.map(memberName).join(', '))}`}</p>`;
  } else if (s === 'sent') {
    primary = `<button type="button" data-set-status="received" class="btn btn-primary btn-lg w-full">${icon('check')}수령 확인</button>
      <p class="text-[13px] t-3">${isReceiver ? '작업물을 확인한 뒤 눌러 주세요. 문제가 있으면 코멘트로 요청하세요.' : `받는 사람 · ${esc(h.toLabel || h.to.map(memberName).join(', '))}`}</p>`;
  } else {
    primary = `<p class="flex items-center gap-2 text-[14px] px-4 py-3 rounded-[10px]" style="background:var(--ok-soft);color:var(--ok)">${icon('check')}인계 완료 · ${esc(rec.received_by || '')} · ${relTime(rec.received_at)}</p>`;
  }
  if (s !== 'waiting') primary += `<button type="button" data-set-status="${s === 'received' ? 'sent' : 'waiting'}" class="btn btn-ghost btn-sm -ml-3">${s === 'received' ? '수령 취소' : '전달 취소'}</button>`;

  const roleTag = isSender ? '<span class="tag tag-me">내가 보냄</span>' : isReceiver ? '<span class="tag tag-me">내가 받음</span>' : '';
  $('drawer-summary').innerHTML = `
    <div class="flex flex-wrap items-center gap-2 text-[14px]">
      <span class="font-medium">${esc(h.from.map(memberName).join(', '))}</span>${icon('arrow', 'w-4 h-4 t-3')}<span class="font-medium">${esc(h.toLabel || h.to.map(memberName).join(', '))}</span>
      <span class="ml-auto">${roleTag}</span>
    </div>
    <ol aria-label="인계 진행 단계" class="flex gap-3">${stepper}</ol>
    <div class="space-y-2">${primary}</div>
    <dl class="text-[13px] grid grid-cols-[72px_1fr] gap-y-1.5">
      ${rec.sent_at ? `<dt class="t-3">전달</dt><dd>${esc(rec.sent_by)} · <span class="mono text-[12px] t-2">${esc(absTime(rec.sent_at))}</span></dd>` : ''}
      ${rec.received_at ? `<dt class="t-3">수령</dt><dd>${esc(rec.received_by)} · <span class="mono text-[12px] t-2">${esc(absTime(rec.received_at))}</span></dd>` : ''}
      <dt class="t-3">다음 작업</dt><dd class="t-2">${esc(h.next)}</dd>
    </dl>`;

  const items = state.items.filter((i) => i.step === step);
  $('drawer-items').innerHTML = items.length
    ? items.map((i) => itemRow(i)).join('')
    : `<li class="text-[13px] t-3">아직 올라온 작업물이 없습니다.</li>`;

  syncDrawerShareButton();
  const comments = state.comments.filter((c) => c.step === step);
  $('drawer-comments').innerHTML = comments.length
    ? comments.map((c) => `<li>
        <div class="flex items-baseline gap-2 text-[13px]"><span class="font-medium">${esc(c.author)}</span><time class="text-[12px] t-3" datetime="${esc(c.created_at)}" title="${esc(absTime(c.created_at))}">${relTime(c.created_at)}</time></div>
        <p class="mt-1 text-[14px] t-2 whitespace-pre-wrap">${esc(c.body)}</p></li>`).join('')
    : `<li class="text-[13px] t-3">코멘트가 없습니다.</li>`;
}

function syncDrawerShareButton() {
  const btn = $('drawer-item-form').querySelector('button[type="submit"]');
  if (!btn || !state.openStep) return;
  const promote = hoStatus(state.openStep) === 'waiting' && !state.items.some((i) => i.step === state.openStep);
  btn.classList.toggle('btn-primary', promote);
  btn.classList.toggle('btn-secondary', !promote);
}

function openDrawer(step, { pushHash = true } = {}) {
  if (!HANDOFFS.some((h) => h.step === step)) return;
  state.lastFocus = document.activeElement;
  state.openStep = step;
  $('drawer-item-form').innerHTML = itemForm('dr');
  syncDrawerShareButton();
  $('comment-input').value = '';
  renderDrawer();
  const d = $('drawer'), b = $('drawer-backdrop');
  d.classList.remove('hidden'); b.classList.remove('hidden');
  requestAnimationFrame(() => { d.classList.add('open'); b.classList.add('open'); });
  document.body.style.overflow = 'hidden';
  if (pushHash && location.hash !== `#step-${step}`) history.replaceState(null, '', `#step-${step}`);
  setTimeout(() => $('drawer-close')?.focus(), 50);
}

function closeDrawer() {
  if (!state.openStep) return;
  state.openStep = null;
  const d = $('drawer'), b = $('drawer-backdrop');
  d.classList.remove('open'); b.classList.remove('open');
  setTimeout(() => { d.classList.add('hidden'); b.classList.add('hidden'); }, 200);
  document.body.style.overflow = '';
  if (location.hash.startsWith('#step-')) history.replaceState(null, '', location.pathname + location.search);
  state.lastFocus?.focus?.();
}

// ============================================================================
// Render: library + activity
// ============================================================================
function renderLibrary() {
  const filters = [['all', '전체'], ['general', '일반'], ...HANDOFFS.map((h) => [h.step, `STEP ${+h.step}`])];
  $('lib-filter').innerHTML = filters.map(([k, label]) => {
    const n = k === 'all' ? state.items.length : k === 'general' ? state.items.filter((i) => !i.step).length : state.items.filter((i) => i.step === k).length;
    return chip({ active: state.libFilter === k, label: `${label}<span class="count">${n}</span>`, attrs: `data-lib-filter="${k}"` });
  }).join('');

  const list = state.items.filter((i) => state.libFilter === 'all' || (state.libFilter === 'general' ? !i.step : i.step === state.libFilter));
  $('lib-count').textContent = `${state.items.length}개`;
  if (!state.loaded) {
    $('lib-list').innerHTML = [1, 2, 3].map(() => '<li class="px-6 py-3"><div class="skeleton h-9"></div></li>').join('');
    return;
  }
  $('lib-list').innerHTML = list.length
    ? list.map((i) => itemRow(i, { showStep: true, boxed: false })).join('')
    : `<li class="col-span-full px-6 py-12 text-center text-[14px] t-3">아직 공유된 자료가 없습니다. 위에서 링크나 파일을 올리면 팀 전체가 볼 수 있습니다.</li>`;
}

function renderActivity() {
  const el = $('activity-list');
  if (!el) return; // 팀 활동 섹션은 화면에서 뺐다 (기록 자체는 계속 저장)
  if (!state.loaded) {
    el.innerHTML = [1, 2, 3, 4].map(() => '<li class="px-6 py-3"><div class="skeleton h-8"></div></li>').join('');
    return;
  }
  el.innerHTML = state.activity.length
    ? state.activity.map((a) => `<li class="px-6 py-3 border-b border-[var(--line)] last:border-0">
        <p class="text-[13px] leading-relaxed"><span class="font-medium">${esc(a.actor)}</span><span class="t-2"> · ${esc(a.text)}</span></p>
        <time class="text-[12px] t-3" datetime="${esc(a.created_at)}" title="${esc(absTime(a.created_at))}">${relTime(a.created_at)}</time></li>`).join('')
    : `<li class="px-6 py-12 text-center text-[14px] t-3">아직 활동이 없습니다. 체크, 업로드, 인계를 하면 여기에 기록됩니다.</li>`;
}

// ============================================================================
// Who-am-I modal
// ============================================================================
function renderMeOptions() {
  const last = localStorage.getItem(LAST_ME_KEY);
  const assigned = state.members.filter(isAssigned);
  const pending = state.members.filter((m) => !isAssigned(m));
  $('me-options').innerHTML = assigned.map((m) => {
    const cur = m.id === state.me;
    const highlighted = cur || (!state.me && m.id === last);
    const hint = cur ? '현재' : m.id === last ? '지난번' : '';
    return `<button type="button" data-set-me="${m.id}" class="task text-left !flex-row !items-center !p-4" style="${highlighted ? 'border-color:var(--accent);background:var(--accent-wash)' : ''}">
      <span class="min-w-0 flex-1">
        <span class="flex items-center gap-2"><span class="text-[16px] font-bold">${esc(m.name)}</span>${m.leader ? '<span class="tag">팀장</span>' : ''}</span>
        <span class="block text-[13px] t-3 mt-0.5">${esc(m.role)}</span>
      </span>
      <span class="flex items-center gap-2 shrink-0 text-[12px] ${highlighted ? 'text-[var(--accent)]' : 't-3'}">${hint}${icon('arrow')}</span>
    </button>`;
  }).join('') + (pending.length ? `
    <div class="mt-4 pt-4 border-t border-[var(--line)]">
      <p class="text-[13px] t-2 mb-2">배정 대기 <span class="mono t-3">${pending.length}</span></p>
      <ul class="text-[13px] t-3 space-y-1">${pending.map((m) => `<li class="flex items-center gap-2"><span class="dot" style="background:#c8c5bc"></span><span class="t-2">${esc(m.label)}</span> · ${esc(m.role)}</li>`).join('')}</ul>
      <p class="text-[13px] t-3 mt-3">목록에 내 이름이 없으면 팀장에게 배정을 요청하세요. 배정되면 이 창에 바로 나타납니다.</p>
    </div>` : '');
  $('me-modal-close').textContent = state.me ? '취소' : '둘러보기만 할게요';
  $('me-modal-close').dataset.action = state.me ? '' : 'guest';
}

function openMeModal() {
  state.lastFocus = document.activeElement;
  renderMeOptions();
  const modal = $('me-modal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  const last = state.me || localStorage.getItem(LAST_ME_KEY);
  setTimeout(() => (modal.querySelector(`[data-set-me="${last}"]`) || modal.querySelector('[data-set-me]'))?.focus(), 30);
}
function closeMeModal() {
  const modal = $('me-modal');
  modal.classList.add('hidden'); modal.classList.remove('flex');
  state.lastFocus?.focus?.();
}

// ----- Team setup (leader only) -----
function renderTeamForm() {
  $('team-rows').innerHTML = state.members.map((m) => `
    <fieldset class="grid grid-cols-1 sm:grid-cols-[96px_1fr_1fr] gap-3 sm:items-end py-4">
      <legend class="sr-only">${esc(m.label)}</legend>
      <div class="sm:pb-2.5 flex items-center gap-2"><span class="text-[14px] font-medium">${esc(m.label)}</span></div>
      <div>
        <label for="role-${m.id}" class="field-label">역할</label>
        <input id="role-${m.id}" name="role-${m.id}" type="text" maxlength="40" value="${esc(m.role)}" class="input" />
      </div>
      <div>
        <label for="name-${m.id}" class="field-label">팀원 이름 ${m.leader ? '<span class="hint">필수</span>' : ''}</label>
        <input id="name-${m.id}" name="name-${m.id}" type="text" maxlength="20" value="${esc(m.name)}" ${m.leader ? 'required' : ''} placeholder="비우면 미배정" autocomplete="off" class="input" />
      </div>
    </fieldset>`).join('');
}
function openTeamModal() {
  if (!isLeader()) { toast('팀 구성은 팀장만 변경할 수 있습니다.'); return; }
  state.lastFocus = document.activeElement;
  renderTeamForm();
  const modal = $('team-modal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  setTimeout(() => modal.querySelector('input[name^="name-m1"]')?.focus(), 30);
}
function closeTeamModal() {
  const modal = $('team-modal');
  modal.classList.add('hidden'); modal.classList.remove('flex');
  state.lastFocus?.focus?.();
}

// ============================================================================
// Render all
// ============================================================================
function renderAll() {
  renderHeader();
  renderMe();
  renderMentor();
  renderFilters();
  renderTimeline();
  renderHandoffs();
  renderLibrary();
  renderActivity();
  renderDrawer();
  renderTaskPanel();

  if (!$('me-modal').classList.contains('hidden')) renderMeOptions();
  if (!$('team-modal').classList.contains('hidden') && !$('team-modal').contains(document.activeElement)) renderTeamForm();
}

function setSyncStatus(status) {
  const el = $('sync-status');
  const map = {
    SUBSCRIBED: ['var(--ok)', '실시간 공유 중'],
    LOCAL: ['var(--warn)', '로컬 모드'],
    CHANNEL_ERROR: ['var(--danger)', '연결 오류'],
    TIMED_OUT: ['var(--danger)', '연결 지연'],
    CLOSED: ['var(--danger)', '연결 끊김'],
  };
  const [color, label] = map[status] || ['#a3a3a3', '연결 중'];
  el.innerHTML = `<span class="dot" style="background:${color}" aria-hidden="true"></span><span class="hidden sm:inline">${label}</span><span class="sr-only sm:hidden">${label}</span>`;
  el.title = label;
}

// ============================================================================
// Events (delegated)
// ============================================================================
function bindEvents() {
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('.req-checkbox')) { toggleRequest(t.dataset.req, t.checked); return; }
    if (t.matches('.task-checkbox') && t.dataset.taskMember) {
      const memberId = t.dataset.taskMember;
      const task = MEMBER_TASKS[memberId].find((x) => x.day === Number(t.dataset.taskDay));
      toggleCheck(memberId, task, t.checked);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('req-modal').classList.contains('hidden')) closeRequestModal();
      else if (!$('team-modal').classList.contains('hidden')) closeTeamModal();
      else if (!$('me-modal').classList.contains('hidden')) { if (state.me || state.guest) closeMeModal(); }
      else if (state.openStep) closeDrawer();
      else if (state.myPanel) { state.myPanel = false; renderAll(); }
      else if (state.focusCell) { state.focusCell = null; renderAll(); }
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-focus]')) {
      e.preventDefault();
      state.focusCell = state.focusCell === e.target.dataset.focus ? null : e.target.dataset.focus;
      renderAll();
      requestAnimationFrame(() => document.querySelector(`[data-focus="${state.focusCell}"]`)?.focus());
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.id === 'comment-input') {
      $('drawer-comment-form').requestSubmit();
    }
    // Focus trap inside the top-most open dialog
    const trap = ['req-modal', 'team-modal', 'me-modal'].map($).find((m) => !m.classList.contains('hidden')) || (state.openStep ? $('drawer') : null);
    if (e.key === 'Tab' && trap) {
      const f = [...trap.querySelectorAll('button, a[href], input, select, textarea')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  document.addEventListener('click', async (e) => {
    if (!e.target.closest('.check-hit, a, button, input')) {
      const card = e.target.closest('[data-focus]');
      if (card) {
        hideTip();
        state.myPanel = false;
        state.focusCell = state.focusCell === card.dataset.focus ? null : card.dataset.focus;
        renderAll();
        if (state.focusCell) $('task-panel').focus({ preventScroll: true });
        return;
      }
    }
    const el = e.target.closest('[data-filter-track],[data-filter-member],[data-mobile-day],[data-open-step],[data-set-status],[data-delete-item],[data-set-me],[data-lib-filter],[data-copy-link],[data-del-req],[data-mslot],[data-mmode],[data-mbrush],[data-mrow],[data-mfill],[data-action],#drawer-close,#drawer-backdrop,#me-btn,#me-modal-close,#reset-checks-btn,#team-btn,#team-modal-close,#team-cancel');
    if (!el) {
      if (e.target.id === 'me-modal' && (state.me || state.guest)) closeMeModal();
      if (e.target.id === 'team-modal') closeTeamModal();
      return;
    }
    const d = el.dataset;
    if ('filterTrack' in d) { state.focusCell = null; state.filterTrack = state.filterTrack === d.filterTrack ? null : (d.filterTrack || null); renderAll(); }
    else if ('filterMember' in d) { state.focusCell = null; state.filterMember = state.filterMember === d.filterMember ? null : (d.filterMember || null); renderAll(); }
    else if (d.action === 'clear-focus') { state.focusCell = null; state.editing = null; renderAll(); }
    else if (d.action === 'edit-task') { if (editsGuard()) { state.editing = state.focusCell; renderAll(); } }
    else if (d.action === 'cancel-edit') { state.editing = null; renderAll(); }
    else if (d.action === 'reset-task') { if (confirm('팀장 수정 내용을 지우고 원래 업무로 되돌릴까요?')) resetOverride(d.key); }
    else if (d.action === 'hide-task') {
      if (confirm('이 업무를 타임테이블에서 숨길까요? (팀 전체에 적용, [원래대로]로 되돌릴 수 있음)')) {
        const [hm, hd] = d.key.split('-');
        const bt = BASE_TASKS[hm]?.find((x) => x.day === Number(hd));
        saveOverride(d.key, { hidden: true, text: bt?.text || '' }).then((ok) => { if (ok) { state.editing = null; state.focusCell = null; renderAll(); } });
      }
    }
    else if ('mslot' in d) {
      if (e.detail === 0) { // 키보드(Enter/Space)로 누른 경우만. 마우스·터치는 pointerdown에서 처리
        const cur = myMentor()[d.mslot] || '';
        setMentorSlots({ [d.mslot]: cur === state.mentorBrush ? '' : state.mentorBrush });
        requestAnimationFrame(() => document.querySelector(`[data-mslot="${d.mslot}"]`)?.focus());
      }
    }
    else if ('mmode' in d) { state.mentorMode = d.mmode; renderMentor(); }
    else if ('mbrush' in d) { state.mentorBrush = d.mbrush; renderMentor(); }
    else if ('mrow' in d) {
      const [dayId, g] = d.mrow.split(':');
      const day = MENTOR_DAYS.find((x) => x.id === dayId);
      const ids = Object.entries(day.groups).filter(([k]) => !g || k === g).flatMap(([, sl]) => sl.map(([code]) => `${dayId}-${code}`));
      setMentorSlots(Object.fromEntries(ids.map((id) => [id, state.mentorBrush])));
    }
    else if ('mfill' in d) {
      const mine = myMentor();
      if (d.mfill === 'clear') { if (confirm('내 멘토링 선택을 모두 지울까요?')) setMentorSlots(Object.fromEntries(MENTOR_SLOT_IDS.map((id) => [id, '']))); }
      else setMentorSlots(Object.fromEntries(MENTOR_SLOT_IDS.filter((id) => !mine[id]).map((id) => [id, d.mfill])));
    }
    else if (d.action === 'open-req') openRequestModal({ member: d.member || null, day: d.day != null && d.day !== '' ? Number(d.day) : null });
    else if (d.action === 'close-req') closeRequestModal();
    else if ('delReq' in d) deleteRequest(d.delReq);
    else if (d.action === 'my-panel') { state.focusCell = null; state.myPanel = !state.myPanel; renderAll(); if (state.myPanel) $('task-panel').focus({ preventScroll: true }); }
    else if (d.action === 'close-panel') { state.myPanel = false; renderAll(); }
    else if ('mobileDay' in d) { state.mobileDay = Number(d.mobileDay); renderTimeline(); }
    else if ('openStep' in d) openDrawer(d.openStep);
    else if ('setStatus' in d) setHandoffStatus(state.openStep, d.setStatus);
    else if ('deleteItem' in d) deleteItem(d.deleteItem);
    else if ('libFilter' in d) { state.libFilter = d.libFilter; renderLibrary(); }
    else if ('copyLink' in d) {
      const url = `${location.origin}${location.pathname}#step-${d.copyLink}`;
      try { await navigator.clipboard.writeText(url); toast('링크를 복사했습니다. 팀 채팅에 붙여넣으세요.'); } catch { prompt('링크 복사', url); }
    }
    else if ('setMe' in d) {
      state.me = d.setMe;
      state.guest = false;
      localStorage.setItem(LAST_ME_KEY, state.me);
      closeMeModal();
      renderAll();
      toast(`${meName()} 님으로 시작합니다`);
    }
    else if (d.action === 'pick-me' || el.id === 'me-btn') openMeModal();
    else if (d.action === 'guest') { state.me = null; state.guest = true; closeMeModal(); renderAll(); }
    else if (el.id === 'me-modal-close') closeMeModal();
    else if (el.id === 'team-btn' || d.action === 'team') openTeamModal();
    else if (el.id === 'team-modal-close' || el.id === 'team-cancel') closeTeamModal();
    else if (el.id === 'drawer-close' || el.id === 'drawer-backdrop') closeDrawer();
    else if (el.id === 'reset-checks-btn') resetChecks();
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    if (form.id === 'edit-form') {
      const fd = new FormData(form);
      const text = String(fd.get('text') || '').trim();
      if (!text) { form.elements.text.focus(); toast('업무 내용을 입력해 주세요.'); return; }
      const ok = await saveOverride(form.dataset.key, {
        text, stream: fd.get('stream'), hard: form.elements.hard.disabled ? null : form.elements.hard.checked,
        due: String(fd.get('due') || '').trim() || null, steps: String(fd.get('steps') || '').trim() || null,
      });
      if (ok) { state.editing = null; renderAll(); }
      return;
    }
    if (form.id === 'req-form') {
      const fd = new FormData(form);
      const text = String(fd.get('text') || '').trim();
      if (!text) { $('req-text').focus(); toast('요청 내용을 입력해 주세요.'); return; }
      btn.disabled = true;
      const ok = await sendRequest({
        member: fd.get('member'), day: Number(fd.get('day')), text,
        steps: String(fd.get('steps') || '').trim() || null, hard: !!fd.get('hard'), due: String(fd.get('due') || '').trim() || null,
      });
      btn.disabled = false;
      if (ok) closeRequestModal();
      return;
    }
    if (form.id === 'team-form') {
      const rows = state.members.map((m) => ({
        id: m.id,
        name: (form.elements[`name-${m.id}`]?.value || '').trim(),
        role: (form.elements[`role-${m.id}`]?.value || '').trim() || m.role,
      }));
      if (!rows.find((r) => getMember(r.id).leader).name) { toast('팀장 이름은 비워둘 수 없습니다.'); return; }
      btn.disabled = true;
      const ok = await saveTeam(rows);
      btn.disabled = false;
      if (ok) closeTeamModal();
      return;
    }
    if (form.id === 'drawer-item-form' || form.id === 'lib-form') {
      const fd = new FormData(form);
      const file = fd.get('file');
      const ok = await addItem({
        step: form.id === 'drawer-item-form' ? state.openStep : fd.get('step'),
        title: fd.get('title'),
        url: fd.get('url'),
        file: file && file.size ? file : null,
      }, btn);
      if (ok) form.reset();
    } else if (form.id === 'drawer-comment-form') {
      const input = $('comment-input');
      const body = input.value.trim();
      if (!body) { input.focus(); return; }
      btn.disabled = true;
      if (await addComment(state.openStep, body)) input.value = '';
      btn.disabled = false;
    }
  });

  window.addEventListener('hashchange', () => {
    const m = location.hash.match(/^#step-(\d{2})$/);
    if (m) openDrawer(m[1], { pushHash: false }); else closeDrawer();
  });

  // Keep relative times & countdown fresh
  setInterval(() => { renderHeader(); renderActivity(); }, 60000);
}

// ============================================================================
// Boot
// ============================================================================
async function boot() {
  bindEvents();
  bindMentorDrag();
  renderLibForm();
  renderAll(); // skeleton / defaults immediately

  state.store = await createStore(window.DP6_CONFIG);
  $('local-banner').classList.toggle('hidden', state.store.mode !== 'local');
  state.store.onStatus(setSyncStatus);
  state.store.subscribe(scheduleReload);

  try {
    await Promise.all(Object.keys(TABLES).map((t) => loadTable(t).catch((e) => {
      if (t === 'task_edits') state.editsReady = false; // 테이블이 아직 없으면 수정·요청 기능만 잠시 막는다
      else if (t === 'mentoring') state.mentorReady = false;
      else throw e;
      console.warn(`${t} 테이블 없음: supabase/task_edits.sql 실행 필요`, e);
    })));
  } catch (e) {
    console.error(e);
    toast(`데이터를 불러오지 못했습니다: ${e.message}`, 5000);
  }
  state.loaded = true;
  renderAll();

  openMeModal(); // 접속할 때마다 이름부터 선택
  const m = location.hash.match(/^#step-(\d{2})$/);
  if (m) openDrawer(m[1], { pushHash: false });
}

boot();
