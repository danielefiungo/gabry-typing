/** Icone del menu, disegnate a mano in un quadrato 32×32. */

const INK = '#1d2650'

const DRAWINGS = {
  pinguino: `<circle cx="16" cy="16" r="16" fill="#9fd4f5"/>
    <path d="M7 32c-1-13 2-23 9-23s10 10 9 23z" fill="${INK}"/><path d="M10.500 32c-.5-9 1.500-12 5.500-12s6 3 5.500 12z" fill="#fffaf0"/>
    <ellipse cx="13" cy="14.500" rx="3.300" ry="3.800" fill="#fffaf0"/><ellipse cx="19" cy="14.500" rx="3.300" ry="3.800" fill="#fffaf0"/>
    <circle cx="13.600" cy="14.500" r="1.300" fill="${INK}"/><circle cx="18.400" cy="14.500" r="1.300" fill="${INK}"/>
    <path d="M13.300 17h5.400L16 20z" fill="#ff9a2e"/><path d="M8.300 21.500q7.700 3.500 15.400 0v3q-7.700 3.500-15.400 0z" fill="#e63b3e"/>`,
  razzo: `<circle cx="16" cy="16" r="16" fill="#6b4fb0"/><circle cx="7" cy="9" r="1" fill="#fff"/><circle cx="25" cy="21" r="1" fill="#fff"/><circle cx="24" cy="26" r=".7" fill="#fff"/>
    <g transform="rotate(35 16 16)"><path d="M13 24h6l-3 7z" fill="#ffc933"/><path d="M11 16l-4.500 7 5 .5zM21 16l4.500 7-5 .5z" fill="#e63b3e"/>
    <path d="M16 2c5 4.500 6.500 10 6 15l-2 7h-8l-2-7c-.5-5 1-10.500 6-15z" fill="#fffaf0"/><path d="M16 2c2.400 2.100 4 4.500 5 7H11c1-2.500 2.600-4.900 5-7z" fill="#e63b3e"/>
    <circle cx="16" cy="14.500" r="3" fill="#4a9df0" stroke="#e0a030" stroke-width="1.400"/></g>`,
  tastiera: `<circle cx="16" cy="16" r="16" fill="#ffc933"/><rect x="4" y="9" width="24" height="15" rx="3" fill="${INK}"/>
    <g><rect x="6.500" y="11.500" width="3.600" height="3.600" rx="1" fill="#f0567a"/><rect x="11.500" y="11.500" width="3.600" height="3.600" rx="1" fill="#ffc933"/>
    <rect x="16.500" y="11.500" width="3.600" height="3.600" rx="1" fill="#5ec46a"/><rect x="21.500" y="11.500" width="3.600" height="3.600" rx="1" fill="#4a9df0"/>
    <rect x="6.500" y="17.500" width="3.600" height="3.600" rx="1" fill="#fffaf0"/><rect x="11.500" y="17.500" width="8.600" height="3.600" rx="1" fill="#fffaf0"/><rect x="21.500" y="17.500" width="3.600" height="3.600" rx="1" fill="#fffaf0"/></g>`,
  velocita: `<circle cx="16" cy="16" r="16" fill="#7fd6b0"/><rect x="13.500" y="3" width="5" height="4" rx="1.200" fill="${INK}"/><path d="M23.500 7.500l2.500 2.500" stroke="${INK}" stroke-width="2.600" stroke-linecap="round"/>
    <circle cx="16" cy="17.500" r="10" fill="#fffaf0" stroke="${INK}" stroke-width="2.600"/><path d="M16 17.500V9.500a8 8 0 0 1 7.200 4.500z" fill="#ffb3b5"/>
    <path d="M16 17.500l5-4" stroke="#e63b3e" stroke-width="2.400" stroke-linecap="round"/><circle cx="16" cy="17.500" r="1.800" fill="${INK}"/>`,
  scalata: `<path d="M1 29L12 11l5 7 4-5 10 16z" fill="#7d8fc4"/><path d="M12 11l-4.300 7 2.800-1 1.800 2 2-2.300 2.200.6zM21 13l-2.700 3.400 2.700-.4 2 1.700 1-.5z" fill="#fff"/><path d="M12 12V2" stroke="${INK}" stroke-width="1.800" stroke-linecap="round"/><path d="M12.500 2l7 2.500-7 2.800z" fill="#e63b3e"/>`,
  lucchetto: `<path d="M10 15v-4a6 6 0 0 1 12 0v4" stroke="#7f8bb3" stroke-width="3" fill="none"/><rect x="6.500" y="14" width="19" height="14" rx="3" fill="#7f8bb3"/><circle cx="16" cy="21" r="2.200" fill="#f3f8fe"/>`,
  libera: `<path d="M16 28C5 20 3 14.500 4.500 10.500 6.300 5.800 12.700 5.300 16 10.500c3.300-5.200 9.700-4.700 11.500 0C29 14.500 27 20 16 28z" fill="#e63b3e"/><path d="M8.500 11.500q1.200-2.500 3.800-2.300" stroke="#fff" stroke-width="1.800" stroke-linecap="round" fill="none" opacity=".8"/>`,
  minuto: `<rect x="13.500" y="2" width="5" height="4" rx="1.200" fill="${INK}"/><circle cx="16" cy="17.500" r="11" fill="#fffaf0" stroke="${INK}" stroke-width="2.600"/><path d="M16 17.500V10.500M16 17.500l4 3" stroke="#e63b3e" stroke-width="2.400" stroke-linecap="round"/>`,
  facilissimo: `<path d="M3 26q-.5-3 3-3h16l3-9q4 0 4 4 0 8-6 8z" fill="#f2bd97"/><path d="M26 14l-1-5M28 14.500l2-4.500" stroke="#c98a5e" stroke-width="1.600" stroke-linecap="round"/><circle cx="27" cy="16.800" r="1" fill="${INK}"/>
    <circle cx="13" cy="16" r="8.500" fill="#d668d6"/><path d="M13 16a2 2 0 0 1 2 2 4 4 0 0 1-6-3.500 5.500 5.500 0 0 1 10.500-1" stroke="#fffaf0" stroke-width="1.800" fill="none" stroke-linecap="round"/>`,
  facile: `<path d="M22 19q2-6 6-5.500 3.500.8 2.500 4.500-1 3-6 4z" fill="#7ccf8a"/><circle cx="28" cy="16.200" r="1" fill="${INK}"/><rect x="5.500" y="21" width="5" height="6" rx="2.200" fill="#7ccf8a"/><rect x="17" y="21" width="5" height="6" rx="2.200" fill="#7ccf8a"/>
    <path d="M2.500 22.500a11.300 11.300 0 0 1 22.500 0z" fill="#3f9a57"/><path d="M10 14.500h7l2.500 5h-12zM10 14.500l-3.500-1M17 14.500l3-1.500M7.500 19.500l-1.500 3M19.500 19.500l1.500 3" stroke="#bfeac5" stroke-width="1.500" fill="none" stroke-linejoin="round"/>`,
  medio: `<path d="M20.500 11q-4-7-2.500-9 3-.3 5 8zM24 10.500Q22 3 24.500 1.500q3 1 1.500 9.500z" fill="#c9a07a"/><circle cx="4.500" cy="20" r="3" fill="#fffaf0"/>
    <path d="M4 23q1-9 11-8.500 5 .2 7-1 0-5 4-5 5 .5 4.500 5-.6 3.500-4.500 4-1 6-5 7H8q-4 .5-4-1.500z" fill="#d9b48f"/><path d="M8 24.500l-4.500 4M20 23.500l6 4" stroke="#d9b48f" stroke-width="3" stroke-linecap="round"/><circle cx="26.500" cy="12.300" r="1.100" fill="${INK}"/>`,
  difficile: `<path d="M19 1L5 18h9l-3 13 16-18h-9.500z" fill="#ffc933" stroke="#e08a2e" stroke-width="1.600" stroke-linejoin="round"/>`,
}

export type IconName = keyof typeof DRAWINGS

export const isIcon = (name: string): name is IconName => name in DRAWINGS

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 32 32')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('icon')
  svg.innerHTML = DRAWINGS[name]
  return svg
}
