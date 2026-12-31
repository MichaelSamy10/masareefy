"use client";

import { useState } from "react";

/** Stored in a cookie so the server renders the right theme from the first paint. */
export function ThemeSelect({ initial }: { initial: string }) {
  const [theme, setTheme] = useState(initial);
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      المظهر
      <select
        className="min-h-11 rounded-lg bg-transparent px-1 text-ink"
        value={theme}
        onChange={(event) => {
          const next = event.target.value;
          setTheme(next);
          document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
          if (next === "system") delete document.documentElement.dataset.theme;
          else document.documentElement.dataset.theme = next;
        }}
      >
        <option value="system">حسب الجهاز</option>
        <option value="light">فاتح</option>
        <option value="dark">غامق</option>
      </select>
    </label>
  );
}
