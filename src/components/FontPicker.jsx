import { useEffect, useRef, useState } from "react";
import { ChevronDown, Search, Check } from "lucide-react";
import { fontGroups } from "../data/fonts";
import { ensureFont } from "../editor/fonts";
export default function FontPicker({ family, fonts, choose }) {
  const [open, setOpen] = useState(false),
    [group, setGroup] = useState("premium"),
    [query, setQuery] = useState("");
  const root = useRef(null),
    list = useRef(null),
    trigger = useRef(null);
  const locals = [
    ...new Set([
      "Arial",
      "Georgia",
      "Courier New",
      ...fonts.map((f) => f.family),
    ]),
  ];
  const localNames = Object.fromEntries(fonts.map((f) => [f.family, f.label]));
  const matches = (name) =>
    (localNames[name] || name)
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  const preview = (name) =>
    ensureFont(name, "normal", "normal", name).catch(() => {});
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => {
    if (!open || !list.current) return;
    list.current.scrollTop = 0;
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            preview(entry.target.dataset.family);
            observer.unobserve(entry.target);
          }
      },
      { root: list.current },
    );
    list.current
      .querySelectorAll("[data-family]")
      .forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [open, group, query]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function row(name) {
    return (
      <button
        type="button"
        role="option"
        aria-selected={name === family}
        key={name}
        data-family={name}
        style={{ fontFamily: '"' + name + '",sans-serif' }}
        onFocus={() => preview(name)}
        onPointerEnter={() => preview(name)}
        onClick={() => {
          close();
          choose(name);
        }}
      >
        {localNames[name] || name}
        {family === name && <Check size={13} />}
      </button>
    );
  }
  const google = fontGroups[group].filter(matches),
    local = locals.filter(matches);
  return (
    <div
      className="font-picker"
      ref={root}
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          const rows = Array.from(
            list.current.querySelectorAll("[role=option]"),
          );
          const active = rows.indexOf(document.activeElement);
          const next =
            e.key === "ArrowDown"
              ? active + 1
              : active < 0
                ? rows.length - 1
                : active - 1;
          if (rows.length) rows[(next + rows.length) % rows.length].focus();
        }
      }}
    >
      <span className="field-label">Font family</span>
      <button
        className="picker-trigger"
        aria-label={"Font family: " + (localNames[family] || family)}
        aria-haspopup="listbox"
        aria-expanded={open}
        ref={trigger}
        onClick={() => {
          setQuery("");
          setGroup(fontGroups.normal.includes(family) ? "normal" : "premium");
          setOpen(!open);
        }}
      >
        <span style={{ fontFamily: family }}>
          {localNames[family] || family}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="font-dropdown">
          <label className="search-box">
            <Search size={14} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a font"
              aria-label="Find a font"
            />
          </label>
          <div className="paint-modes">
            {Object.keys(fontGroups).map((g) => (
              <button
                key={g}
                aria-pressed={group === g}
                onClick={() => setGroup(g)}
              >
                {g === "premium" ? "Premium" : "Normal"}{" "}
                <small>{fontGroups[g].length}</small>
              </button>
            ))}
          </div>
          <div
            className="font-list"
            ref={list}
            role="listbox"
            aria-label={group + " font families"}
          >
            {google.map(row)}
            {local.length > 0 && (
              <div role="group" aria-label="Local fonts">
                <span className="local-heading">Local fonts</span>
                {local.map(row)}
              </div>
            )}
            {!google.length && !local.length && (
              <small>No matching fonts in this group.</small>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
