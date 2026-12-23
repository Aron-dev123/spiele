type Kind = Node | string | null | undefined | false;

/** Kleiner Helfer zum Bauen von HTML-Elementen. */
export function el<K extends keyof HTMLElementTagNameMap>(
  art: K, eigenschaften: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & { class?: string; style?: string } = {}, ...kinder: Kind[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(art);
  const { class: klasse, style: stil, ...rest } = eigenschaften;
  if (klasse) e.className = klasse;
  if (stil) e.setAttribute('style', stil);
  Object.assign(e, rest);
  e.append(...kinder.filter((k): k is Node | string => !!k || k === ''));
  return e;
}
