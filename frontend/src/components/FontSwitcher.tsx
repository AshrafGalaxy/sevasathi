import { useEffect, useState } from "react";

const FONT_OPTIONS = [
  {
    id: "jakarta",
    label: "Plus Jakarta",
    stack:
      '"Plus Jakarta Sans", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif',
  },
  {
    id: "inter",
    label: "Inter",
    stack:
      '"Inter", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif',
  },
  {
    id: "lexend",
    label: "Lexend",
    stack:
      '"Lexend", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif',
  },
  {
    id: "roboto",
    label: "Roboto",
    stack:
      '"Roboto", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif',
  },
  {
    id: "roboto-flex",
    label: "Roboto Flex",
    stack:
      '"Roboto Flex", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif',
  },
  {
    id: "system",
    label: "System",
    stack:
      'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
] as const;

type FontId = (typeof FONT_OPTIONS)[number]["id"];

const STORAGE_KEY = "sevasathi_font";

export function FontSwitcher() {
  const [selected, setSelected] = useState<FontId>(() => {
    if (typeof window === "undefined") return "jakarta";
    const saved = window.localStorage.getItem(STORAGE_KEY) as FontId | null;
    return FONT_OPTIONS.some((f) => f.id === saved) ? (saved as FontId) : "jakarta";
  });

  useEffect(() => {
    const option = FONT_OPTIONS.find((f) => f.id === selected) ?? FONT_OPTIONS[0];
    document.documentElement.style.setProperty("--app-font", option.stack);
    window.localStorage.setItem(STORAGE_KEY, option.id);
  }, [selected]);

  return (
    <div className="fixed bottom-3 right-3 z-50 inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur border border-slate-200 shadow-sm px-2.5 py-1 text-[11px] font-semibold text-slate-600">
      <span className="text-slate-400 mr-1">Font:</span>
      {FONT_OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => setSelected(opt.id)}
          className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
            selected === opt.id
              ? "bg-teal-600 text-white"
              : "hover:bg-slate-100 text-slate-600"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
