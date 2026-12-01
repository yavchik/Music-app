/**
 * Будує upstream-рядок запиту лише з дозволених параметрів (з підтримкою повторюваних ключів).
 * @param {URLSearchParams} input
 * @param {Record<string, {multi?: boolean, max?: number, pattern?: RegExp}>} rules
 */
export function pickParams(input, rules) {
  const out = new URLSearchParams();
  for (const [name, rule] of Object.entries(rules)) {
    const values = rule.multi ? input.getAll(name) : [input.get(name)].filter((v) => v !== null);
    for (const raw of values.slice(0, rule.multi ? 10 : 1)) {
      const value = String(raw).slice(0, rule.max ?? 100);
      if (rule.pattern && !rule.pattern.test(value)) continue;
      out.append(name, value);
    }
  }
  return out;
}

/** Відносний шлях з [[path]]-параметра Pages Functions. */
export function joinPath(param) {
  return Array.isArray(param) ? param.join('/') : String(param || '');
}

export const INT = /^\d{1,4}$/;
