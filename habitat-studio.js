/* Progressive enhancement: the native form remains the source of values and validation. */
(() => {
  'use strict';

  const project = document.querySelector('#projet.cp-project-studio');
  if (!project || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const config = JSON.parse(document.getElementById('profile-data').textContent);
  const t = key => config.translations[document.documentElement.lang]?.[key] || config.translations.ar[key] || key;
  const chevron = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const dialog = document.createElement('dialog');
  dialog.id = 'cp-habitat-picker';
  dialog.setAttribute('aria-labelledby', 'cp-picker-title');
  dialog.setAttribute('aria-describedby', 'cp-picker-hint');
  dialog.innerHTML = '<div class="cp-picker-head"><div><h3 id="cp-picker-title"></h3><p id="cp-picker-hint"></p></div><button type="button" class="cp-picker-close">×</button></div><div class="cp-picker-options"></div>';
  document.body.append(dialog);

  const options = dialog.querySelector('.cp-picker-options');
  const closeButton = dialog.querySelector('.cp-picker-close');
  const controls = [];
  let current = null;

  function sync(control) {
    const { select, label, trigger, value } = control;
    value.textContent = select.selectedOptions[0]?.textContent || t('choose');
    trigger.dataset.filled = String(!!select.value);
    trigger.setAttribute('aria-label', label.textContent.trim() + ' · ' + value.textContent);
    if (select.hasAttribute('aria-invalid')) {
      trigger.setAttribute('aria-invalid', 'true');
      trigger.setAttribute('aria-describedby', 'project-error');
    } else {
      trigger.removeAttribute('aria-invalid');
      trigger.removeAttribute('aria-describedby');
    }
  }

  function restoreTrigger() {
    if (!current) return;
    const { trigger } = current;
    current = null;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  }

  function closePicker() {
    if (!dialog.open) return;
    dialog.close();
    restoreTrigger();
  }

  function renderOptions(control) {
    dialog.querySelector('#cp-picker-title').textContent = control.label.textContent;
    dialog.querySelector('#cp-picker-hint').textContent = t('cpPickerHint');
    closeButton.setAttribute('aria-label', t('cpPickerClose'));
    options.replaceChildren();

    for (const option of control.select.options) {
      if (option.disabled) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cp-picker-option';
      button.setAttribute('aria-pressed', String(control.select.value === option.value));

      const mark = document.createElement('span');
      mark.className = 'cp-picker-check';
      mark.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = option.value ? option.textContent : t(control.select.required ? 'choose' : 'cpPickerClear');
      button.append(mark, label);

      button.addEventListener('click', () => {
        if (!dialog.open || current !== control) return;
        control.select.value = option.value;
        control.select.dispatchEvent(new Event('input', { bubbles: true }));
        control.select.dispatchEvent(new Event('change', { bubbles: true }));
        closePicker();
      });
      options.append(button);
    }
  }

  for (const select of project.querySelectorAll('#space, #style, #budget')) {
    const label = project.querySelector(`label[for="${select.id}"] span[data-i18n]`);
    const wrapper = select.parentElement;
    if (!label || !wrapper) continue;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cp-field-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', dialog.id);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = '<span></span>' + chevron;

    const control = { select, label, trigger, value: trigger.querySelector('span') };
    controls.push(control);
    wrapper.append(trigger);
    wrapper.classList.add('cp-enhanced');
    select.classList.add('cp-native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    trigger.addEventListener('click', () => {
      if (dialog.open) return;
      restoreTrigger();
      current = control;
      renderOptions(control);
      trigger.setAttribute('aria-expanded', 'true');
      dialog.showModal();
      (options.querySelector('[aria-pressed=true]') || options.firstElementChild)?.focus();
    });
    select.addEventListener('focus', () => trigger.focus());
    select.addEventListener('change', () => sync(control));
    new MutationObserver(() => sync(control)).observe(select, {
      attributes: true, attributeFilter: ['aria-invalid'], subtree: true, characterData: true, childList: true
    });
    sync(control);
  }

  closeButton.addEventListener('click', closePicker);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closePicker();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) restoreTrigger();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) closePicker();
  });
  new MutationObserver(() => {
    controls.forEach(sync);
    if (dialog.open && current) renderOptions(current);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
