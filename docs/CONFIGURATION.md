# Configuration

Order: built-in defaults < your own defaults (`tourwright config set`, in `$TOURWRIGHT_HOME/config.json`) <
`tourwright.config.json` in the working directory (or the file in `TOURWRIGHT_CONFIG`) < environment variables <
the script < command-line flags.

## Your defaults

Everyone picks their own video size, voice, frame rate and the rest once, for every project on the machine:

```bash
tourwright config                         # each setting, its value and where it comes from
tourwright config set quality fullhd      # sd 480p · hd 720p (default) · fullhd 1080p · vertical · square
tourwright config set voice gonzalo       # any voice from `tourwright voices`
tourwright config set fps 24
tourwright config unset quality           # back to the default
```

Settings: `quality`, `fps`, `capture`, `voice`, `pause`, `polish`, `preset`, `threads`, `chromium`,
`systemBrowser`, `lock`, `slots`, `ai`, `aiModel`, `aiUrl`. A value is checked before it is saved, so a typo never breaks the next render. A script
that sets `quality` or `voice`, or `--quality` / `--voice` on the command line, still wins.

| Variable | Default | |
|---|---|---|
| `TOURWRIGHT_QUALITY` | `hd` | Video size when neither the command nor the script says: `sd`, `hd`, `fullhd`, `vertical`, `square` |
| `TOURWRIGHT_FPS` | `30` | Frames per second (1–60) |
| `TOURWRIGHT_CAPTURE` | `auto` | `auto`, `screen` (Xvfb), `screencast`, `playwright` |
| `TOURWRIGHT_AI_PROVIDER` | `anthropic` when `ANTHROPIC_API_KEY` is set, `openai` when `OPENAI_API_KEY` is | The AI of `tourwright narrate`: `anthropic`, `openai` (any OpenAI-compatible server) or `ollama` |
| `TOURWRIGHT_AI_MODEL` | `claude-opus-5-5`, `gpt-4o-mini`, `gemma3` | Its model |
| `TOURWRIGHT_AI_URL` | `https://api.openai.com`, `http://127.0.0.1:11434` for Ollama | Its server: an OpenAI-compatible one (LM Studio, OpenRouter…) or a remote Ollama |
| `TOURWRIGHT_AI_KEY` | `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | Its key; or `tourwright secret set AI_KEY`, never in a config file |

In `tourwright.config.json` they go under `render`: `{ "render": { "quality": "fullhd", "fps": 30 } }`.

## Paths and binaries

| Variable | Default | |
|---|---|---|
| `TOURWRIGHT_HOME` | `~/.local/share/tourwright` (Windows: `%LOCALAPPDATA%\tourwright`) | Base folder. `tourwright install` puts everything here (programs, voices, a Python environment, and a Python only when the system has no 3.12) and nothing on the system: deleting it uninstalls. If you move it, run `tourwright install` again to rebuild the Python environment |
| `TOURWRIGHT_DATA_DIR` | `$TOURWRIGHT_HOME/data` | Jobs, queue, saved sessions |
| `TOURWRIGHT_SECRETS_FILE` | `$TOURWRIGHT_HOME/secrets.json` | Credentials saved with `tourwright secret set` (readable only by its owner) |
| `TOURWRIGHT_SECRET_<NAME>` | — | A secret for `${secret:NAME}`; wins over the saved one |
| `TOURWRIGHT_CACHE_DIR` | `$TOURWRIGHT_HOME/cache` | Voice cache (safe to delete) |
| `TOURWRIGHT_MUSIC_DIR` | `$TOURWRIGHT_HOME/music` | Your background music (`tourwright music`, `install --music`), used by name or mood |
| `TOURWRIGHT_TMP_DIR` | `/dev/shm` if it exists | Work files of each render |
| `TOURWRIGHT_FFMPEG`, `TOURWRIGHT_FFPROBE` | from `PATH`, then where winget, scoop, Chocolatey or Homebrew put it, then `$TOURWRIGHT_HOME/bin` | `ffprobe` is looked for next to `ffmpeg` first |
| `TOURWRIGHT_XVFB` | `Xvfb` from `PATH` | Without it, capture is `screencast` |
| `TOURWRIGHT_CHROMIUM` | Playwright's Chromium if installed, else `CHROME_PATH` / `CHROME_BIN` / `PUPPETEER_EXECUTABLE_PATH`, a build left by another Playwright or Puppeteer version, or a Chrome, Edge or Chromium on the system (not snap or Flatpak) | Another Chromium/Chrome binary |
| `TOURWRIGHT_SYSTEM_BROWSER` | `true` | `false`: never use the system's browser; `tourwright install` downloads Playwright's Chromium |
| `TOURWRIGHT_BROWSERS_PATH` | `$TOURWRIGHT_HOME/browsers` | Where `tourwright install` puts Playwright's Chromium. A folder other tools share (`PLAYWRIGHT_BROWSERS_PATH`, `/opt/ms-playwright`) is only read, to reuse a Chromium already there, and never written to |
| `TOURWRIGHT_BROWSER_LOCK` | — (`/tmp/tourwright-browsers.lock` when `TOURWRIGHT_BROWSER_SLOTS` is set) | Browsers take turns on the machine: renders, `explore` and workers wait for this file (`--lock <file>` does the same). On Linux it is the same lock as `flock <file>`, so other tools that use it take turns with Tourwright |
| `TOURWRIGHT_BROWSER_SLOTS` | `1` | How many browsers at once with the lock (`--slots`): a number, or `auto` (one per two cores). Several people on one server render side by side up to that many; the rest wait for a free slot |
| `TOURWRIGHT_FFMPEG_THREADS` | min(4, CPUs ÷ slots) | Threads per ffmpeg |
| `TOURWRIGHT_PRESET` | `medium` | x264 preset of the final video: `ultrafast` … `veryslow`. `veryfast` encodes ~3× faster on weak or virtual CPUs, at a larger file |
| `TOURWRIGHT_NICE` | `10` | CPU priority of renders (0–19; also idle disk priority) |
| `TOURWRIGHT_LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`, `silent` |
| `TOURWRIGHT_LOG_FORMAT` | text | `json` for log collectors |

## Voices

| Variable | Default | |
|---|---|---|
| `TOURWRIGHT_VOICE` | `pocket:lola` when Pocket TTS is installed, else `piper:es_MX-claude-high` | Default voice |
| `TOURWRIGHT_POCKET_PYTHON` | the Python of `$TOURWRIGHT_HOME/venv` when `pocket-tts` is in it | A Python with `pocket-tts` installed, for the `pocket` engine |
| `TOURWRIGHT_PIPER_PYTHON` | the Python of `$TOURWRIGHT_HOME/venv` when `piper-tts` is in it | A Python with `piper-tts` 1.8+: Piper stays loaded during a render (about 5× faster per sentence than the `piper` command) |
| `TOURWRIGHT_PIPER_BIN` | `piper` in `PATH`, in the folders of `pip install --user`, pipx or uv tool, `$TOURWRIGHT_HOME/piper/piper`, `$TOURWRIGHT_HOME/venv/bin/piper` | The `piper-tts` Python package works too |
| `TOURWRIGHT_PIPER_VOICE_DIRS` | — | More folders with Piper voices already downloaded, separated like `PATH` (`:`, `;` on Windows). The Hugging Face cache (`HF_HUB_CACHE`, `~/.cache/huggingface/hub`) is always searched: a voice found there is not downloaded again |
| `TOURWRIGHT_PIPER_VOICES` | `$TOURWRIGHT_HOME/voices` | `.onnx` + `.onnx.json` models |
| `TOURWRIGHT_EDGE_TTS_BIN` | `edge-tts` in `PATH`, in the folders of `pip install --user`, pipx or uv tool, `$TOURWRIGHT_HOME/venv/bin/edge-tts` (Windows: `venv\Scripts`) | |
| `TOURWRIGHT_OPENAI_TTS_URL` | `https://api.openai.com` if `OPENAI_API_KEY` is set | Any `/v1/audio/speech` server |
| `TOURWRIGHT_OPENAI_TTS_KEY` | `OPENAI_API_KEY` | |
| `TOURWRIGHT_OPENAI_TTS_MODEL` | `tts-1` | |
| `TOURWRIGHT_TTS_COMMAND` | — | e.g. `my-tts --voice {voice} --out {out}` (text on stdin; `{out}` is quoted for the shell; also in `TOURWRIGHT_TTS_VOICE` and `TOURWRIGHT_TTS_OUT`) |
| `TOURWRIGHT_TTS_PAUSE` | `0.5` | Seconds between sentences |
| `TOURWRIGHT_TTS_PARALLEL` | `4` | Narration lines made at once, ahead of the recording |
| `TOURWRIGHT_VOICE_POLISH` | `default` | Sound of the narration: `default`, `clean`, `warm`, `radio`, `podcast`, `none`, or a raw ffmpeg audio filter. A script's `audio.polish` (presets only) wins |

Aliases and a pronunciation dictionary for every script, in `tourwright.config.json`:

```json
{ "tts": {
    "aliases": { "narrator": "edge:es-CO-GonzaloNeural?rate=-10%" },
    "pronounce": { "SaaS": "sas", "Kubernetes": "cubernetes" } } }
```

## Plugins

| Variable | Default | |
|---|---|---|
| `TOURWRIGHT_PLUGINS` | — | Comma-separated modules that add actions, TTS engines and voices (`./plugins/x.js`, `tourwright-plugin-y`). Config key `plugins` |

See [PLUGINS.md](PLUGINS.md). Plugins run as the server's own code: install only ones you trust.

## Look

```json
{ "theme": { "accent": "#D99A1E", "background": "#101820", "text": "#F6F2EA", "muted": "#5FB3A1",
  "gradient": "radial-gradient(ellipse at 30% 20%, #1D6B5F 0%, #1A2633 45%, #101820 100%)",
  "font": "Inter, system-ui, sans-serif", "logo": "/path/to/logo.svg" } }
```

A script's `theme` overrides the config's.

## Queue and workers

| Variable | Default | |
|---|---|---|
| `TOURWRIGHT_QUEUE` | `redis` if `TOURWRIGHT_REDIS_URL` is set, else `local` | |
| `TOURWRIGHT_REDIS_URL` | — | `redis://[:password@]host:6379` |
| `TOURWRIGHT_QUEUE_NAME` | `tourwright` | Namespace in Redis |
| `TOURWRIGHT_CONCURRENCY` | `1` | Videos at once per worker |
| `TOURWRIGHT_JOB_TIMEOUT` | `1800` | Seconds per video |
| `TOURWRIGHT_JOB_ATTEMPTS` | `2` | |
| `TOURWRIGHT_RETENTION_HOURS` | `72` | Finished jobs and files are deleted after this (0 = never) |

## Storage

| Variable | Default | |
|---|---|---|
| `TOURWRIGHT_STORAGE` | `s3` if `TOURWRIGHT_S3_BUCKET` is set, else `local` | |
| `TOURWRIGHT_S3_BUCKET`, `TOURWRIGHT_S3_REGION` | —, `us-east-1` | |
| `TOURWRIGHT_S3_ENDPOINT` | AWS | MinIO, R2 (`https://<account>.r2.cloudflarestorage.com`), B2… |
| `TOURWRIGHT_S3_ACCESS_KEY`, `TOURWRIGHT_S3_SECRET_KEY` | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | |
| `TOURWRIGHT_S3_PUBLIC_ENDPOINT` | the endpoint | Address clients download from, when workers reach S3 by another (Docker, private network) |
| `TOURWRIGHT_S3_PATH_STYLE` | `true` | `false` for virtual-hosted buckets (AWS) |
| `TOURWRIGHT_S3_PREFIX` | `tourwright/` | |
| `TOURWRIGHT_S3_URL_EXPIRES` | `3600` | Presigned link lifetime |

## API

| Variable | Default | |
|---|---|---|
| `TOURWRIGHT_HOST`, `TOURWRIGHT_PORT` | `127.0.0.1`, `4700` | (`0.0.0.0` in Docker) |
| `TOURWRIGHT_API_TOKENS` | — | Required to listen beyond localhost |
| `TOURWRIGHT_PUBLIC_URL` | `http://host:port` | Base of download links |
| `TOURWRIGHT_LINK_SECRET` | derived from the tokens | Signs download links |
| `TOURWRIGHT_LINK_TTL` | `86400` | Seconds a download link works |
| `TOURWRIGHT_WEBHOOK_SECRET` | — | HMAC of webhook bodies |
| `TOURWRIGHT_MAX_BODY_MB` | `50` | |
| `TOURWRIGHT_ALLOW_SECRETS` | `false` | `${env:TOURWRIGHT_SECRET_*}` in API jobs |
| `TOURWRIGHT_ALLOWED_HOSTS` | — (any) | Hosts API jobs may open: `example.com,*.example.org` |
| `TOURWRIGHT_BLOCK_PRIVATE` | `false` (`true` in `.env.example`) | Block private networks and cloud metadata |

## MCP

| Variable | |
|---|---|
| `TOURWRIGHT_API_URL`, `TOURWRIGHT_API_TOKEN` | Remote mode: send jobs to that API |
| `TOURWRIGHT_MCP_WORKER=false` | Local mode without the embedded worker (another worker serves the queue) |
| `TOURWRIGHT_MCP_ALLOW_FILES=true` | Adds `tourwright_render_file` (scripts from disk, including JavaScript) |
