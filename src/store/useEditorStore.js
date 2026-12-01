import { create } from "zustand";

export const HISTORY_LIMIT = 50;
const HISTORY_CHARACTER_BUDGET = 32 * 1024 * 1024;

// A cursor over immutable snapshots makes branching and bounded history explicit.
export const useEditorStore = create((set, get) => ({
  canvas: null,
  commands: null,
  customFonts: [],
  execute(name, ...args) {
    const { canvas, commands, busy } = get();
    if (!canvas || !commands || (busy && name !== "cancelRemoval")) return;
    try {
      const result = commands[name](...args);
      if (result?.catch) result.catch((error) => commands.report(error));
      return result;
    } catch (error) {
      commands.report(error);
    }
  },
  entries: [],
  cursor: -1,
  busy: false,
  removalProgress: null,
  selection: [],
  layers: [],
  zoom: 1,
  presetName: "Portrait Post",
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
    let characters = bounded.reduce((sum, entry) => sum + entry.data.length, 0);
    while (bounded.length > 2 && characters > HISTORY_CHARACTER_BUDGET) {
      characters -= bounded.shift().data.length;
    }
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
