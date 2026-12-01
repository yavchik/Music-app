import { setBackButton } from '../platform/telegram.js';

// Простий стековий роутер без зміни URL (не конфліктує з параметрами запуску Telegram у hash).
// Вкладки (home/search/favorites) живуть постійно й зберігають скрол; вкладені екрани — у стеку.
// «Назад»: Telegram BackButton, системна кнопка/жест (popstate) або Esc.

export function createRouter({ container, views, onChange }) {
  const tabCache = new Map();
  const stack = []; // [{name, params, view}]
  let activeTab = null;
  const overlays = []; // {close} — напр. повноекранний плеєр

  function mount(view) {
    container.replaceChildren(view.el);
    view.onShow?.();
  }

  function current() {
    return stack.length ? stack[stack.length - 1].view : tabCache.get(activeTab);
  }

  function updateBack() {
    const canBack = stack.length > 0 || overlays.length > 0;
    setBackButton(canBack ? () => history.back() : null);
    onChange?.({ tab: activeTab, depth: stack.length });
  }

  function depth() {
    return stack.length + overlays.length;
  }

  function switchTab(name) {
    // Закриваємо вкладені екрани без history.back (щоб не чекати popstate).
    while (stack.length) stack.pop().view.destroy?.();
    let view = tabCache.get(name);
    if (!view) {
      view = views[name]();
      tabCache.set(name, view);
    }
    if (activeTab && activeTab !== name) tabCache.get(activeTab)?.onHide?.();
    const scrollKey = `scroll:${name}`;
    if (activeTab) sessionStorage.setItem(`scroll:${activeTab}`, String(window.scrollY));
    activeTab = name;
    mount(view);
    window.scrollTo(0, Number(sessionStorage.getItem(scrollKey) || 0));
    history.replaceState({ depth: depth() }, '');
    updateBack();
  }

  function push(name, params) {
    if (activeTab) sessionStorage.setItem(`scroll:${activeTab}`, String(window.scrollY));
    current()?.onHide?.();
    const view = views[name](params);
    stack.push({ name, params, view });
    mount(view);
    window.scrollTo(0, 0);
    history.pushState({ depth: depth() }, '');
    updateBack();
  }

  function pushOverlay(overlay) {
    overlays.push(overlay);
    history.pushState({ depth: depth() }, '');
    updateBack();
  }

  function popOne() {
    if (overlays.length) {
      overlays.pop().close();
    } else if (stack.length) {
      stack.pop().view.destroy?.();
      mount(current());
      if (!stack.length) window.scrollTo(0, Number(sessionStorage.getItem(`scroll:${activeTab}`) || 0));
    }
  }

  window.addEventListener('popstate', (e) => {
    const target = e.state?.depth ?? 0;
    while (depth() > target) popOne();
    updateBack();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && depth() > 0 && !document.querySelector('.sheet-overlay')) history.back();
  });

  return {
    switchTab,
    push,
    pushOverlay,
    back: () => (depth() > 0 ? history.back() : null),
    get tab() {
      return activeTab;
    },
  };
}
