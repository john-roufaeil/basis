import { useState } from "react";

const EMPTY_SELECTION = new Set<string>();

/**
 * Selection state for a paged list's checkboxes.
 * Selection resets automatically when resetKey changes.
 */
export function useRowSelection(resetKey: string) {
  const [selection, setSelection] = useState<{
    resetKey: string;
    selected: Set<string>;
  }>(() => ({
    resetKey,
    selected: new Set(),
  }));

  const selected = selection.resetKey === resetKey ? selection.selected : EMPTY_SELECTION;

  function toggle(id: string) {
    setSelection((current) => {
      const next =
        current.resetKey === resetKey ? new Set(current.selected) : new Set<string>();

      if (next.has(id)) next.delete(id);
      else next.add(id);

      return { resetKey, selected: next };
    });
  }

  function selectAll(ids: string[]) {
    setSelection({ resetKey, selected: new Set(ids) });
  }

  function clear() {
    setSelection({ resetKey, selected: new Set() });
  }

  return { selected, toggle, selectAll, clear };
}
