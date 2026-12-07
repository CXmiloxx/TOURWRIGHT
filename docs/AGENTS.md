# Tourwright for AI agents

Tourwright gives an agent one capability: **turn a description into a narrated video**. The agent writes a
declarative script (YAML/JSON), Tourwright renders it and returns the files and their links.

## Connect

MCP over stdio (Claude Code, Claude Desktop, Cursor, any MCP client):

```json
{
  "mcpServers": {
    "tourwright": { "command": "tourwright", "args": ["mcp"] }
  }
}
```

With Docker: `"command": "docker", "args": ["run", "-i", "--rm", "-v", "tourwright:/var/lib/tourwright", "ghcr.io/cxmiloxx/tourwright", "mcp"]`.

Against a shared server: add `"env": { "TOURWRIGHT_API_URL": "https://tourwright.example.com", "TOURWRIGHT_API_TOKEN": "…" }`.

Claude Code, as a plugin with a skill that knows the loop below:

```text
/plugin marketplace add CXmiloxx/tourwright
/plugin install tourwright@tourwright
```

Or only the MCP server: `claude mcp add tourwright -- npx -y tourwright mcp`.

No MCP? Use the HTTP API ([API.md](API.md)) or the CLI (`tourwright render script.yaml --json`).

## Tools

| Tool | Use |
|---|---|
| `tourwright_guide` | The full script format. Call it first |
| `tourwright_voices` | Voices that work on the server |
| `tourwright_validate` | Check a script's structure, offline; returns precise errors (`steps.3.click: …`) |
| `tourwright_check` | Run a script fast against the real site: every broken step, the targets its page offers, the likely fix and the fixed script (local server only) |
| `tourwright_render` | Render; waits by default and returns links, local paths, duration, chapters, captions |
| `tourwright_job` | Status of a job started with `wait: false` |
| `tourwright_jobs` | Jobs on the server, newest first, with the links of finished videos (filter by `status`) |
| `tourwright_delete_job` | Delete a finished job and its files |
| `tourwright_render_file` | Render a file from disk (only with `TOURWRIGHT_MCP_ALLOW_FILES=true`) |

## A good loop

1. `tourwright_guide` once per session.
2. Look at the target site to choose robust targets: `{ role, name }`, `{ label }`, `{ placeholder }`,
   `{ text }` — not brittle CSS. With the CLI, `tourwright explore <url|script> --json` lists the sections of the
   site and the targets of each page (logged in, when the script has a `setup`), and `--draft file.yaml`
   writes a first script. Credentials go in `${secret:NAME}`, saved by the user with `tourwright secret set NAME`:
   never ask for them in the chat.
3. Write the script. Short narrated sentences; one idea per `say`; a `title` per section.
4. `tourwright_validate`, then `tourwright_render` with `options.dryRun: true`: it runs every step in seconds and
   fails on the first selector that does not match, with the error. On an app where clicking does real things
   (sign-ups, payments, messages), use `options.safe: true` instead: it finds every element and presses nothing.
   Read `review` in the result: `ambiguous`, `privacy`, `loudness` and `clipping` findings name the step to fix.
5. Fix, then render for real. Return the `links.video` to the user.
6. When a video that used to work breaks (the site changed), call `tourwright_check`: it says which step and
   proposes the new target; check the `fixed` script, then render again.

An app where the video uses up data (an order approved, an ID taken): give the script `before` (an HTTP call to
the app's own seed or reset endpoint, whose answer becomes `{{variables}}`) and `after` (put it back, always runs),
answer the services the page calls with `mocks`, and read values off the page with `capture` instead of asking
the user for them. Then the same video can be rendered again, and checked every day, without spending real cases.
For concepts the screen does not show well (a flow, the steps of a process, a figure), use a `scene`; for a long
form, wrap it in `fast`. Add `review: { personal: [email, phone, id], forbid: [...] }` and read the `privacy` and
`forbidden` findings before handing the video over. `export: [interactive]` gives a tour people click through.

For slides, send images as `assets` (base64) and refer to them by name. To make the same video for several
customers or products, write `{{variables}}` in the script and pass `vars` to `tourwright_render`.

## Writing narration that sounds human

- Sentences of 6–18 words. Each is synthesized whole; a pause separates them.
- Say what the viewer sees *now*, in the order it happens. Tourwright waits for each narration to end
  before the next caption, title or off-camera wait: never add pauses to wait for the voice.
- Captions can be shorter than the narration: `{ say: { caption: "Save", speak: "When you're done, save the form." } }`.
- `|` adds a short pause.
- Pick the voice language that matches `language` (`tourwright_voices`).
