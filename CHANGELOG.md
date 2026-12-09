# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [2.9.0]

Videos made as a phone or a tablet: the app filmed in the device's own shape, drawn inside the device, with a
finger instead of a cursor.

### Added

- Videos as a phone or tablet: `theme.frame: device` draws the device of `device` around the app (its body and
  camera, status bar and browser address bar with the site's address) on the theme's wallpaper, in a 1920×1080
  video or the size asked for; the screen is filmed in the device's own shape.
- On a phone or tablet the cursor is a finger: a dot that lands on each element before it presses, and scrolling
  is a swipe.
- `orientation: landscape`: the device held on its side, with its wide layout and a horizontal video.
- More devices: `iphone-pro-max`, `galaxy`, `ipad-pro` and `android-tablet`.
- `--device`, `--orientation` and `--frame` (and the same options in the API and MCP): one script as several
  devices without editing it.

## [2.8.0]

Videos that can be made again on fresh data, scenes that explain, long forms shown fast, a review that catches
personal data and forbidden words, and a tour people click through. Several people can render on one server
without stepping on each other, and Spanish voices say "QR" right.

### Added

- `before` and `after`: HTTP calls (an app's own seed or reset endpoint) or local modules that prepare the data a
  video needs and put it back, even when the render fails. What they return becomes `{{variables}}` (`as`, `pick`).
- `capture`: a value read off the page (text, a field, an attribute or the address, narrowed by `pattern`) into a
  variable for later steps: a link to open on another page, a request number to say.
- `mocks`: services the page calls answered by the script, with a `sequence` that changes by call or by time
  (pending, then done).
- `scene`: animated explainers drawn from data, in the theme's colors: `flow`, `steps`, `counter` (written the
  way the language writes numbers and currencies), `compare` and `stats`. A step of a walkthrough or a slide.
- `fast`: steps shown sped up (3× by default) under a `⏩` badge, without their sounds; `wait.note` shows a badge
  after a cut, like «⏩ 2 min later».
- `review.personal` and `review.forbid`: email addresses on screen that are not masked are always reported (phone
  and ID numbers when asked), shortened, never whole; forbidden words on the page, in captions or the narration.
- `export: interactive`: the guide as a tour to click through in one `.html` file: guided and practice modes,
  chapters, search, progress kept, and a `postMessage` to the page that embeds it.
- Several people on one server: `--slots <n|auto>` (`TOURWRIGHT_BROWSER_SLOTS`) lets that many browsers film at
  once on the machine and makes the rest wait for a free slot; with no `--lock` every user shares
  `/tmp/tourwright-browsers.lock`. ffmpeg's threads are shared out between the slots. `docs/DEPLOYMENT.md` has the
  recipe.
- The review reports `stutter`: over 1 % of the frames repeated, lost or late because the machine was busy.
- An ffmpeg that cannot make an .mp4 (no libx264, like the one Playwright downloads, which only writes WebM) is
  refused before the browser opens, with the fix; `tourwright doctor` says so too.

### Changed

- The demo (`examples/app.yaml`, the video on the project page and in the README) shows all of it: an overdue
  invoice made before the video and removed after it, the invoice number read off the page, an electronic
  validation answered by the script, a report sped up 4×, a counter and the figures of the video as scenes, and
  the same tour to click through (`docs/demo/tour.html`).
- A title card followed by another title or a scene stays up until the next one replaces it: the page no longer
  shows for half a second between them.

### Fixed

- `tourwright install`: ffmpeg's series moved (BtbN dropped 9.0); the download now uses 9.1, and when a series
  is gone it takes the newest one of the same major version the release still has.
- `mask` no longer touches what Tourwright draws itself (titles, scenes, callouts, captions): with `mask: [id]`
  a counter's 4.200.000 became an invented ID number.
- The output list printed after a render: `tour` instead of `interactive` glued to the file name.
- Spanish narration: "QR" was heard "se u erre" with Edge's voices (Gonzalo, Salomé), which read the spelled
  letter "cu" as C and U; Q is now written "qu" ("QR" → "qu erre", "SQL" → "ese qu ele"), said right by Edge and
  Piper (checked by the sounds the voice makes, not by a transcript, which writes "QR" either way).
- Two videos rendered at once into the same `--out` folder wrote the same `captions.srt` and `.vtt`: there each
  video now gets `captions-<name>.srt` (its own folder, `videos/<name>/`, keeps `captions.srt`).

## [2.7.1]

Up-to-date dependencies: videos are filmed with Playwright 1.65 and its newer Chromium.

### Changed

- `playwright` 1.65.1 is now the minimum, so an install from npm gets the newer Chromium too.
- Development and optional dependencies brought up to date: `@anthropic-ai/sdk` 1.12, `bullmq` 6.7.8 and
  `@biomejs/biome` 2.6.8.

## [2.7.0]

The same script now hands over documents: a step-by-step guide as HTML, Markdown, a PDF in the script's brand and
a Word file, kept in step with the app. Videos sell too: `style: promo` brings real music, a voice with life and
sounds, a video wears the site's own colors, and the picture stays with the voice.

### Added

- `tourwright guide --pdf` and `--docx`: the guide as a PDF (cover with contents, the `theme`'s accent, font and
  logo, «page / pages» footer, bookmarks, tagged for screen readers) and as a Word file, without new dependencies.
- Branded documents: the theme logo on the cover and at the top of every page over a line in the accent, a
  footer with your text and «Page N of M» (`document.header`, `document.footer`, `document.coverLogo` for a
  light logo on a dark cover), in the PDF and the Word file.
- `export` takes `guide`, `pdf` and `docx` besides `video`, `audio` and `silent`. Only what is asked for is made,
  one thing after another: `--export pdf` alone is fast and needs no voice; with a video, the guide comes from a
  quick second pass once the recording's browser has closed, so the video does not change.
- Content steps for the documents: `md`, `note`, `table`, `shot`, `gallery` and `pageBreak`, and the `document`
  options (`paper`, `cover`, `subtitle`, `toc`, `marks`). A video skips them. See `examples/manual.yaml`.
- `tourwright guide --compare`: which steps changed on screen since the last guide (SSIM per picture), with
  `--threshold` and `--fail-on-change`; the GitHub Action's `command: guide` and `export` input.
- The review of a guide before it is printed: pages left mostly blank, pictures taller than a page, a pale
  accent, a PDF over 20 MB.
- API and MCP: `options.export`; the result links each document.

- `style: promo | calm | tutorial`: the feel of a video in one word. `promo` puts upbeat music under the voice,
  a livelier voice, a whoosh on title cards and clicks; `calm` soft music and a slower voice.
- Background music that sounds like music: `tourwright install --music` adds nine public-domain tracks (CC0,
  every mood); `tourwright music add <file|url> --mood upbeat` adds yours, and a script names one (`music:
  launch-theme`) or a mood (`music: upbeat`, `calm`, `corporate`, `acoustic`, `tech`, `cinematic`). URLs work from
  the command line, assets through the API; `GET /v1/music` and the `tourwright_music` MCP tool list them. Every
  track is brought to the same loudness first, so `volume` means the same with any of them; `start` skips an
  intro. With no track of a mood, an eight-bar loop made by ffmpeg plays.
- `audio.dynamic`: each line said with a shape (a question rises, an exclamation speeds up, a short line lands
  slower), `audio.rate` for the whole narration and `audio.transitions` for a sound on title cards.
- `tourwright narrate --style promo`: your AI writes like an ad (a hook, what the viewer gains, rhythm, a call to
  action) instead of a tutorial; "Writing a promo" in the script guide.

- A walkthrough that names no colors wears the site's own: background, text, brand color and font are read from
  its first page before filming, for title cards, captions, the cursor and the studio window.
- A page in another language than the narration is reported, with the address of its version in the right language
  when the site declares one.

### Fixed

- Text in recordings and pictures on Linux had uneven letter spacing: Chromium starts without font hinting.
- A `goto` that failed for a moment (connection reset, changed network, timeout) is tried twice more.
- A `{ role: button, name }` target finds a toggle that is a radio, checkbox, switch or tab (Radix, shadcn), with
  a warning naming the target to write.
- Guide pictures no longer show the blinking text caret.
- The studio window, its wallpaper and the aurora title cards had navy and indigo built in: with a brand's own
  colors they clashed. Everything comes from the theme now.
- A `{ role: link }` that is a button on the page (`<a role="button">`, common for calls to action) is found, and
  the other way round; the targets listed when one is missing name the role the page really announces.
- With an Edge voice, the shape of each line (`audio.dynamic`) changed the pitch with ffmpeg and sounded metallic:
  Edge now says it itself.
- The picture ran behind the voice when the browser was busy (an animated title card, a big page): screencast
  frames are now placed where Chromium drew them, not where they arrived.
- The camera's focus came late on long lines: it lands on the marked word, and at the latest before half the line
  is said, while the cursor is still travelling; the words before a mark are said with the whole line's shape.

## [2.6.2]

Every built-in voice measured on its own, so tech words, acronyms and shortcuts come out right with each one.

### Fixed

- A multilingual voice (`andrew`, `ava`, `emma`, `brian`) narrating in Spanish got the English lexicon and numbers
  ("1.200" was not said as "mil doscientas"): it now speaks with the script's language.
- Two voices of one engine do not read an acronym the same way, and every voice used its engine's writings. Each
  built-in voice now keeps the ones that worked for it (`voices` in `src/voice/calibrated.json`). Measured with a
  speech-to-text model on a set of narration sentences, the words said wrong went from 5.8 % to 3.6 % with
  `alonso`, 6.2 % to 4.4 % with `jorge`, 10.2 % to 6.9 % with `dalia` and 8 % to 6.2 % with `paloma`; `davefx`
  (Piper, Spain) gets its own writings for API, JSON, webhook and curl, and the multilingual voices for JSON,
  webhook, Python and JavaScript. The Spanish terms no writing got right before (API key, HTML, CSS, SSL, GitHub,
  software, Teams on Piper; SaaS, ID, IA, email on Edge) were measured again with new writings, and English is
  calibrated on Piper too.
- On Piper, a term no writing got right lost its respelling and was read as written; it keeps the hand-made one.
- Keyboard shortcuts were read letter by letter or swallowed ("crlk"): in Spanish `Ctrl+K` is now "control ca" and
  `Cmd+V` "comando ve".

## [2.6.1]

A sandbox that checks every connection of the browser, renders that stop at their time limit, and fixes to
the API, voices, nested steps and the browser lock.

### Fixed

- Sandbox: `[::ffff:127.0.0.1]` and the other ways of writing a private IPv4 inside an IPv6 address (NAT64, 6to4,
  compatible) were let through by `TOURWRIGHT_BLOCK_PRIVATE`, and so were all of `fe80::/10`, multicast and
  reserved ranges.
- Sandbox: a redirect to a private or not allowed host, a WebSocket and a name that resolved elsewhere a moment
  after it was checked (DNS rebinding) were not checked. With `TOURWRIGHT_ALLOWED_HOSTS` or
  `TOURWRIGHT_BLOCK_PRIVATE`, every connection of the browser now goes through a proxy that checks it and connects
  to the address it checked.
- Webhooks no longer follow redirects, and connect to the address the network policy checked.
- An API or MCP asset named `script.json` replaced the checked script.
- API job `options` are checked when the job is created (`width`/`height` 320–3840, a known `quality` and
  `capture`, a voice name, `dryRun`/`safe` as booleans): a bad one is a 400 that names the field, not a failed
  render minutes later.
- `GET /v1/jobs?limit=` with a value that is not a whole number above zero returned nothing, or almost every job:
  it now gets the default (50).
- `HEAD` on a file with a `Range` header sent the file's bytes.
- A `TOURWRIGHT_LINK_TTL` that is not a number made download links that never expired; with the API on `::` the
  links pointed to `http://:::port`.
- A worker on a host whose name has dots (`worker.example.com`) put the jobs of a stopped worker back in the local
  queue under a wrong name.
- A slides `theme.background` went into an ffmpeg filter as written, so a script could add filters of its own
  (`movie=` reads a file of the server): only a color gets there now.
- A render past its time limit went on in the background (browser open) while its work folder was deleted: it
  now stops. A worker that kills a render at the limit also ends the browser and ffmpeg it started.
- A step inside `if`, `try` or `offCamera` was named by its place inside the block (`step 2`); it is now
  `step 4.2`, in errors, `check` and its report.
- `tourwright guide` (and `narrate`) failed on a script with `export: [audio]` or `[silent]`.
- `TOURWRIGHT_TTS_COMMAND` broke on a cache path with spaces (common on Windows): `{out}` is quoted for the shell,
  and `TOURWRIGHT_TTS_VOICE` / `TOURWRIGHT_TTS_OUT` carry the same values.
- The browser lock outside Linux could fail when it was released at the wrong moment, take a lock whose owner had
  not written its pid yet, or let two waiters take a dead owner's lock at once.
- Sentences cached with an OpenAI-compatible model, a TTS command or a Pocket voice recording that later changed
  were reused: those settings are now part of the cache key (other engines keep their cache). Plugin engines can
  add theirs with `fingerprint`.

## [2.6.0]

Narration at one volume from the first sentence to the last, videos made again without touching the app, and a
dry run that presses nothing.

### Added

- `tourwright render --keep` keeps the recording, each sentence and a `timeline.json` next to the video, and
  `tourwright recompose <folder>` makes the video again without the browser: another voice or `--polish`,
  `--no-clicks`, captions and sentences edited, and `blurs` (boxes of the video blurred between two seconds).
- `--safe` (and `options.safe` in the API and MCP): a dry run that finds every element and checks it could be
  used, but clicks, types, chooses and uploads nothing; steps that come after a skipped action are listed as not
  checked instead of failed.
- `mask: [date]`: dates in the text become other dates in the same format, and filled date fields are blurred.
- The review now reports a sentence more than 4 LU from the narration (`loudness`), a true peak over -1 dBFS
  (`clipping`), a filled date field on camera (`privacy`) and a target that matches several elements (`ambiguous`).
- `tourwright validate --no-vars` checks the format and the names without values for variables and secrets.

### Fixed

- Short sentences with a sharp consonant came out 5 to 15 dB quieter than the rest: each sentence is now leveled
  with a measured gain and a true-peak limiter, and measured again, instead of loudnorm (which gave up the gain
  to keep the peaks). Leveled sentences are cached.
- Clicks and typing made off camera piled up where the video jumps and could reach +12 dBFS: they are left out,
  and a true-peak limiter closes the whole mix.
- A target with a hidden copy (the same link in a closed menu) failed as "cannot be used": the visible one is
  used. A target whose words are part of a longer text now prefers the exact one. Steps that click wait until
  the element can be clicked, and the error says what is in the way.
- With `mask`, a step looking for a text the mask changed on screen (an amount read as an ID) found nothing.
- The `.default()` values of a plugin step's schema did not reach its `run`.
- `render --step` failed on a script with `focus … click: true` before the chosen steps: off camera that click was
  never made.

### Changed

- `src/` is split by domain (`core`, `script`, `voice`, `video`, `plugins`, `render`, `ai`, `install`,
  `authoring`, `server`, `cli`), each with an alias in `package.json` (`#core/…`) and a layer it may import from.
  `npm run check` now checks the rules: at most 400 lines a file, a comment at the top, kebab-case names, no
  `../` imports and no import from a higher layer. `AGENTS.md` (and `CLAUDE.md`) say where each thing goes. The
  library API (`import … from 'tourwright'`) is the same.

## [2.5.0]

Videos that look like the app on a phone without working out numbers, lists with a search box in one step, and
a review that names a tiny page, a covered element or a long silence before anyone watches the video.

### Added

- The review of every video now also reports text too small to read and pages wider than the video (`layout`),
  a caption that covers the element shown even at the top (`caption`), and 6 s or more with nothing to hear in a
  narrated video (`silence`): the mistakes of a vertical video filmed with a desktop layout are named before
  anyone watches it.
- `device: iphone | iphone-se | android | ipad` in a browser script: the app filmed as that device shows it, with
  its width, its browser (user agent, touch, mobile layout) and a video in its shape, without working out a `scale`.
- `select` works on lists of their own too (React Select, MUI, Ant, a search box over a list of cities), with
  `search`: one step opens the list, types the search into the field it brings, waits for the results off the
  video and picks the option by its text. An option that never shows up names the ones the list offers.

## [2.4.0]

Vertical videos that fill the screen with the app's phone layout, captions that never cover what is being used,
and walkthroughs without long silences on heavy pages.

### Added

- `scale` in a browser script: how big the page is drawn (the page is `width / scale` CSS pixels wide, at that
  density). `scale: 2.75` on a vertical video shows the app as on an iPhone; `scale: 1.5` on Full HD makes
  everything bigger and stays sharp.

### Fixed

- Vertical videos rendered with Xvfb (the Docker image) showed the app's desktop layout, tiny in the middle of the
  screen: `capture: auto` now films them as a screencast at twice the density, the way a phone shows the app.
- Captions wrapped at half the screen width into a tall box of five or six lines that covered the page; they now
  take the width they need (up to 70 %, 88 % on vertical), and move to the top while the element the cursor goes to
  sits under them (an option of a list, a field low on a phone).
- On heavy pages (long lists with hover styles, servers without GPU) each cursor glide could take several seconds
  of silence: it now takes a set time (0.28–0.65 s), with fewer moves when the page is slow.
- Waiting for an element to show up (a search result, a list still loading) is cut from the video once the voice
  has stopped, like a page that loads.

## [2.3.0]

Videos with a studio look, narration that sounds clear and even, a natural voice chosen for each script's language,
`record` that hands you the finished video, translation into other languages, and verified downloads.

### Added

- `theme: { frame: window }`: the recording inside a browser window with rounded corners, a shadow and the title in
  its bar, on a wallpaper of lights in the theme colors.
- A camera that stays close after a zoomed focus and glides to the next element instead of pulling back and
  pushing in again; it never zooms closer than the element fits whole.
- `upload` shows the cursor clicking the drop zone and a drawn file chooser picking the files; `select` clicks the
  list before choosing.
- Vertical videos are filmed the way a phone shows the app (half as wide at twice the density): the app uses its
  mobile layout, big and sharp, and captions sit above the area Reels, Shorts and TikTok cover.
- With no voice chosen, each render picks the most natural voice for the script's `language`: Pocket TTS when
  installed, else Microsoft's neural voices when they answer (Salomé in Spanish, Ava in English), else Piper.
- `tourwright record` writes the script and makes the narrated video at once: the login typed during the tour is
  saved as encrypted secrets, the AI rewrites the narration when one is set up, and the video gets the studio look
  in the app's own main color. `--no-video` writes only the script; `--plain` leaves out the studio look.
- `tourwright translate <script> --to en` (es, en, pt, fr, de, it): the same video in another language, translated
  by your AI; targets and typed text stay, and a line whose variables or marked word changed stays as it was.
- MCP tools `tourwright_jobs` (jobs on the server, with the links of finished videos) and `tourwright_delete_job`.
- The archives `tourwright install` downloads from fixed releases (Piper, uv) are checked against their SHA-256.

### Changed

- `record` now makes the video too; `--no-video` keeps the old behavior.
- The subtitle files are `captions.srt` and `captions.vtt` (`captions-stepN` for a preview), not named after the
  video, and the `.mp4` has no subtitle track: players loaded them over the captions drawn on the video. The
  manifest keeps the keys `files.srt` and `files.vtt`; through the API the files are `captions.srt` and
  `captions.vtt` instead of `video.srt` and `video.vtt`.
- The `default` sound has no room any more (the echo blurred the words), more presence and softer "s"; every preset
  but `none` levels each sentence to -16 LUFS on its own, so no sentence is louder than the next.
- Title cards with a voice hold 0.7 s after it instead of 3.5 s.
- Glass captions, a bigger cursor, smoother focus ring and bubbles.
- The npm package no longer ships `scripts/install.sh` and `install.ps1`, which only work from a clone.
- The demo is Facturero, a billing app with a professional design and a mobile layout, filmed with the new look.

### Fixed

- Two captions on screen in mpv, VLC and Totem (the drawn one and the subtitle track or file).
- A script in English with no voice chosen was spoken by the Spanish Piper voice.

## [2.2.0]

A Docker image whose Redis queue works and whose voice is twice as fast, images tagged with each version, and
MCP tools that say what they touch.

### Added

- Every MCP tool says what it touches (MCP annotations: read-only, opens websites, may replace a file) and every
  parameter has a description, so agents fill them in without guessing and clients know when to ask first.
- The Docker image is tagged with each release (`2.1.0`, `2.1`, `2`) besides `latest`, so a server or a Kubernetes
  deployment can pin a version; the Kubernetes manifest and the deployment guide use `:2`.

### Changed

- The Docker image speaks with `piper-tts` kept loaded, like `tourwright install`, instead of the archived standalone
  Piper: ten sentences take 5 s instead of 9.5 s. Voice samples and the demo video no longer go into the image.

### Fixed

- The 2.1.0 Docker image came without BullMQ, ioredis and the Claude SDK, so its Redis queue (the one
  `docker compose` uses) and `narrate` with Claude did not start. They are installed from the lockfile again.

## [2.1.0]

Faster renders, a progress line, Tourwright for Claude Code and GitHub Actions, a logo and a project page, and a
plain install without the Redis queue or the Claude SDK.

### Added

- A Claude Code plugin: `/plugin marketplace add CXmiloxx/tourwright`, then `/plugin install tourwright@tourwright`
  brings the MCP server and a `make-tour` skill that writes, checks and renders a script.
- A GitHub Action (`uses: CXmiloxx/tourwright@v2`): render the tours on every release, or `command: check` to fail
  the build when a deploy broke one.
- `server.json` and `mcpName`, to list the MCP server in the official MCP Registry.
- `render` shows its progress on one line in a terminal: the stage, the step being filmed and the time so far.
  Jobs of the API report the step too (`progress.step`, `progress.steps`).
- `TOURWRIGHT_TTS_PARALLEL` (default 4): how many narration lines are made at once.
- A logo (a pen nib that is a play button) and web icons in `brand/`, used by the README, the project page and
  the social preview.
- A demo video and GIF in the README, a project page (`site/`, Tailwind CSS) and a social preview image.

### Changed

- Faster renders with a new script: every line a walkthrough says is made ahead, several at once, while the
  browser starts and logs in, instead of one by one during the recording. With an online voice the demo app
  went from 108 s to 74 s. Slides make their narration in parallel too.
- A page still loading after `goto`, `back` or `reload` is cut from the video (unless the voice is speaking),
  and an app that never goes quiet (polling, live events) waits 10 s at most instead of 30 s, on camera.
- The review of the finished video (blank or black screens) runs both passes at once on a small picture:
  about 3× faster.
- The length of each narration is read from its WAV header instead of starting `ffprobe` every time.
- The Redis queue (`bullmq`, `ioredis`) and Claude for `narrate` (`@anthropic-ai/sdk`) are optional peer
  dependencies instead of optional dependencies: a plain install no longer downloads them, so it is lighter,
  and `pnpm add tourwright` finishes without the "Ignored build scripts: msgpackr-extract" error that
  BullMQ's native helper caused. Install them next to Tourwright when you use the queue or Claude; the
  Docker image brings them, at the versions of the lockfile.

## [2.0.0]

A script written by doing the tour, a guide from the same script, narration by your own AI, nothing
downloaded twice, and videos that keep pace with what happens on screen.

### Breaking

- Node.js 22 or newer (Node 20 reached its end of life in April 2026). The install scripts stop on older
  versions with "Tourwright needs Node.js 22 or newer".

### Installing

- `tourwright install` uses what the PC already has before downloading anything: Chrome, Edge or Chromium
  (also a build left by another Playwright or Puppeteer version, and `CHROME_PATH`, `CHROME_BIN`,
  `PUPPETEER_EXECUTABLE_PATH`), ffmpeg from winget, scoop, Chocolatey, Homebrew, MacPorts or Nix, Piper and
  edge-tts installed with pip, pipx, conda or pyenv, Piper voices in the Hugging Face cache or in
  `TOURWRIGHT_PIPER_VOICE_DIRS`, and the system's Python 3.10–3.13. Snap and Flatpak browsers are skipped.
- It shows what it will use and what it will download, with sizes, and asks first in a terminal
  (`--yes` skips the question, `--plan` only shows it). At the end it prints one line; `doctor` has the list.
- Its own Chromium goes into `TOURWRIGHT_HOME/browsers`: a folder other tools share
  (`PLAYWRIGHT_BROWSERS_PATH`, `/opt/ms-playwright`) is only read, never written to.
- Piper is now `piper-tts` 1.8 (OHF-Voice/piper1-gpl; rhasspy/piper is archived), kept loaded during a
  render: about 5× faster per sentence. The standalone build remains for 32-bit ARM and Windows on ARM.
- ffmpeg comes from a release series (9.0) instead of the development branch; the Linux build moved to
  BtbN (johnvansickle.com answered with a web page). A download that returns a web page says so.

### Recording

- `--lock <file>` (`TOURWRIGHT_BROWSER_LOCK`): one browser at a time on the machine. On Linux it is the same
  lock as `flock <file>`, so other tools take turns with Tourwright.
- A browser that does not start in time is started again twice (after 10 s and 30 s).
- Your own defaults: `tourwright config set quality fullhd` (also `voice`, `fps`, `capture`, `pause`, `polish`,
  `preset`…) for every project on the machine, checked before they are saved; `tourwright config` shows each
  value and where it comes from. `TOURWRIGHT_QUALITY`, `TOURWRIGHT_FPS` and `TOURWRIGHT_CAPTURE` do the same.
  The built-in default stays 720p. An unknown `--quality` now says which ones exist.
- Narration and actions keep pace: a `focus` acts as the voice stops (no extra 2 s), its voice starts while
  the cursor travels, and an element already on screen is not waited for. A login on camera went from 22 s
  to 13 s with the same narration.

### Writing and keeping scripts

- `tourwright record <url>`: do the tour by hand in a browser window; each click, field and choice becomes a step
  with a stable target and a first narration that says where the element is ("Abre Clientes en el menú",
  "Para buscar, escribe en…"), a `chapter` per screen, and the user, password and 2FA code of a login as
  `${secret:…}` and `${totp:…}`.
- `tourwright guide <script>`: the same script as a step-by-step guide with a marked screenshot per step — one
  HTML file to send or print, and Markdown with its pictures. Secrets and codes never show.
- `tourwright narrate <script> [--write]`: the narration rewritten from what each screen shows, by the AI the user
  brings — Claude (official SDK, optional), any OpenAI-compatible server, or Ollama on the same PC. Every line is
  checked (the focus word stays, no secrets) and the old script is kept when it is saved.
- `chapter: Name` starts a chapter of the video (and a section of the guide) with nothing on screen.
- `tourwright check <scripts…>`: every script as a dry run, every broken step and its likely fix; exit code 1
  when one broke, `--report` writes Markdown and GitHub Actions gets a job summary.
- `tourwright fix <script> [--write]`: the new target for each broken step (the closest element of the same
  kind, or the only one), written into the YAML keeping its comments. The MCP tool `tourwright_check` does the
  same for agents and returns the fixed script.
- `render --step 7` (or `7-9`): film only those steps with their voice; the steps before run fast off camera.
- `mask`: emails, phones, ID numbers, names or any pattern on screen replaced by invented data, the same for the
  same value. Only what is drawn changes; an editable field keeps its real value.
- Every video is reviewed: page errors, 5xx answers, clicks that changed nothing and blank or black screens are
  printed with their step and saved in the manifest under `review`.
- `examples/app`: a demo app with a 2FA login, personal data, an upload, a long process and a live notice;
  `examples/app.yaml` films it and CI checks and renders it on Linux, macOS and Windows.

### Errors

- A missing element names what was looked for and lists what the page offers, as targets to paste.
- `{ label: … }` finds a field whose label is not linked to it (an input wrapped to add an icon) by its
  placeholder, accessible name or the text before it, and warns with the direct target.
- A dry run waits 5 s per element, goes on to the end and lists every step that failed. The screenshot of a
  failure marks every field, button and link on the page with the target that finds it.
- A value split by an unquoted comma in YAML says how to quote it.

## [1.2.0]

Logins of every kind on video, and title cards that move.

### Logins

- `tourwright explore --login camera`: the draft shows the login in the video, field by field, each with a
  focus that says what goes in it, instead of logging in off camera in `setup`.
- Secrets can be typed on camera: a password field shows dots and any other field is blurred while it holds
  a secret. The warning is now only for a secret in a narration, a caption or anything else in view.
- `${totp:NAME}`: the code of an authenticator app, made from its key the moment it is typed (RFC 6238); a
  code about to expire waits for the next one.
- `tourwright session login <script>`: log in by hand in a browser window (Google or Microsoft accounts, a
  captcha, a code by SMS) and save it as the script's `session`. A render whose session is missing or
  expired, with no `setup` to log in again, stops and says to run it.

### Title cards

- Title cards are animated: `animation` (`rise` word by word, the default; `type` letter by letter with a
  caret; `zoom` into focus; `split` from the sides; `fade`), a `background` (`gradient`, drifting `aurora`
  lights, a moving `grid`, or the `page` itself blurred) and a `kicker` label above the title. They leave
  with a short blur. The theme sets the defaults with `titleAnimation` and `titleBackground`.
- In slides the animation is drawn frame by frame, so it is smooth whatever the machine.
- Bigger, bolder titles.

### Changed

- The voices come calibrated, so `tourwright voices --check` and `install --whisper` are no longer needed:
  both are still accepted and only print a notice. `tourwright clean --whisper` removes Whisper if an earlier
  version installed it.
- A lighter npm package (0.6 MB instead of 3.3 MB): the voice samples are listened to on GitHub, and
  `tourwright voices --open` opens them there when they are not on disk.

### Fixed

- `explore` on a site by IP (`http://127.0.0.1:…`) or with a host that starts with a digit named its secrets
  `_127_USER`, which is not a valid name: they are `SITE_127_USER` now.
- `explore` no longer lists a site's home twice when its menu links to `/index.html` and the home is `/`.

## [1.1.0]

From a site to a video with only the script: Tourwright now explores the site, keeps the credentials out
of the script, and speaks with natural voices that say tech words right.

### Scripts

- `tourwright explore <url|script>`: finds the login form (asks for the credentials without showing them),
  logs in off camera, visits every section of the site's menu and lists each page's title, description and
  targets, with a screenshot (table rows blurred). `--draft` writes a working script: the login in `setup`,
  one narrated stop per section and numbered focuses on the key filters and buttons.
- `dismiss`: things the app opens on its own (its product tour, a cookie banner) are closed off camera
  whenever they show up. `explore` detects them and adds them to the draft.

### Credentials and sessions

- `tourwright secret set|list|delete`: credentials asked for without echo, kept in
  `TOURWRIGHT_HOME/secrets.json` (owner only) and used as `${secret:NAME}`. `TOURWRIGHT_SECRET_*` still works
  and wins. Secret values are replaced with `•••` in every log and error.
- Missing secrets are all named at once with the command that saves each; `validate` checks them and warns
  when one is used on camera.
- `tourwright session list|delete`, `render --fresh` and `tourwright forget` (every secret and session). A
  login in `setup` that does not get past the login page stops the render with a clear message.

### Output

- Each video in its own folder: `videos/<name>/`.
- `export` (script) or `--export` (CLI): `video`, `audio` (.mp3) and `silent` (the video without sound).
- `render --open` opens the video; the render ends listing every file it wrote.

### Voices

- Pocket TTS engine (`pocket:`): natural offline voices on the CPU, `lola` in Spanish and `alba`, `jane`,
  `mary`, `michael`, `george` in English. `tourwright install --pocket`; the default voice once installed.
- New Edge and Piper voices in English: `jenny`, `guy`, `sonia`, `ryan`.
- Narration said the way people say it, in the voice's language: acronyms spelled with that language's
  letter names, numbers in words that agree with what they count, amounts in pesos, emails dictated, long
  ids digit by digit. Captions keep what is written.
- Calibrated per engine (`src/voice/calibrated.json`): each term was said written several ways and Whisper
  picked the one understood best.
- `tourwright voices` groups voices by language; a sample of each voice comes in `docs/voices/es` and
  `docs/voices/en`; `voices --samples` records them again; `voices --check` (with `install --whisper`) lists
  the words a voice gets wrong.

### Install and disk

- `tourwright clean`: what each part takes on disk; removes downloads and leftovers, and with
  `--voice-cache`, `--pocket` or `--whisper` the voice cache, Pocket TTS or Whisper with their models.
- `tourwright install` removes what it downloaded once the packages are installed.

### Fixed

- `--help` works on every command, and a mistyped option gives a short message instead of a stack trace.
- The summary after `tourwright install` shows what was just installed.
- Edge voices retry when the service returns no audio.
- The composition test reads ffprobe's output on Windows (`\r\n` line endings).

## [1.0.0]

First release.

### Videos

- Browser walkthroughs: a real Chromium driven by Playwright, an animated cursor that moves like a hand,
  click ripples, frames, spotlights, callouts, camera zoom that pans toward the element, blur for personal
  data, title cards and captions with your colors and logo.
- Guided focus (`focus`): the onboarding-style tour step. The page dims except the element, a ring (that
  may pulse) marks it, a bubble with a `3/5` badge explains it, the camera pushes in and it can click at
  the end, all landing on the word marked `{like this}` in the narration.
- Narrated slides: title cards, images with pan and zoom, HTML, crossfades.
- Actions: `goto`, `back`, `reload`, `click`, `dblclick`, `rightClick`, `hover`, `check`, `uncheck`,
  `drag`, `type`, `fill`, `press`, `select`, `upload`, `scroll`, `scrollTo`, `cursor`, `wait`, `pause`,
  `offCamera`, `sound` and the visual ones above.
- Automatic editing: page loads, off-camera steps, waits and voice synthesis are cut, so the video has no
  dead time; a narration never overlaps the previous one.
- Deliverables: H.264/AAC `.mp4` (48 kHz audio) with soft subtitles and chapters, `.srt`, `.vtt`, a `.jpg`
  thumbnail and a `.json` manifest. Qualities `sd`, `hd`, `fullhd`, `vertical` and `square`.
- Capture on a virtual display (Xvfb, the sharpest) or headless screencast, which runs anywhere.
- `baseUrl` may be a folder next to a local script: pages without a server.

### Voice and audio

- TTS engines: Piper (offline, default), Microsoft Edge voices, any OpenAI-compatible server and a custom
  command. Every sentence is cached, so re-renders never synthesize it again.
- A cast of voices per script (`voices`) and per line `voice`, `rate`, `pitch`, `volume` and `style`, on
  every engine.
- Exact pauses inside the text (`[[800ms]]`, `[[1.5s]]`) and a pronunciation dictionary (`pronounce`).
- Polish presets (`audio.polish`: `default`, `clean`, `warm`, `radio`, `podcast`, `none`).
- Background music with fade in and out that lowers itself under the voice; sound effects (`sound`,
  automatic click and typing sounds) with built-in `click`, `pop`, `ding` and `whoosh`.

### Scripts

- Declarative YAML or JSON with a JSON Schema for editors and agents, or JavaScript modules.
- Variables (`vars`, `{{name}}`, `--var` and `vars` in API and MCP requests), reusable `blocks` + `use`,
  `repeat`, `if` and `try`.
- Robust targets by role and name, label, placeholder, text or test id.
- Saved sessions: log in off camera once and reuse it.
- Plugins add step actions, TTS engines and voices.

### Running it

- Four ways in: CLI, HTTP API with webhooks and signed download links, MCP server for AI agents, Node
  library.
- Job queue in a local folder or Redis/BullMQ; storage in a local folder or S3-compatible buckets. Each
  render runs in its own process and failed renders are retried; API and workers scale independently.
- Sandbox for API jobs: declarative scripts only, files kept inside the job folder, host allowlist and
  private-network blocking, secrets off by default, one tenant per token. Errors carry a stable `code`.
- Linux, macOS and Windows. `tourwright install` (or `scripts/install.sh`, `scripts/install.ps1`) sets up
  ffmpeg, Piper, voices, edge-tts and Chromium without root and without touching the system: everything
  lives in one folder, with Python packages in a virtual environment that brings its own Python (uv), so no
  Python is needed. A Docker image for linux/amd64 and linux/arm64; `tourwright doctor` checks a machine.
- Quality checks: lint (Biome), types (JSDoc checked by `tsc`), tests and a real render on the three
  systems in CI.

[2.9.0]: https://github.com/CXmiloxx/tourwright/compare/v2.8.0...v2.9.0
[2.8.0]: https://github.com/CXmiloxx/tourwright/compare/v2.7.1...v2.8.0
[2.7.1]: https://github.com/CXmiloxx/tourwright/compare/v2.7.0...v2.7.1
[2.7.0]: https://github.com/CXmiloxx/tourwright/compare/v2.6.2...v2.7.0
[2.6.2]: https://github.com/CXmiloxx/tourwright/compare/v2.6.1...v2.6.2
[2.6.1]: https://github.com/CXmiloxx/tourwright/compare/v2.6.0...v2.6.1
[2.6.0]: https://github.com/CXmiloxx/tourwright/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/CXmiloxx/tourwright/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/CXmiloxx/tourwright/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/CXmiloxx/tourwright/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/CXmiloxx/tourwright/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/CXmiloxx/tourwright/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/CXmiloxx/tourwright/compare/v1.2.0...v2.0.0
[1.2.0]: https://github.com/CXmiloxx/tourwright/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/CXmiloxx/tourwright/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/CXmiloxx/tourwright/releases/tag/v1.0.0
