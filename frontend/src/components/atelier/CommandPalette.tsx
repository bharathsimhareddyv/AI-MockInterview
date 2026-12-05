"use client";

/** ⌘K / Ctrl+K command palette: jump to sections, students and actions. */
import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "./ui";

export interface Command {
  id: string;
  label: string;
  group: string;
  hint?: string;
  keywords?: string;
  run: () => void;
}

export function useCommandShortcut(onOpen: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); onOpen(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpen]);
}

export function CommandPalette({ open, onClose, commands }: { open: boolean; onClose: () => void; commands: Command[] }) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? commands.filter((command) => `${command.label} ${command.group} ${command.keywords ?? ""} ${command.hint ?? ""}`.toLowerCase().includes(q)) : commands;
    return list.slice(0, 40);
  }, [commands, query]);

  useEffect(() => { if (open) { setQuery(""); setCursor(0); setTimeout(() => inputRef.current?.focus(), 0); } }, [open]);
  useEffect(() => { setCursor(0); }, [query]);
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.scrollIntoView({ block: "nearest" }); }, [cursor]);

  if (!open) return null;
  const run = (command?: Command) => { if (!command) return; onClose(); command.run(); };
  let lastGroup = "";

  return (
    <div className="atelier fixed inset-0 z-[60] flex items-start justify-center !bg-transparent px-3 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-taupe" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search students, sections, actions…" aria-label="Search commands"
            className="h-14 w-full bg-transparent text-[15px] text-ink placeholder:text-taupe/70 focus:outline-none focus-visible:outline-none"
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") { event.preventDefault(); setCursor((value) => Math.min(results.length - 1, value + 1)); }
              if (event.key === "ArrowUp") { event.preventDefault(); setCursor((value) => Math.max(0, value - 1)); }
              if (event.key === "Enter") { event.preventDefault(); run(results[cursor]); }
              if (event.key === "Escape") onClose();
            }} />
          <kbd className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-taupe">ESC</kbd>
        </div>
        <ul ref={listRef} className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {results.length === 0 ? <li className="px-3 py-8 text-center text-sm text-taupe">No matches for “{query}”.</li> : null}
          {results.map((command, index) => {
            const header = command.group !== lastGroup ? command.group : null;
            lastGroup = command.group;
            return (
              <li key={command.id}>
                {header ? <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-taupe">{header}</p> : null}
                <button type="button" role="option" aria-selected={cursor === index} data-index={index} onMouseEnter={() => setCursor(index)} onClick={() => run(command)}
                  className={cx("flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm", cursor === index ? "bg-canvas text-ink" : "text-ink/85")}>
                  <span className="truncate">{command.label}</span>
                  {command.hint ? <span className="shrink-0 truncate font-mono text-[11px] text-taupe">{command.hint}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-line bg-canvas/60 px-4 py-2 text-[11px] text-taupe">
          <span><kbd className="font-mono">↑↓</kbd> navigate</span><span><kbd className="font-mono">↵</kbd> open</span><span className="ml-auto font-mono">⌘K</span>
        </div>
      </div>
    </div>
  );
}
