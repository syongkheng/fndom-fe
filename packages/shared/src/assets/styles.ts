// The look both sites share; each app's main.ts imports this, so the order below is the order of the CSS.
// Fonts are self-hosted (bundled from @fontsource) instead of Google Fonts, so visitors' browsers
// never call a third-party font server (see the privacy page). Noto Sans SC is split by unicode-range,
// so a browser only downloads the slices for the characters on screen.
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
import '@fontsource/noto-sans-sc/400.css'
import '@fontsource/noto-sans-sc/500.css'
import '@fontsource/noto-sans-sc/700.css'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './main.css'
import './typography.css'
