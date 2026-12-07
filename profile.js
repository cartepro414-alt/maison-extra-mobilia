'use strict';

/* Adapted generic behaviors from CartePro starter 0.7 (preferences, motion pause, theme accent). */
(() => {
  const { client, translations } = JSON.parse(document.getElementById('profile-data').textContent);
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lite = matchMedia('(pointer: coarse)').matches &&
    ((navigator.deviceMemory || 99) <= 4 || (navigator.hardwareConcurrency || 99) <= 4 || navigator.connection?.saveData);
  root.classList.toggle('cp-lite', Boolean(lite));
  const preferences = 'cartepro:cp-mem-fes:';
  function preference(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(preferences + key);
      localStorage.setItem(preferences + key, value);
    } catch {
      // The controls remain usable when the browser blocks local storage.
    }
  }

  const initialLang = root.lang;
  const storedLang = client.studio ? null : preference('language');
  const storedTheme = preference('theme');
  const explicitLang = !client.localPreview && !client.studio ? location.pathname.match(/\/(fr|ar|en)\/(?:index\.html)?$/)?.[1] : null;
  let lang = explicitLang || (Object.hasOwn(translations, storedLang) ? storedLang : initialLang);
  let theme = client.themes.includes(storedTheme) ? storedTheme : 'ivoire';
  const t = key => translations[lang][key];
  const metadata = {
    description: document.querySelector('meta[name="description"]'),
    title: document.querySelector('meta[property="og:title"]'),
    ogDescription: document.querySelector('meta[property="og:description"]'),
    locale: document.querySelector('meta[property="og:locale"]'),
    alternate: document.querySelector('meta[property="og:locale:alternate"]')
  };
  const status = byId('status');
  let statusTimer, accentTimer, busyTimer;
  const feedbackTimers = new WeakMap();
  function notify(key, element, state = 'success') {
    const live = byId('share-dialog').open ? byId('share-status') : status;
    clearTimeout(statusTimer);
    status.textContent = '';
    byId('share-status').textContent = '';
    live.textContent = t(key);
    statusTimer = setTimeout(() => { live.textContent = ''; }, 3000);
    if (element) {
      clearTimeout(feedbackTimers.get(element));
      element.dataset.feedback = state;
      feedbackTimers.set(element, setTimeout(() => delete element.dataset.feedback, 1150));
    }
  }
  const transition = byId('panel-transition');
  function accent() {
    clearTimeout(accentTimer);
    if (reduced.matches || document.hidden) {
      transition.classList.remove('active');
      return;
    }
    if (transition.classList.contains('active') && transition.getAnimations) {
      for (const animation of transition.getAnimations({ subtree: true })) {
        animation.currentTime = 0;
        animation.play();
      }
    } else transition.classList.add('active');
    accentTimer = setTimeout(() => transition.classList.remove('active'), 430);
  }
  const textNodes = all('[data-i18n]');
  const localizedAttributes = [
    ['aria-label', 'label'], ['title', 'title'], ['placeholder', 'placeholder'], ['alt', 'alt']
  ].map(([attribute, key]) => [attribute, key, all('[data-' + key + ']')]);
  function renderLanguage() {
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    for (const el of textNodes) if (el.textContent !== t(el.dataset.i18n)) el.textContent = t(el.dataset.i18n);
    for (const [attribute, key, elements] of localizedAttributes) {
      for (const el of elements) el.setAttribute(attribute, t(el.dataset[key]));
    }
    for (const el of all('[data-lang]')) el.setAttribute('aria-pressed', String(el.dataset.lang === lang));
    for (const element of all('[data-day]')) element.textContent = t('days')[Number(element.dataset.day)];
    for (const media of all('[data-media-alt]')) media.setAttribute(media.tagName === 'IMG' ? 'alt' : 'aria-label', t('mediaCaption'));
    const localizedURL = new URL(lang === 'ar' ? './' : lang + '/', client.publicURL).href;
    document.querySelector('link[rel=canonical]').href = localizedURL;
    document.querySelector('meta[property="og:url"]').content = localizedURL;
    document.querySelector('meta[property="og:image:alt"]').content = t('cardTitle');
    document.title = metadata.title.content = t('pageTitle');
    metadata.description.content = metadata.ogDescription.content = t('description');
    metadata.locale.content = ({fr:'fr_MA',ar:'ar_MA',en:'en_US'})[lang];
    metadata.alternate.content = lang === 'ar' ? 'fr_MA' : 'ar_MA';
    byId('theme-name').textContent = t(theme);
    byId('theme').setAttribute('aria-label', t('theme') + ' · ' + t(theme));
    status.textContent = '';
    byId('share-status').textContent = '';
    renderAttachment();
    if (!draft.hidden) renderDraft();
    syncShare();
  }
  function renderTheme() {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'noir' ? '#141619' : '#ffffff';
    byId('theme-name').textContent = t(theme);
    byId('theme').setAttribute('aria-label', t('theme') + ' · ' + t(theme));
  }
  for (const button of all('[data-lang]')) {
    button.addEventListener('click', () => {
      if (lang === button.dataset.lang) return;
      lang = button.dataset.lang;
      preference('language', lang);
      renderLanguage();
      accent();
    });
  }
  byId('theme').addEventListener('click', () => {
    theme = theme === 'noir' ? 'ivoire' : 'noir';
    preference('theme', theme);
    renderTheme();
    accent();
  });

  const form = byId('project-form');
  const draft = byId('draft');
  const requestText = byId('request-text');
  const space = byId('space');
  const prepareLabel = byId('prepare-label');
  const error = byId('project-error');
  const palette = Object.fromEntries(Object.entries(client.materials).map(([key, values]) => [key, values[0]]));
  let attachment = null;
  for (const button of all('[data-material]')) {
    button.addEventListener('click', () => {
      const { family, material } = button.dataset;
      if (palette[family] === material) return;
      document.querySelector('[data-family="' + family + '"][aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      const sample = document.querySelector('[data-board="' + family + '"]');
      sample.classList.replace(palette[family], material);
      palette[family] = material;
      if (!reduced.matches && sample.animate) {
        sample.getAnimations().forEach(animation => animation.cancel());
        sample.animate([{ opacity: .52 }, { opacity: 1 }], { duration: lite ? 180 : 280, easing: 'ease-out' });
      }
      scheduleAttention();
    });
  }
  function paletteDescription() { return Object.values(attachment).map(t).join(' · '); }
  function renderAttachment() {
    const slot = byId('palette-attachment');
    slot.hidden = !attachment;
    if (attachment) byId('palette-text').textContent = paletteDescription();
  }
  byId('carry').addEventListener('click', () => {
    attachment = { ...palette };
    renderAttachment();
    if (!draft.hidden) renderDraft();
    byId('project-title').focus({ preventScroll: true });
    byId('projet').scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    notify('paletteAdded', byId('carry'));
  });
  byId('remove-palette').addEventListener('click', () => {
    attachment = null;
    renderAttachment();
    if (!draft.hidden) renderDraft();
    byId('prepare').focus({ preventScroll: true });
    notify('removed');
  });
  function renderDraft() {
    const values = Object.fromEntries(new FormData(form));
    const localizedSpace = values.space === 'office' ? 'workspace' : values.space;
    const isolate = value => lang === 'ar' && value ? '\u2068' + value + '\u2069' : value;
    const info = [
      [t('space'), t(localizedSpace)],
      [t('style'), values.style && t(values.style)],
      [t('dimensions'), isolate(values.dimensions.trim())],
      [t('budget'), values.budget && t(values.budget)],
      [t('board'), attachment && paletteDescription()],
      [t('notes'), isolate(values.notes.trim())]
    ];
    const divider = lang === 'fr' ? ' : ' : ': ';
    requestText.value = [t('draftStart'), '', ...info.filter(([, value]) => value).map(([label, value]) => label + divider + value), '', t('draftEnd')].join('\n');
    const whatsapp = byId('whatsapp-draft');
    if (whatsapp) whatsapp.href = client.whatsapp + '?text=' + encodeURIComponent(requestText.value);
  }
  function clearError() {
    error.hidden = true;
    space.removeAttribute('aria-invalid');
    space.removeAttribute('aria-describedby');
    delete byId('prepare').dataset.feedback;
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!space.value) {
      error.hidden = false;
      space.setAttribute('aria-invalid', 'true');
      space.setAttribute('aria-describedby', 'project-error');
      byId('prepare').dataset.feedback = 'error';
      space.focus();
      return;
    }
    clearError();
    draft.hidden = false;
    prepareLabel.dataset.i18n = 'updateDraft';
    prepareLabel.textContent = t('updateDraft');
    renderDraft();
    requestText.focus({ preventScroll: true });
    requestText.scrollIntoView({ block: 'nearest' });
    notify('draftReady', byId('prepare'));
    scheduleAttention();
  });
  form.addEventListener('input', () => {
    if (space.value) clearError();
    if (!draft.hidden && !space.value) {
      draft.hidden = true;
      requestText.value = '';
      prepareLabel.dataset.i18n = 'prepare';
      prepareLabel.textContent = t('prepare');
    }
    if (!draft.hidden) renderDraft();
  });

  const shareDialog = byId('share-dialog');
  const copyDialog = byId('copy-dialog');
  const urlForLanguage = () => new URL(lang === 'ar' ? './' : lang + '/', client.publicURL).href;
  const publishedLocation = new URL(client.publicURL);
  const isPublic = !client.localPreview && location.origin === publishedLocation.origin &&
    location.pathname.startsWith(publishedLocation.pathname);
  function syncShare() {
    const url = urlForLanguage();
    const description = byId('share-description');
    description.dataset.i18n = isPublic ? 'sharePublic' : 'sharePlanned';
    description.textContent = t(description.dataset.i18n);
    const link = byId('share-url');
    link.textContent = url;
    if (isPublic) link.href = url;
    byId('native-share').hidden = !isPublic || !navigator.share || (navigator.canShare && !navigator.canShare({ url }));
    const whatsappShare = byId('share-wa');
    whatsappShare.hidden = !isPublic;
    if (isPublic) whatsappShare.href = 'https://wa.me/?text=' + encodeURIComponent(client.brand + '\n' + url);
  }
  async function copyText(value, key, trigger) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(value);
      notify(key, trigger);
    } catch {
      const manual = byId('manual-text');
      manual.value = value;
      if (!copyDialog.open) copyDialog.showModal();
      stopAttention();
      manual.focus();
      manual.select();
      trigger.dataset.feedback = 'error';
      copyDialog.addEventListener('close', () => {
        delete trigger.dataset.feedback;
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
      }, { once: true });
    }
  }
  byId('copy-draft').addEventListener('click', event => copyText(requestText.value, 'draftCopied', event.currentTarget));
  byId('copy-phone').addEventListener('click', event => copyText(client.phone, 'phoneCopied', event.currentTarget));
  let shareTrigger;
  for (const button of all('[data-share]')) {
    button.addEventListener('click', () => {
      shareTrigger = button;
      syncShare();
      const face = byId('share-face');
      if (!face.hasAttribute('src')) face.src = client.cardBack;
      if (!shareDialog.open) shareDialog.showModal();
      stopAttention();
    });
  }
  shareDialog.addEventListener('close', () => shareTrigger?.focus({ preventScroll: true }));
  for (const button of all('[data-close]')) button.addEventListener('click', () => button.closest('dialog').close());
  for (const dialog of [shareDialog, copyDialog]) {
    dialog.addEventListener('close', scheduleAttention);
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }
  byId('native-share').addEventListener('click', async event => {
    const trigger = event.currentTarget;
    const url = urlForLanguage();
    if (!url || !navigator.share) return;
    try {
      await navigator.share({ title: client.brand, url });
      notify('shareDone', trigger);
    } catch (err) {
      if (err.name !== 'AbortError') await copyText(url, 'shareCopied', trigger);
    }
  });
  byId('copy-share').addEventListener('click', event => {
    const url = urlForLanguage();
    return copyText(url, 'shareCopied', event.currentTarget);
  });
  for (const link of all('[data-vcard]')) link.addEventListener('click', () => notify('vcardSaved', link));

  // One directional cue at a time. A group is silenced for this visit after its action is used.
  const attention = all('[data-attention]');
  const byAttention = Object.fromEntries(attention.map(el => [el.dataset.attention, el]));
  const priorities = [
    { group: 'save', ids: ['save'] },
    { group: 'review', ids: ['reviewbottom'] },
    { group: 'save', ids: ['savehero'] },
    { group: 'review', ids: ['reviewhero'] },
    { group: 'call', ids: ['callhero', 'call'] },
    { group: 'whatsapp', ids: ['whatsapphero', 'whatsapp'] }
  ];
  const dock = document.querySelector('.dock');
  const used = new Set();
  const lastForCue = new Map();
  const held = new Set();
  const cueDuration = 1800;
  const repeatDelay = 20000;
  const spacing = 3350;
  const settle = 1250;
  let cueTimer, clearCueTimer, activeCue;
  let lastCue = -Infinity;
  let idleAt = performance.now() + settle;

  function stopAttention() {
    clearTimeout(cueTimer);
    clearTimeout(clearCueTimer);
    if (activeCue) delete activeCue.dataset.lightSignal;
    activeCue = null;
  }
  function visibleAction(el, dockTop) {
    if (!el || !el.getClientRects().length || el.matches(':disabled') || el.closest('[hidden]')) return false;
    const rect = el.getBoundingClientRect();
    const bottom = dock.contains(el) ? innerHeight : dockTop;
    return rect.top >= 2 && rect.bottom <= bottom - 2;
  }

  function scheduleAttention() {
    clearTimeout(cueTimer);
    if (document.hidden || reduced.matches || held.size || root.classList.contains('cp-busy') ||
        shareDialog.open || copyDialog.open) return;
    const dockTop = dock.getClientRects().length ? dock.getBoundingClientRect().top : innerHeight;
    if (activeCue && visibleAction(activeCue, dockTop)) return;
    if (activeCue) stopAttention();

    let next;
    for (const { group, ids } of priorities) {
      if (used.has(group)) continue;
      const el = ids.map(id => byAttention[id]).find(candidate =>
        candidate !== document.activeElement && visibleAction(candidate, dockTop));
      if (!el) continue;
      const id = el.dataset.attention;
      // Hero/dock duplicates share a cadence. The final invitation has its own context.
      const cycle = ['reviewbottom', 'save', 'savehero'].includes(id) ? id : group;
      const due = Math.max(idleAt, lastCue + spacing, (lastForCue.get(cycle) ?? -Infinity) + repeatDelay);
      if (!next || due < next.due) next = { el, due, cycle };
    }
    if (!next) return;
    const now = performance.now();
    if (next.due > now) {
      cueTimer = setTimeout(scheduleAttention, Math.ceil(next.due - now));
      return;
    }
    activeCue = next.el;
    lastForCue.set(next.cycle, now);
    lastCue = now;
    activeCue.dataset.lightSignal = '';
    clearCueTimer = setTimeout(() => { stopAttention(); scheduleAttention(); }, cueDuration);
  }

  function busy() {
    root.classList.add('cp-busy');
    idleAt = performance.now() + settle;
    stopAttention();
    clearTimeout(busyTimer);
    busyTimer = setTimeout(() => {
      root.classList.remove('cp-busy');
      scheduleAttention();
    }, 180);
  }

  function actionUsed(group) {
    used.add(group);
    stopAttention();
    scheduleAttention();
  }

  const cueGroups = Object.fromEntries(priorities.flatMap(({ group, ids }) => ids.map(id => [id, group])));
  for (const el of attention) {
    const group = cueGroups[el.dataset.attention];
    if (!group) continue;
    const light = document.createElement('span');
    light.className = 'signal-light';
    light.setAttribute('aria-hidden', 'true');
    el.append(light);
    el.addEventListener('click', () => actionUsed(group));
  }
  for (const el of all('[data-contact-action]')) {
    el.addEventListener('click', () => actionUsed(el.dataset.contactAction));
  }
  if ('IntersectionObserver' in window) {
    const cueObserver = new IntersectionObserver(scheduleAttention, { threshold: [0, .97, 1] });
    for (const id of Object.keys(cueGroups)) if (byAttention[id]) cueObserver.observe(byAttention[id]);
  }
  document.addEventListener('pointerdown', event => {
    held.add(event.pointerId);
    busy();
  }, { passive: true });
  function releasePointer(event) {
    if (held.delete(event.pointerId)) busy();
  }
  window.addEventListener('pointerup', releasePointer, { capture: true, passive: true });
  window.addEventListener('pointercancel', releasePointer, { capture: true, passive: true });
  window.addEventListener('blur', () => { held.clear(); busy(); });
  const inspiration = byId('inspiration');
  inspiration.addEventListener('toggle', () => {
    if (!inspiration.open) return;
    const video = inspiration.querySelector('[data-video-src]');
    if (video && !video.hasAttribute('src')) video.src = video.dataset.videoSrc;
  });
  const motifs = all('[data-motion]');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) { for (const el of motifs.filter(item => (item.closest(".living-logo") || item) === entry.target)) el.dataset.visible = String(entry.isIntersecting); }
    });
    for (const el of motifs) observer.observe(el.closest(".living-logo") || el);
  } else {
    for (const el of motifs) el.dataset.visible = 'true';
  }
  window.addEventListener('scroll', busy, { passive: true });
  window.addEventListener('resize', busy, { passive: true });
  document.addEventListener('keydown', busy);
  document.addEventListener('visibilitychange', () => {
    root.classList.toggle('cp-hidden', document.hidden);
    if (document.hidden) {
      held.clear();
      stopAttention();
      transition.classList.remove('active');
    } else busy();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      stopAttention();
      transition.classList.remove('active');
    } else scheduleAttention();
  });

  renderLanguage();
  renderTheme();
  root.dataset.ready = '';
  scheduleAttention();
})();

'use strict';

(() => {
  const { client, translations } = JSON.parse(document.getElementById('profile-data').textContent);
  const stage = document.getElementById('card-stage');
  if (stage.closest('[hidden]')) return;
  const volume = stage.querySelector('.card-volume');
  const front = document.getElementById('card-front');
  const back = document.getElementById('card-back');
  const flip = document.getElementById('flip-card');
  const label = document.getElementById('card-side');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const radians = Math.PI / 180;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  // The yaw is never wrapped: any number of turns and reversals keep their continuity.
  let yaw = 0;
  let pitch = 0;
  let ready = false;
  let loading;
  let pointer = null;
  let motion = null;
  let frame = 0;
  let visible = false;
  let gestureWasDrag = false;
  let loadingNear = false;
  let cardWidth = stage.getBoundingClientRect().width;

  function setLabel(key) {
    if (label.dataset.i18n === key) return;
    label.dataset.i18n = key;
    label.textContent = translations[root.lang][key];
  }

  function paint() {
    volume.style.setProperty('--card-yaw', yaw.toFixed(3) + 'deg');
    volume.style.setProperty('--card-pitch', pitch.toFixed(3) + 'deg');
    const normal = Math.cos(yaw * radians) * Math.cos(pitch * radians);
    const yawSine = Math.sin(yaw * radians);
    const pitchSine = Math.sin(pitch * radians);
    const reflection = yawSine * 63 + pitchSine * 25;
    // Compensate for the near edge growing under perspective, so the card stays clear of its label.
    const reach = cardWidth / 1000 * (.55 * Math.abs(yawSine) + .40 * Math.abs(pitchSine));
    volume.style.setProperty('--card-scale', (1 / (1 + reach)).toFixed(4));
    stage.style.setProperty('--shadow-span', (.28 + .72 * Math.abs(normal)).toFixed(3));
    volume.style.setProperty('--reflection-x', reflection.toFixed(1) + '%');
    volume.style.setProperty('--reflection-alpha', (normal > 0 ? .15 + .37 * Math.abs(Math.sin(yaw * radians - .3)) : 0).toFixed(2));
    volume.style.setProperty('--edge-alpha', clamp(1 - Math.abs(normal), .12, .9).toFixed(2));

    const side = Math.abs(normal) < .11 ? 'edge' : normal < 0 ? 'back' : 'front';
    if (!ready || stage.dataset.side === side) return;
    stage.dataset.side = side;
    if (side !== 'edge') {
      for (const button of [stage, flip]) button.setAttribute('aria-pressed', String(side === 'back'));
    }
    setLabel({ front: 'cardFront', back: 'cardBack', edge: 'cardEdge' }[side]);
  }

  async function decode(image, src) {
    image.src = src;
    if (image.decode) await image.decode();
    else if (!image.complete) {
      await new Promise((resolve, reject) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', reject, { once: true });
      });
    }
    if (!image.naturalWidth) throw new Error('Card image unavailable');
  }

  function warmAssets() {
    if (loading || ready) return loading;
    stage.setAttribute('aria-busy', 'true');
    return loading = Promise.all([decode(front, client.cardFront), decode(back, client.cardBack)])
      .then(() => {
        ready = true;
        stage.dataset.cardReady = '';
        stage.removeAttribute('data-side');
        paint();
      })
      .catch(() => {
        loading = null;
        setLabel('cardLoadError');
      })
      .finally(() => stage.removeAttribute('aria-busy'));
  }

  function nearViewport() {
    if (!loadingNear || ready || loading) return;
    const rect = stage.getBoundingClientRect();
    // Warm on approach, after the initial contacts and illustrations have loaded their own assets.
    if (rect.top < innerHeight + (scrollY > 0 ? 245 : 0) && rect.bottom > 0) warmAssets();
  }

  function updateState() {
    stage.dataset.motionState = pointer?.dragging ? 'drag' : motion?.kind ?? 'idle';
  }

  function requestPaint() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function stopMotion() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    motion = null;
    updateState();
  }

  function tick(now) {
    frame = 0;
    if (motion?.kind === 'inertia') {
      const dt = clamp(now - motion.time, 0, 34);
      const decay = Math.exp(-dt / 118);
      const distance = 118 * (1 - decay);
      yaw += motion.vx * distance;
      pitch = clamp(pitch + motion.vy * distance, -57, 57);
      motion.vx *= decay;
      motion.vy *= decay;
      motion.time = now;
      if (Math.abs(motion.vx) < .008 && Math.abs(motion.vy) < .008) motion = null;
    }
    if (motion?.kind === 'command') {
      const progress = clamp((now - motion.time) / motion.duration, 0, 1);
      const ease = 1 - (1 - progress) ** 3;
      yaw = motion.fromYaw + (motion.yaw - motion.fromYaw) * ease;
      pitch = motion.fromPitch + (motion.pitch - motion.fromPitch) * ease;
      if (progress === 1) motion = null;
    }
    paint();
    updateState();
    if (motion && visible) requestPaint();
  }

  function command(toYaw, toPitch, duration) {
    stopMotion();
    if (reduced.matches || !visible) {
      yaw = toYaw;
      pitch = toPitch;
      paint();
      return;
    }
    motion = { kind: 'command', time: performance.now(), duration,
      fromYaw: yaw, fromPitch: pitch, yaw: toYaw, pitch: toPitch };
    updateState();
    requestPaint();
  }

  function whenReady(action) {
    if (ready) action();
    else warmAssets().then(() => { if (ready) action(); });
  }

  function flipCard(direction = 1) {
    const from = motion?.kind === 'command' ? motion.yaw : yaw;
    const faceTurn = Math.round(from / 180);
    const next = (faceTurn + direction) * 180;
    command(next, 0, clamp(360 + Math.abs(next - yaw) * 1.1, 430, 690));
  }

  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    gestureWasDrag = false;
    if (!ready || reduced.matches) return;
    stopMotion();
    cardWidth = stage.getBoundingClientRect().width;
    const gain = 424 / cardWidth;
    pointer = { id: event.pointerId, touch: event.pointerType === 'touch', gain,
      x: event.clientX, y: event.clientY, time: event.timeStamp, vx: 0, vy: 0, dragging: false };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.dragging) {
      if (pointer.touch && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        // Leave the vertical pan to the browser from the first predominantly vertical movement.
        gestureWasDrag = true;
        pointer = null;
        return;
      }
      if ((pointer.touch ? Math.abs(dx) : Math.hypot(dx, dy)) < 6) return;
      pointer.dragging = true;
      gestureWasDrag = true;
      updateState();
    }
    const dt = Math.max(8, event.timeStamp - pointer.time);
    const stepYaw = dx * pointer.gain;
    const stepPitch = -dy * pointer.gain * .51;
    yaw += stepYaw;
    const beforePitch = pitch;
    pitch = clamp(pitch + stepPitch, -57, 57);
    const weight = 1 - Math.exp(-dt / 27);
    pointer.vx += (clamp(stepYaw / dt, -2.6, 2.6) - pointer.vx) * weight;
    pointer.vy += (clamp((pitch - beforePitch) / dt, -.9, .9) - pointer.vy) * weight;
    Object.assign(pointer, { x: event.clientX, y: event.clientY, time: event.timeStamp });
    requestPaint();
  });

  stage.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    const { dragging, vx, vy, time } = pointer;
    pointer = null;
    if (dragging) {
      const decay = Math.exp(-Math.max(0, event.timeStamp - time) / 58);
      motion = { kind: 'inertia', time: performance.now(), vx: vx * decay, vy: vy * decay };
      requestPaint();
    }
    updateState();
  });
  function cancelPointer(event) {
    if (pointer?.id !== event.pointerId) return;
    gestureWasDrag = pointer.dragging;
    pointer = null;
    stopMotion();
    paint();
  }
  stage.addEventListener('pointercancel', cancelPointer);
  stage.addEventListener('lostpointercapture', cancelPointer);

  stage.addEventListener('click', event => {
    if (!gestureWasDrag || event.detail === 0) whenReady(() => flipCard());
    gestureWasDrag = false;
  });
  flip.addEventListener('click', () => whenReady(() => flipCard()));
  stage.addEventListener('keydown', event => {
    const step = { ArrowLeft: [-45, 0], ArrowRight: [45, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    whenReady(() => {
      const [dx, dy] = step;
      if (reduced.matches) {
        if (dx) flipCard(Math.sign(dx));
        return;
      }
      const from = motion?.kind === 'command' ? motion : { yaw, pitch };
      command(from.yaw + dx, clamp(from.pitch + dy, -57, 57), 310);
    });
  });

  if ('ResizeObserver' in window) {
    const resizer = new ResizeObserver(([entry]) => {
      cardWidth = entry.contentRect.width;
      if (visible) requestPaint();
    });
    resizer.observe(stage);
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      loadingNear = entry.isIntersecting;
      nearViewport();
      if (ready) observer.disconnect();
    }, { rootMargin: '245px 0px' });
    observer.observe(stage);
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) warmAssets();
      else if (!pointer) {
        stopMotion();
        paint();
      }
    });
    view.observe(stage);
    window.addEventListener('scroll', nearViewport, { passive: true });
  } else {
    visible = true;
    loadingNear = true;
    window.addEventListener('scroll', nearViewport, { passive: true });
    window.addEventListener('load', nearViewport, { once: true });
  }
  function pause() {
    pointer = null;
    stopMotion();
    paint();
  }
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  reduced.addEventListener('change', () => {
    pause();
    if (reduced.matches) {
      yaw = Math.round(yaw / 180) * 180;
      pitch = 0;
      paint();
    }
  });

  updateState();
  paint();
})();
