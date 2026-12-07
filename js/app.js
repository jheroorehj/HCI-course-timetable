import { PROJECT, TRACKS, DAYS, DEFAULT_MEMBERS, MEMBER_TASKS, HANDOFFS, HANDOFF_STATUS } from './data.js';
import { createStore, TABLES } from './store.js';

// ============================================================================
// Utilities
// ============================================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : null);
const MAX_UPLOAD_MB = 50;
const TOTAL_TASKS = Object.values(MEMBER_TASKS).reduce((n, t) => n + t.length, 0);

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
};
const icon = (name, cls = 'w-4 h-4') =>
  `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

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
  toast(state.guest ? '둘러보기 모드에서는 수정할 수 없어요. 이름을 선택해 주세요.' : '먼저 본인 이름을 선택해 주세요.');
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
  if (!isLeader()) { toast('팀 구성은 팀장만 변경할 수 있어요.'); return false; }
  const names = rows.map((r) => r.name).filter(Boolean);
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) { toast(`'${dup}' 이름이 중복됐어요. 구분되게 입력해 주세요.`); return false; }
  const changed = rows.filter((r) => {
    const m = getMember(r.id);
    return m.name !== r.name || m.role !== r.role;
  });
  if (!changed.length) { toast('변경된 내용이 없어요.'); return true; }
  try {
    await Promise.all(changed.map((r) => state.store.upsert('members', { id: r.id, name: r.name, role: r.role, updated_at: new Date().toISOString() })));
    const summary = changed.map((r) => `${getMember(r.id).label} → ${r.name || '미배정'}`).join(', ');
    changed.forEach((r) => Object.assign(getMember(r.id), { name: r.name, role: r.role }));
    renderAll();
    log(`팀 구성 변경 · ${summary}`);
    toast('팀 구성을 저장했어요. 팀원 화면에도 바로 반영됩니다.');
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
    log(`STEP ${step} 인계 상태 → ${HANDOFF_STATUS[status].label}`);
    toast(`STEP ${step}: ${HANDOFF_STATUS[status].label}`);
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
    log(`작업물 공유 · ${step ? `STEP ${step} · ` : ''}${row.title}`);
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
    log(`STEP ${step} 코멘트 · "${body.slice(0, 40)}${body.length > 40 ? '…' : ''}"`);
    return true;
  } catch (e) {
    toast(`등록 실패: ${e.message}`);
    return false;
  }
}

async function resetChecks() {
  const done = Object.values(state.checks).filter((c) => c.done).length;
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
    $('countdown').textContent = `제출까지 ${d}일 ${h}시간 ${m}분`;
    $('dday-badge').textContent = d === 0 ? 'D-DAY' : `D-${d}`;
  } else {
    $('countdown').textContent = '제출 마감 지남';
    $('dday-badge').textContent = '마감';
  }

  const done = Object.values(state.checks).filter((c) => c.done).length;
  const pct = Math.round((done / TOTAL_TASKS) * 100);
  $('progress-count').textContent = `${done} / ${TOTAL_TASKS} 완료`;
  $('progress-percent').textContent = `${pct}%`;
  $('progress-bar').style.width = `${pct}%`;
  $('progress-track').setAttribute('aria-valuenow', pct);

  $('handoff-progress').innerHTML =
    `<span class="text-[12px] font-bold text-gray-700 mr-1.5 shrink-0">인계</span>` +
    HANDOFFS.map((h) => {
      const s = hoStatus(h.step);
      const bg = s === 'received' ? 'bg-[#198038] text-white border-[#198038]' : s === 'sent' ? 'bg-[#0043CE] text-white border-[#0043CE]' : 'bg-white text-gray-700 border-[#9CA3AF]';
      return `<a href="#step-${h.step}" class="flex-1 h-7 grid place-items-center text-[11px] font-extrabold border rounded-sm ${bg}" title="STEP ${h.step} · ${HANDOFF_STATUS[s].label}" aria-label="STEP ${h.step} ${HANDOFF_STATUS[s].label}">${s === 'received' ? icon('check', 'w-3.5 h-3.5') : h.step}</a>`;
    }).join('');

  $('me-label').textContent = state.me ? `${meName()} 님` : state.guest ? '둘러보기 · 이름 선택' : '이름 선택';
  $('team-btn').classList.toggle('hidden', !isLeader());
  $('me-btn').setAttribute('aria-label', state.me ? `현재 사용자 ${meName()}, 변경하기` : '사용자 선택');
}

// ============================================================================
// Render: my dashboard
// ============================================================================
function statusChip(step, size = 'sm') {
  const s = hoStatus(step);
  const meta = HANDOFF_STATUS[s];
  const ic = s === 'received' ? 'check' : s === 'sent' ? 'send' : 'clock';
  const pad = size === 'sm' ? 'px-2 py-0.5 text-[12px]' : 'px-2.5 py-1 text-[13px]';
  return `<span class="inline-flex items-center gap-1 ${pad} font-extrabold rounded-sm text-white" style="background:${meta.color}">${icon(ic, 'w-3.5 h-3.5')}${meta.label}</span>`;
}

function renderMe() {
  const body = $('me-body');
  const ti = todayIndex();
  const dayInRange = ti >= 0 && ti < DAYS.length;
  $('me-today-label').textContent = dayInRange ? `오늘 · ${DAYS[ti].label} ${DAYS[ti].sub}` : ti < 0 ? '프로젝트 시작 전' : '프로젝트 종료';

  if (!state.me) {
    body.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p class="text-[14px] text-gray-700">지금은 둘러보기 모드예요. 이름을 선택하면 <strong class="text-[#111111]">오늘 내 작업</strong>, <strong class="text-[#111111]">받아야 할 인계</strong>, <strong class="text-[#111111]">넘겨야 할 인계</strong>를 한눈에 볼 수 있어요.</p>
        <button type="button" data-action="pick-me" class="h-11 px-5 text-[14px] font-extrabold bg-[#111111] text-white rounded-sm hover:bg-black cursor-pointer shrink-0">이름 선택하고 시작하기</button>
      </div>`;
    return;
  }

  const tasks = MEMBER_TASKS[state.me] || [];
  const focusDay = dayInRange ? ti : ti < 0 ? 0 : DAYS.length - 1;
  const today = tasks.find((t) => t.day === focusDay);
  const next = tasks.find((t) => t.day === focusDay + 1);
  const overdue = tasks.filter((t) => t.day < focusDay && !isDone(`${state.me}_d${t.day}`));

  const incoming = HANDOFFS.filter((h) => h.to.includes(state.me) && hoStatus(h.step) !== 'received');
  const outgoing = HANDOFFS.filter((h) => h.from.includes(state.me) && hoStatus(h.step) === 'waiting');

  const taskRow = (t, tag) => {
    const id = `${state.me}_d${t.day}`;
    const done = isDone(id);
    const tr = TRACKS[t.track];
    return `
      <label class="flex items-start gap-3 p-3 border border-[#D1D5DB] rounded-sm cursor-pointer hover:border-[#111111] ${done ? 'bg-[#F4F4F4]' : 'bg-white'}" style="border-left:4px solid ${done ? '#9CA3AF' : tr.color}">
        <input type="checkbox" class="task-checkbox mt-0.5" data-task-member="${state.me}" data-task-day="${t.day}" ${done ? 'checked' : ''} />
        <span class="min-w-0">
          <span class="block text-[12px] font-bold text-gray-600">${esc(tag)} · ${DAYS[t.day].label}</span>
          <span class="block text-[14px] font-semibold leading-snug ${done ? 'line-through text-gray-500' : ''}">${esc(t.text)}</span>
        </span>
      </label>`;
  };

  const hoRow = (h, kind) => `
    <button type="button" data-open-step="${h.step}" class="w-full text-left flex items-center justify-between gap-2 p-3 bg-white border border-[#D1D5DB] rounded-sm hover:border-[#111111] cursor-pointer" style="border-left:4px solid ${kind === 'in' ? '#198038' : '#0043CE'}">
      <span class="min-w-0">
        <span class="block text-[12px] font-bold text-gray-600">STEP ${h.step} · ${esc(h.time)} · ${kind === 'in' ? `${esc(h.from.map(memberName).join(', '))}에게서` : `${esc(h.toLabel || h.to.map(memberName).join(', '))}에게`}</span>
        <span class="block text-[14px] font-semibold leading-snug">${esc(h.deliverable)}</span>
      </span>
      ${statusChip(h.step)}
    </button>`;

  const col = (title, iconName, content, empty) => `
    <div class="space-y-2">
      <h3 class="flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wider text-gray-700">${icon(iconName)}${title}</h3>
      ${content || `<p class="text-[13px] text-gray-600 p-3 border border-dashed border-[#D1D5DB] rounded-sm">${empty}</p>`}
    </div>`;

  const unassigned = state.members.filter((m) => !isAssigned(m));
  const leaderNudge = isLeader() && unassigned.length ? `
    <div class="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-[#EDF5FF] border-2 border-[#0043CE] rounded-sm">
      <p class="text-[14px]"><strong class="font-extrabold">역할 ${unassigned.length}개가 아직 미배정이에요</strong> · ${esc(unassigned.map((m) => m.label).join(', '))}. 배정해야 팀원이 자기 이름으로 들어올 수 있어요.</p>
      <button type="button" id="team-btn-inline" data-action="team" class="h-10 px-4 text-[13px] font-extrabold bg-[#0043CE] text-white rounded-sm hover:bg-[#002D9C] cursor-pointer shrink-0">팀 구성 열기</button>
    </div>` : '';

  body.innerHTML = leaderNudge + `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      ${col('내 작업', 'check',
        [today && taskRow(today, dayInRange ? '오늘' : '해당일'), ...overdue.map((t) => taskRow(t, '밀린 작업')), next && taskRow(next, '내일')].filter(Boolean).join(''),
        '예정된 작업이 없습니다.')}
      ${col(`받을 인계 (${incoming.length})`, 'inbox', incoming.map((h) => hoRow(h, 'in')).join(''), '받을 인계가 모두 완료됐어요.')}
      ${col(`넘길 인계 (${outgoing.length})`, 'send', outgoing.map((h) => hoRow(h, 'out')).join(''), '넘길 인계가 모두 전달됐어요.')}
    </div>`;
}

// ============================================================================
// Render: filters + timeline
// ============================================================================
function pill({ active, label, color, attrs }) {
  const style = active
    ? `background:${color || '#111'};border-color:${color || '#111'};color:#fff`
    : 'background:#fff;border-color:#D1D5DB;color:#111';
  return `<button type="button" ${attrs} aria-pressed="${active}" class="inline-flex items-center gap-1.5 h-8 px-3 text-[13px] font-bold rounded-sm border hover:border-[#111111] cursor-pointer" style="${style}">${label}</button>`;
}

function renderFilters() {
  $('track-filter-bar').innerHTML =
    pill({ active: !state.filterTrack, label: '전체', attrs: 'data-filter-track=""' }) +
    Object.values(TRACKS).map((t) => pill({
      active: state.filterTrack === t.id, color: t.color, attrs: `data-filter-track="${t.id}"`,
      label: `<span class="w-2.5 h-2.5 rounded-[2px] inline-block" style="background:${state.filterTrack === t.id ? '#fff' : t.color}"></span>${t.name}`,
    })).join('');

  $('member-filter-bar').innerHTML =
    pill({ active: !state.filterMember, label: '전체', attrs: 'data-filter-member=""' }) +
    state.members.map((m) => pill({ active: state.filterMember === m.id, label: esc(memberName(m.id)) + (m.id === state.me ? ' (나)' : ''), attrs: `data-filter-member="${m.id}"` })).join('');

  const parts = [];
  if (state.filterTrack) parts.push(`트랙: ${TRACKS[state.filterTrack].name}`);
  if (state.filterMember) parts.push(`담당: ${memberName(state.filterMember)}`);
  const sum = $('active-filter-summary');
  sum.textContent = parts.join(' · ');
  sum.classList.toggle('hidden', !parts.length);
}

function taskCard(memberId, t, { compact = false } = {}) {
  const id = `${memberId}_d${t.day}`;
  const c = state.checks[id];
  const done = !!c?.done;
  const tr = TRACKS[t.track];
  const dim = (state.filterTrack && state.filterTrack !== t.track) ? 'opacity-25' : '';
  let handoff = '';
  if (t.handoffTo || t.handoffLabel) {
    const target = t.handoffLabel || t.handoffTo.map(memberName).join('·');
    handoff = `<span class="inline-flex items-center gap-0.5 px-1.5 py-[1px] text-[11px] font-extrabold rounded-[2px] ${done ? 'bg-gray-200 text-gray-600' : 'bg-[#111111] text-white'}">${icon('arrow', 'w-3 h-3')}${esc(target)} 인계</span>`;
  }
  const doneBy = done && c.by ? `<span class="text-[11px] font-semibold text-gray-600" title="${esc(absTime(c.at))}">${icon('check', 'w-3 h-3 inline')} ${esc(c.by)}</span>` : '';
  return `
    <label class="w-full h-full rounded-sm p-2 flex flex-col justify-between gap-2 cursor-pointer select-none border border-[#D1D5DB] hover:border-[#111111] transition-colors ${done ? 'bg-[#F4F4F4]' : 'bg-white'} ${dim}" style="border-left:4px solid ${done ? '#9CA3AF' : tr.color}">
      <span class="flex items-start gap-2">
        <input type="checkbox" class="task-checkbox" data-task-member="${memberId}" data-task-day="${t.day}" ${done ? 'checked' : ''} aria-label="${esc(memberName(memberId))} ${DAYS[t.day].label} ${esc(t.text)}" />
        <span class="${compact ? 'text-[14px]' : 'text-[12.5px]'} font-semibold leading-snug ${done ? 'line-through text-gray-500' : 'text-[#111111]'}">${esc(t.text)}</span>
      </span>
      <span class="pl-[26px] flex flex-wrap items-center gap-1">
        <span class="px-1.5 py-[1px] text-[11px] font-extrabold text-white rounded-[2px]" style="background:${done ? '#6B7280' : tr.color}">${tr.short}</span>
        ${handoff}${doneBy}
      </span>
    </label>`;
}

function memberInfo(m, done, total) {
  const nameEl = isAssigned(m)
    ? `<span class="text-[14px] font-extrabold truncate">${esc(m.name)}</span>`
    : `<span class="text-[14px] font-extrabold text-gray-600 truncate">${esc(m.label)}</span><span class="px-1.5 py-0.5 text-[11px] font-bold border border-dashed border-gray-500 text-gray-600 rounded-sm">미배정</span>`;
  return `
    <div class="flex items-center justify-between gap-1">
      <div class="flex items-center gap-1.5 min-w-0">
        ${nameEl}
        ${m.leader ? '<span class="px-1.5 py-0.5 text-[11px] font-extrabold bg-[#111111] text-white rounded-sm">팀장</span>' : ''}
        ${m.id === state.me ? '<span class="px-1.5 py-0.5 text-[11px] font-extrabold bg-[#0043CE] text-white rounded-sm">나</span>' : ''}
      </div>
      <span class="px-1.5 py-0.5 text-[11px] font-mono font-extrabold rounded-sm border ${done === total ? 'bg-[#198038] text-white border-[#198038]' : 'bg-[#F4F4F4] border-[#D1D5DB]'}">${done}/${total}</span>
    </div>
    <div class="text-[12px] font-medium text-gray-600 mt-1 leading-tight">${esc(m.role)}</div>`;
}

function renderTimeline() {
  const ti = todayIndex();
  // Day header
  $('day-header').innerHTML =
    `<div class="sticky left-0 z-20 bg-[#F4F4F4] p-3 border-r border-[#111111] sticky-col flex items-center justify-between">
       <span class="text-[12px] font-extrabold uppercase tracking-wider">담당자 / 역할</span><span class="text-[11px] font-bold text-gray-600">완료</span>
     </div>` +
    DAYS.map((d, i) => {
      const today = i === ti;
      const dark = d.emphasis === 'dark' ? 'bg-[#111111] text-white' : d.emphasis === 'red' ? 'bg-[#DA1E28] text-white' : '';
      return `<div class="p-2.5 text-center border-r border-[#D1D5DB] last:border-r-0 ${dark} ${today && !dark ? 'today-col' : ''}" ${today ? 'aria-current="date"' : ''}>
        <div class="text-[13px] font-extrabold">${d.label}${today ? ' <span class="ml-1 px-1 py-[1px] text-[10px] bg-[#0043CE] text-white rounded-sm align-middle">오늘</span>' : ''}</div>
        <div class="text-[11px] font-bold mt-0.5 ${dark ? '' : 'text-gray-600'}">${d.sub}</div></div>`;
    }).join('');

  $('gate-strip').innerHTML =
    `<div class="sticky left-0 z-20 bg-white px-3 py-2 border-r border-[#111111] sticky-col flex items-center"><span class="font-extrabold uppercase tracking-wider">일별 핵심 게이트</span></div>` +
    DAYS.map((d, i) => `<div class="px-2 py-2 border-r border-[#D1D5DB] last:border-r-0 font-extrabold text-center flex items-center justify-center ${i === ti ? 'today-col' : ''}" style="border-top:4px solid ${TRACKS[d.track].color};color:${d.track === 'qa' ? '#111' : TRACKS[d.track].color}">${esc(d.gate)}</div>`).join('');

  $('swimlane-body').innerHTML = state.members.map((m) => {
    const tasks = MEMBER_TASKS[m.id] || [];
    const done = tasks.filter((t) => isDone(`${m.id}_d${t.day}`)).length;
    const sel = state.filterMember === m.id;
    const dim = state.filterMember && !sel ? 'opacity-25' : '';
    return `<div class="grid grid-cols-[210px_repeat(8,1fr)] ${dim} ${sel ? 'bg-[#F4F4F4]' : 'bg-white'}">
      <div class="sticky left-0 z-10 p-3 border-r border-[#111111] sticky-col flex flex-col justify-center ${sel ? 'bg-[#F4F4F4] border-l-4 border-l-[#111111]' : 'bg-white'}">${memberInfo(m, done, tasks.length)}</div>
      ${tasks.map((t) => `<div class="p-1.5 border-r border-[#D1D5DB] last:border-r-0 flex ${t.day === ti ? 'today-col' : ''}">${taskCard(m.id, t)}</div>`).join('')}
    </div>`;
  }).join('');

  // Mobile day view
  $('day-tabs').innerHTML = DAYS.map((d, i) => {
    const active = i === state.mobileDay;
    return `<button type="button" role="tab" aria-selected="${active}" data-mobile-day="${i}" class="shrink-0 min-w-[84px] h-14 px-2 rounded-sm border text-center cursor-pointer ${active ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white border-[#D1D5DB] hover:border-[#111111]'}">
      <span class="block text-[13px] font-extrabold">${d.label}</span>
      <span class="block text-[11px] font-bold ${active ? 'text-gray-300' : 'text-gray-600'}">${i === ti ? '오늘' : `DAY ${i + 1}`}</span></button>`;
  }).join('');
  const d = DAYS[state.mobileDay];
  $('day-gate').innerHTML = `<div class="px-3 py-2 text-[13px] font-extrabold rounded-sm border border-[#D1D5DB]" style="border-left:4px solid ${TRACKS[d.track].color}">핵심 게이트 · ${esc(d.gate)}</div>`;
  $('day-list').innerHTML = state.members
    .filter((m) => !state.filterMember || state.filterMember === m.id)
    .map((m) => {
      const t = (MEMBER_TASKS[m.id] || []).find((x) => x.day === state.mobileDay);
      if (!t) return '';
      return `<div class="grid grid-cols-[96px_1fr] gap-2 items-stretch">
        <div class="pt-2"><div class="text-[14px] font-extrabold leading-tight">${esc(memberName(m.id))}${m.id === state.me ? ' <span class="text-[11px] text-[#0043CE]">(나)</span>' : ''}</div><div class="text-[11px] text-gray-600 leading-tight mt-0.5">${esc(m.role)}</div></div>
        ${taskCard(m.id, t, { compact: true })}</div>`;
    }).join('');
}

// ============================================================================
// Render: handoffs
// ============================================================================
function renderHandoffs() {
  $('handoff-grid').innerHTML = HANDOFFS.map((h) => {
    const tr = TRACKS[h.track];
    const s = hoStatus(h.step);
    const rec = state.handoffs[h.step] || {};
    const items = state.items.filter((i) => i.step === h.step).length;
    const comments = state.comments.filter((c) => c.step === h.step).length;
    const isSender = state.me && h.from.includes(state.me);
    const isReceiver = state.me && h.to.includes(state.me);
    const focusMember = state.filterMember;
    const memberMatch = !focusMember || h.from.includes(focusMember) || h.to.includes(focusMember);
    const trackMatch = !state.filterTrack || state.filterTrack === h.track;
    const names = (ids) => ids.map((id) => `<span class="font-extrabold ${id === state.me ? 'underline decoration-2' : ''}">${esc(memberName(id))}</span>`).join(', ');

    let cta = '';
    if (isSender && s === 'waiting') cta = `<span class="inline-flex items-center gap-1 text-[12px] font-extrabold text-[#0043CE]">${icon('upload', 'w-3.5 h-3.5')}내가 넘길 차례</span>`;
    else if (isReceiver && s === 'sent') cta = `<span class="inline-flex items-center gap-1 text-[12px] font-extrabold text-[#198038]">${icon('inbox', 'w-3.5 h-3.5')}수령 확인 필요</span>`;

    const statusLine = s === 'received'
      ? `${esc(rec.received_by || '')} 수령 · ${relTime(rec.received_at)}`
      : s === 'sent' ? `${esc(rec.sent_by || '')} 전달 · ${relTime(rec.sent_at)}` : '';

    return `<button type="button" id="card-${h.step}" data-open-step="${h.step}" aria-label="STEP ${h.step} ${esc(h.deliverable)}, ${HANDOFF_STATUS[s].label}. 상세 열기"
      class="text-left bg-white border border-[#D1D5DB] rounded-sm p-4 flex flex-col gap-3 hover:border-[#111111] hover:shadow-[0_2px_0_0_#111] transition cursor-pointer ${memberMatch && trackMatch ? '' : 'opacity-25'} ${(isSender && s === 'waiting') || (isReceiver && s === 'sent') ? 'ring-2 ring-offset-1 ' + (s === 'waiting' ? 'ring-[#0043CE]' : 'ring-[#198038]') : ''}"
      style="border-left:4px solid ${tr.color}">
      <span class="flex items-center justify-between gap-2 w-full">
        <span class="flex items-center gap-1.5">
          <span class="px-1.5 py-0.5 text-[11px] font-mono font-extrabold text-white rounded-[2px]" style="background:${tr.color}">STEP ${h.step}</span>
          <span class="text-[13px] font-extrabold">${esc(h.time)}</span>
        </span>
        ${statusChip(h.step)}
      </span>
      <span class="px-2.5 py-1.5 bg-[#F4F4F4] border border-[#D1D5DB] rounded-sm text-[13px] flex flex-wrap items-center gap-1 w-full">
        ${names(h.from)} ${icon('arrow', 'w-3.5 h-3.5')} ${h.toLabel ? `<span class="font-extrabold">${esc(h.toLabel)}</span>` : names(h.to)}
      </span>
      <span class="text-[15px] font-extrabold leading-snug">${esc(h.deliverable)}</span>
      <span class="mt-auto pt-2.5 border-t border-[#D1D5DB] flex items-center justify-between gap-2 w-full text-[12px] font-bold text-gray-700">
        <span class="flex items-center gap-3">
          <span class="inline-flex items-center gap-1">${icon('file', 'w-3.5 h-3.5')}작업물 ${items}</span>
          <span class="inline-flex items-center gap-1">${icon('msg', 'w-3.5 h-3.5')}코멘트 ${comments}</span>
        </span>
        ${cta || `<span class="text-gray-600 font-semibold truncate">${statusLine}</span>`}
      </span>
    </button>`;
  }).join('');
}

// ============================================================================
// Render: drawer
// ============================================================================
function itemRow(i, { showStep = false, boxed = true } = {}) {
  const url = safeUrl(i.url);
  const sizeMb = i.size ? ` · ${(i.size / 1048576).toFixed(1)}MB` : '';
  return `<li class="flex items-start gap-3 ${boxed ? 'p-3 bg-white border border-[#D1D5DB] rounded-sm' : 'px-4 sm:px-5 py-3'}">
    <span class="mt-0.5 text-gray-700">${icon(i.kind === 'file' ? 'file' : 'link', 'w-5 h-5')}</span>
    <span class="min-w-0 flex-1">
      ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="block text-[14px] font-extrabold text-[#0043CE] underline underline-offset-2 break-all hover:text-[#111111]">${esc(i.title || url)}</a>` : `<span class="block text-[14px] font-extrabold break-all">${esc(i.title)}</span>`}
      <span class="block text-[12px] text-gray-600 mt-0.5">${showStep ? (i.step ? `STEP ${esc(i.step)} · ` : '일반 자료 · ') : ''}${esc(i.by || '')} · <time datetime="${esc(i.created_at)}" title="${esc(absTime(i.created_at))}">${relTime(i.created_at)}</time>${sizeMb}</span>
    </span>
    <button type="button" data-delete-item="${esc(i.id)}" class="w-9 h-9 grid place-items-center rounded-sm text-gray-600 hover:bg-[#FDECEC] hover:text-[#DA1E28] cursor-pointer" aria-label="${esc(i.title)} 삭제">${icon('trash')}</button>
  </li>`;
}

function itemForm(prefix) {
  return `
    <div>
      <label for="${prefix}-title" class="block text-[13px] font-bold mb-1">제목 <span class="font-medium text-gray-600">(선택)</span></label>
      <input id="${prefix}-title" name="title" type="text" maxlength="120" placeholder="예) 시나리오 v3 최종" class="w-full h-11 px-3 text-[14px] border border-[#111111] rounded-sm bg-white" />
    </div>
    <div>
      <label for="${prefix}-url" class="block text-[13px] font-bold mb-1">링크 <span class="font-medium text-gray-600">(Drive·Figma·Notion 등)</span></label>
      <input id="${prefix}-url" name="url" type="url" inputmode="url" placeholder="https://" class="w-full h-11 px-3 text-[14px] border border-[#111111] rounded-sm bg-white" />
    </div>
    <div class="flex items-end gap-2">
      <div class="flex-1 min-w-0">
        <label for="${prefix}-file" class="block text-[13px] font-bold mb-1">또는 파일 <span class="font-medium text-gray-600">(${MAX_UPLOAD_MB}MB 이하)</span></label>
        <input id="${prefix}-file" name="file" type="file" class="w-full text-[13px] file:mr-2 file:h-10 file:px-3 file:border file:border-[#111111] file:rounded-sm file:bg-white file:font-bold file:cursor-pointer" />
      </div>
      <button type="submit" class="h-11 px-4 inline-flex items-center justify-center gap-1.5 text-[14px] font-extrabold bg-[#111111] text-white rounded-sm hover:bg-black cursor-pointer disabled:opacity-50 shrink-0">${icon('upload')}공유</button>
    </div>`;
}

function renderLibForm() {
  // Library form: title | url | step | (file + submit) laid out in grid
  $('lib-form').innerHTML = `
    <div>
      <label for="lib-title" class="block text-[13px] font-bold mb-1">제목 <span class="font-medium text-gray-600">(선택)</span></label>
      <input id="lib-title" name="title" type="text" maxlength="120" placeholder="예) 발표 슬라이드 v2" class="w-full h-11 px-3 text-[14px] border border-[#111111] rounded-sm bg-white" />
    </div>
    <div>
      <label for="lib-url" class="block text-[13px] font-bold mb-1">링크 또는 아래 파일</label>
      <input id="lib-url" name="url" type="url" inputmode="url" placeholder="https://" class="w-full h-11 px-3 text-[14px] border border-[#111111] rounded-sm bg-white" />
    </div>
    <div>
      <label for="lib-step" class="block text-[13px] font-bold mb-1">연결할 인계</label>
      <select id="lib-step" name="step" class="w-full h-11 px-2 text-[14px] border border-[#111111] rounded-sm bg-white">
        <option value="">일반 자료</option>
        ${HANDOFFS.map((h) => `<option value="${h.step}">STEP ${h.step}</option>`).join('')}
      </select>
    </div>
    <button type="submit" class="h-11 px-5 inline-flex items-center justify-center gap-1.5 text-[14px] font-extrabold bg-[#111111] text-white rounded-sm hover:bg-black cursor-pointer disabled:opacity-50">${icon('upload')}공유</button>
    <div class="md:col-span-4">
      <label for="lib-file" class="block text-[13px] font-bold mb-1">파일 업로드 <span class="font-medium text-gray-600">(${MAX_UPLOAD_MB}MB 이하 · 영상 원본처럼 큰 파일은 Drive 링크 권장)</span></label>
      <input id="lib-file" name="file" type="file" class="w-full text-[13px] file:mr-2 file:h-10 file:px-3 file:border file:border-[#111111] file:rounded-sm file:bg-white file:font-bold file:cursor-pointer" />
    </div>`;
}

function renderDrawer() {
  const step = state.openStep;
  if (!step) return;
  const h = HANDOFFS.find((x) => x.step === step);
  const tr = TRACKS[h.track];
  const s = hoStatus(step);
  const rec = state.handoffs[step] || {};
  const isSender = state.me && h.from.includes(state.me);
  const isReceiver = state.me && h.to.includes(state.me);

  $('drawer-head').innerHTML = `
    <div class="min-w-0">
      <div class="flex items-center gap-1.5 mb-1">
        <span class="px-1.5 py-0.5 text-[11px] font-mono font-extrabold text-white rounded-[2px]" style="background:${tr.color}">STEP ${h.step}</span>
        <span class="text-[13px] font-extrabold">${esc(h.time)}</span>
      </div>
      <h2 id="drawer-title" class="text-[18px] font-extrabold leading-snug">${esc(h.deliverable)}</h2>
    </div>
    <div class="flex items-center gap-1 shrink-0">
      <button type="button" data-copy-link="${h.step}" class="w-10 h-10 grid place-items-center rounded-sm border border-[#D1D5DB] hover:border-[#111111] cursor-pointer" aria-label="이 인계 링크 복사">${icon('copy')}</button>
      <button type="button" id="drawer-close" class="w-10 h-10 grid place-items-center rounded-sm border border-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer" aria-label="닫기">${icon('x', 'w-5 h-5')}</button>
    </div>`;

  const stepBtn = (key, idx) => {
    const order = ['waiting', 'sent', 'received'];
    const reached = order.indexOf(s) >= idx;
    const meta = HANDOFF_STATUS[key];
    const ic = key === 'received' ? 'check' : key === 'sent' ? 'send' : 'clock';
    return `<button type="button" data-set-status="${key}" aria-pressed="${s === key}" class="flex-1 h-12 inline-flex items-center justify-center gap-1.5 text-[13px] font-extrabold border-2 rounded-sm cursor-pointer ${reached ? 'text-white' : 'bg-white text-gray-700 border-[#D1D5DB] hover:border-[#111111]'}" style="${reached ? `background:${meta.color};border-color:${meta.color}` : ''}">${icon(ic)}${meta.label}</button>`;
  };

  let primary = '';
  if (s === 'waiting') {
    primary = `<button type="button" data-set-status="sent" class="w-full h-12 inline-flex items-center justify-center gap-2 text-[15px] font-extrabold bg-[#0043CE] text-white rounded-sm hover:bg-[#002D9C] cursor-pointer">${icon('send')}작업물 전달 완료로 표시</button>
      <p class="text-[12px] text-gray-600">${isSender ? '아래에 작업물(링크/파일)을 먼저 올린 뒤 눌러 주세요.' : `보내는 사람: ${esc(h.from.map(memberName).join(', '))}`}</p>`;
  } else if (s === 'sent') {
    primary = `<button type="button" data-set-status="received" class="w-full h-12 inline-flex items-center justify-center gap-2 text-[15px] font-extrabold bg-[#198038] text-white rounded-sm hover:bg-[#0E6027] cursor-pointer">${icon('inbox')}받았어요 · 수령 확인</button>
      <p class="text-[12px] text-gray-600">${isReceiver ? '작업물을 열어 확인한 뒤 눌러 주세요. 문제가 있으면 아래 코멘트로 요청하세요.' : `받는 사람: ${esc(h.toLabel || h.to.map(memberName).join(', '))}`}</p>`;
  } else {
    primary = `<p class="flex items-center gap-2 text-[14px] font-extrabold text-[#198038] p-3 bg-[#EEF7F0] border border-[#198038] rounded-sm">${icon('check', 'w-5 h-5')}인계 완료 · ${esc(rec.received_by || '')} ${relTime(rec.received_at)}</p>`;
  }

  $('drawer-summary').innerHTML = `
    <div class="text-[14px] flex flex-wrap items-center gap-1 px-3 py-2 bg-[#F4F4F4] border border-[#D1D5DB] rounded-sm">
      <span class="font-extrabold">${esc(h.from.map(memberName).join(', '))}</span>${icon('arrow')}<span class="font-extrabold">${esc(h.toLabel || h.to.map(memberName).join(', '))}</span>
      ${isSender ? '<span class="ml-auto px-1.5 py-0.5 text-[11px] font-extrabold bg-[#0043CE] text-white rounded-sm">내가 보냄</span>' : isReceiver ? '<span class="ml-auto px-1.5 py-0.5 text-[11px] font-extrabold bg-[#198038] text-white rounded-sm">내가 받음</span>' : ''}
    </div>
    <div role="group" aria-label="인계 상태" class="flex gap-1.5">${stepBtn('waiting', 0)}${stepBtn('sent', 1)}${stepBtn('received', 2)}</div>
    <div class="space-y-1.5">${primary}</div>
    <ul class="text-[12px] text-gray-700 space-y-0.5">
      ${rec.sent_at ? `<li>전달: ${esc(rec.sent_by)} · ${esc(absTime(rec.sent_at))}</li>` : ''}
      ${rec.received_at ? `<li>수령: ${esc(rec.received_by)} · ${esc(absTime(rec.received_at))}</li>` : ''}
    </ul>
    <p class="text-[13px]"><strong>다음 작업:</strong> ${esc(h.next)}</p>`;

  const items = state.items.filter((i) => i.step === step);
  $('drawer-items').innerHTML = items.length
    ? items.map((i) => itemRow(i)).join('')
    : `<li class="text-[13px] text-gray-600 p-3 border border-dashed border-[#D1D5DB] rounded-sm">아직 올라온 작업물이 없어요. 아래에서 링크나 파일을 공유하세요.</li>`;

  const comments = state.comments.filter((c) => c.step === step);
  $('drawer-comments').innerHTML = comments.length
    ? comments.map((c) => `<li class="p-3 bg-[#F4F4F4] border border-[#D1D5DB] rounded-sm">
        <div class="flex items-center justify-between gap-2 text-[12px] mb-1"><strong class="font-extrabold">${esc(c.author)}</strong><time class="text-gray-600" datetime="${esc(c.created_at)}" title="${esc(absTime(c.created_at))}">${relTime(c.created_at)}</time></div>
        <p class="text-[14px] whitespace-pre-wrap break-words">${esc(c.body)}</p></li>`).join('')
    : `<li class="text-[13px] text-gray-600">코멘트가 없습니다.</li>`;
}

function openDrawer(step, { pushHash = true } = {}) {
  if (!HANDOFFS.some((h) => h.step === step)) return;
  state.lastFocus = document.activeElement;
  state.openStep = step;
  $('drawer-item-form').innerHTML = itemForm('dr');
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
  const filters = [['all', '전체'], ['general', '일반 자료'], ...HANDOFFS.map((h) => [h.step, `STEP ${h.step}`])];
  $('lib-filter').innerHTML = filters.map(([k, label]) => {
    const n = k === 'all' ? state.items.length : k === 'general' ? state.items.filter((i) => !i.step).length : state.items.filter((i) => i.step === k).length;
    return pill({ active: state.libFilter === k, label: `${label} <span class="font-mono text-[11px] opacity-80">${n}</span>`, attrs: `data-lib-filter="${k}"` });
  }).join('');

  const list = state.items.filter((i) => state.libFilter === 'all' || (state.libFilter === 'general' ? !i.step : i.step === state.libFilter));
  $('lib-count').textContent = `${state.items.length}개`;
  if (!state.loaded) {
    $('lib-list').innerHTML = [1, 2, 3].map(() => '<li class="p-4"><div class="skeleton h-10 rounded-sm"></div></li>').join('');
    return;
  }
  $('lib-list').innerHTML = list.length
    ? list.map((i) => itemRow(i, { showStep: true, boxed: false })).join('')
    : `<li class="px-5 py-10 text-center text-[14px] text-gray-600">아직 공유된 자료가 없어요.<br />위에서 링크나 파일을 올리면 팀 전체가 볼 수 있어요.</li>`;
}

function renderActivity() {
  const el = $('activity-list');
  if (!state.loaded) {
    el.innerHTML = [1, 2, 3, 4].map(() => '<li class="p-4"><div class="skeleton h-8 rounded-sm"></div></li>').join('');
    return;
  }
  el.innerHTML = state.activity.length
    ? state.activity.map((a) => `<li class="px-5 py-3">
        <p class="text-[13px] leading-snug"><strong class="font-extrabold">${esc(a.actor)}</strong> · ${esc(a.text)}</p>
        <time class="text-[12px] text-gray-600" datetime="${esc(a.created_at)}" title="${esc(absTime(a.created_at))}">${relTime(a.created_at)}</time></li>`).join('')
    : `<li class="px-5 py-10 text-center text-[14px] text-gray-600">아직 활동이 없어요.<br />체크·업로드·인계를 하면 여기에 기록됩니다.</li>`;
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
    const hint = cur ? '현재' : m.id === last ? '지난번 선택' : '';
    return `<button type="button" data-set-me="${m.id}" class="flex items-center justify-between gap-3 min-h-[56px] px-4 py-2 text-left border-2 rounded-sm cursor-pointer ${cur || (!state.me && m.id === last) ? 'border-[#0043CE] bg-[#EDF5FF]' : 'border-[#D1D5DB] hover:border-[#111111]'}">
      <span class="min-w-0">
        <span class="flex items-center gap-1.5"><span class="text-[16px] font-extrabold">${esc(m.name)}</span>${m.leader ? '<span class="px-1.5 py-0.5 text-[11px] font-extrabold bg-[#111111] text-white rounded-sm">팀장</span>' : ''}</span>
        <span class="block text-[12px] text-gray-600">${esc(m.role)}</span>
      </span>
      <span class="flex items-center gap-1.5 shrink-0 text-[12px] font-bold text-[#0043CE]">${hint}${icon('arrow', 'w-5 h-5')}</span>
    </button>`;
  }).join('') + (pending.length ? `
    <div class="mt-2 pt-3 border-t border-[#D1D5DB]">
      <p class="text-[13px] font-bold text-gray-700 mb-2">배정 대기 중인 역할 (${pending.length})</p>
      <ul class="space-y-1.5">${pending.map((m) => `
        <li class="flex items-center justify-between gap-2 px-3 py-2 text-[13px] border border-dashed border-[#9CA3AF] rounded-sm text-gray-700">
          <span><strong class="font-extrabold">${esc(m.label)}</strong> · ${esc(m.role)}</span><span class="shrink-0 text-[12px]">미배정</span>
        </li>`).join('')}</ul>
      <p class="text-[12px] text-gray-600 mt-2">내 이름이 목록에 없으면 팀장에게 역할 배정을 요청하세요. 배정되면 이 창에 바로 나타나요.</p>
    </div>` : '');
  $('me-modal-close').textContent = state.me ? '취소' : '둘러보기만 할게요';
  $('me-modal-close').dataset.action = state.me ? '' : 'guest';
}

function openMeModal() {
  state.lastFocus = document.activeElement;
  renderMeOptions();
  const modal = $('me-modal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  setTimeout(() => modal.querySelector('[data-set-me]')?.focus(), 30);
}
function closeMeModal() {
  const modal = $('me-modal');
  modal.classList.add('hidden'); modal.classList.remove('flex');
  state.lastFocus?.focus?.();
}

// ----- Team setup (leader only) -----
function renderTeamForm() {
  $('team-rows').innerHTML = state.members.map((m) => `
    <fieldset class="grid grid-cols-1 sm:grid-cols-[110px_1fr_1fr] gap-2 sm:items-end p-3 border border-[#D1D5DB] rounded-sm">
      <legend class="sr-only">${esc(m.label)}</legend>
      <div class="flex items-center gap-1.5 sm:pb-3">
        <span class="text-[14px] font-extrabold">${esc(m.label)}</span>
      </div>
      <div>
        <label for="role-${m.id}" class="block text-[12px] font-bold text-gray-700 mb-1">역할</label>
        <input id="role-${m.id}" name="role-${m.id}" type="text" maxlength="40" value="${esc(m.role)}" class="w-full h-11 px-3 text-[14px] border border-[#111111] rounded-sm bg-white" />
      </div>
      <div>
        <label for="name-${m.id}" class="block text-[12px] font-bold text-gray-700 mb-1">팀원 이름${m.leader ? ' (필수)' : ''}</label>
        <input id="name-${m.id}" name="name-${m.id}" type="text" maxlength="20" value="${esc(m.name)}" ${m.leader ? 'required' : ''} placeholder="비우면 미배정" autocomplete="off" class="w-full h-11 px-3 text-[14px] font-bold border-2 ${isAssigned(m) ? 'border-[#111111]' : 'border-dashed border-[#9CA3AF]'} rounded-sm bg-white" />
      </div>
    </fieldset>`).join('');
}
function openTeamModal() {
  if (!isLeader()) { toast('팀 구성은 팀장만 변경할 수 있어요.'); return; }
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
  renderFilters();
  renderTimeline();
  renderHandoffs();
  renderLibrary();
  renderActivity();
  renderDrawer();

  if (!$('me-modal').classList.contains('hidden')) renderMeOptions();
  if (!$('team-modal').classList.contains('hidden') && !$('team-modal').contains(document.activeElement)) renderTeamForm();
}

function setSyncStatus(status) {
  const el = $('sync-status');
  const map = {
    SUBSCRIBED: ['#42BE65', '실시간 공유 중'],
    LOCAL: ['#F1C21B', '로컬 모드'],
    CHANNEL_ERROR: ['#FA4D56', '연결 오류'],
    TIMED_OUT: ['#FA4D56', '연결 지연'],
    CLOSED: ['#FA4D56', '연결 끊김'],
  };
  const [color, label] = map[status] || ['#A8A8A8', '연결 중…'];
  el.innerHTML = `<span class="w-2 h-2 rounded-full inline-block" style="background:${color}" aria-hidden="true"></span><span class="hidden sm:inline">${label}</span><span class="sm:hidden sr-only">${label}</span>`;
  el.title = label;
}

// ============================================================================
// Events (delegated)
// ============================================================================
function bindEvents() {
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('.task-checkbox')) {
      const memberId = t.dataset.taskMember;
      const task = MEMBER_TASKS[memberId].find((x) => x.day === Number(t.dataset.taskDay));
      toggleCheck(memberId, task, t.checked);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('team-modal').classList.contains('hidden')) closeTeamModal();
      else if (!$('me-modal').classList.contains('hidden')) { if (state.me || state.guest) closeMeModal(); }
      else closeDrawer();
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.id === 'comment-input') {
      $('drawer-comment-form').requestSubmit();
    }
    // Focus trap inside drawer
    if (e.key === 'Tab' && state.openStep) {
      const f = [...$('drawer').querySelectorAll('button, a[href], input, select, textarea')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-filter-track],[data-filter-member],[data-mobile-day],[data-open-step],[data-set-status],[data-delete-item],[data-set-me],[data-lib-filter],[data-copy-link],[data-action],#drawer-close,#drawer-backdrop,#me-btn,#me-modal-close,#reset-checks-btn,#team-btn,#team-modal-close,#team-cancel');
    if (!el) {
      if (e.target.id === 'me-modal' && (state.me || state.guest)) closeMeModal();
      if (e.target.id === 'team-modal') closeTeamModal();
      return;
    }
    const d = el.dataset;
    if ('filterTrack' in d) { state.filterTrack = d.filterTrack || null; renderAll(); }
    else if ('filterMember' in d) { state.filterMember = d.filterMember || null; renderAll(); }
    else if ('mobileDay' in d) { state.mobileDay = Number(d.mobileDay); renderTimeline(); }
    else if ('openStep' in d) openDrawer(d.openStep);
    else if ('setStatus' in d) setHandoffStatus(state.openStep, d.setStatus);
    else if ('deleteItem' in d) deleteItem(d.deleteItem);
    else if ('libFilter' in d) { state.libFilter = d.libFilter; renderLibrary(); }
    else if ('copyLink' in d) {
      const url = `${location.origin}${location.pathname}#step-${d.copyLink}`;
      try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 팀 채팅에 붙여넣으세요.'); } catch { prompt('링크 복사', url); }
    }
    else if ('setMe' in d) {
      state.me = d.setMe;
      state.guest = false;
      localStorage.setItem(LAST_ME_KEY, state.me);
      closeMeModal();
      renderAll();
      toast(`${meName()} 님, 환영해요!`);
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
    if (form.id === 'team-form') {
      const rows = state.members.map((m) => ({
        id: m.id,
        name: (form.elements[`name-${m.id}`]?.value || '').trim(),
        role: (form.elements[`role-${m.id}`]?.value || '').trim() || m.role,
      }));
      if (!rows.find((r) => getMember(r.id).leader).name) { toast('팀장 이름은 비워둘 수 없어요.'); return; }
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
  renderLibForm();
  renderAll(); // skeleton / defaults immediately

  state.store = await createStore(window.DP6_CONFIG);
  $('local-banner').classList.toggle('hidden', state.store.mode !== 'local');
  state.store.onStatus(setSyncStatus);
  state.store.subscribe(scheduleReload);

  try {
    await Promise.all(Object.keys(TABLES).map(loadTable));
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
