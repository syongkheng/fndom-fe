/** Original pixel art: the small pictures on the phone's buttons, in letters, one per pixel. */
import { outlinePixels, picture, type Pixels } from './sprite'

const TONES: Record<string, string> = {
  r: '#f0607a',
  R: '#c93f5f',
  l: '#ffd0d8',
  g: '#ffc93c',
  G: '#dd9a2c',
  y: '#fff3b0',
  w: '#ffffff',
  b: '#6cc4e8',
  p: '#a77bd8',
  e: '#6fb95a',
  E: '#4a8c4b',
  s: '#f7cba4',
  S: '#e2a77c',
  c: '#fbe08a',
  o: '#f39a45',
  k: '#4a3a40',
  d: '#dccab6',
}

const ART = {
  /** A party popper. */
  congrats: [
    '......r...b.',
    '..g......p..',
    '......y.r...',
    '.r..b.....g.',
    '....g.w.b...',
    '...gwG...r..',
    '...rgwG.....',
    '..grrgwG.e..',
    '..ggrrgG....',
    '.gwggrG.....',
    '.ggwgG......',
    'ggGG........',
  ],
  /** Two rings. */
  ever: [
    '..bwb.......',
    '...b........',
    '..gggg......',
    '.gy..gGgg...',
    'gy....Gyygg.',
    'g....gG...gG',
    'g....gG...gG',
    'gG...gG...gG',
    '.gG.gGgG.gG.',
    '..gGGG.gGG..',
  ],
  love: [
    '..rrr..rrr..',
    '.rllrrrrrrr.',
    'rllrrrrrrrrR',
    'rlrrrrrrrrrR',
    'rrrrrrrrrrrR',
    '.rrrrrrrrrR.',
    '..rrrrrrrR..',
    '...rrrrrR...',
    '....rrrR....',
    '.....rR.....',
  ],
  /** A rose. */
  lovely: [
    '...rrrrr....',
    '..rlrrrrR...',
    '..rrRRRrR...',
    '..rRrrRrR...',
    '..rrRrrRR...',
    '...rrrrR....',
    '....EE......',
    '.ee.Ee..ee..',
    '.eeeEeeee...',
    '...eEe......',
    '....E.......',
    '....E.......',
  ],
  /** Two glasses touching. */
  cheers: [
    '.....y.y....',
    '......w.....',
    'www......www',
    'wccww..wwccw',
    '.wcccwwcccw.',
    '.wccw..wccw.',
    '..ww....ww..',
    '..w......w..',
    '.w........w.',
    'www......www',
  ],
  /** The sun. */
  best: [
    '.....gg.....',
    '.g...gg...g.',
    '..g.gggg.g..',
    '...gyyggg...',
    '..gyyggggg..',
    'gggyggggggGG',
    'gggggggggGGG',
    '..ggggggGG..',
    '...ggggGG...',
    '..g.gGGG.G..',
    '.g...GG...G.',
    '.....GG.....',
  ],
  /** A pencil. */
  own: [
    '........rrr.',
    '.......rrrrR',
    '......dwrrRR',
    '.....gGdwRR.',
    '....ggGGdw..',
    '...ggGGgG...',
    '..ggGGgG....',
    '.ggGGgG.....',
    '.ssGgG......',
    '.sssG.......',
    '.kss........',
    'kk..........',
  ],
  /** A sealed letter. */
  secret: [
    'wwwwwwwwwwww',
    'wdwwwwwwwwdw',
    'wwdwwwwwwdww',
    'wwwdrwwrdwww',
    'wwwrrrrrrwww',
    'wwwrrrrrRwww',
    'wwwwrrrRwwww',
    'wwdwwrRwwdww',
    'wdwwwwwwwwdw',
    'wwwwwwwwwwww',
  ],
  /** A waving hand. */
  hi: [
    '....ss.ss...',
    '.ss.ss.ss...',
    '.ss.ss.ss.ss',
    '.ss.ss.ss.ss',
    '.sssssssssSS',
    '.sssssssssS.',
    'ssssssssssS.',
    'sssssssssS..',
    '.ssssssssS..',
    '..sssssSS...',
    '...bbbbb....',
    '...bbbbb....',
  ],
  /** Someone in mid-air, arms up, over the ground they left. */
  jump: [
    '.....ss.....',
    '.s..ssss..s.',
    '.ss..ss..ss.',
    '..bbbbbbbb..',
    '....bbbb....',
    '....bbbb....',
    '...pp..pp...',
    '..pp....pp..',
    '..kk....kk..',
    '............',
    '...w....w...',
    '.eeeeeeeeee.',
  ],
  /** Points down; the same one marks a guest on the wall. */
  arrow: [
    '...ggggg...',
    '...gyygG...',
    '...gyygG...',
    'ggggyggGGGG',
    '.ggyggggGG.',
    '..ggggggG..',
    '...ggggG...',
    '....ggG....',
    '.....G.....',
  ],
  /** Words in a bubble. */
  wish: [
    '.wwwwwwwwww.',
    'wwwwwwwwwwww',
    'wwrrwwwrrwww',
    'wrrrrrrrrrww',
    'wrrrrrrrrrww',
    'wwrrrrrrrwww',
    'wwwrrrrrwwww',
    'wwwwrrrwwwww',
    '.wwwwrwwwww.',
    '...www......',
    '..ww........',
  ],
} satisfies Record<string, readonly string[]>

export type IconName = keyof typeof ART
/** Across and down, outline and all. */
export const ICON_SIZE = 14

export function iconPixels(name: IconName): Pixels[] {
  const rows: readonly string[] = ART[name]
  const [across, down] = [12 - rows[0].length, 12 - rows.length].map((spare) => spare >> 1)
  const art = picture(1 + down, rows, TONES, 1 + across)
  return [...outlinePixels(art), ...art]
}
