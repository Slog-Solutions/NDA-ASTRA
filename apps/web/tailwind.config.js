/** Semantic tokens come from CSS variables (styles/index.css) so light/dark share one component layer. */
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: c("canvas"), surface: c("surface"), raised: c("raised"), sunken: c("sunken"),
        ink: c("ink"), muted: c("muted"), faint: c("faint"), line: c("line"), "line-strong": c("line-strong"),
        brand: c("brand"), "brand-strong": c("brand-strong"), "on-brand": c("on-brand"),
        gold: c("gold"), "gold-soft": c("gold-soft"),
        success: c("success"), warn: c("warn"), danger: c("danger"), info: c("info"),
      },
      fontFamily: {
        sans: ['"Inter Variable"', '"Noto Sans Devanagari"', "system-ui", "sans-serif"],
        display: ['"Playfair Display"', '"Noto Sans Devanagari"', "Georgia", "serif"],
        serif: ['"Playfair Display"', '"Noto Sans Devanagari"', "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(var(--shadow) / .06), 0 1px 1px rgb(var(--shadow) / .04)",
        pop: "0 12px 32px rgb(var(--shadow) / .22), 0 2px 6px rgb(var(--shadow) / .12)",
      },
      borderRadius: { xl: "0.875rem" },
      keyframes: {
        fadeUp: { from: { opacity: 0, transform: "translateY(6px)" }, to: { opacity: 1, transform: "none" } },
        pulseSoft: { "0%,100%": { opacity: 1 }, "50%": { opacity: 0.5 } },
      },
      animation: { fadeUp: "fadeUp .25s ease-out both", pulseSoft: "pulseSoft 1.6s ease-in-out infinite" },
    },
  },
  plugins: [],
};
