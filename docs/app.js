import { Session } from './session.js';
import { CaptionPacer } from './pace.js';
import { cleanKey } from './speech.js';
import { scanSetup } from './pair.js';
import { remember, restore } from './storage.js';

const $ = id => document.getElementById(id);
const root = document.documentElement;
const store = (name, value) => {
  try {
    if (value === undefined) return localStorage.getItem('minbar.' + name);
    localStorage.setItem('minbar.' + name, value);
  } catch { /* Preferences remain usable without storage. */ }
};

for (const wave of document.querySelectorAll('.wave')) {
  for (const h of [4,6,10,8,15,9,18,23,14,11,27,16,33,48,31,14,23,45,63,36,23,47,28,15,10]) {
    const bar = document.createElement('i');
    bar.style.height = 'calc(var(--size) * ' + h / 130 + ')';
    wave.append(bar);
  }
}

function night(on) {
  root.classList.toggle('dark', on);
  $('theme').setAttribute('aria-pressed', String(on));
  document.querySelector('meta[name=theme-color]').content = on ? '#0a2024' : '#d0e6df';
}
night(store('night') === 'true');
$('theme').onclick = () => {
  night(!root.classList.contains('dark'));
  store('night', root.classList.contains('dark'));
};

const target = $('target');
target.value = store('language') === 'en' ? 'en' : 'fr';
target.onchange = () => store('language', target.value);

const sizes = document.querySelectorAll('[data-size]');
function resize(size) {
  root.dataset.size = size;
  sizes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
  if (!$('reader').hidden && $('latest').hidden) follow();
}
sizes.forEach(b => b.onclick = () => { resize(b.dataset.size); store('size', b.dataset.size); });
resize(store('size') || 'medium');

let key = '', saved = false, setup = false, session, sample, timer, wake;
let elapsed = 0, since, line, finalText, tentative, pacer;
const lowDelay = $('lowDelay');
lowDelay.checked = store('lowDelay') !== 'false';
lowDelay.onchange = () => {
  store('lowDelay', lowDelay.checked);
  pacer?.setLowDelay(lowDelay.checked);
};
$('start').disabled = $('settings').disabled = true;
restore().then(value => {
  key = cleanKey(value);
  saved = !!key;
}).catch(() => {}).finally(() => { $('start').disabled = $('settings').disabled = false; });

function settings(first = false) {
  setup = first;
  $('timing').hidden = first;
  $('title').textContent = first ? 'Connect Soniox' : 'Settings';
  $('save').textContent = first ? 'Start listening' : 'Done';
  $('key').placeholder = key ? 'Key added ••••••••' : 'Paste your key';
  $('remember').checked = saved;
  $('access').hidden = !!session || !!sample;
  $('forget').hidden = !key;
  $('scanState').hidden = true;
  $('problem').hidden = true;
  $('prefs').showModal();
}
$('settings').onclick = () => settings();
$('close').onclick = () => $('prefs').close();
$('prefs').onclose = () => { stopCamera(); $('key').value = ''; };
let camera;
function stopCamera() {
  camera?.abort();
  camera = undefined;
  $('access').classList.remove('scanning');
  $('camera').hidden = $('scanState').hidden = true;
  $('scan').textContent = 'Scan setup QR';
  $('forget').hidden = !key;
}
$('scan').onclick = async () => {
  if (camera) return stopCamera();
  camera = new AbortController();
  const {signal} = camera;
  $('access').classList.add('scanning');
  $('forget').hidden = $('problem').hidden = true;
  $('camera').hidden = $('scanState').hidden = false;
  $('scan').textContent = 'Cancel scan';
  $('scanState').textContent = 'Point the camera at your private Minbar setup QR. Scanning stays on this device.';
  try {
    const scanned = await scanSetup($('camera'), signal);
    if (signal.aborted) return;
    stopCamera();
    $('key').value = scanned;
    $('remember').checked = true;
    $('scanState').textContent = 'Key scanned. Continue to save it on this device.';
    $('scanState').hidden = false;
    $('save').scrollIntoView({block:'nearest'});
  } catch (error) {
    if (signal.aborted) return;
    stopCamera();
    problem(error.name === 'NotAllowedError' ? 'Allow camera access to scan your setup QR.' : 'Could not scan the setup QR. Check the camera and try again.');
  }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && camera) stopCamera(); });
window.addEventListener('pagehide', stopCamera);
$('prefs').onclick = e => {
  if (e.target !== $('prefs')) return;
  const r = $('prefs').getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('prefs').close();
};
function problem(text) {
  $('problem').textContent = text;
  $('problem').hidden = false;
}
$('forget').onclick = async () => {
  try { if (saved) await remember(''); }
  catch { return problem('Could not clear the key. Clear site data for this app.'); }
  key = '';
  saved = false;
  $('key').value = '';
  $('key').placeholder = 'Paste your key';
  $('remember').checked = false;
  $('forget').hidden = true;
};
$('save').onclick = async () => {
  if ($('access').hidden) return $('prefs').close();
  const next = cleanKey($('key').value) || key;
  if ((setup && !next) || /\s/.test(next)) return problem('Paste a valid Soniox API key first.');
  const persist = !!next && $('remember').checked;
  const changed = saved !== persist || (persist && next !== key);
  if (changed) {
    $('save').disabled = true;
    try { await remember(persist ? next : ''); }
    catch { return problem('Device storage unavailable. Try without remembering the key.'); }
    finally { $('save').disabled = false; }
  }
  saved = persist;
  key = next;
  if (!$('prefs').open) return;
  $('prefs').close();
  if (setup) start();
};

const scroll = $('scroll');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lastScroll = 0;
function follow(smooth = false) {
  $('latest').hidden = true;
  scroll.scrollTo({top:scroll.scrollHeight, behavior:smooth && !reducedMotion.matches ? 'smooth' : 'auto'});
  lastScroll = scroll.scrollTop;
}
scroll.onscroll = () => {
  const distance = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight;
  if (distance < 12) $('latest').hidden = true;
  else if (scroll.scrollTop < lastScroll) $('latest').hidden = false;
  lastScroll = scroll.scrollTop;
};
$('latest').onclick = () => follow();
function paragraph() {
  line = document.createElement('p');
  finalText = document.createTextNode('');
  tentative = document.createElement('span');
  tentative.className = 'pending';
  line.append(finalText, tentative);
  $('captions').append(line);
}
function write({final, pending}) {
  if (!line && !final && !pending) return;
  $('waiting').hidden = true;
  if (!line) paragraph();
  tentative.textContent = '';
  if (finalText.length > 190 && /[.!?]["’”]?\s*$/.test(finalText.data) && (final || pending)) paragraph();
  const prefix = finalText.length ? final : final.trimStart();
  finalText.appendData(prefix);
  tentative.textContent = finalText.length ? pending : pending.trimStart();
  if ($('latest').hidden && scroll.scrollHeight > scroll.scrollTop + scroll.clientHeight + 1) follow(true);
}
function clock() {
  const seconds = Math.floor((elapsed + (since ? Date.now() - since : 0)) / 1000);
  const pad = n => String(n).padStart(2,'0');
  $('clock').textContent = pad(Math.floor(seconds/60)) + ':' + pad(seconds%60);
}
function ready() {
  since = Date.now();
  clock();
  timer = setInterval(clock, 1000);
  $('state').textContent = sample ? 'Sample captions' : 'Listening';
  $('indicator').hidden = !!sample;
  $('waiting').textContent = 'Waiting for speech…';
}
async function keepAwake() {
  try {
    const current = await navigator.wakeLock?.request('screen');
    if (session) wake = current;
    else await current?.release();
  } catch { /* May be unavailable in Low Power Mode. */ }
}
function prepare(demo) {
  pacer = new CaptionPacer(write, lowDelay.checked);
  $('captions').lang = target.value;
  scroll.setAttribute('aria-label', target.value === 'fr' ? 'French captions' : 'English captions');
  $('home').hidden = true;
  $('reader').hidden = false;
  root.classList.add('reading');
  $('resume').hidden = $('done').hidden = $('notice').hidden = true;
  $('stop').hidden = $('stop').disabled = false;
  $('stopLabel').textContent = demo ? 'End sample' : 'Stop listening';
  $('state').textContent = 'Starting microphone…';
  $('waiting').textContent = 'Allow microphone access to begin.';
  $('stop').focus({preventScroll:true});
  clock();
  follow();
}
function end(message = '') {
  if (since) elapsed += Date.now() - since;
  since = undefined;
  clearInterval(timer);
  clock();
  wake?.release().catch(() => {});
  wake = undefined;
  $('indicator').hidden = true;
  $('stop').disabled = true;
  $('state').textContent = 'Finishing…';
  if (sample) {
    clearInterval(sample);
    pacer.finish();
    complete(message);
  } else {
    pacer.drain(() => complete(message));
  }
}
function complete(message) {
  pacer = undefined;
  session = undefined;
  $('stop').hidden = $('indicator').hidden = true;
  $('done').hidden = false;
  $('resume').hidden = !!sample;
  $('state').textContent = sample ? 'Sample ended' : (message ? 'Paused' : 'Stopped');
  $('waiting').textContent = message ? '' : 'No speech detected.';
  $('notice').textContent = message;
  $('notice').hidden = !message;
  if (line) tentative.textContent = '';
  line = undefined;
  sample = undefined;
}

function start() {
  if (!key) return settings(true);
  if (session || sample) return;
  prepare(false);
  session = new Session({
    status: text => { $('state').textContent = text; },
    lowDelay: () => lowDelay.checked,
    ready, write: packet => pacer.push(packet), end
  });
  session.start(key, target.value);
  keepAwake();
}
$('start').onclick = $('resume').onclick = start;
$('stop').onclick = () => {
  if (sample) return end();
  $('stop').disabled = true;
  session?.stop();
};
$('done').onclick = () => {
  $('reader').hidden = true;
  $('home').hidden = false;
  root.classList.remove('reading');
  elapsed = 0;
  finalText = tentative = undefined;
  $('captions').replaceChildren($('waiting'));
  $('waiting').hidden = false;
  $('start').focus({preventScroll:true});
};

$('sample').onclick = () => {
  prepare(true);
  const text = target.value === 'fr'
    ? 'Louange à Allah. Nous Lui demandons aide et pardon. '
    + 'Mes chers frères et sœurs, souvenez-vous d’un geste de bonté que quelqu’un a eu envers vous sans rien attendre en retour. '
    + 'Peut-être était-ce un voisin qui vous a apporté un repas ou un ami qui vous a écouté quand vous aviez besoin de parler. '
    + 'Un petit geste peut apporter un grand réconfort. En quittant la mosquée aujourd’hui, pensons à une personne que nous pouvons aider.'
    : 'All praise is due to Allah. We ask Him for help and forgiveness. '
    + 'My dear brothers and sisters, think of a time when someone showed you kindness without expecting anything in return. '
    + 'Perhaps it was a neighbour who brought you food, or a friend who listened when you needed someone to talk to. '
    + 'A small act can bring great comfort. As we leave the mosque today, let us think of one person we can help.';
  const words = text.split(' ');
  function nextPhrase() {
    if (!words.length) return end();
    pacer.push({final:' ' + words.splice(0,6).join(' '), pending:''});
  }
  sample = setInterval(nextPhrase, 1360);
  nextPhrase();
  ready();
};

window.addEventListener('offline', () => session?.finish('Offline. Reconnect and tap Resume.'));
function pause() { session?.finish('Keep Minbar open and your screen unlocked. Tap Resume to continue.'); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', pause);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
