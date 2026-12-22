---
name: decide-together
description: Run one ongoing claude.ai page of open proposals where the owner answers agree, disagree or talk about it, and holds a real conversation on each item with voice recordings, pasted screenshots and files. Recordings are saved every few seconds and turned into text on your own machine. Use when several decisions are open at once, when the owner thinks out loud, or when chat keeps losing answers. For choosing between drawn designs, use review-page.
---

# Decide together

One page holds everything that needs the owner. Each item is a proposal with its own conversation, so an answer never
gets separated from what it is about. Claude reads the page, acts, and replies on the same item.

## Rules

- **One page, kept current.** Update items in place at the same address. Never start a second list.
- **Say it as a proposal.** The title is what you suggest, `why` is the situation, `then` is what happens if they agree.
- **Read before you ask.** Check answers and messages first. Do not ask what is already answered there.
- **Agree means only what `then` says.** "Talk about it" is not a yes. A new question goes in the item's conversation.
- **Reply on the item**, short, after acting. Then mark it done and say what happened.
- **Never throw away a recording** because it cannot be written out. Say so on the item and keep the sound.
- **What is on the page is private.** Keep it unshared unless the owner shares it, and never copy its text to a public place.

## Data (the page's `db`)

| Path | Fields |
|---|---|
| `items/<id>` | `title`, `why`, `then`, `group`, `order`, `links` [{label, url}]; `kind: "chat"` for a conversation with no answer buttons; `done: true` when settled; `closed: true` hides it |
| `answers/<id>` | `choice` (`agree`, `disagree`, `talk` or empty), `at` |
| `messages/<mid>` | `item`, `from` (`me` or `claude`), `at` (ISO time), `text`, `files` [{id, type, name}], and for a recording `audio` {mime, seconds, parts, state} |
| `messages/<mid>/parts/<n>` | `n`, `data` (base64 sound, about 5 seconds each) |
| `drafts/<id>` | `text`, `files`: typed or attached but not sent. Not an answer; do not act on it |

`audio.state` is `recording` while it runs and `done` after Stop. Still `recording` a minute later means the tab closed:
the parts up to then are all there. A file's `id` is an uploaded asset, served at `/_blob/<id>`.

## Set up a page

1. Publish `template/page.html` as a new artifact, then declare `{"db": {}, "assets": {}, "microphone": {}}`.
   When adding this to a page that exists, declare first and publish second.
2. Write the items with `db_write`. Start with one `kind: "chat"` item ("Anything else") at the top.
3. Send the link.

## Read and reply

1. List `answers` and `messages`. Handle messages newer than your last reply on that item.
2. Look at each attached image; do not guess from its name.
3. For a recording with no `text`, save its parts to a file (`db_list` on `messages/<mid>/parts` with `as_file`, every
   page of it) and write it out:

   ```sh
   SPEECH_MODEL=/path/to/model.gguf uv run --with transcribe-cpp scripts/clips.py <mid>.json --out clips/
   ```

   Then merge the result into `messages/<mid>` as `text`, so the owner sees what was heard and can correct it.
   Any [transcribe.cpp](https://github.com/handy-computer/transcribe.cpp) GGUF speech model works; needs `ffmpeg`.
4. Act, then write `messages/<new id>` with `from: "claude"`, and update the item.

## Limits

- Claude is not woken by a new message. The owner says "read the page", or a scheduled task reads it.
- The microphone works where the browser gives it to the page. In the Claude mobile apps and parts of the desktop app it
  does not; the Record button then says so. Typing and files still work.
- Files can be images, video, PDF, CSV, Markdown, JSON or text. A sound file cannot be attached; record instead.
- A page's database holds 100 MB. Sound takes about 0.25 MB a minute, so that is several hours.

## Files

- `template/page.html`: the page. Plain JavaScript, no build step.
- `scripts/clips.py`: recording parts to sound and text, offline.
- `test/page.test.mjs`: drives the page with a made-up microphone: drafts, screenshots, a lost connection and a tab that
  closes while recording. `PLAYWRIGHT=/path/to/node_modules/playwright node test/page.test.mjs`
