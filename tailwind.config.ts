// Tailwind v4 is primarily CSS-first configured via @theme in globals.css.
// This file can be used for content paths and plugin configuration.
import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
}

export default config
