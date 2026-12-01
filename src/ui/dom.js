/**
 * Мінімальний hyperscript: h('div', {class: 'x', onclick: fn}, 'текст', child).
 * Текст завжди вставляється як textNode — XSS із даних API неможливий.
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'html') el.innerHTML = v; // ТІЛЬКИ для власних SVG-іконок
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60) % 60;
  const hrs = Math.floor(sec / 3600);
  const mm = hrs ? String(m).padStart(2, '0') : String(m);
  return `${hrs ? `${hrs}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

export function img(src, alt = '', cls = '') {
  const el = h('img', { class: cls, alt, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  if (src) el.src = src;
  // Без { once }: той самий <img> перевикористовується (міні/повний плеєр) для різних обкладинок.
  el.addEventListener('error', () => el.classList.add('img-broken'));
  el.addEventListener('load', () => el.classList.remove('img-broken'));
  return el;
}

export function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}
