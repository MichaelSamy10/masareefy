"use client";

/**
 * Switches between light and dark. Follows the device until the first press.
 * The choice is stored in a cookie so the server renders the right theme from the first paint.
 */
function toggle() {
  const root = document.documentElement;
  const current =
    root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = current === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
}

const icon = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/** Both states are rendered and CSS shows the right one, so nothing flickers on load. */
export function ThemeToggle() {
  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-lg font-medium text-muted hover:text-ink lg:justify-start lg:px-3"
    >
      <span className="contents dark:hidden">
        <svg {...icon} className="size-5">
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />
        </svg>
        <span className="max-lg:sr-only">الوضع الغامق</span>
      </span>
      <span className="hidden dark:contents">
        <svg {...icon} className="size-5">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <span className="max-lg:sr-only">الوضع الفاتح</span>
      </span>
    </button>
  );
}
