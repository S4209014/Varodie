// Optimizes ./Assets -> ./public/media, ./Audio -> ./public/audio and writes src/content/media-manifest.json
// Photos: EXIF-rotated, max 1080px wide, WebP.  Videos: rotation baked in, 720x1280 H.264 + poster.
import { readdir, mkdir, writeFile, stat, rm } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import sharp from 'sharp'

const run = promisify(execFile)
const SRC = 'Assets'
const OUT = 'public/media'
const MANIFEST = 'src/content/media-manifest.json'
const slug = (f) => f.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

await mkdir(OUT, { recursive: true })
// Empty the folder rather than deleting it, so a running dev server keeps watching it.
for (const f of await readdir(OUT)) await rm(path.join(OUT, f), { recursive: true, force: true })
const manifest = {}
const PHOTO = ['.jpg', '.jpeg', '.png', '.webp']
const VIDEO = ['.mp4', '.mov', '.m4v']

async function walk(dir) {
  const out = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...(await walk(p)))
    else out.push(p)
  }
  return out
}

async function process(input) {
  const ext = path.extname(input).toLowerCase()
  const id = slug(path.relative(SRC, input))
  if (PHOTO.includes(ext)) {
    const out = `${id}.webp`
    const info = await sharp(input).rotate().resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(OUT, out))
    manifest[id] = { type: 'photo', src: `media/${out}`, w: info.width, h: info.height }
    console.log('photo', input, `${info.width}x${info.height}`)
  } else if (VIDEO.includes(ext)) {
    const out = `${id}.mp4`
    const poster = `${id}-poster.jpg`
    await run('ffmpeg', ['-y', '-v', 'error', '-i', input,
      '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:black',
      '-c:v', 'libx264', '-crf', '27', '-preset', 'slow', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', path.join(OUT, out)])
    await run('ffmpeg', ['-y', '-v', 'error', '-i', path.join(OUT, out), '-frames:v', '1', '-q:v', '4', path.join(OUT, poster)])
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(OUT, out)])
    manifest[id] = { type: 'video', src: `media/${out}`, poster: `media/${poster}`, duration: Math.round(parseFloat(stdout) * 10) / 10 }
    console.log('video', input, manifest[id].duration + 's')
  } else return null
  return id
}

// ---- Story structure from folders ---------------------------------------------------------
// Assets/<Chapter N>/<N. caption>.ext        -> one slide at position N
// Assets/<Chapter N>/<N>/<files>             -> files grouped into one collage at position N
// A top-level "N. caption" file and a folder "N" are merged into the same group.
// Files named IMG_xxxx / UUIDs have no caption of their own and inherit the group's caption.
const numOf = (name) => { const m = name.match(/^(\d+)(?![\d])/); return m ? parseInt(m[1], 10) : null }
const cleanCaption = (file) => {
  let c = path.parse(file).name.replace(/^\d+\s*[.)-]?\s*/, '').trim()
  if (/^no caption$/i.test(c)) return ''
  c = c.replace(/^All \d+ images at once\s*-\s*/i, '').replace(/^["“](.*)["”]$/, '$1')
  c = c.replace(/:faceholdingbacktearsemoji:/g, '\u{1F972}')
  return c
}
const isGeneric = (file) => /^(IMG[_-]?\d+|[0-9a-f]{8}-[0-9a-f-]{27})$/i.test(path.parse(file).name)

const chapters = []
const chapterDirs = (await readdir(SRC, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name)
chapterDirs.sort((a, b) => (numOf(a.replace(/\D*/, '')) ?? 0) - (numOf(b.replace(/\D*/, '')) ?? 0))

for (const dirName of chapterDirs) {
  const dir = path.join(SRC, dirName)
  const groups = new Map() // position -> { top: [], sub: [] }
  const get = (n) => groups.get(n) ?? groups.set(n, { top: [], sub: [] }).get(n)
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const n = numOf(e.name)
    if (n == null) { console.warn('skipping un-numbered', path.join(dir, e.name)); continue }
    if (e.isDirectory()) {
      for (const f of (await walk(path.join(dir, e.name))).sort())
        get(n).sub.push({ file: f, own: numOf(path.basename(f)) != null && !isGeneric(f) })
    } else get(n).top.push({ file: path.join(dir, e.name), own: true })
  }
  const slides = []
  for (const n of [...groups.keys()].sort((a, b) => a - b)) {
    const g = groups.get(n)
    const subNumbered = g.sub.filter((x) => numOf(path.basename(x.file)) != null && !isGeneric(x.file))
    const subOther = g.sub.filter((x) => !subNumbered.includes(x))
    const ordered = [...subNumbered, ...g.top, ...subOther]
    // group caption = first captioned file that isn't a numbered sub-step, else first captioned file
    const groupCap = cleanCaption((g.top[0] ?? subOther.find((x) => !isGeneric(x.file)) ?? subNumbered[0]).file)
    const items = []
    for (const it of ordered) {
      const id = await process(it.file)
      if (id) items.push({ id, caption: isGeneric(it.file) ? groupCap : cleanCaption(it.file) })
    }
    // collapse repeated captions so a shared caption is shown once
    const captions = items.map((i) => i.caption).filter((c, i, a) => c && c !== a[i - 1])
    slides.push({ position: n, media: items.map((i) => i.id), captions })
  }
  chapters.push({ name: dirName, slides })
}
await writeFile('src/content/chapters.json', JSON.stringify(chapters, null, 2) + '\n')

// Audio: ./Audio/*.wav|mp3|m4a -> public/audio/<slug>.mp3 (160 kbps)
const AUDIO_SRC = 'Audio'
const AUDIO_OUT = 'public/audio'
try {
  const tracks = (await readdir(AUDIO_SRC)).filter((f) => /\.(wav|mp3|m4a|flac|aac|ogg)$/i.test(f) && !/part\d/i.test(f))
  await mkdir(AUDIO_OUT, { recursive: true })
  for (const f of tracks) {
    const out = `${slug(f)}.mp3`
    await run('ffmpeg', ['-y', '-v', 'error', '-i', path.join(AUDIO_SRC, f), '-vn', '-c:a', 'libmp3lame', '-b:a', '160k', path.join(AUDIO_OUT, out)])
    console.log('audio', f, '->', `audio/${out}`, ((await stat(path.join(AUDIO_OUT, out))).size / 1048576).toFixed(1) + ' MB')
  }
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}

await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + '\n')
let total = 0
for (const f of await readdir(OUT)) total += (await stat(path.join(OUT, f))).size
console.log(`\n${Object.keys(manifest).length} assets, ${(total / 1048576).toFixed(1)} MB total -> ${MANIFEST}`)
