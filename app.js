const $ = (id) => document.getElementById(id);

const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
function setReady(on) { $('question').disabled = $('send').disabled = !on; }

async function api(path, options) {
  const res = await fetch(window.API_URL + path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error((typeof data.detail === 'string' && data.detail) || `Request failed (${res.status})`), { status: res.status });
  return data;
}

function ready(name) {
  $('status').textContent = name;
  setReady(true);
  $('question').focus();
}
if (localStorage.getItem('doc')) ready(localStorage.getItem('doc'));

$('pick').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  const body = new FormData();
  body.append('file', file);
  setReady(false);
  $('pick').disabled = true;
  $('status').textContent = `Indexing ${file.name}…`;
  try {
    const { chunks } = await api('/upload', { method: 'POST', body });
    localStorage.setItem('doc', file.name);
    $('log').replaceChildren(el('p', { textContent: `${file.name} is indexed (${chunks} passages). New uploads can take a few seconds to become searchable.` }));
    $('sources').textContent = 'Source passages for the latest answer appear here.';
    ready(file.name);
  } catch (err) {
    $('status').textContent = `Upload failed: ${err.message}`;
    setReady(Boolean(localStorage.getItem('doc')));
  }
  $('pick').disabled = false;
  $('file').value = '';
};

function showSources(sources) {
  $('sources').replaceChildren(...sources.map((s) => {
    const card = el('article', { id: `src-${s.ref}` });
    card.append(el('h2', { textContent: `Passage ${s.ref}` }), el('p', { textContent: s.text }));
    return card;
  }));
}

function highlight(ref) {
  document.querySelectorAll('article').forEach((a) => a.classList.toggle('on', a.id === `src-${ref}`));
  $(`src-${ref}`)?.scrollIntoView({ block: 'nearest' });
}

$('ask').onsubmit = async (e) => {
  e.preventDefault();
  const question = $('question').value.trim();
  if (!question) return;
  const box = el('div', { className: 'a', textContent: 'Searching the document…' });
  $('log').append(el('p', { className: 'q', textContent: question }), box);
  $('question').value = '';
  setReady(false);
  $('pick').disabled = true;
  try {
    const { answer, sources: texts } = await api('/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    const sources = texts.map((text, i) => ({ ref: i + 1, text }));
    box.textContent = answer;
    sources.forEach((s) => box.append(el('button', { type: 'button', className: 'cite', textContent: s.ref, onclick: () => highlight(s.ref) })));
    showSources(sources);
  } catch (err) {
    box.className = 'a err';
    box.textContent = `Couldn't get an answer: ${err.message}`;
    $('question').value = question;
  }
  setReady(true);
  $('pick').disabled = false;
  $('log').scrollTop = $('log').scrollHeight;
};
