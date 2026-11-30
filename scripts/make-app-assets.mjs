// Renders the EZIT ELITE shield (same paths as <Logo/>) into the source images @capacitor/assets expects.
// Run: node scripts/make-app-assets.mjs && npx @capacitor/assets generate --android
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'

const BG = '#07080B', ACCENT = '#4CC6EA'
const shield = (size, scale, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">${extra}
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)" fill="none" stroke="${ACCENT}" stroke-linecap="round">
    <path d="M16 3.5l10 4.8v8.2c0 6.2-4.3 10-10 12-5.7-2-10-5.8-10-12V8.3z" stroke-width="1.3"/>
    <path d="M16 10v13M16 15.5l-3.6-2.6M16 19l3.6-2.6" stroke-width="1.2"/>
  </g></svg>`
const bgRect = `<rect width="32" height="32" fill="${BG}"/>`

mkdirSync('assets', { recursive: true })
const out = (svg, file) => sharp(Buffer.from(svg)).png().toFile(`assets/${file}`)
await Promise.all([
  out(shield(1024, 0.72, bgRect), 'icon-only.png'),
  out(shield(1024, 0.5), 'icon-foreground.png'), // adaptive icon: keep inside the 66% safe zone
  out(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${`<rect width="1024" height="1024" fill="${BG}"/>`}</svg>`, 'icon-background.png'),
  out(shield(2732, 0.22, bgRect), 'splash.png'),
  out(shield(2732, 0.22, bgRect), 'splash-dark.png'),
])
console.log('assets/ written')
