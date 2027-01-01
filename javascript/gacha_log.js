// ガチャ履歴ログ
// 記録は localStorage にだけ保存する (GitHub Pages は静的サイトのため)。
// キー: mimimi-gacha-log-v1
// 1件: { id, name(ガチャ名), crystal, pulls, charSymbol, charName, charEpithet, charType, ceiling, memo, createdAt }
// 旧形式 (日付・PU・絵札★5・使った結晶数・出た仲間テキスト) の記録は読み込み時に新形式へ変換する。

const STORAGE_KEY = 'mimimi-gacha-log-v1';
const CRYSTALS = ['封結晶', '神結晶', '無料', 'その他'];

let entries = [];
let editingId = null;

function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getCharacters() {
  return (typeof LOSTWORD_CHARACTERS !== 'undefined' && Array.isArray(LOSTWORD_CHARACTERS))
    ? LOSTWORD_CHARACTERS : [];
}

function charKey(c) {
  return `${c.symbol}\u0001${c.name}\u0001${c.epithet || ''}`;
}

function charLabel(c) {
  return `${c.symbol} ${c.name}${c.epithet ? `(${c.epithet})` : ''}`;
}

// 旧形式の「出た仲間」テキストからキャラを探す。例: "L1 博麗霊夢" / "博麗霊夢" / "博麗霊夢, 霧雨魔理沙"
function findCharacterFromGot(got) {
  const first = String(got || '').split(/[,、，]/)[0].trim();
  if (!first) return null;
  const chars = getCharacters();
  // "記号 名前" の形
  const m = first.match(/^(\S+)\s+(.+)$/);
  if (m) {
    const bySymbolName = chars.find((c) => c.symbol === m[1] && c.name === m[2]);
    if (bySymbolName) return bySymbolName;
  }
  // 名前だけ (二つ名付きの "名前(二つ名)" も可)
  const nameOnly = first.replace(/\(.*\)$/, '').trim();
  return chars.find((c) => c.name === nameOnly) || chars.find((c) => c.name === first) || null;
}

function migrateEntry(e) {
  if (!e || typeof e !== 'object' || !e.name) return null;
  const base = {
    id: String(e.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`),
    name: String(e.name).slice(0, 100),
    crystal: CRYSTALS.includes(e.crystal) ? e.crystal : '封結晶',
    pulls: Math.max(1, Math.floor(Number(e.pulls) || 10)),
    ceiling: Boolean(e.ceiling),
    memo: String(e.memo || '').slice(0, 500),
    createdAt: Number(e.createdAt) || Date.now(),
  };
  if (e.charName) {
    return {
      ...base,
      charSymbol: String(e.charSymbol || ''),
      charName: String(e.charName).slice(0, 100),
      charEpithet: String(e.charEpithet || '').slice(0, 200),
      charType: String(e.charType || ''),
    };
  }
  const found = findCharacterFromGot(e.got);
  if (found) {
    return { ...base, charSymbol: found.symbol, charName: found.name, charEpithet: found.epithet, charType: found.type };
  }
  const first = String(e.got || '').split(/[,、，]/)[0].trim();
  return { ...base, charSymbol: '', charName: first.slice(0, 100), charEpithet: '', charType: '' };
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(migrateEntry).filter(Boolean);
  } catch {
    return [];
  }
}

function saveEntries() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

function sortedEntries() {
  return [...entries].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function filteredEntries() {
  const q = (document.getElementById('log-search').value || '').trim();
  const crystal = document.getElementById('log-filter-crystal').value;
  const ceilingOnly = document.getElementById('log-filter-ceiling').checked;
  return sortedEntries().filter((e) => {
    if (crystal && e.crystal !== crystal) return false;
    if (ceilingOnly && !e.ceiling) return false;
    if (q && !(e.name.includes(q) || (e.charName || '').includes(q) || (e.charSymbol || '').includes(q) || (e.charEpithet || '').includes(q) || (e.memo || '').includes(q))) return false;
    return true;
  });
}

function updateStats() {
  const el = document.getElementById('log-stats');
  if (!entries.length) {
    el.textContent = 'まだ記録がありません。';
    return;
  }
  const pulls = entries.reduce((n, e) => n + (Number(e.pulls) || 0), 0);
  const ceilingCount = entries.filter((e) => e.ceiling).length;
  el.textContent =
    `記録 ${entries.length}件 / 合計 ${pulls.toLocaleString('ja-JP')}連 / 天井 ${ceilingCount}回`;
}

function render() {
  const tbody = document.getElementById('log-tbody');
  const list = filteredEntries();
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="note">' +
      (entries.length ? '条件に合う記録がありません。' : 'まだ記録がありません。') + '</td></tr>';
  } else {
    tbody.innerHTML = list.map((e) => (
      '<tr>' +
      `<td>${escapeHtml(e.name)}</td>` +
      `<td>${escapeHtml(e.crystal)}</td>` +
      `<td class="num">${Number(e.pulls) || 0}</td>` +
      `<td>${escapeHtml(e.charName || '')}</td>` +
      `<td>${escapeHtml(e.charSymbol || '')}</td>` +
      `<td>${e.ceiling ? '<span class="pu-badge">天井</span>' : '—'}</td>` +
      `<td>${escapeHtml(e.memo || '')}</td>` +
      `<td><div class="log-actions">` +
      `<button type="button" data-edit="${escapeHtml(e.id)}">編集</button>` +
      `<button type="button" data-delete="${escapeHtml(e.id)}">削除</button>` +
      '</div></td></tr>'
    )).join('');
  }
  updateStats();
}

function setMessage(text) {
  document.getElementById('log-message').textContent = text;
}

function uniqueCharNames() {
  const seen = new Set();
  const out = [];
  for (const c of getCharacters()) {
    if (!seen.has(c.name)) { seen.add(c.name); out.push(c.name); }
  }
  return out;
}

function populateCharNameSelect(selectedName) {
  const sel = document.getElementById('log-char-name');
  sel.innerHTML = '<option value="">選んでください</option>' +
    uniqueCharNames().map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  if (selectedName) sel.value = selectedName;
}

function populateCharSymbolSelect(charName, selectedIndex) {
  const sel = document.getElementById('log-char-symbol');
  const versions = getCharacters()
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.name === charName);
  if (!versions.length) {
    sel.innerHTML = '<option value="">キャラ名を先に選んでください</option>';
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  sel.innerHTML = '<option value="">選んでください</option>' + versions.map(({ c, i }) => {
    const label = `${c.symbol}（${c.type}）${c.epithet ? ' ' + c.epithet : ''}`;
    return `<option value="${i}">${escapeHtml(label)}</option>`;
  }).join('');
  if (selectedIndex != null && String(selectedIndex) !== '') sel.value = String(selectedIndex);
}

function readForm() {
  const name = document.getElementById('log-name').value.trim();
  const crystal = document.getElementById('log-crystal').value;
  const pulls = Number(document.getElementById('log-pulls').value);
  const charName = document.getElementById('log-char-name').value;
  const charIndexRaw = document.getElementById('log-char-symbol').value;
  const ceiling = document.getElementById('log-ceiling').checked;
  const memo = document.getElementById('log-memo').value.trim();
  if (!name) return null;
  if (!Number.isFinite(pulls) || pulls < 1 || pulls > 1000) return null;
  if (!CRYSTALS.includes(crystal)) return null;
  if (!charName) return null;
  const charIndex = Number(charIndexRaw);
  const chars = getCharacters();
  if (!Number.isFinite(charIndex) || !chars[charIndex] || chars[charIndex].name !== charName) return null;
  const ch = chars[charIndex];
  return {
    name, crystal, pulls,
    charSymbol: ch.symbol, charName: ch.name, charEpithet: ch.epithet, charType: ch.type,
    ceiling, memo,
  };
}

function resetForm() {
  editingId = null;
  document.getElementById('form-title').textContent = '記録を追加';
  document.getElementById('log-submit').textContent = '追加する';
  document.getElementById('log-cancel-edit').style.display = 'none';
  document.getElementById('log-form').reset();
  document.getElementById('log-pulls').value = '10';
  populateCharNameSelect();
  populateCharSymbolSelect('');
  setMessage('');
}

function startEdit(id) {
  const e = entries.find((x) => x.id === id);
  if (!e) return;
  editingId = id;
  document.getElementById('form-title').textContent = '記録を編集';
  document.getElementById('log-submit').textContent = '保存する';
  document.getElementById('log-cancel-edit').style.display = '';
  document.getElementById('log-name').value = e.name;
  document.getElementById('log-crystal').value = e.crystal;
  document.getElementById('log-pulls').value = String(e.pulls);
  populateCharNameSelect(e.charName);
  const idx = getCharacters().findIndex((c) => c.symbol === e.charSymbol && c.name === e.charName && (c.epithet || '') === (e.charEpithet || ''));
  populateCharSymbolSelect(e.charName, idx >= 0 ? idx : null);
  document.getElementById('log-ceiling').checked = Boolean(e.ceiling);
  document.getElementById('log-memo').value = e.memo || '';
  setMessage('');
  document.getElementById('log-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}

function exportJson() {
  download('gacha-log.json', JSON.stringify(sortedEntries(), null, 2), 'application/json');
  setMessage('JSONで保存しました。');
}

function exportCsv() {
  const header = ['ガチャ名', '結晶', '回数', 'キャラ名', '汎異記号', '二つ名', '天井', 'メモ'];
  const lines = [header.map(csvCell).join(',')];
  for (const e of sortedEntries()) {
    lines.push([e.name, e.crystal, e.pulls, e.charName || '', e.charSymbol || '', e.charEpithet || '', e.ceiling ? '天井' : '', e.memo || ''].map(csvCell).join(','));
  }
  download('gacha-log.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv');
  setMessage('CSVで保存しました。');
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!Array.isArray(parsed)) throw new Error('array expected');
      const cleaned = parsed.map(migrateEntry).filter(Boolean);
      entries = cleaned;
      if (!saveEntries()) {
        setMessage('読み込めましたが、保存に失敗しました（ブラウザの容量を確認してください）。');
      } else {
        setMessage(`${cleaned.length}件を読み込みました。今までの記録は置き換えました。`);
      }
      resetForm();
      render();
    } catch {
      setMessage('読み込めませんでした。JSONで保存したファイルを選んでください。');
    }
  };
  reader.readAsText(file);
}

// ---- キャラごとの合計ガチャ回数 ----
// キー: mimimi-gacha-log-char-pulls-v1
// 値: { "<symbol>\u0001<name>\u0001<epithet>": pulls }。LOSTWORD_CHARACTERS は lostword_characters.js で定義。
const CHAR_PULLS_KEY = 'mimimi-gacha-log-char-pulls-v1';
let charPulls = {};

function loadCharPulls() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHAR_PULLS_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out = {};
    for (const [k, v] of Object.entries(parsed)) {
      const n = Math.max(0, Math.floor(Number(v) || 0));
      if (n > 0) out[k] = n;
    }
    return out;
  } catch {
    return {};
  }
}

function saveCharPulls() {
  try {
    localStorage.setItem(CHAR_PULLS_KEY, JSON.stringify(charPulls));
    return true;
  } catch {
    return false;
  }
}

function filteredCharacters() {
  const q = (document.getElementById('char-search').value || '').trim();
  const type = document.getElementById('char-filter-type').value;
  const filledOnly = document.getElementById('char-filter-filled').checked;
  return getCharacters().filter((c) => {
    if (type && c.type !== type) return false;
    if (filledOnly && !(charPulls[charKey(c)] > 0)) return false;
    if (q && !(c.symbol.includes(q) || c.name.includes(q) || (c.epithet || '').includes(q) || c.type.includes(q))) return false;
    return true;
  });
}

function updateCharStats() {
  const el = document.getElementById('char-stats');
  const filled = Object.values(charPulls);
  const total = filled.reduce((n, v) => n + v, 0);
  el.textContent = filled.length
    ? `回数を入れたキャラ ${filled.length}人 / 合計 ${total.toLocaleString('ja-JP')}連（全${getCharacters().length}キャラ中）`
    : 'まだ回数を入れたキャラがありません。';
}

function renderChars() {
  const tbody = document.getElementById('char-tbody');
  const list = filteredCharacters();
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="note">条件に合うキャラがいません。</td></tr>';
  } else {
    tbody.innerHTML = list.map((c) => {
      const key = charKey(c);
      const v = charPulls[key] || '';
      return '<tr>' +
        `<td>${escapeHtml(c.symbol)}</td>` +
        `<td>${escapeHtml(c.name)}</td>` +
        `<td>${escapeHtml(c.epithet || '')}</td>` +
        `<td>${escapeHtml(c.type)}</td>` +
        `<td><input type="number" class="char-pulls-input" data-char-key="${escapeHtml(key)}" min="0" max="100000" step="1" value="${v}" placeholder="0" aria-label="${escapeHtml(charLabel(c))}の合計ガチャ回数"></td>` +
        '</tr>';
    }).join('');
  }
  updateCharStats();
}

function setCharMessage(text) {
  document.getElementById('char-message').textContent = text;
}

if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
  entries = loadEntries();

  document.getElementById('log-char-name').addEventListener('change', (ev) => {
    populateCharSymbolSelect(ev.target.value);
  });

  document.getElementById('log-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = readForm();
    if (!data) {
      setMessage('ガチャ名・回数（1〜1000）・キャラ名・汎異記号を確認してください。');
      return;
    }
    const wasEditing = Boolean(editingId);
    if (wasEditing) {
      const idx = entries.findIndex((x) => x.id === editingId);
      if (idx >= 0) entries[idx] = { ...entries[idx], ...data };
    } else {
      entries.push({ ...data, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, createdAt: Date.now() });
    }
    const saved = saveEntries();
    resetForm();
    // resetForm() がメッセージを消すので、保存後に改めて出す
    setMessage(saved ? (wasEditing ? '記録を更新しました。' : '記録を追加しました。') : '保存に失敗しました（ブラウザの容量を確認してください）。');
    render();
  });

  document.getElementById('log-cancel-edit').addEventListener('click', resetForm);

  document.getElementById('log-tbody').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button');
    if (!btn) return;
    if (btn.dataset.edit) startEdit(btn.dataset.edit);
    if (btn.dataset.delete) {
      const e = entries.find((x) => x.id === btn.dataset.delete);
      if (e && window.confirm(`この記録を削除しますか？\n${e.name} ${e.charSymbol || ''} ${e.charName || ''}`)) {
        entries = entries.filter((x) => x.id !== btn.dataset.delete);
        saveEntries();
        render();
        setMessage('記録を削除しました。');
      }
    }
  });

  for (const id of ['log-search', 'log-filter-crystal', 'log-filter-ceiling']) {
    document.getElementById(id).addEventListener('input', render);
    document.getElementById(id).addEventListener('change', render);
  }

  document.getElementById('log-export-json').addEventListener('click', exportJson);
  document.getElementById('log-export-csv').addEventListener('click', exportCsv);
  document.getElementById('log-import-file').addEventListener('change', (ev) => {
    if (ev.target.files && ev.target.files[0]) importJson(ev.target.files[0]);
    ev.target.value = '';
  });
  document.getElementById('log-clear-all').addEventListener('click', () => {
    if (!entries.length) return;
    if (window.confirm(`記録を全部（${entries.length}件）削除しますか？\n先にJSONで保存しておくと安心です。`)) {
      entries = [];
      saveEntries();
      resetForm();
      render();
      setMessage('記録を全部削除しました。');
    }
  });

  // ---- キャラごとの合計ガチャ回数 ----
  charPulls = loadCharPulls();

  document.getElementById('char-tbody').addEventListener('change', (ev) => {
    const input = ev.target.closest('.char-pulls-input');
    if (!input) return;
    const n = Math.max(0, Math.floor(Number(input.value) || 0));
    if (n > 0) charPulls[input.dataset.charKey] = n;
    else delete charPulls[input.dataset.charKey];
    input.value = n > 0 ? String(n) : '';
    if (!saveCharPulls()) setCharMessage('保存に失敗しました（ブラウザの容量を確認してください）。');
    updateCharStats();
  });

  for (const id of ['char-search', 'char-filter-type', 'char-filter-filled']) {
    document.getElementById(id).addEventListener('input', renderChars);
    document.getElementById(id).addEventListener('change', renderChars);
  }

  document.getElementById('char-export-json').addEventListener('click', () => {
    const data = getCharacters()
      .filter((c) => charPulls[charKey(c)] > 0)
      .map((c) => ({ symbol: c.symbol, name: c.name, epithet: c.epithet, type: c.type, pulls: charPulls[charKey(c)] }));
    download('gacha-char-pulls.json', JSON.stringify({ as_of: '2027-01-01', count: data.length, characters: data }, null, 2), 'application/json');
    setCharMessage('回数をJSONで保存しました。');
  });
  document.getElementById('char-export-csv').addEventListener('click', () => {
    const lines = [['汎異記号', 'キャラ名', '二つ名', '種別', '合計何連'].map(csvCell).join(',')];
    for (const c of getCharacters()) {
      if (charPulls[charKey(c)] > 0) {
        lines.push([c.symbol, c.name, c.epithet || '', c.type, charPulls[charKey(c)]].map(csvCell).join(','));
      }
    }
    download('gacha-char-pulls.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv');
    setCharMessage('回数をCSVで保存しました。');
  });
  document.getElementById('char-import-file').addEventListener('change', (ev) => {
    if (!ev.target.files || !ev.target.files[0]) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const arr = Array.isArray(parsed) ? parsed : parsed.characters;
        if (!Array.isArray(arr)) throw new Error('array expected');
        const byKey = new Map(getCharacters().map((c) => [charKey(c), c]));
        const next = {};
        for (const e of arr) {
          if (!e || typeof e !== 'object') continue;
          const key = `${e.symbol || ''}\u0001${e.name || ''}\u0001${e.epithet || ''}`;
          if (!byKey.has(key)) continue;
          const n = Math.max(0, Math.floor(Number(e.pulls) || 0));
          if (n > 0) next[key] = n;
        }
        charPulls = next;
        if (!saveCharPulls()) setCharMessage('読み込めましたが、保存に失敗しました。');
        else setCharMessage(`${Object.keys(next).length}キャラ分の回数を読み込みました。今までの回数は置き換えました。`);
        renderChars();
      } catch {
        setCharMessage('読み込めませんでした。回数をJSONで保存したファイルを選んでください。');
      }
    };
    reader.readAsText(ev.target.files[0]);
    ev.target.value = '';
  });
  document.getElementById('char-clear-all').addEventListener('click', () => {
    if (!Object.keys(charPulls).length) return;
    if (window.confirm(`キャラごとの回数を全部（${Object.keys(charPulls).length}キャラ分）削除しますか？\n先にJSONで保存しておくと安心です。`)) {
      charPulls = {};
      saveCharPulls();
      renderChars();
      setCharMessage('回数を全部削除しました。');
    }
  });

  resetForm();
  render();
  renderChars();
});

// Node でのテスト用 (ブラウザでは無視される)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STORAGE_KEY, CHAR_PULLS_KEY, charKey, migrateEntry, findCharacterFromGot };
}
