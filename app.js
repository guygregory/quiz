const KEYS = ['A', 'B', 'C', 'D'];

const state = {
  questions: [], teams: [], teamColors: {}, scores: {}, idx: 0, revealed: false,
  timerMax: 30, soundEffects: true, ai: false, timer: null, remaining: 0
};

const $ = (id) => document.getElementById(id);

let countdownSound = new Audio('media/mixkit-start-countdown-927.wav');
countdownSound.addEventListener('error', () => { countdownSound = null; });

let applauseSound = new Audio('media/mixkit-medium-size-crowd-applause-485.wav');
applauseSound.addEventListener('error', () => { applauseSound = null; });

function playSound(sound) {
  if (!state.soundEffects || !sound) return;
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

function stopSound(sound) {
  if (!sound) return;
  sound.pause();
  sound.currentTime = 0;
}

function stopSoundEffects() {
  [countdownSound, applauseSound].forEach(stopSound);
}

async function loadData() {
  try {
    const [qy, ty] = await Promise.all([
      fetch('questions.yaml').then(r => r.text()),
      fetch('teams.yaml').then(r => r.text())
    ]);
    const qdoc = jsyaml.load(qy), tdoc = jsyaml.load(ty);
    state.questions = (qdoc.questions || []).filter(q => q.options && Object.keys(q.options).length === 4 && q.correct);
    state.teams = (tdoc.teams || []).map(t => t.name);
    state.teamColors = {};
    (tdoc.teams || []).forEach(t => { if (t.colour) state.teamColors[t.name] = t.colour; });
    if (!state.questions.length || !state.teams.length) throw new Error('No questions/teams');
    state.teams.forEach(t => state.scores[t] = 0);
    renderChips();
  } catch (e) {
    const bar = $('loaderror');
    bar.hidden = false;
    bar.textContent = 'Could not load YAML files. Run via Live Server (not file://). ' + e.message;
  }
}

function renderChips() {
  const wrap = $('scorechips'); wrap.innerHTML = '';
  state.teams.forEach(t => {
    const c = document.createElement('button');
    c.className = 'chip';
    if (state.teamColors[t]) c.style.background = state.teamColors[t];
    c.innerHTML = `${t}<span class="pts">${state.scores[t]}</span>`;
    let clickTimer = null;
    c.onclick = () => {
      if (clickTimer) return;
      clickTimer = setTimeout(() => { clickTimer = null; state.scores[t]++; renderChips(); }, 220);
    };
    c.ondblclick = () => {
      clearTimeout(clickTimer); clickTimer = null;
      state.scores[t] = Math.max(0, state.scores[t] - 1); renderChips();
    };
    wrap.appendChild(c);
  });
}

function show(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === view));
  document.querySelector('.hostbtns').hidden = view === 'welcome' || view === 'suspense' || view === 'final';
  $('scorechips').classList.toggle('scores-hidden', view === 'suspense' || view === 'final');
}

function renderQuestion() {
  const q = state.questions[state.idx];
  state.revealed = false;
  $('qcount').textContent = `Question ${state.idx + 1} of ${state.questions.length}`;
  $('questionText').textContent = q.question;
  const a = $('answers'); a.className = 'answers'; a.innerHTML = '';
  KEYS.forEach(k => {
    const d = document.createElement('div');
    d.className = `ans ${k.toLowerCase()}`;
    d.innerHTML = `<span class="key">${k}</span><span>${q.options[k]}</span>`;
    a.appendChild(d);
  });
  $('revealBtn').disabled = false;
  $('revealBtn').hidden = false;
  $('showCorrectBtn').hidden = true;
  $('showCorrectBtn').classList.remove('ghost');
  $('showCorrectBtn').classList.add('primary');
  $('nextBtn').classList.remove('primary');
  $('nextBtn').classList.add('ghost');
  $('timerWrap').hidden = true;
  show('quiz');
  if (state.ai) speak(q.question);
}

function reveal() {
  if (state.revealed) return;
  state.revealed = true;
  const q = state.questions[state.idx];
  $('answers').classList.add('revealed');
  $('revealBtn').disabled = true;
  $('revealBtn').hidden = true;
  if (state.ai) speak(KEYS.map(k => `${k}: ${q.options[k]}`).join('. '));
  if (state.timerMax > 0) startTimer(); else highlight();
}

function startTimer() {
  state.remaining = state.timerMax;
  $('timer').classList.remove('low');
  $('timerWrap').hidden = false;
  $('showCorrectBtn').hidden = false;
  $('showCorrectBtn').classList.remove('primary');
  $('showCorrectBtn').classList.add('ghost');
  $('timer').textContent = state.remaining;
  state.timer = setInterval(() => {
    state.remaining--;
    $('timer').textContent = state.remaining;
    $('timer').classList.toggle('low', state.remaining <= 5);
    if (state.remaining === 8) playSound(countdownSound);
    if (state.remaining <= 0) {
      clearInterval(state.timer);
      $('showCorrectBtn').classList.remove('ghost');
      $('showCorrectBtn').classList.add('primary');
    }
  }, 1000);
}

function highlight() {
  clearInterval(state.timer);
  if (state.remaining > 0) stopSound(countdownSound);
  $('showCorrectBtn').hidden = true;
  $('nextBtn').classList.remove('ghost');
  $('nextBtn').classList.add('primary');
  const q = state.questions[state.idx];
  document.querySelectorAll('.ans').forEach((el, i) => {
    if (KEYS[i] === q.correct) el.classList.add('correct'); else el.classList.add('dim');
  });
}

function next() {
  clearInterval(state.timer);
  if (state.idx < state.questions.length - 1) { state.idx++; renderQuestion(); }
  else showSuspense();
}

function prev() {
  clearInterval(state.timer);
  if (state.idx > 0) { state.idx--; renderQuestion(); }
}

function showSuspense() {
  show('suspense');
}

function showFinal() {
  const ol = $('leaderboard'); ol.innerHTML = '';
  const topScore = Math.max(...state.teams.map(t => state.scores[t]));
  [...state.teams].sort((a, b) => state.scores[b] - state.scores[a])
    .forEach(t => {
      const li = document.createElement('li');
      if (state.scores[t] === topScore) li.classList.add('winner');
      if (state.teamColors[t]) li.style.borderLeft = `10px solid ${state.teamColors[t]}`;
      li.innerHTML = `<span>${t}</span><span>${state.scores[t]}</span>`;
      ol.appendChild(li);
    });
  show('final');
  playSound(applauseSound);
  startFireworks();
}

// ---- Fireworks particle effect ----
const fw = { canvas: null, ctx: null, raf: null, particles: [], launchTimer: null, w: 0, h: 0 };

function resizeFireworks() {
  if (!fw.canvas) return;
  fw.w = fw.canvas.width = window.innerWidth;
  fw.h = fw.canvas.height = window.innerHeight;
}

function spawnFirework(x, y) {
  const hue = Math.floor(Math.random() * 360);
  const count = 60 + Math.floor(Math.random() * 40);
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.2;
    const speed = 2 + Math.random() * 5;
    fw.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.008 + Math.random() * 0.012,
      hue: hue + Math.random() * 40 - 20,
      size: 1.5 + Math.random() * 2
    });
  }
}

function fireworksFrame() {
  const { ctx, w, h } = fw;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(10, 18, 48, 0.22)';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = fw.particles.length - 1; i >= 0; i--) {
    const p = fw.particles[i];
    p.vx *= 0.985;
    p.vy = p.vy * 0.985 + 0.04; // gravity
    p.x += p.vx;
    p.y += p.vy;
    p.life -= p.decay;
    if (p.life <= 0) { fw.particles.splice(i, 1); continue; }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = `hsla(${p.hue}, 100%, ${55 + p.life * 20}%, ${p.life})`;
    ctx.fill();
  }
  fw.raf = requestAnimationFrame(fireworksFrame);
}

function startFireworks() {
  if (!fw.canvas) {
    fw.canvas = $('fireworks');
    fw.ctx = fw.canvas.getContext('2d');
    window.addEventListener('resize', resizeFireworks);
  }
  stopFireworks();
  fw.canvas.hidden = false;
  resizeFireworks();
  const launch = () => {
    spawnFirework(fw.w * (0.15 + Math.random() * 0.7), fw.h * (0.15 + Math.random() * 0.45));
    fw.launchTimer = setTimeout(launch, 500 + Math.random() * 700);
  };
  launch();
  fw.raf = requestAnimationFrame(fireworksFrame);
}

function stopFireworks() {
  if (fw.raf) { cancelAnimationFrame(fw.raf); fw.raf = null; }
  if (fw.launchTimer) { clearTimeout(fw.launchTimer); fw.launchTimer = null; }
  fw.particles = [];
  if (fw.canvas) { fw.ctx.clearRect(0, 0, fw.w, fw.h); fw.canvas.hidden = true; }
}


function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

let scale = 1;
function setScale(d) { scale = Math.max(0.6, Math.min(2, scale + d)); document.documentElement.style.setProperty('--scale', scale); }

// Wire up
$('startBtn').onclick = () => { state.idx = 0; renderQuestion(); };
$('revealBtn').onclick = reveal;
$('showCorrectBtn').onclick = highlight;
$('nextBtn').onclick = next;
$('prevBtn').onclick = prev;
$('revealWinnerBtn').onclick = showFinal;
$('restartBtn').onclick = () => { stopFireworks(); state.teams.forEach(t => state.scores[t] = 0); renderChips(); state.idx = 0; renderQuestion(); };
$('textUp').onclick = () => setScale(0.1);
$('textDown').onclick = () => setScale(-0.1);
$('optionsBtn').onclick = () => $('optionsModal').hidden = false;
$('closeOptions').onclick = () => $('optionsModal').hidden = true;
$('timerSelect').onchange = e => state.timerMax = parseInt(e.target.value, 10);
$('soundToggle').onchange = e => { state.soundEffects = e.target.checked; if (!state.soundEffects) stopSoundEffects(); };
$('aiToggle').onchange = e => state.ai = e.target.checked;
$('hcToggle').onchange = e => document.body.classList.toggle('hc-answers', e.target.checked);
document.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); state.revealed ? next() : reveal(); }
});

loadData();
show('welcome');
