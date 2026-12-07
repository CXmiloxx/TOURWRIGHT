// Configuration: built-in defaults < tourwright.config.json (or TOURWRIGHT_CONFIG) < environment < CLI flags.
// Every path and binary is discovered or configurable: nothing is tied to one machine.
import { existsSync, readFileSync } from 'node:fs'
import { cpus, homedir, tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { elsewhere } from './locate.js'
import { findBinary, isWindows, UserError } from './util.js'

const env = process.env

// ~/.local/share/tourwright on Linux and macOS, %LOCALAPPDATA%\tourwright on Windows
const defaultHome = () => {
  if (env.TOURWRIGHT_HOME) return resolve(env.TOURWRIGHT_HOME)
  if (isWindows && env.LOCALAPPDATA) return join(env.LOCALAPPDATA, 'tourwright')
  const xdg = env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share')
  return join(xdg, 'tourwright')
}

// A program installed by `tourwright install` in its Python virtual environment (TOURWRIGHT_HOME/venv)
export const venvBin = (home, name) => (isWindows ? join(home, 'venv', 'Scripts', name) : join(home, 'venv', 'bin', name))

// Pocket TTS lives in that environment too (tourwright install --pocket); its Python runs src/voice/pocket.py
const pocketPython = (home, file) =>
  env.TOURWRIGHT_POCKET_PYTHON ?? file.tts?.pocket?.python ?? (findBinary(venvBin(home, 'pocket-tts')) ? findBinary(venvBin(home, 'python')) : null)

// piper-tts 1.8 in that environment: Piper kept loaded during a render (src/voice/piper_voice.py). Not when a piper
// command was set on purpose.
const piperPython = (home, file) =>
  env.TOURWRIGHT_PIPER_PYTHON ?? file.tts?.piper?.python ??
  (!env.TOURWRIGHT_PIPER_BIN && !file.tts?.piper?.bin && findBinary(venvBin(home, 'piper')) ? findBinary(venvBin(home, 'python')) : null)

// The person's own defaults (`tourwright config set quality fullhd`), for every project on this machine
export const userConfigFile = () => join(defaultHome(), 'config.json')

// The project's settings: TOURWRIGHT_CONFIG or ./tourwright.config.json
export const projectConfigFile = () => env.TOURWRIGHT_CONFIG ?? (existsSync('tourwright.config.json') ? 'tourwright.config.json' : null)

export const readJson = file => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    throw new UserError(`cannot read config ${file}: ${error.message}`)
  }
}

const isPlain = v => v && typeof v === 'object' && !Array.isArray(v)
const merge = (a, b) => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = isPlain(v) && isPlain(a[k]) ? merge(a[k], v) : v
  return out
}

// The user's file first, then the project's on top of it
const readConfigFile = () => {
  const user = userConfigFile()
  const project = projectConfigFile()
  return merge(existsSync(user) ? readJson(user) : {}, project ? readJson(project) : {})
}

export const QUALITY_NAMES = ['sd', 'hd', 'fullhd', 'vertical', 'square']
export const CAPTURE_NAMES = ['auto', 'screen', 'screencast', 'playwright']
const choice = (name, value, allowed) => {
  if (value === undefined || value === '') return undefined
  if (!allowed.includes(value)) throw new UserError(`${name} must be one of ${allowed.join(', ')} (got "${value}")`)
  return value
}
const fpsOf = value => {
  const fps = num(value, 30)
  if (!Number.isInteger(fps) || fps < 1 || fps > 60) throw new UserError(`fps must be a whole number from 1 to 60 (got "${value}")`)
  return fps
}

const bool = (value, fallback) => (value === undefined ? fallback : ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase()))
const num = (value, fallback) => (value === undefined || value === '' ? fallback : Number(value))
// Browsers rendering at once on this machine (the lock's slots): a number, or auto (one per two cores: a
// browser and the ffmpeg that films it in real time need about that much to never drop a frame)
export const slotsOf = (value, cores = cpus().length) => {
  if (value === undefined || value === '') return 1
  if (String(value).toLowerCase() === 'auto') return Math.max(1, Math.floor(cores / 2))
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1 || n > 64) throw new UserError(`TOURWRIGHT_BROWSER_SLOTS must be a whole number from 1 to 64, or auto (got ${value})`)
  return n
}
const PRESETS = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium', 'slow', 'slower', 'veryslow']
const preset = value => {
  if (value === undefined || value === '') return undefined
  if (!PRESETS.includes(value)) throw new UserError(`TOURWRIGHT_PRESET must be one of ${PRESETS.join(', ')}`)
  return value
}
const list = value => (value ? String(value).split(',').map(x => x.trim()).filter(Boolean) : undefined)

// Tourwright's own browsers live in its folder (TOURWRIGHT_HOME/browsers), never in a folder other tools share
// (PLAYWRIGHT_BROWSERS_PATH, /opt/ms-playwright): those are only read, to reuse a Chromium already there.
// Playwright reads where its browsers are once, when it loads, so this is in place before anything imports it.
const ownBrowsersPath = () => {
  let file = {}
  try {
    file = readConfigFile()
  } catch {}
  return resolve(env.TOURWRIGHT_BROWSERS_PATH ?? file.browsersPath ?? join(file.home ?? defaultHome(), 'browsers'))
}
const browsersPath = ownBrowsersPath()
// What the environment pointed Playwright to before: kept for child processes, which inherit the change below
if (env.TOURWRIGHT_SHARED_BROWSERS_PATH === undefined) env.TOURWRIGHT_SHARED_BROWSERS_PATH = env.PLAYWRIGHT_BROWSERS_PATH ?? ''
env.PLAYWRIGHT_BROWSERS_PATH = browsersPath

let cached

// Binaries are looked up once; after installing them, a new lookup finds them
export const reloadConfig = () => {
  cached = undefined
  return loadConfig()
}

export const loadConfig = (overrides = {}) => {
  if (cached && !Object.keys(overrides).length) return cached
  const file = readConfigFile()
  const home = overrides.home ?? file.home ?? defaultHome()
  const pocket = pocketPython(home, file)
  const slotsAsked = env.TOURWRIGHT_BROWSER_SLOTS ?? file.browserSlots
  const slots = slotsOf(slotsAsked)
  // In PATH first, then where pip, pipx, winget, scoop, Chocolatey or Homebrew put programs, then Tourwright's own
  const ffmpeg = findBinary(env.TOURWRIGHT_FFMPEG, file.ffmpeg, 'ffmpeg', elsewhere('ffmpeg'), join(home, 'bin', 'ffmpeg'))
  const config = {
    home,
    // Rendered jobs (queue, outputs) and the shared voice cache
    dataDir: resolve(env.TOURWRIGHT_DATA_DIR ?? file.dataDir ?? join(home, 'data')),
    cacheDir: resolve(env.TOURWRIGHT_CACHE_DIR ?? file.cacheDir ?? join(home, 'cache')),
    // Background music of your own (`tourwright music add`), used by name or mood: music: <name> | upbeat
    musicDir: resolve(env.TOURWRIGHT_MUSIC_DIR ?? file.musicDir ?? join(home, 'music')),
    // Credentials saved with `tourwright secret set` (see src/secrets.js)
    secretsFile: resolve(env.TOURWRIGHT_SECRETS_FILE ?? file.secretsFile ?? join(home, 'secrets.json')),
    // Temporary work files. /dev/shm (RAM) is faster than disk when it exists.
    tmpDir: env.TOURWRIGHT_TMP_DIR ?? file.tmpDir ?? (existsSync('/dev/shm') ? '/dev/shm' : undefined),

    ffmpeg,
    // The ffprobe next to that ffmpeg first: both of the same build
    ffprobe: findBinary(env.TOURWRIGHT_FFPROBE, file.ffprobe, ffmpeg && join(dirname(ffmpeg), 'ffprobe'), 'ffprobe', elsewhere('ffprobe'), join(home, 'bin', 'ffprobe')),
    xvfb: findBinary(env.TOURWRIGHT_XVFB, file.xvfb, 'Xvfb', elsewhere('Xvfb')),
    // Chromium: TOURWRIGHT_CHROMIUM points to one. Else Playwright's build when installed, else a Chrome, Edge or
    // Chromium the system has (systemBrowser: false never uses one; see src/render/chromium.js)
    chromium: env.TOURWRIGHT_CHROMIUM ?? file.chromium,
    systemBrowser: bool(env.TOURWRIGHT_SYSTEM_BROWSER ?? file.systemBrowser, true),
    browsersPath,
    // A lock file every Tourwright on this machine (and, on Linux, any `flock` user) waits on, with `browserSlots`
    // browsers at once (default 1): several people on one server take turns instead of all filming at once
    // Slots asked for without a lock file: one every user of the machine shares (flock opens it read-only)
    browserLock: env.TOURWRIGHT_BROWSER_LOCK ?? file.browserLock ?? (slotsAsked ? join(tmpdir(), 'tourwright-browsers.lock') : undefined),
    browserSlots: slots,
    // Threads per ffmpeg process and CPU priority: a shared server stays responsive. With several slots the cores
    // are shared out between the renders that run at once.
    threads: num(env.TOURWRIGHT_FFMPEG_THREADS ?? file.threads, Math.max(1, Math.min(4, Math.floor(cpus().length / slots)))),
    nice: num(env.TOURWRIGHT_NICE ?? file.nice, 10),
    // x264 preset of the final video (default: medium). Faster on weak or virtual CPUs, at a larger file.
    preset: preset(env.TOURWRIGHT_PRESET ?? file.preset),

    // What a render uses when neither the command nor the script says: each person picks their own
    // (tourwright config set quality fullhd, or TOURWRIGHT_QUALITY…)
    render: {
      quality: choice('quality', env.TOURWRIGHT_QUALITY ?? file.render?.quality, QUALITY_NAMES) ?? 'hd',
      fps: fpsOf(env.TOURWRIGHT_FPS ?? file.render?.fps),
      capture: choice('capture', env.TOURWRIGHT_CAPTURE ?? file.render?.capture, CAPTURE_NAMES) ?? 'auto',
    },

    tts: {
      // The most natural voice installed: Pocket TTS when it is there, else Piper
      defaultVoice: env.TOURWRIGHT_VOICE ?? file.tts?.defaultVoice ?? (pocket ? 'pocket:lola' : 'piper:es_MX-claude-high'),
      // Nobody chose a voice: each render picks the most natural one for its language (voice/index.js autoVoice)
      voiceChosen: Boolean(env.TOURWRIGHT_VOICE ?? file.tts?.defaultVoice),
      pocket: { python: pocket },
      piper: {
        python: piperPython(home, file),
        bin: findBinary(env.TOURWRIGHT_PIPER_BIN, file.tts?.piper?.bin, 'piper', elsewhere('piper'), join(home, 'piper', 'piper'), venvBin(home, 'piper')),
        voicesDir: resolve(env.TOURWRIGHT_PIPER_VOICES ?? file.tts?.piper?.voicesDir ?? join(home, 'voices')),
        // More folders with voices already downloaded (the Hugging Face cache is always searched too)
        extraVoiceDirs: (env.TOURWRIGHT_PIPER_VOICE_DIRS?.split(delimiter).filter(Boolean) ?? file.tts?.piper?.extraVoiceDirs ?? []).map(d => resolve(d)),
      },
      edge: { bin: findBinary(env.TOURWRIGHT_EDGE_TTS_BIN, file.tts?.edge?.bin, 'edge-tts', elsewhere('edge-tts'), venvBin(home, 'edge-tts')) },
      // Any server speaking the OpenAI /v1/audio/speech protocol: OpenAI, Kokoro-FastAPI, LocalAI, openedai-speech…
      openai: {
        url: env.TOURWRIGHT_OPENAI_TTS_URL ?? file.tts?.openai?.url ?? (env.OPENAI_API_KEY ? 'https://api.openai.com' : undefined),
        key: env.TOURWRIGHT_OPENAI_TTS_KEY ?? env.OPENAI_API_KEY ?? file.tts?.openai?.key,
        model: env.TOURWRIGHT_OPENAI_TTS_MODEL ?? file.tts?.openai?.model ?? 'tts-1',
      },
      // Any other engine: a command that reads text on stdin and writes {out}. {voice} is the voice id.
      command: env.TOURWRIGHT_TTS_COMMAND ?? file.tts?.command,
      // Named voices: { gonzalo: "edge:es-CO-GonzaloNeural?rate=-10%" }
      aliases: file.tts?.aliases ?? {},
      // Seconds of silence between sentences
      pause: num(env.TOURWRIGHT_TTS_PAUSE ?? file.tts?.pause, 0.5),
      // Lines made at once ahead of the recording (an online voice waits on the network: several at a time)
      parallel: Math.max(1, num(env.TOURWRIGHT_TTS_PARALLEL ?? file.tts?.parallel, 4)),
      // Sound of the narration: a preset (default, clean, warm, radio, podcast, none) or an ffmpeg audio filter
      polish: env.TOURWRIGHT_VOICE_POLISH ?? file.tts?.polish ?? 'default',
      // Words every voice should say differently: { "SaaS": "sas" }. A script's `pronounce` adds to it.
      pronounce: file.tts?.pronounce ?? {},
    },

    theme: { ...file.theme },

    // The AI a person brings for writing narration (src/ai.js): anthropic, openai or ollama. The key is never here:
    // ANTHROPIC_API_KEY / OPENAI_API_KEY / TOURWRIGHT_AI_KEY, or `tourwright secret set AI_KEY`
    ai: {
      provider: env.TOURWRIGHT_AI_PROVIDER ?? file.ai?.provider,
      model: env.TOURWRIGHT_AI_MODEL ?? file.ai?.model,
      url: env.TOURWRIGHT_AI_URL ?? file.ai?.url,
    },

    // Modules that add step actions, TTS engines and voices (see src/plugins.js and docs/PLUGINS.md)
    plugins: list(env.TOURWRIGHT_PLUGINS) ?? file.plugins ?? [],

    queue: {
      driver: env.TOURWRIGHT_QUEUE ?? file.queue?.driver ?? (env.TOURWRIGHT_REDIS_URL ? 'redis' : 'local'),
      redisUrl: env.TOURWRIGHT_REDIS_URL ?? file.queue?.redisUrl,
      name: env.TOURWRIGHT_QUEUE_NAME ?? file.queue?.name ?? 'tourwright',
      // Videos rendered at the same time by one worker. Each one is a browser plus ffmpeg.
      concurrency: num(env.TOURWRIGHT_CONCURRENCY ?? file.queue?.concurrency, 1),
      jobTimeout: num(env.TOURWRIGHT_JOB_TIMEOUT ?? file.queue?.jobTimeout, 1800),
      attempts: num(env.TOURWRIGHT_JOB_ATTEMPTS ?? file.queue?.attempts, 2),
      // Finished jobs (and their files) are deleted after this many hours (0 = keep forever)
      retentionHours: num(env.TOURWRIGHT_RETENTION_HOURS ?? file.queue?.retentionHours, 72),
    },

    // Where finished files end up: the local data dir (shared volume) or any S3-compatible bucket.
    storage: {
      driver: env.TOURWRIGHT_STORAGE ?? file.storage?.driver ?? (env.TOURWRIGHT_S3_BUCKET ? 's3' : 'local'),
      s3: {
        endpoint: env.TOURWRIGHT_S3_ENDPOINT ?? file.storage?.s3?.endpoint,
        publicEndpoint: env.TOURWRIGHT_S3_PUBLIC_ENDPOINT ?? file.storage?.s3?.publicEndpoint,
        region: env.TOURWRIGHT_S3_REGION ?? file.storage?.s3?.region ?? 'us-east-1',
        bucket: env.TOURWRIGHT_S3_BUCKET ?? file.storage?.s3?.bucket,
        prefix: env.TOURWRIGHT_S3_PREFIX ?? file.storage?.s3?.prefix ?? 'tourwright/',
        accessKey: env.TOURWRIGHT_S3_ACCESS_KEY ?? env.AWS_ACCESS_KEY_ID,
        secretKey: env.TOURWRIGHT_S3_SECRET_KEY ?? env.AWS_SECRET_ACCESS_KEY,
        pathStyle: bool(env.TOURWRIGHT_S3_PATH_STYLE ?? file.storage?.s3?.pathStyle, true),
        urlExpires: num(env.TOURWRIGHT_S3_URL_EXPIRES, 3600),
      },
    },

    api: {
      host: env.TOURWRIGHT_HOST ?? file.api?.host ?? '127.0.0.1',
      port: num(env.TOURWRIGHT_PORT ?? file.api?.port, 4700),
      // Bearer tokens accepted by the HTTP API. Required unless the API only listens on localhost.
      tokens: list(env.TOURWRIGHT_API_TOKENS ?? env.TOURWRIGHT_API_TOKEN) ?? file.api?.tokens ?? [],
      maxBodyMb: num(env.TOURWRIGHT_MAX_BODY_MB ?? file.api?.maxBodyMb, 50),
      // JavaScript scripts run arbitrary code on the worker: off for API jobs unless you trust every client.
      allowJs: bool(env.TOURWRIGHT_ALLOW_JS ?? file.api?.allowJs, false),
      // ${env:TOURWRIGHT_SECRET_*} in API jobs: any client could type a secret into a page it controls.
      allowSecrets: bool(env.TOURWRIGHT_ALLOW_SECRETS ?? file.api?.allowSecrets, false),
    },

    // Sandbox for jobs that come from the API or MCP: which hosts the browser may load (empty = any)
    // and which hosts are always blocked (internal networks, cloud metadata).
    network: {
      allowedHosts: list(env.TOURWRIGHT_ALLOWED_HOSTS) ?? file.network?.allowedHosts ?? [],
      blockPrivate: bool(env.TOURWRIGHT_BLOCK_PRIVATE ?? file.network?.blockPrivate, false),
    },

    ...overrides,
  }
  if (!Object.keys(overrides).length) cached = config
  return config
}
