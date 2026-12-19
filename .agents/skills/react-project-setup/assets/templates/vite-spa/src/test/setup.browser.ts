// Browser tests render with the app's real CSS (Tailwind), so layout matches
// production. `vitest-browser-react` registers `render` types and auto-cleanup.
import 'vitest-browser-react'
import '@/styles/global.css'
