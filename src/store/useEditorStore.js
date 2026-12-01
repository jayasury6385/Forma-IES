import { create } from "zustand";

export const HISTORY_LIMIT = 50;

// A cursor over immutable snapshots makes branching and bounded history explicit.
export const useEditorStore = create((set, get) => ({
  entries: [],
  cursor: -1,
  busy: false,
  selection: [],
  layers: [],
  zoom: 1,
  size: { width: 1080, height: 1350 },
  title: "Form Studies",
  thumbnail: "",
  paperColor: "#f5f3eb",
  tool: "select",
  grid: true,
  snap: true,
  storageStatus: "Loading",
  update: (values) => set(values),
  commit(document, label, reset = false) {
    const { entries, cursor } = get();
    const data = JSON.stringify(document);
    if (!reset && entries[cursor]?.data === data) return;
    const next = reset ? [] : entries.slice(0, cursor + 1);
    next.push({ data, label });
    const bounded = next.slice(-HISTORY_LIMIT);
    set({ entries: bounded, cursor: bounded.length - 1 });
  },
  async travel(index, restore) {
    const { entries, cursor, busy } = get();
    if (busy || index === cursor || !entries[index]) return false;
    set({ busy: true });
    try {
      await restore(JSON.parse(entries[index].data));
      set({ cursor: index });
      return true;
    } finally {
      set({ busy: false });
    }
  },
  undo(restore) {
    return get().travel(get().cursor - 1, restore);
  },
  redo(restore) {
    return get().travel(get().cursor + 1, restore);
  },
}));
