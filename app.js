(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 120) : ms));

  /* ---------- torn paper edges (seeded value noise) ---------- */
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const edge = (n, amp) => {
    const knots = Array.from({ length: Math.ceil(n / 4) + 2 }, () => rnd());
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / 4, k = Math.floor(t), f = t - k, s = f * f * (3 - 2 * f);
      const smooth = knots[k] * (1 - s) + knots[k + 1] * s;
      return (smooth * 0.7 + rnd() * 0.3) * amp;
    });
  };
  const tornPath = (sides, amp, n = 56) => {
    const pts = [];
    const top = sides.includes('top') ? edge(n, amp) : null;
    const bottom = sides.includes('bottom') ? edge(n, amp) : null;
    if (top) top.forEach((y, i) => pts.push(`${(i / n) * 100}% ${y.toFixed(1)}px`));
    else pts.push('0% 0%', '100% 0%');
    if (bottom) bottom.forEach((y, i) => pts.push(`${100 - (i / n) * 100}% calc(100% - ${y.toFixed(1)}px)`));
    else pts.push('100% 100%', '0% 100%');
    return `polygon(${pts.join(', ')})`;
  };
  $$('[data-torn]').forEach((el) => {
    const sides = el.dataset.torn;
    const img = $(':scope > img', el);
    if (img) { img.style.clipPath = tornPath(sides, 9); return; }
    const fringe = document.createElement('div');
    const face = document.createElement('div');
    fringe.className = 'torn-fringe';
    face.className = 'torn-face';
    const path = tornPath(sides, 10);
    face.style.clipPath = path;
    fringe.style.clipPath = path;
    fringe.style.transform = 'translate(0.8px, 1.6px)';
    el.prepend(fringe, face);
    el.classList.add('is-torn');
  });

  /* ---------- scenes ---------- */
  const scenes = $$('.scene');
  const bar = $('.bar');
  const back = $('[data-back]');
  const stepEl = $('[data-step]');
  let current = 0;
  let busy = false;

  back.hidden = false;
  const go = (i) => {
    if (i < 0 || i >= scenes.length || i === current) return;
    scenes.forEach((s, n) => {
      s.classList.toggle('is-active', n === i);
      s.classList.toggle('is-past', n < i);
      s.setAttribute('aria-hidden', n === i ? 'false' : 'true');
      s.inert = n !== i;
    });
    current = i;
    stepEl.textContent = i + 1;
    bar.classList.toggle('is-on', i > 0);
    scenes[i].scrollTop = 0;
    const head = $('h1, h2', scenes[i]);
    if (head) {
      head.setAttribute('tabindex', '-1');
      setTimeout(() => head.focus({ preventScroll: true }), calm ? 0 : 500);
    }
  };
  scenes.forEach((s, n) => { s.inert = n !== 0; s.setAttribute('aria-hidden', n === 0 ? 'false' : 'true'); });
  requestAnimationFrame(() => requestAnimationFrame(() => scenes[0].classList.add('is-active')));

  $$('[data-next]').forEach((b) => b.addEventListener('click', () => go(current + 1)));
  back.addEventListener('click', () => go(current - 1));
  document.addEventListener('keydown', (e) => {
    if ($('[data-lightbox]').open || e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight' && current > 0 && current < scenes.length - 1) go(current + 1);
    if (e.key === 'ArrowLeft' && current > 0) go(current - 1);
  });

  /* ---------- 1 · envelope ---------- */
  const envelope = $('.envelope');
  const openEnvelope = async () => {
    if (busy) return;
    busy = true;
    envelope.classList.add('is-open');
    await wait(520);
    envelope.classList.add('is-flapped');
    await wait(1250);
    go(1);
    busy = false;
  };
  $$('[data-open]').forEach((b) => b.addEventListener('click', openEnvelope));

  /* ---------- 3 · photo stack ---------- */
  const stack = $('[data-stack]');
  const tilt = [-5, 4, -2, 6, -3, 2, -6];
  const layout = () => {
    const cards = $$('[data-photo]', stack);
    cards.forEach((c, n) => {
      const top = n === cards.length - 1;
      c.style.setProperty('--r', `${tilt[n % tilt.length] * (top ? 0.4 : 1)}deg`);
      c.style.zIndex = n + 1;
      c.tabIndex = top ? 0 : -1;
      c.setAttribute('aria-hidden', top ? 'false' : 'true');
      if (top) c.setAttribute('aria-label', `${$('img', c).alt}. Buidl aufmacha.`);
    });
  };
  layout();

  const topCard = () => $$('[data-photo]', stack).at(-1);
  const throwCard = async (card, dir) => {
    card.style.transform = `translate(${dir * 140}%, -6%) rotate(${dir * 24}deg)`;
    card.style.opacity = '0';
    await wait(420);
    card.classList.add('is-dragging');
    stack.prepend(card);
    card.style.transform = '';
    card.style.opacity = '';
    layout();
    card.getBoundingClientRect();
    card.classList.remove('is-dragging');
  };

  let drag = null;
  stack.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('[data-photo]');
    if (!card || card !== topCard()) return;
    drag = { card, x: e.clientX, y: e.clientY, dx: 0, dy: 0, id: e.pointerId };
    card.setPointerCapture(e.pointerId);
    card.classList.add('is-dragging');
  });
  stack.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    drag.card.style.transform = `translate(${drag.dx}px, ${drag.dy * 0.4}px) rotate(${drag.dx / 18}deg)`;
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { card, dx, dy } = drag;
    drag = null;
    card.classList.remove('is-dragging');
    if (Math.abs(dx) > 90) throwCard(card, Math.sign(dx));
    else {
      card.style.transform = '';
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6 && e.type === 'pointerup') openLightbox(card);
    }
  };
  stack.addEventListener('pointerup', endDrag);
  stack.addEventListener('pointercancel', endDrag);
  stack.addEventListener('keydown', (e) => {
    const card = e.target.closest('[data-photo]');
    if (!card) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(card); }
  });
  let flipSide = -1;
  $('[data-shuffle]').addEventListener('click', () => { flipSide *= -1; throwCard(topCard(), flipSide); });

  /* ---------- lightbox ---------- */
  const box = $('[data-lightbox]');
  const boxImg = document.createElement('img');
  function openLightbox(card) {
    const img = $('img', card);
    boxImg.src = img.currentSrc || img.src;
    boxImg.alt = img.alt;
    if (!boxImg.isConnected) $('[data-lightbox-fig]').prepend(boxImg);
    box.showModal();
  }
  $('[data-lightbox-close]').addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });

  /* ---------- 4 · reasons ---------- */
  $$('.flip').forEach((f) => f.addEventListener('click', () => {
    f.setAttribute('aria-pressed', f.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
  }));

  /* ---------- 5 · the question ---------- */
  const ask = $('[data-ask]');
  const yes = $('[data-yes]');
  const no = $('[data-no]');
  const answer = $('[data-answer]');
  const hearts = $('[data-hearts]');
  /* The "Na" button can never be pressed: it jumps to a random spot anywhere on the screen. */
  const noLines = ['Na', 'Echt?', 'Wirklich ned?', 'Hanna, bittschee', "Probier's no amoi"];
  let dodges = 0;
  let tx = 0, ty = 0;
  let lastJump = 0;
  const jump = (px, py) => {
    if (ask.classList.contains('is-yes') || performance.now() - lastJump < 160) return;
    lastJump = performance.now();
    dodges += 1;
    no.textContent = noLines[dodges % noLines.length];
    // measure the button's resting spot with no transform, so a jump mid-animation cannot drift
    const prev = no.style.transform;
    no.style.transition = 'none';
    no.style.transform = 'none';
    const r = no.getBoundingClientRect();
    const baseX = r.left, baseY = r.top;
    no.style.transform = prev;
    no.getBoundingClientRect();
    no.style.transition = '';
    const pad = 16;
    const top = $('.bar').offsetHeight + pad;
    const maxX = Math.max(pad, innerWidth - r.width - pad);
    const maxY = Math.max(top, innerHeight - r.height - pad);
    const cx = px ?? baseX + tx + r.width / 2, cy = py ?? baseY + ty + r.height / 2;
    let x = pad, y = top;
    for (let tries = 0; tries < 16; tries++) {
      x = pad + rnd() * (maxX - pad);
      y = top + rnd() * (maxY - top);
      if (Math.hypot(x + r.width / 2 - cx, y + r.height / 2 - cy) > Math.min(innerWidth, innerHeight) * 0.4) break;
    }
    tx = x - baseX; ty = y - baseY;
    no.style.transform = `translate(${tx.toFixed(0)}px, ${ty.toFixed(0)}px) rotate(${((rnd() - 0.5) * 14).toFixed(1)}deg)`;
  };
  const resetNo = () => { tx = 0; ty = 0; dodges = 0; no.textContent = noLines[0]; no.style.transform = ''; };
  no.addEventListener('pointerenter', (e) => jump(e.clientX, e.clientY));
  no.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(e.clientX, e.clientY); });
  no.addEventListener('click', (e) => { e.preventDefault(); lastJump = 0; jump(); });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || current !== scenes.length - 1) return;
    const r = no.getBoundingClientRect();
    const near = 70;
    if (e.clientX > r.left - near && e.clientX < r.right + near && e.clientY > r.top - near && e.clientY < r.bottom + near) jump(e.clientX, e.clientY);
  });
  addEventListener('resize', resetNo);

  const colours = ['var(--color-accent-3)', 'var(--color-accent)', 'var(--color-mint)', 'var(--color-sugar)', 'var(--color-accent-3)', 'var(--color-sand)'];
  const rain = () => {
    if (calm) return;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 48; i++) {
      const h = document.createElement('span');
      h.className = 'heart';
      h.style.setProperty('--x', `${(rnd() * 100).toFixed(1)}%`);
      h.style.setProperty('--d', `${(2.8 + rnd() * 2.6).toFixed(2)}s`);
      h.style.setProperty('--delay', `${(rnd() * 1.6).toFixed(2)}s`);
      h.style.setProperty('--drift', `${((rnd() - 0.5) * 220).toFixed(0)}px`);
      h.style.setProperty('--spin', `${((rnd() - 0.5) * 540).toFixed(0)}deg`);
      h.style.setProperty('--heart-c', colours[i % colours.length]);
      frag.append(h);
    }
    hearts.append(frag);
    setTimeout(() => { hearts.textContent = ''; }, 7000);
  };

  function sayYes() {
    answer.hidden = false;
    answer.getBoundingClientRect();
    ask.classList.add('is-yes');
    rain();
    setTimeout(() => $('h2', answer).focus({ preventScroll: true }), calm ? 0 : 700);
  }
  yes.addEventListener('click', sayYes);

  $('[data-restart]').addEventListener('click', () => {
    go(0);
    setTimeout(() => {
      ask.classList.remove('is-yes');
      answer.hidden = true;
      resetNo();
      envelope.classList.remove('is-open', 'is-flapped');
      $$('.flip').forEach((f) => f.setAttribute('aria-pressed', 'false'));
    }, 800);
  });
})();
