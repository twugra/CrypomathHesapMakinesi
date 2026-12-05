// ─────────────────────────────────────────────────────────────
//  CUSTOM — cryptomath çözücü
//  Komutu yaz + enter, sonra sorulara kelimeyle cevap ver.
// ─────────────────────────────────────────────────────────────

export type CustomCtx = {
  print: (text: string) => void
  clear: () => void
  ask: (prompt: string) => Promise<string>
  copy: (text: string) => Promise<void>
}

export type CustomArgs = {
  kb: string
}

const alfabeEng = 'abcdefghijklmnopqrstuvwxyz'.split('')
const alfabeTr = 'abcçdefgğhıijklmnoöprsştuüvyz'.split('')

const MENU = [
  'komut yaz + enter:',
  'binary · sayi · sezar',
  'vigenere · atbash',
  'zigzag · hill · scytale',
  'manuel (zigzag satırları)',
  'menu · temizle',
]

// ── yardımcılar ──────────────────────────────────────────────

const lower = (s: string, tr: boolean) => s.toLocaleLowerCase(tr ? 'tr' : 'en')
const mod = (a: number, n: number) => ((a % n) + n) % n
const harfMi = (c: string) => /[\p{L}\p{N}]/u.test(c)

async function sor(ctx: CustomCtx, prompt: string, secenekler: Record<string, string[]>): Promise<string> {
  // secenekler: { sonuc: [kabul edilen yazılışlar] }
  while (true) {
    const cevap = (await ctx.ask(prompt)).trim().toLocaleLowerCase('tr')
    for (const [sonuc, yazilislar] of Object.entries(secenekler)) {
      if (yazilislar.includes(cevap)) return sonuc
    }
    ctx.print(`geçersiz: ${Object.values(secenekler).map((v) => v[0]).join('/')}`)
  }
}

async function sayiSor(ctx: CustomCtx, prompt: string): Promise<number> {
  while (true) {
    const n = parseInt((await ctx.ask(prompt)).trim(), 10)
    if (!Number.isNaN(n)) return n
    ctx.print('sayı gir.')
  }
}

const alfabeSor = async (ctx: CustomCtx) => {
  const a = await sor(ctx, 'Alfabe (tr / eng): ', {
    tr: ['tr', 'türkçe', 'turkce'],
    eng: ['eng', 'en', 'ingilizce'],
  })
  return a === 'tr'
}

const modSor = (ctx: CustomCtx) =>
  sor(ctx, 'İşlem (şifrele / çöz): ', {
    e: ['şifrele', 'sifrele', 'e'],
    d: ['çöz', 'coz', 'd'],
  })

const evetMi = async (ctx: CustomCtx, prompt: string) => {
  const c = await sor(ctx, prompt, { e: ['evet', 'e', 'yes', 'y'], h: ['hayır', 'hayir', 'h', 'no', 'n'] })
  return c === 'e'
}

// ── binary / sayı ────────────────────────────────────────────

async function binary(ctx: CustomCtx) {
  const g = await ctx.ask('Binary (boşlukla ayır): ')
  const out = g
    .trim()
    .split(/\s+/)
    .map((b) => (/^[01]+$/.test(b) ? String(parseInt(b, 2)) : `?${b}?`))
  ctx.print(out.join(' '))
}

async function sayi(ctx: CustomCtx) {
  const g = await ctx.ask('Sayılar (boşlukla ayır): ')
  const out = g
    .trim()
    .split(/\s+/)
    .map((s) => (/^\d+$/.test(s) ? parseInt(s, 10).toString(2) : `?${s}?`))
  ctx.print(out.join(' '))
}

// ── sezar ────────────────────────────────────────────────────

async function sezar(ctx: CustomCtx) {
  const tr = await alfabeSor(ctx)
  const abc = tr ? alfabeTr : alfabeEng
  const n = abc.length

  const kaydir = (msg: string, k: number) =>
    [...msg]
      .map((c) => {
        const i = abc.indexOf(c)
        return i === -1 ? c : abc[mod(i + k, n)]
      })
      .join('')

  const islem = await sor(ctx, 'İşlem (şifrele/çöz/kır): ', {
    e: ['şifrele', 'sifrele', 'e'],
    d: ['çöz', 'coz', 'd'],
    k: ['kır', 'kir', 'k'],
  })

  const msg = lower(await ctx.ask('Mesaj: '), tr)

  if (islem === 'k') {
    for (let i = 0; i < n; i++) {
      ctx.print(`${String(i).padStart(2)}: ${kaydir(msg, -i)}`)
    }
    return
  }
  const k = await sayiSor(ctx, 'Kaydırma: ')
  ctx.print(kaydir(msg, islem === 'e' ? k : -k))
}

// ── vigenere ─────────────────────────────────────────────────

async function vigenere(ctx: CustomCtx) {
  const tr = await alfabeSor(ctx)
  const abc = tr ? alfabeTr : alfabeEng
  const sifrele = (await modSor(ctx)) === 'e'

  const metin = lower(await ctx.ask('Metin: '), tr)
  const key = [...lower(await ctx.ask('Anahtar: '), tr)].map((c) => abc.indexOf(c)).filter((i) => i !== -1)
  if (key.length === 0) {
    ctx.print('Anahtarda geçerli harf yok.')
    return
  }

  const n = abc.length
  let i = 0
  let sonuc = ''
  for (const c of metin) {
    const idx = abc.indexOf(c)
    if (idx !== -1) {
      const k = (key[i % key.length] + 1) * (sifrele ? 1 : -1) // a=1 (şifrelemede vigenere + 1'lik sezar ile aynı)
      sonuc += abc[mod(idx + k, n)]
      i++ // anahtar sadece harflerde ilerler
    } else {
      sonuc += c
    }
  }
  ctx.print((sifrele ? 'şifreli' : 'çözülmüş') + ': ' + sonuc)
}

// ── atbash ───────────────────────────────────────────────────

async function atbash(ctx: CustomCtx) {
  const tr = await alfabeSor(ctx)
  const abc = tr ? alfabeTr : alfabeEng
  const msg = lower(await ctx.ask('Mesaj: '), tr)
  const out = [...msg]
    .map((c) => {
      const i = abc.indexOf(c)
      return i === -1 ? c : abc[abc.length - 1 - i]
    })
    .join('')
  ctx.print(out)
}

// ── zigzag ───────────────────────────────────────────────────

async function zigzag(ctx: CustomCtx) {
  const m = await modSor(ctx)
  let metin = await ctx.ask('Metin: ')
  const ray = await sayiSor(ctx, 'Ray sayısı (anahtar): ')
  if (await evetMi(ctx, 'Boşluk at? (evet/hayır): ')) {
    metin = [...metin].filter(harfMi).join('')
  }

  const harfler = [...metin]
  const n = harfler.length
  if (ray < 2 || ray >= n) {
    ctx.print('Ray sayısı 2 ile (metin uzunluğu - 1) arasında olmalı, metin değişmedi.')
    ctx.print('Sonuç: ' + metin)
    return
  }

  // her karakterin hangi raya düştüğü
  const desen: number[] = []
  let r = 0
  let adim = 1
  for (let i = 0; i < n; i++) {
    desen.push(r)
    if (r === 0) adim = 1
    else if (r === ray - 1) adim = -1
    r += adim
  }

  // ray ray okunan sıra (kararlı sıralama)
  const sira = [...Array(n).keys()].sort((a, b) => desen[a] - desen[b] || a - b)

  let duz: string
  let sifreli: string
  if (m === 'e') {
    duz = metin
    sifreli = sira.map((i) => harfler[i]).join('')
  } else {
    sifreli = metin
    const cikti: string[] = Array(n).fill('')
    sira.forEach((i, k) => {
      cikti[i] = harfler[k]
    })
    duz = cikti.join('')
  }

  const duzH = [...duz]
  ctx.print('Zigzag deseni:')
  for (let rr = 0; rr < ray; rr++) {
    ctx.print(duzH.map((c, i) => (desen[i] === rr ? c : '.')).join(''))
  }
  ctx.print('')
  ctx.print('düz: ' + duz)
  ctx.print('şifreli: ' + sifreli)
}

// ── manuel zigzag ────────────────────────────────────────────
// Ray satırları elle girilir (en az 2), zigzag okunarak düz metin çıkar.

async function manuel(ctx: CustomCtx) {
  const satirlar: string[][] = []
  while (true) {
    const bos = satirlar.length >= 2
    const g = await ctx.ask(`Satır ${satirlar.length + 1}${bos ? ' (boş = bitir)' : ''}: `)
    const t = g.trim()
    if (bos && (t === '' || lower(t, true) === 'bitti')) break
    if (t === '') {
      ctx.print('en az 2 satır gir.')
      continue
    }
    satirlar.push([...t])
  }

  const ray = satirlar.length
  const uzunluklar = satirlar.map((s) => s.length)
  const n = uzunluklar.reduce((a, b) => a + b, 0)

  // her karakterin hangi raya düştüğü (üstten başlar, aşağı iner, geri çıkar)
  const desen: number[] = []
  let r = 0
  let adim = 1
  for (let i = 0; i < n; i++) {
    desen.push(r)
    if (r === 0) adim = 1
    else if (r === ray - 1) adim = -1
    r += adim
  }

  const beklenen = Array(ray).fill(0)
  desen.forEach((x) => beklenen[x]++)
  if (beklenen.some((b, i) => b !== uzunluklar[i])) {
    ctx.print('Satır uzunlukları zigzag ile uyuşmuyor.')
    ctx.print('girilen: ' + uzunluklar.join(' '))
    ctx.print('olması gereken: ' + beklenen.join(' '))
    return
  }

  const sayac = Array(ray).fill(0)
  const duz = desen.map((x) => satirlar[x][sayac[x]++]).join('')

  const duzH = [...duz]
  ctx.print('Zigzag deseni:')
  for (let rr = 0; rr < ray; rr++) {
    ctx.print(duzH.map((c, i) => (desen[i] === rr ? c : '.')).join(''))
  }
  ctx.print('')
  ctx.print('düz: ' + duz)
  ctx.print('şifreli: ' + satirlar.map((s) => s.join('')).join(''))
}

// ── hill ─────────────────────────────────────────────────────

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

function minor(m: number[][], i: number, j: number): number[][] {
  return m.filter((_, x) => x !== i).map((row) => row.filter((_, y) => y !== j))
}

function det(m: number[][]): number {
  if (m.length === 1) return m[0][0]
  let s = 0
  for (let j = 0; j < m.length; j++) {
    s += (j % 2 === 0 ? 1 : -1) * m[0][j] * det(minor(m, 0, j))
  }
  return s
}

async function hill(ctx: CustomCtx) {
  const m = await modSor(ctx)
  const metin = await ctx.ask('Metin: ')
  const anahtar = await ctx.ask('Anahtar (4/9/16 harf): ')

  // sadece A-Z kullanılır
  const harf = [...metin.toUpperCase()].filter((c) => c >= 'A' && c <= 'Z').map((c) => c.charCodeAt(0) - 65)
  const k = [...anahtar.toUpperCase()].filter((c) => c >= 'A' && c <= 'Z').map((c) => c.charCodeAt(0) - 65)

  const n = Math.round(Math.sqrt(k.length))
  if (n < 2 || n * n !== k.length) {
    ctx.print('Anahtar uzunluğu 4, 9, 16 gibi tam kare olmalı.')
    return
  }

  const M: number[][] = []
  for (let i = 0; i < n; i++) M.push(k.slice(i * n, (i + 1) * n))

  const d = mod(det(M), 26)
  if (gcd(d, 26) !== 1) {
    ctx.print(`Anahtar matrisi geçersiz: det = ${d}, 26 ile aralarında asal değil (tersi yok).`)
    return
  }

  // ters matris (adjugate yöntemi, mod 26)
  let invD = 1
  while (mod(d * invD, 26) !== 1) invD++
  const ters: number[][] = []
  for (let i = 0; i < n; i++) {
    const satir: number[] = []
    for (let j = 0; j < n; j++) {
      satir.push(mod(invD * ((i + j) % 2 === 0 ? 1 : -1) * det(minor(M, j, i)), 26))
    }
    ters.push(satir)
  }

  const A = m === 'e' ? M : ters

  if (m === 'e') {
    while (harf.length % n) harf.push(23) // eksik blok X ile tamamlanır
  } else if (harf.length % n) {
    ctx.print(`Şifreli metin uzunluğu ${n} katı olmalı (şu an ${harf.length}).`)
    return
  }

  const bloklar: number[][] = []
  const sonuclar: number[][] = []
  for (let i = 0; i < harf.length; i += n) {
    const b = harf.slice(i, i + n)
    const s: number[] = []
    for (let r = 0; r < n; r++) {
      let t = 0
      for (let c = 0; c < n; c++) t += A[r][c] * b[c]
      s.push(mod(t, 26))
    }
    bloklar.push(b)
    sonuclar.push(s)
  }

  const yaz = (x: number[]) => x.map((v) => String.fromCharCode(v + 65)).join('')
  const giris = bloklar.map(yaz).join('')
  const cikis = sonuclar.map(yaz).join('')

  ctx.print('Anahtar matrisi:')
  M.forEach((r) => ctx.print(r.map((x) => String(x).padStart(2)).join(' ')))

  if (m === 'd') {
    ctx.print('')
    ctx.print('Ters matris (mod 26):')
    ters.forEach((r) => ctx.print(r.map((x) => String(x).padStart(2)).join(' ')))
  }

  ctx.print('')
  ctx.print('Bloklar:')
  bloklar.forEach((b, i) => {
    ctx.print(`${yaz(b)}→${yaz(sonuclar[i])}`)
  })

  ctx.print('')
  if (m === 'e') {
    ctx.print('düz: ' + giris)
    ctx.print('şifreli: ' + cikis)
  } else {
    ctx.print('şifreli: ' + giris)
    ctx.print('düz: ' + cikis)
  }
}

// ── scytale ──────────────────────────────────────────────────

async function scytale(ctx: CustomCtx) {
  const m = await modSor(ctx)
  let metin = await ctx.ask('Metin: ')
  const r = await sayiSor(ctx, 'Çubuk harf sayısı: ')
  if (await evetMi(ctx, 'Boşluk at? (evet/hayır): ')) {
    metin = [...metin].filter(harfMi).join('')
  }

  let h = [...metin]
  const n = h.length
  if (r < 2 || r >= n) {
    ctx.print('Anahtar 2 ile (metin uzunluğu - 1) arasında olmalı, metin değişmedi.')
    ctx.print('Sonuç: ' + metin)
    return
  }

  let satirlar: string[][]
  let duz: string
  let sifreli: string

  if (m === 'e') {
    const c = Math.ceil(n / r) // çubuk boyunca harf sayısı
    while (h.length < r * c) h.push('X') // eksik kısım X ile tamamlanır
    satirlar = []
    for (let i = 0; i < r; i++) satirlar.push(h.slice(i * c, (i + 1) * c))
    duz = h.join('')
    let s = ''
    for (let j = 0; j < c; j++) for (let i = 0; i < r; i++) s += satirlar[i][j]
    sifreli = s
  } else {
    if (n % r) {
      ctx.print(`Şifreli metin uzunluğu ${r} katı olmalı (şu an ${n}).`)
      return
    }
    const c = n / r
    satirlar = []
    for (let i = 0; i < r; i++) {
      const satir: string[] = []
      for (let j = 0; j < c; j++) satir.push(h[j * r + i])
      satirlar.push(satir)
    }
    sifreli = metin
    duz = satirlar.map((s) => s.join('')).join('')
  }

  ctx.print('Çubuk deseni:')
  satirlar.forEach((s) => ctx.print(s.join('')))
  ctx.print('')
  ctx.print('düz: ' + duz)
  ctx.print('şifreli: ' + sifreli)
}

// ── giriş noktaları ──────────────────────────────────────────

export async function custom_on_start(ctx: CustomCtx): Promise<void> {
  MENU.forEach((l) => ctx.print(l))
}

export async function custom_running(ctx: CustomCtx, args: CustomArgs): Promise<void> {
  const kb = args.kb.trim().toLocaleLowerCase('tr')

  const komutlar: Record<string, (c: CustomCtx) => Promise<void>> = {
    binary,
    sayi,
    sayı: sayi,
    sezar,
    vigenere,
    atbash,
    zigzag,
    manuel,
    mzigzag: manuel,
    hill,
    scytale,
  }

  if (kb === '' || kb === 'menu' || kb === 'menü') {
    MENU.forEach((l) => ctx.print(l))
    return
  }
  if (kb === 'temizle' || kb === 'clear') {
    ctx.clear()
    return
  }

  const f = komutlar[kb]
  if (!f) {
    ctx.print(`"${kb}" diye bir komut yok. "menu" yaz.`)
    return
  }
  await f(ctx)
}
