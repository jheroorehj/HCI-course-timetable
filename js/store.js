// 데이터 저장소 추상화.
// - Supabase 설정이 있으면: 팀 전체 실시간 공유 모드
// - 없으면: 이 브라우저에만 저장되는 로컬 모드 (공유 안 됨)

export const TABLES = {
  members:  { key: 'id' },
  checks:   { key: 'task_id' },
  handoffs: { key: 'step' },
  items:    { key: 'id' },
  comments: { key: 'id' },
  activity: { key: 'id' },
  task_edits: { key: 'id' },
  mentoring: { key: 'member' },
};

export const BUCKET = 'deliverables';

const nowIso = () => new Date().toISOString();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

export async function createStore(config) {
  if (config && config.SUPABASE_URL && config.SUPABASE_ANON_KEY) {
    try {
      return await createSupabaseStore(config);
    } catch (e) {
      console.error('Supabase 연결 실패, 로컬 모드로 전환합니다.', e);
    }
  }
  return createLocalStore();
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------
async function createSupabaseStore(config) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const client = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
  const listeners = new Set();
  const statusListeners = new Set();

  const check = ({ data, error }) => {
    if (error) throw error;
    return data;
  };

  client
    .channel('dp6-sync')
    .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
      listeners.forEach((cb) => cb(payload.table));
    })
    .subscribe((status) => statusListeners.forEach((cb) => cb(status)));

  return {
    mode: 'shared',
    async list(table) {
      let q = client.from(table).select('*');
      if (table === 'activity') q = q.order('created_at', { ascending: false }).limit(80);
      return check(await q);
    },
    async upsert(table, row) {
      return check(await client.from(table).upsert(row, { onConflict: TABLES[table].key }).select());
    },
    async insert(table, row) {
      const full = { id: uid(), created_at: nowIso(), ...row };
      if (table === 'activity') delete full.id; // identity column
      return check(await client.from(table).insert(full).select());
    },
    async remove(table, keyValue) {
      return check(await client.from(table).delete().eq(TABLES[table].key, keyValue));
    },
    async clear(table) {
      return check(await client.from(table).delete().not(TABLES[table].key, 'is', null));
    },
    async upload(file, prefix) {
      // Supabase Storage 키는 ASCII만 허용 → 한글 파일명은 '_'로 치환 (원래 이름은 items.title에 보존)
      const safe = file.name.replace(/[^\w.\-]/g, '_').slice(-80);
      const path = `${prefix}/${Date.now()}_${safe}`;
      check(await client.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || undefined }));
      const { data } = client.storage.from(BUCKET).getPublicUrl(path);
      return { path, url: data.publicUrl };
    },
    async removeFile(path) {
      return check(await client.storage.from(BUCKET).remove([path]));
    },
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    onStatus(cb) { statusListeners.add(cb); return () => statusListeners.delete(cb); },
  };
}

// ---------------------------------------------------------------------------
// Local (localStorage) — 설정 전 미리보기용
// ---------------------------------------------------------------------------
function createLocalStore() {
  const KEY = 'dp6_local_db_v2';
  const listeners = new Set();
  const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
  };
  const write = (db, table) => {
    localStorage.setItem(KEY, JSON.stringify(db));
    listeners.forEach((cb) => cb(table));
  };
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) Object.keys(TABLES).forEach((t) => listeners.forEach((cb) => cb(t)));
  });

  return {
    mode: 'local',
    async list(table) {
      const rows = read()[table] || [];
      if (table === 'activity') return [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 80);
      return rows;
    },
    async upsert(table, row) {
      const db = read();
      const key = TABLES[table].key;
      const rows = db[table] || [];
      const i = rows.findIndex((r) => r[key] === row[key]);
      if (i >= 0) rows[i] = { ...rows[i], ...row }; else rows.push(row);
      db[table] = rows;
      write(db, table);
      return [row];
    },
    async insert(table, row) {
      const db = read();
      const full = { id: uid(), created_at: nowIso(), ...row };
      db[table] = [...(db[table] || []), full];
      write(db, table);
      return [full];
    },
    async remove(table, keyValue) {
      const db = read();
      const key = TABLES[table].key;
      db[table] = (db[table] || []).filter((r) => r[key] !== keyValue);
      write(db, table);
    },
    async clear(table) {
      const db = read();
      db[table] = [];
      write(db, table);
    },
    async upload() {
      throw new Error('파일 업로드는 공유 서버(Supabase) 연결 후 사용할 수 있습니다. 지금은 링크로 공유해 주세요.');
    },
    async removeFile() {},
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    onStatus(cb) { cb('LOCAL'); return () => {}; },
  };
}
