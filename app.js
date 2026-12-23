import { CONFIG } from './config.js';

// ---------- Les phrases et leurs cotes (points gagnés si ça arrive) ----------
const PHRASES = [
  [1, 'Taty : « Vous avez entendu parler de Lisnard ? / Vous en pensez quoi de Lisnard ? » « Moi je le trouve pas mal… »', 4],
  [2, 'Petite bite / petit zizi', 3],
  [3, '« C\'est pas un… de pédé ! »', 4],
  [4, 'Accent africain', 1],
  [5, 'Sujet Canon français', 2.5],
  [6, 'Réflexion d\'un cousin sur le chômage de Guillaume', 3],
  [7, 'Réflexion GP / cousins sur le poids de G', 3],
  [8, 'Quelqu\'un propose des huîtres à Laurine', 2],
  [9, 'G refuse l\'apéro', 2.5],
  [10, 'Annabelle disparaît 30 min', 2],
  [11, 'Remarques des cousins sur les études de Charlotte', 2.5],
  [12, 'Remarque sur la vaccination grippe de Renan', 3.5],
  [13, '« Mélenchon, il fait peur »', 2],
  [14, 'Remarque vestimentaire à Alric', 2],
  [15, 'Remarque sur les cheveux de Renan', 2],
  [16, 'Violence des jeux vidéo', 3],
  [17, 'Paul : « Pense à ceux qui n\'ont rien. »', 4],
  [18, 'GP : « Tous ces cadeaux, ça m\'écœure. »', 4],
  [19, 'Del : « Moi étant seule… »', 2],
  [20, 'Pacôme donne son avis', 5],
  [21, 'Pacôme débat', 10],
  [22, 'Paul sort une saloperie sur quelqu\'un de la famille', 3.5],
  [23, 'Truc raciste sur Teddy Riner', 6],
  [24, 'Remarque à Alric sur la cigarette', 2.5],
  [25, 'GP : « Une flûte de champagne, ça va pas te tuer »', 3],
  [26, 'Remarque raciste', 1.5],
  [27, 'Remarque homophobe', 1.5],
  [28, 'Remarque misogyne', 1.5],
  [30, 'Nan Nan se plaint qu\'on parle toujours politique à table', 3],
  [31, 'Papa revient sur un sujet dont on parlait 30 min avant', 2.5],
].map(([id, text, cote]) => ({ id, text, cote }));
const BY_ID = Object.fromEntries(PHRASES.map(p => [p.id, p]));
const NB = 10;
const END = new Date(2026, 11, 28, 0, 0, 0); // fin du séjour : 27/12 à minuit

// ---------- Stockage : Firebase si configuré, sinon ce navigateur ----------
let fb = null;
const subs = [];
let local = {};
async function initStore() {
  if (CONFIG.apiKey && CONFIG.databaseURL) {
    const v = '10.12.2';
    const app = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-app.js`);
    const d = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-database.js`);
    fb = { d, db: d.getDatabase(app.initializeApp(CONFIG)) };
    d.onValue(d.ref(fb.db, 'bingo'), s => { state = s.val() || {}; render(); },
      () => toast('Connexion impossible à la base de données'));
  } else {
    try { local = JSON.parse(localStorage.getItem('bingo-test') || '{}'); } catch { local = {}; }
    state = local; render();
    $('#mode').hidden = false;
  }
}
function save(path, val) {
  if (fb) return fb.d.set(fb.d.ref(fb.db, 'bingo/' + path), val);
  const keys = path.split('/'); let o = local;
  keys.slice(0, -1).forEach(k => o = o[k] ??= {});
  if (val === null) delete o[keys.at(-1)]; else o[keys.at(-1)] = val;
  try { localStorage.setItem('bingo-test', JSON.stringify(local)); } catch {}
  state = local; render();
  return Promise.resolve();
}

// ---------- Outils ----------
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const keyOf = name => name.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ended = () => new Date() >= END;
let state = {};
let me = null;
try { me = localStorage.getItem('bingo-moi'); } catch {}
let draft = new Set();
let view = 'paris';

const players = () => Object.entries(state.players || {}).map(([k, p]) => ({ key: k, ...p, picks: (p.picks || []).filter(id => BY_ID[id]) }));
const isDone = id => !!(state.done && state.done[id]);
const score = p => p.picks.filter(isDone).reduce((s, id) => s + BY_ID[id].cote, 0);
function ranking() {
  return players().filter(p => p.picks.length)
    .map(p => ({ ...p, pts: score(p), won: p.picks.filter(isDone) }))
    .sort((a, b) => b.pts - a.pts || b.won.length - a.won.length || a.name.localeCompare(b.name));
}

let tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }

// ---------- Affichage ----------
function render() {
  const done = PHRASES.filter(p => isDone(p.id)).length;
  $('#stat').textContent = ended()
    ? `Séjour terminé · ${done} phrase${done > 1 ? 's' : ''} sur ${PHRASES.length} réalisée${done > 1 ? 's' : ''}`
    : `Jusqu'au 27 décembre · ${done} sur ${PHRASES.length} déjà arrivée${done > 1 ? 's' : ''}`;
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === view));
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== 'v-' + view);
  if (view === 'paris') renderParis();
  if (view === 'liste') renderListe();
  if (view === 'classement') renderClassement();
}

function renderParis() {
  const el = $('#v-paris');
  if (!me) {
    el.innerHTML = `<form id="login" class="card">
      <h2>Qui joue ?</h2>
      <p>Écris ton prénom pour faire tes ${NB} paris. Sur un autre téléphone, réécris le même prénom pour retrouver ton ticket.</p>
      <label for="nom">Ton prénom</label>
      <div class="row"><input id="nom" maxlength="24" autocomplete="given-name" required placeholder="Ex. Charlotte"><button class="btn">Entrer</button></div>
    </form>`;
    return;
  }
  const p = (state.players || {})[keyOf(me)];
  const picks = (p?.picks || []).filter(id => BY_ID[id]);
  if (picks.length) {
    const won = picks.filter(isDone);
    const pts = won.reduce((s, id) => s + BY_ID[id].cote, 0);
    const max = picks.reduce((s, id) => s + BY_ID[id].cote, 0);
    el.innerHTML = `<div class="ticket">
      <div class="thead"><div><small>Ticket de</small><h2>${esc(p.name)}</h2></div>
        <div class="big"><b>${fmt(pts)}</b><small>points sur ${fmt(max)} possibles</small></div></div>
      <ol class="slip">${picks.map(id => { const q = BY_ID[id], d = isDone(id); return `<li class="${d ? 'ok' : ''}">
        <span class="mark">${d ? '✓' : ''}</span><span class="txt">${esc(q.text)}</span><span class="cote">${fmt(q.cote)}</span></li>`; }).join('')}</ol>
      <p class="foot">${won.length} pari${won.length > 1 ? 's' : ''} gagné${won.length > 1 ? 's' : ''} sur ${NB}. Tes paris sont validés et ne peuvent plus changer.</p>
    </div>
    <p class="switch">Pas ${esc(p.name)} ? <button class="link" data-act="logout">Changer de joueur</button></p>`;
    return;
  }
  if (ended()) {
    el.innerHTML = `<div class="card"><h2>Trop tard, ${esc(me)}</h2><p>Le séjour est terminé : on ne peut plus parier. Va voir le classement !</p>
      <p class="switch"><button class="link" data-act="logout">Changer de joueur</button></p></div>`;
    return;
  }
  const n = draft.size;
  const pot = [...draft].reduce((s, id) => s + BY_ID[id].cote, 0);
  el.innerHTML = `<div class="pickhead">
      <div><h2>${esc(me)}, choisis tes ${NB} paris</h2><p>Plus la cote est haute, plus c'est rare… et plus ça rapporte de points.</p></div>
      <button class="link" data-act="logout">Changer de joueur</button></div>
    <ul class="grid">${PHRASES.map(q => { const on = draft.has(q.id); return `<li><button class="pick${on ? ' on' : ''}" data-pick="${q.id}" aria-pressed="${on}" ${!on && n >= NB ? 'disabled' : ''}>
      <span class="txt">${esc(q.text)}</span><span class="cote">${fmt(q.cote)}</span></button></li>`; }).join('')}</ul>
    <div class="bar"><div><b>${n} / ${NB}</b> paris · jusqu'à <b>${fmt(pot)}</b> points</div>
      <button class="btn" data-act="valider" ${n === NB ? '' : 'disabled'}>Valider mes ${NB} paris</button></div>`;
}

function renderListe() {
  const bettors = id => players().filter(p => p.picks.includes(id)).map(p => p.name);
  $('#v-liste').innerHTML = `<div class="pickhead"><div><h2>Ce qui est arrivé</h2>
    <p>Coche une phrase dès qu'elle se produit. ${ended() ? 'Le séjour est terminé : la liste est figée.' : 'Tout le monde peut cocher ou décocher.'}</p></div></div>
    <ul class="list">${PHRASES.map(q => { const d = state.done?.[q.id]; const b = bettors(q.id); return `<li class="${d ? 'ok' : ''}">
      <label><input type="checkbox" data-done="${q.id}" ${d ? 'checked' : ''} ${ended() ? 'disabled' : ''}>
      <span class="txt">${esc(q.text)}<small>${d ? `Coché par ${esc(d.by)} le ${esc(new Date(d.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }))}` : ''}${b.length ? `${d ? ' · ' : ''}Parié par ${b.map(esc).join(', ')}` : ''}</small></span>
      <span class="cote">${fmt(q.cote)}</span></label></li>`; }).join('')}</ul>`;
}

function renderClassement() {
  const r = ranking();
  const el = $('#v-classement');
  if (!r.length) { el.innerHTML = `<div class="card"><h2>Personne n'a encore parié</h2><p>Le classement apparaîtra dès que quelqu'un aura validé ses ${NB} paris.</p></div>`; return; }
  const top = r[0].pts;
  el.innerHTML = `${ended() && top > 0 ? `<div class="winner"><small>Vainqueur du bingo</small><h2>${esc(r.filter(p => p.pts === top).map(p => p.name).join(' et '))}</h2><p>${fmt(top)} points</p></div>` : `<div class="pickhead"><div><h2>Classement</h2><p>Mis à jour en direct à chaque phrase cochée.</p></div></div>`}
    <ol class="rank">${r.map((p, i) => `<li><span class="pos">${r.findIndex(x => x.pts === p.pts) + 1}</span>
      <div class="who"><b>${esc(p.name)}</b><small>${p.won.length} / ${NB} réussi${p.won.length > 1 ? 's' : ''}</small>
        <div class="meter"><i style="width:${top ? (p.pts / top) * 100 : 0}%"></i></div>
        ${p.won.length ? `<ul class="chips">${p.won.map(id => `<li>${esc(BY_ID[id].text)} <b>${fmt(BY_ID[id].cote)}</b></li>`).join('')}</ul>` : ''}</div>
      <span class="pts">${fmt(p.pts)}<small>pts</small></span></li>`).join('')}</ol>`;
}

// ---------- Actions ----------
document.addEventListener('submit', e => {
  if (e.target.id !== 'login') return;
  e.preventDefault();
  const name = $('#nom').value.trim();
  if (!keyOf(name)) return toast('Écris un prénom');
  me = name;
  try { localStorage.setItem('bingo-moi', me); } catch {}
  const p = state.players?.[keyOf(name)];
  if (p) me = p.name;
  draft = new Set();
  render();
});

document.addEventListener('click', async e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.v) { view = t.dataset.v; render(); window.scrollTo(0, 0); }
  if (t.dataset.pick) {
    const id = +t.dataset.pick;
    draft.has(id) ? draft.delete(id) : draft.add(id);
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }
  if (t.dataset.act === 'logout') { me = null; draft = new Set(); try { localStorage.removeItem('bingo-moi'); } catch {} render(); }
  if (t.dataset.act === 'valider') $('#confirm').showModal();
  if (t.dataset.act === 'oui') {
    $('#confirm').close();
    const k = keyOf(me);
    if (state.players?.[k]?.picks?.length) return toast('Ce prénom a déjà un ticket');
    try { await save('players/' + k, { name: me, picks: [...draft].sort((a, b) => a - b), at: Date.now() }); draft = new Set(); toast('Paris validés, bonne chance !'); }
    catch { toast('Échec de l\'enregistrement, réessaie'); }
  }
  if (t.dataset.act === 'non') $('#confirm').close();
});

document.addEventListener('change', async e => {
  const id = e.target.dataset.done;
  if (!id || ended()) return;
  try { await save('done/' + id, e.target.checked ? { by: me || 'quelqu\'un', at: Date.now() } : null); }
  catch { toast('Échec de l\'enregistrement, réessaie'); e.target.checked = !e.target.checked; }
});

render();
initStore().catch(() => toast('Connexion impossible à la base de données'));
