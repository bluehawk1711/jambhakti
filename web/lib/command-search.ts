import type { CommandItem } from "@/components/motion/command-palette";

/**
 * Simple ranked filter for command-palette items.
 * Matches label, group, hint and keywords (case-insensitive substring),
 * then orders by earliest match position so prefix hits float up.
 */
export function searchCommands(items: CommandItem[], query: string): CommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;

  const scored: { item: CommandItem; score: number }[] = [];
  for (const item of items) {
    const haystacks = [
      item.label,
      item.group ?? "",
      item.hint ?? "",
      ...(item.keywords ?? []),
    ].map((s) => s.toLowerCase());

    let best = -1;
    for (const hay of haystacks) {
      const idx = hay.indexOf(q);
      if (idx === 0) {
        best = 0;
        break;
      }
      if (idx > 0 && (best === -1 || idx < best)) best = idx;
    }
    if (best !== -1) scored.push({ item, score: best });
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.map((s) => s.item);
}
