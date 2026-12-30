/* Pezzi comuni dei disegni e contenitori da colorare. Riquadro 64x64, base a y=62, nessun contorno. */
export type Punto = readonly [x: number, y: number]
export const W = 'rgba(255,255,255,.45)', S = 'rgba(0,0,0,.13)'
export const p = (f: string, d: string, x?: string) => `<path fill="${f}" d="${d}"${x || ''}/>`
export const l = (s: string, d: string, w = 2) => `<path fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`
export const c = (f: string, x: number, y: number, r: number, r2 = r) => `<ellipse fill="${f}" cx="${x}" cy="${y}" rx="${r}" ry="${r2}"/>`
export const q = (f: string, x: number, y: number, w: number, h: number, r = 0) => `<rect fill="${f}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`
export const g = (t: string, ...x: string[]) => `<g transform="${t}">${x.join('')}</g>`
export const giro = (a: number, ...x: string[]) => g(`rotate(${a} 32 38)`, ...x)
export const punti = (f: string, posti: readonly Punto[], r = 2, r2 = r) => posti.map(([x, y]) => c(f, x, y, r, r2)).join('')
export const foglia = (x: number, y: number, a = 0, s = 1, f = '#4FA84D') => g(`translate(${x} ${y}) rotate(${a}) scale(${s})`, p(f, 'M0 0C4-9 13-11 20-8 17 1 9 5 0 0z'))
export const picciolo = (d: string) => l('#6B4A1C', d, 3)
export const spicchi = (x: number, y: number, r: number, f: string, n = 8) => Array.from({ length: n }, (_, i) => g(`translate(${x} ${y}) rotate(${360 / n * i})`, p(f, `M0 ${-r * .14}L${-r * .3} ${-r * .82}Q0 ${-r * 1.08} ${r * .3} ${-r * .82}z`))).join('')
export const palla = (f: string, x = 32, y = 41, r = 21) => c(f, x, y, r) + c(W, x - r * .45, y - r * .3, r * .2, r * .38)
export const cespo = (a: string, b: string, v = 'rgba(255,255,255,.6)') => p(a, 'M32 62C10 56 4 34 14 16c4 2 7 0 9-6 5 3 13 3 18 0 2 6 5 8 9 6 10 18 4 40-18 46z') + p(b, 'M32 60C20 52 17 36 24 22c5 3 11 3 16 0 7 14 4 30-8 38z') + l(v, 'M32 56V26M32 44l-7-8M32 44l7-8')
export const cavolo = (a: string, b: string, v: string) => c(a, 32, 39, 26, 23) + p(b, 'M12 46C9 28 20 16 34 17c14 1 20 14 17 26-3 12-14 18-24 16-8-1-14-6-15-13z') + l(v, 'M30 58c-2-14 0-26 6-38M30 46c-6-4-9-8-11-14M32 38c5-2 9-5 12-10M31 52c7-1 12-3 16-8', 1.8)
export const grappolo = (f: string, luce: string) => punti(f, [[18, 27], [29, 24], [40, 25], [48, 32], [23, 36], [34, 35], [42, 40], [28, 46], [37, 49], [32, 56]], 7) + punti(luce, [[16, 25], [27, 22], [38, 23], [46, 30], [21, 34], [32, 33], [40, 38], [26, 44], [35, 47], [30, 54]], 2) + picciolo('M32 20c0-6 1-10 3-15') + foglia(34, 15, -8, 1)
export const corpoPesce = (a: string, b: string, d: string) => p(a, 'M3 42c11-19 32-20 43-5l14-11c-3 11-3 21 0 32L46 47C34 62 14 60 3 42z') + p(b, 'M7 44c12 8 26 9 38 1C33 59 16 58 7 44z') + p(d, 'M23 27c5-8 13-8 17-6-3 4-3 7-3 9z') + c('#fff', 15, 39, 3.5) + c('#12323F', 15, 39, 1.7)
export const mazzo = (x: readonly (readonly [angolo: number, scala?: number, sposta?: number])[], ...f: string[]) => x.map(([a, s = 1, dx = 0]) => g(`translate(${32 + dx} 60) rotate(${a}) scale(${s})`, ...f)).join('')
export const vassoio = (f = '#C9D6DC') => p(f, 'M4 46h56l-6 16H10z') + p(S, 'M4 46h56l-1 3H5z')
export const gambero = (x: number, y: number, s: number, f = '#F0795A') => g(`translate(${x} ${y}) scale(${s})`, p(f, 'M4 22C6 6 24-2 38 6c12 7 12 24 0 32-6 4-14 4-18 0 10 0 17-4 17-12 0-7-9-9-15-5-4 3-8 6-14 6-3 0-5-2-4-5z'), l('#FBD3C4', 'M20 5l3 12M30 3l0 14M40 9l-6 11M44 20l-9 4M41 33l-7-5', 2), c('#12323F', 11, 18, 1.8), l(f, 'M6 20C-2 16-4 8-2 2M8 16C2 10 4 4 8 0', 1.6), p('#C9503A', 'M20 37l-10 7 2-9zM21 38l-3 11-6-6z'))
export const salsiccia = (f: string, luce: string, a: number, x: number, y: number, s = 1) => g(`translate(${x} ${y}) rotate(${a}) scale(${s})`, q(f, -22, -7, 44, 14, 7), q(luce, -16, -4.5, 26, 3, 1.5), l(f, 'M-24 0h-2M24 0h2', 3))
export const fetta = (f: string, b: string, x: number, y: number, r: number, z = '') => c(b, x, y, r) + c(f, x, y, r - 2.5) + z
export const riccio = (f: string, x: number, y: number, r: number) => `<circle fill="none" stroke="${f}" stroke-width="${r * .62}" cx="${x}" cy="${y}" r="${r}"/>`
export const chicchi = (f: string, l2: readonly Punto[], rx = 3, ry = 1.6, a = -30) => l2.map(([x, y], i) => `<ellipse fill="${f}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a + i * 37 % 90} ${x} ${y})"/>`).join('')
export const MUCCHIO: readonly Punto[] = [[12, 56], [21, 57], [30, 57], [39, 57], [48, 57], [16, 49], [25, 49], [34, 49], [43, 49], [21, 41], [30, 41], [39, 41], [26, 34], [34, 34], [30, 27]]

export const dentro = (d: string, x: number, y: number, m: number) => (d ? g(`translate(${x - m / 2} ${y - m / 2}) scale(${m / 64})`, d) : '')
/** Contenitori: colore, eventuale secondo colore, disegno da mettere sull'etichetta. */
type Forma = (f: string, t: string | undefined, d: string) => string
export const FORME: Readonly<Record<string, Forma>> = {
  vasetto: (f, t, d) => p(f, 'M12 18h40v38q0 6-6 6H18q-6 0-6-6z') + p(t || '#6E8791', 'M9 7h46v12H9z') + p('#FFFAEF', 'M12 26h40v28H12z') + dentro(d, 32, 40, 25) + p(W, 'M16 20h4v39h-4z') + p(S, 'M46 19h6v37q0 5-6 6z') + p(S, 'M9 15h46v4H9z'),
  barattolo: (f, _t, d) => p('#B4C2C9', 'M10 12h44v46c0 6-44 6-44 0z') + p(f, 'M10 18h44v36c-10 5-34 5-44 0z') + c('#D9E2E6', 32, 12, 22, 6) + c('#B4C2C9', 32, 12, 17, 4) + c('#FFFAEF', 32, 37, 16, 15) + dentro(d, 32, 37, 23) + p(W, 'M14 19h4v36l-4-1z') + p(S, 'M47 18h7v36l-7 2z'),
  scatoletta: (f, _t, d) => c('#8FA0A8', 32, 53, 29, 9) + p(f, 'M3 27h58v26c0 12-58 12-58 0z') + c('#D9E2E6', 32, 27, 29, 9) + c('#B4C2C9', 32, 27, 23, 6) + l('#EFF4F6', 'M28 27a5 2.500 0 1 0 8 0z', 2) + c('#FFFAEF', 32, 47, 16, 11.5) + dentro(d, 32, 47, 19) + p(S, 'M53 34c5-1 8-4 8-7v26c0 3-3 5-8 7z'),
  lattina: (f, _t, d) => p('#B4C2C9', 'M18 4h28l4 7v46l-4 5H18l-4-5V11z') + p(f, 'M14 13h36v42H14z') + p('#D9E2E6', 'M18 4h28l2 4H16z') + c('#FFFAEF', 32, 34, 14.5) + dentro(d, 32, 34, 21) + p(W, 'M17 13h4v42h-4z') + p(S, 'M44 13h6v42h-6z'),
  bottiglia: (f, t, d) => p(f, 'M25 10h14v9l9 11v28q0 4-4 4H20q-4 0-4-4V30l9-11z') + p(t || '#C92F1C', 'M23 2h18v10H23z') + p('#FFFAEF', 'M16 32h32v22H16z') + dentro(d, 32, 43, 20) + p(W, 'M20 31l5-7v36h-5z') + p(S, 'M41 23l7 8v27q0 4-4 4h-3z'),
  cartone: (f, t, d) => p('#E9F1F4', 'M13 22h38v40H13z') + p('#C9DBE3', 'M13 22L21 9h22l8 13z') + p(t || f, 'M21 3h22v7H21z') + p(f, 'M13 22h38v8H13zM13 55h38v7H13z') + dentro(d, 32, 42, 24) + p(S, 'M45 22h6v40h-6z') + p(S, 'M43 10l8 12h-6z'),
  scatola: (f, t, d) => p(f, 'M10 8h44v54H10z') + p(t || W, 'M10 8h44v8H10z') + c('#FFFAEF', 31, 38, 17) + dentro(d, 31, 38, 24) + p(S, 'M48 8h6v54h-6z'),
  busta: (f, t, d) => p(f, 'M12 8h40c-3 9 3 14 1 24s3 20-1 30H12c-4-10 1-20-1-30s4-15 1-24z') + p(t || '#FFFAEF', 'M11 5h42v6H11zM10 58h44v4H10z') + c('#FFFAEF', 32, 35, 16) + dentro(d, 32, 35, 23) + p(W, 'M15 13h3c-2 12 1 30 0 43h-3c1-14-2-28 0-43z'),
  sacco: (f, t, d) => p(f, 'M12 14h40v44q0 4-4 4H16q-4 0-4-4z') + p(t || 'rgba(0,0,0,.2)', 'M12 14l5-9 5 5 5-5 5 5 5-5 5 5 5-5 5 9z') + p('#FFFAEF', 'M12 24h40v28H12z') + dentro(d, 32, 38, 25) + p(S, 'M45 14h7v44q0 4-4 4h-3z'),
  coppetta: (f, t, d) => p('#FFFAEF', 'M10 18h44l-7 44H17z') + p(f, 'M11 24h42l-1.500 9h-39zM16 55h32l-1 7H17z') + p(t || '#D5DDE2', 'M7 10h50v9H7z') + p('#C3CDD3', 'M50 10l9-5v6l-4 5z') + dentro(d, 32, 43, 21) + p(S, 'M48 18h6l-7 44h-5z'),
  vaschetta: (f, t, d) => p(f, 'M6 32h52l-5 26q-1 4-5 4H16q-4 0-5-4z') + p(t || '#FFFAEF', 'M3 22h58v11H3z') + p('rgba(0,0,0,.08)', 'M3 29h58v4H3z') + c('#FFFAEF', 32, 47, 15, 12) + dentro(d, 32, 47, 20) + p(S, 'M51 33h7l-5 25q-1 4-5 4h-2z'),
  vassoio: (f, _t, d) => dentro(d, 32, 32, 48) + p(f, 'M4 44h56l-6 18H10z') + p(S, 'M4 44h56l-1 3H5z') + p('rgba(255,255,255,.28)', 'M10 14h16L12 44H6z'),
  tubetto: (f, t, d) => p(f, 'M14 5h36l-4 45H18z') + p('rgba(0,0,0,.18)', 'M13 3h38v6H13z') + p(t || '#FFFAEF', 'M21 50h22v12H21z') + c('#FFFAEF', 32, 28, 12, 13) + dentro(d, 32, 28, 18) + p(S, 'M43 9h6l-3 41h-4z'),
  flacone: (f, t, d) => p(f, 'M22 16h14c10 0 14 8 14 18v24q0 4-4 4H18q-4 0-4-4V28c0-7 3-12 8-12z') + p('#E3EEEA', 'M38 26c5 0 6 4 6 9s-3 6-6 5z') + p(t || '#C92F1C', 'M20 4h16v12H20z') + p('#FFFAEF', 'M14 36h36v20H14z') + dentro(d, 32, 46, 19) + p(W, 'M18 24h4v35h-4z') + p(S, 'M44 36h6v22q0 4-4 4h-2z'),
  spruzzino: (f, t, d) => p(f, 'M22 26h20l7 11v21q0 4-4 4H19q-4 0-4-4V37z') + p('#DCE5E9', 'M25 16h13v10H25z') + p(t || '#C92F1C', 'M20 5h23v11H28l-8-4z') + l(t || '#C92F1C', 'M27 16c0 5-3 6-6 7', 3) + p('#FFFAEF', 'M15 38h34v19H15z') + dentro(d, 32, 47.5, 18) + p(S, 'M43 28l6 9v21q0 4-4 4h-2z'),
  bomboletta: (f, t, d) => p(f, 'M16 24q0-7 7-8h18q7 1 7 8v34q0 4-4 4H20q-4 0-4-4z') + p('#DCE5E9', 'M24 10h16v7H24z') + p(t || '#FFFAEF', 'M27 3h10v8H27z') + c('#FFFAEF', 32, 40, 13, 14) + dentro(d, 32, 40, 19) + p(W, 'M19 22h4v37h-4z') + p(S, 'M42 17q6 1 6 7v34q0 4-4 4h-2z'),
  ciotola: (f, _t, d) => dentro(d, 32, 27, 42) + p(f, 'M4 34h56c0 15-8 24-18 26v2H22v-2C12 58 4 49 4 34z') + p(S, 'M4 34h56l-1 4H5z') + p(W, 'M10 41c2 7 6 11 11 13l-2 2c-6-3-10-8-12-15z'),
  piatto: (f, _t, d) => c(S, 32, 55, 29, 6) + c('#fff', 32, 51, 30, 8) + c(f, 32, 50, 22, 5) + dentro(d, 32, 30, 46),
  surgelato: (f, _t, d) => p('#5AA7D6', 'M6 12h52v50H6z') + p(f, 'M6 44h52v18H6z') + p('#DFF1FB', 'M6 12h52v5H6z') + c('#FFFAEF', 29, 41, 17, 16) + dentro(d, 29, 41, 24) + l('#fff', 'M49 21v12M44 24l10 6M54 24l-10 6', 2) + p(S, 'M53 12h5v50h-5z'),
  rotolo: (f, _t, d) => p(f, 'M10 16h34v46H10z') + c(f, 44, 39, 14, 23) + c('#fff', 44, 39, 11, 19) + c('#C79A63', 44, 39, 5, 9) + c('#7E5A34', 44, 39, 3, 6) + dentro(d, 21, 39, 20) + p(W, 'M10 19h32v4H10z')
}
