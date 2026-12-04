// Display helpers shared by the graph nodes, edges and menus (no logic).

export type ObjectKind = "url" | "hash" | "text" | "unassigned";

/** Kind of an object label, to choose its icon. */
export function objectKind(label: string, unassigned = false): ObjectKind {
  if (unassigned) return "unassigned";
  if (/^https?:\/\//i.test(label)) return "url";
  if (/^[0-9a-f]{64}$/i.test(label)) return "hash";
  return "text";
}

/** Middle-ellipsis for long labels (the full text goes in a title). */
export function middleEllipsis(value: string, max = 28): string {
  if (!value || value.length <= max) return value;
  const head = Math.ceil((max - 1) * 0.6);
  const tail = max - 1 - head;
  return `${value.slice(0, head)}…${value.slice(value.length - tail)}`;
}

/** Ask the graph to open its context menu for an element (keyboard and touch). */
export function openMenuFrom(el: Element) {
  const r = el.getBoundingClientRect();
  el.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: r.left + r.width / 2,
      clientY: r.bottom,
    }),
  );
}
