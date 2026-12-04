import { fontFamily } from "tailwindcss/defaultTheme";
import type { Config } from "tailwindcss";

// Semantic status colour: DEFAULT (fill/icon), text (AA on card), bg (tint).
const status = (n: string) => ({
	DEFAULT: `hsl(var(--${n}) / <alpha-value>)`,
	text: `hsl(var(--${n}-text) / <alpha-value>)`,
	bg: `hsl(var(--${n}-bg))`
});

const config: Config = {
	darkMode: ["class"],
	content: [
		"./src/**/*.{html,js,svelte,ts}",
		// The wallet component ships Tailwind utility classes in its markup.
		"./node_modules/wallet-svelte-component/dist/**/*.{js,svelte}"
	],
	safelist: ["dark"],
	theme: {
		container: {
			center: true,
			padding: "2rem",
			screens: {
				"2xl": "1400px"
			}
		},
		extend: {
			colors: {
				border: "hsl(var(--border) / <alpha-value>)",
				input: "hsl(var(--input) / <alpha-value>)",
				ring: "hsl(var(--ring) / <alpha-value>)",
				background: "hsl(var(--background) / <alpha-value>)",
				foreground: "hsl(var(--foreground) / <alpha-value>)",
				primary: {
					DEFAULT: "hsl(var(--primary) / <alpha-value>)",
					foreground: "hsl(var(--primary-foreground) / <alpha-value>)"
				},
				secondary: {
					DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
					foreground: "hsl(var(--secondary-foreground) / <alpha-value>)"
				},
				destructive: {
					DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
					foreground: "hsl(var(--destructive-foreground) / <alpha-value>)"
				},
				muted: {
					DEFAULT: "hsl(var(--muted) / <alpha-value>)",
					foreground: "hsl(var(--muted-foreground) / <alpha-value>)"
				},
				accent: {
					DEFAULT: "hsl(var(--accent) / <alpha-value>)",
					foreground: "hsl(var(--accent-foreground) / <alpha-value>)"
				},
				popover: {
					DEFAULT: "hsl(var(--popover) / <alpha-value>)",
					foreground: "hsl(var(--popover-foreground) / <alpha-value>)"
				},
				card: {
					DEFAULT: "hsl(var(--card) / <alpha-value>)",
					foreground: "hsl(var(--card-foreground) / <alpha-value>)"
				},
				"amber-text": "var(--amber-text)",
				"surface-1": "hsl(var(--surface-1) / <alpha-value>)",
				"surface-2": "hsl(var(--surface-2) / <alpha-value>)",
				"surface-3": "hsl(var(--surface-3) / <alpha-value>)",
				positive: status("positive"),
				negative: status("negative"),
				locked: status("locked"),
				unlocked: status("unlocked"),
				pointer: status("pointer"),
				info: status("info"),
				warning: status("warning")
			},
			borderRadius: {
				xl: "var(--radius-lg)",
				lg: "var(--radius)",
				md: "calc(var(--radius) - 2px)",
				sm: "var(--radius-sm)"
			},
			boxShadow: {
				card: "var(--shadow-card)",
				pop: "var(--shadow-pop)"
			},
			fontSize: {
				micro: ["0.6875rem", { lineHeight: "1rem" }]
			},
			fontFamily: {
				sans: ["Inter", ...fontFamily.sans]
			}
		}
	},
};

export default config;
