// ガチャ履歴ログ
// 記録は localStorage にだけ保存する (GitHub Pages は静的サイトのため)。
// キー: mimimi-gacha-log-v1
// 1件: { id, date, name, crystal, pulls, crystals, pu, got, efuda5, memo, createdAt }

const STORAGE_KEY = 'mimimi-gacha-log-v1';
const CRYSTALS = ['封結晶', '神結晶', '無料', 'その他'];

let entries = [];
let editingId = null;

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => e && typeof e === 'object' && e.date && e.name);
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

function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function countGot(got) {
  if (!got) return 0;
  return String(got).split(/[,、，]/).map((s) => s.trim()).filter(Boolean).length;
}

// ---- キャラごとの合計ガチャ回数 ----
// キー: mimimi-gacha-log-char-pulls-v1
// 値: { "<symbol>\u0001<name>\u0001<epithet>": pulls }。LOSTWORD_CHARACTERS は lostword_characters.js で定義。
const CHAR_PULLS_KEY = 'mimimi-gacha-log-char-pulls-v1';
let charPulls = {};

function charKey(c) {
  return `${c.symbol}\u0001${c.name}\u0001${c.epithet || ''}`;
}

function charLabel(c) {
  return `${c.symbol} ${c.name}${c.epithet ? `(${c.epithet})` : ''}`;
}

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

function getCharacters() {
  return (typeof LOSTWORD_CHARACTERS !== 'undefined' && Array.isArray(LOSTWORD_CHARACTERS))
    ? LOSTWORD_CHARACTERS : [];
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

function sortedEntries() {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

function filteredEntries() {
  const q = (document.getElementById('log-search').value || '').trim();
  const crystal = document.getElementById('log-filter-crystal').value;
  const puOnly = document.getElementById('log-filter-pu').checked;
  return sortedEntries().filter((e) => {
    if (crystal && e.crystal !== crystal) return false;
    if (puOnly && !(Number(e.pu) > 0)) return false;
    if (q && !(String(e.name).includes(q) || String(e.got || '').includes(q) || String(e.memo || '').includes(q))) return false;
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
  const pu = entries.reduce((n, e) => n + (Number(e.pu) || 0), 0);
  const got = entries.reduce((n, e) => n + countGot(e.got), 0);
  const efuda5 = entries.reduce((n, e) => n + (Number(e.efuda5) || 0), 0);
  const crystals = entries.reduce((n, e) => n + (Number(e.crystals) || 0), 0);
  const crystalsText = entries.some((e) => e.crystals !== '' && e.crystals != null)
    ? ` / 使った結晶 ${crystals.toLocaleString('ja-JP')}`
    : '';
  el.textContent =
    `記録 ${entries.length}件 / 合計 ${pulls.toLocaleString('ja-JP')}連 / PU ${pu}回 / ` +
    `仲間 ${got}人 / 絵札★5 ${efuda5}枚${crystalsText}`;
}

function render() {
  const tbody = document.getElementById('log-tbody');
  const list = filteredEntries();
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="note">' +
      (entries.length ? '条件に合う記録がありません。' : 'まだ記録がありません。') + '</td></tr>';
  } else {
    tbody.innerHTML = list.map((e) => (
      '<tr>' +
      `<td>${escapeHtml(e.date)}</td>` +
      `<td>${escapeHtml(e.name)}</td>` +
      `<td>${escapeHtml(e.crystal)}</td>` +
      `<td class="num">${Number(e.pulls) || 0}</td>` +
      `<td class="num">${Number(e.pu) || 0}</td>` +
      `<td>${escapeHtml(e.got || '')}</td>` +
      `<td class="num">${Number(e.efuda5) || 0}</td>` +
      `<td class="num">${e.crystals === '' || e.crystals == null ? '' : Number(e.crystals).toLocaleString('ja-JP')}</td>` +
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

function readForm() {
  const date = document.getElementById('log-date').value;
  const name = document.getElementById('log-name').value.trim();
  const crystal = document.getElementById('log-crystal').value;
  const pulls = Number(document.getElementById('log-pulls').value);
  const crystalsRaw = document.getElementById('log-crystals').value;
  const pu = Number(document.getElementById('log-pu').value || 0);
  const got = document.getElementById('log-got').value.trim();
  const efuda5 = Number(document.getElementById('log-efuda5').value || 0);
  const memo = document.getElementById('log-memo').value.trim();
  if (!date || !name) return null;
  if (!Number.isFinite(pulls) || pulls < 1 || pulls > 1000) return null;
  if (!CRYSTALS.includes(crystal)) return null;
  return {
    date, name, crystal, pulls,
    crystals: crystalsRaw === '' ? '' : Math.max(0, Math.floor(Number(crystalsRaw) || 0)),
    pu: Math.max(0, Math.floor(pu || 0)),
    got, efuda5: Math.max(0, Math.floor(efuda5 || 0)), memo,
  };
}

function resetForm() {
  editingId = null;
  document.getElementById('form-title').textContent = '記録を追加';
  document.getElementById('log-submit').textContent = '追加する';
  document.getElementById('log-cancel-edit').style.display = 'none';
  document.getElementById('log-form').reset();
  document.getElementById('log-date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('log-pulls').value = '10';
  document.getElementById('log-pu').value = '0';
  document.getElementById('log-efuda5').value = '0';
  setMessage('');
}

function startEdit(id) {
  const e = entries.find((x) => x.id === id);
  if (!e) return;
  editingId = id;
  document.getElementById('form-title').textContent = '記録を編集';
  document.getElementById('log-submit').textContent = '保存する';
  document.getElementById('log-cancel-edit').style.display = '';
  document.getElementById('log-date').value = e.date;
  document.getElementById('log-name').value = e.name;
  document.getElementById('log-crystal').value = e.crystal;
  document.getElementById('log-pulls').value = String(e.pulls);
  document.getElementById('log-crystals').value = e.crystals === '' || e.crystals == null ? '' : String(e.crystals);
  document.getElementById('log-pu').value = String(e.pu || 0);
  document.getElementById('log-got').value = e.got || '';
  document.getElementById('log-efuda5').value = String(e.efuda5 || 0);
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
  const header = ['日付', 'ガチャ名', '結晶', '回数', 'PU', '出た仲間', '絵札★5', '結晶使用', 'メモ'];
  const lines = [header.map(csvCell).join(',')];
  for (const e of sortedEntries()) {
    lines.push([e.date, e.name, e.crystal, e.pulls, e.pu || 0, e.got || '', e.efuda5 || 0, e.crystals ?? '', e.memo || ''].map(csvCell).join(','));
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
      const cleaned = parsed
        .filter((e) => e && typeof e === 'object' && e.date && e.name)
        .map((e) => ({
          id: String(e.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`),
          date: String(e.date).slice(0, 10),
          name: String(e.name).slice(0, 100),
          crystal: CRYSTALS.includes(e.crystal) ? e.crystal : 'その他',
          pulls: Math.max(1, Math.floor(Number(e.pulls) || 10)),
          crystals: e.crystals === '' || e.crystals == null ? '' : Math.max(0, Math.floor(Number(e.crystals) || 0)),
          pu: Math.max(0, Math.floor(Number(e.pu) || 0)),
          got: String(e.got || '').slice(0, 500),
          efuda5: Math.max(0, Math.floor(Number(e.efuda5) || 0)),
          memo: String(e.memo || '').slice(0, 500),
          createdAt: Number(e.createdAt) || Date.now(),
        }));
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

if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
  entries = loadEntries();

  document.getElementById('log-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = readForm();
    if (!data) {
      setMessage('日付・ガチャ名・回数（1〜1000）を確認してください。');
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
      if (e && window.confirm(`この記録を削除しますか？\n${e.date} ${e.name}`)) {
        entries = entries.filter((x) => x.id !== btn.dataset.delete);
        saveEntries();
        render();
        setMessage('記録を削除しました。');
      }
    }
  });

  for (const id of ['log-search', 'log-filter-crystal', 'log-filter-pu']) {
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

  resetForm();
  render();

  // ---- キャラごとの合計ガチャ回数 ----
  charPulls = loadCharPulls();

  // 出た仲間の入力候補 (汎異記号 + 名前)
  const datalist = document.getElementById('char-datalist');
  if (datalist) {
    datalist.innerHTML = getCharacters().map((c) => `<option value="${escapeHtml(charLabel(c))}">`).join('');
  }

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

  renderChars();
});

// Node でのテスト用 (ブラウザでは無視される)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STORAGE_KEY, CHAR_PULLS_KEY, countGot, charKey };
}
