<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="examples/afterglow/cover-dark.svg">
    <img src="examples/afterglow/cover.svg" width="100%" alt="Ren — The New Renaissance. Afterglow, a ribbon of 240 ellipses drawn from sound.">
  </picture>
</h1>

<p align="center"><strong>Ren is an AI-native JavaScript library for creative coding across media.</strong></p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>
<p align="center">
  <a href="#start">Quick start</a> ·
  <a href="#studio">Studio</a> ·
  <a href="#agents">Agents</a> ·
  <a href="#library">API</a> ·
  <a href="#studies">Gallery</a>
</p>

Six seconds of sound shape the folds on this cover, draw the 144 lines of [a poster](examples/handoff/resonance.svg) and light [a 3D sculpture](#studio). Ren turns the changing sound level into a *signal* you can sample at any time.

Trace a fold back to the sound that shaped it. Ask a coding agent to dim the light for just two seconds and check that every line of the poster stayed in place.

**[Local preview · v0.0.0](#roadmap)** — Run from source. The core has no runtime dependencies. No npm release yet.

<a id="start"></a>

## Draw the cover

From the repository root, use **Node.js 22+** and Bash or Zsh. Choose unused filenames. No API key is needed.

```sh
node examples/afterglow/draw.mjs > afterglow.svg
node examples/afterglow/draw.mjs --fold > folded.svg
```

Open both SVGs in a browser. The `--fold` edit shrinks **80 of the 240 ellipses** and leaves the other 160 intact. Add `--dark` before `>` to draw on a dark background.

To see how [Afterglow](examples/afterglow/draw.mjs) works, save this as `sketch.mjs` in the repository root and run `node sketch.mjs`.

```js
import { uniform } from 'ren/signal'
import { fixture } from './examples/handoff/fixture.mjs'

const sound = uniform(fixture().level)
const gain = sound.map([0, 0.5], [0, 1], { clamp: true })
const folded = gain.scale(0.25, { range: [2, 4] })

console.log(gain.at(3).toFixed(3), folded.at(3).toFixed(3)) // 0.532 0.133
console.log(gain.at(4) === folded.at(4))                    // true
console.log(folded.explain(3))
```

`fixture()` measures synthetic noise every 10 ms. `scale` returns a new signal at quarter strength from 2 seconds until 4 seconds, leaving the original intact.

**Pick a fold.** Each ellipse in the SVG carries a `data-time` in seconds. Try that value in place of `3` in `folded.explain(3)` to see the source sample, the mapping and the result.

<a id="studio"></a>

## Play with sound and light

[![Resonance in Ren Studio. A copper sculpture, the selected two seconds of the waveform, and the light value at 3 seconds.](examples/studio/preview.png)](examples/studio/README.md)

Install the development dependencies once, then start the local site.

```sh
npm ci --ignore-scripts
npm run site
```

Open [Ren Studio](http://127.0.0.1:8888/studio/). *Resonance* starts at 3 seconds with the key light at half strength.

1. Click **Compare original**. Watch the light jump from `0.266` to `0.532`. Switch to **Poster** and toggle the comparison again. Every line stays put.
2. Import a short recording or draw a curve with the pencil. Studio uses the first six seconds and pads shorter recordings with silence.
3. Export a transparent PNG, an SVG poster, or a `.ren.json` project. The project keeps the curve and light settings. The recording stays on your device and is omitted from the file.

[Local gallery](http://127.0.0.1:8888/) · [Local docs](http://127.0.0.1:8888/docs/) · [Standalone Studio](examples/studio/README.md) · [Three.js scene](examples/studio/scene.mjs)

<a id="agents"></a>

## Give an agent the next edit

Give a coding agent access to this checkout and Node.js, then try this prompt with the *Resonance* CLI.

```text
Run node examples/studio/cli.mjs describe to discover the commands.
Use demo to save a new project. Run inspect at 3 seconds.
Use the returned edit object. Change only patch.factor to 0.25.
Run edit and save its output to a new file. Keep the original.
Run verify, then compare both SVG posters byte for byte.
Report the light at 3 and 4 seconds in both versions and what you couldn't check.
```

The light should drop from **0.266 to 0.133** at 3 seconds. At 4 seconds, both versions read **0.539**. The SVGs should be identical. Import the new project into Studio to keep working.

The CLI can change the range and factor of one `stage.key.intensity` edit. `verify` checks light samples and poster bytes. A [browser test](checks/studio.mjs) checks rendered pixels at seven times. MCP support and trials with independent agents are planned.

[CLI walkthrough](examples/studio/README.md#cli) · [Project format](examples/studio/score.mjs) · [Local llms.txt](http://127.0.0.1:8888/llms.txt)

<a id="library"></a>

## Use Ren in your own sketch

Import just the module you need. Your app controls the canvas, renderer and clock. The `ren/*` imports resolve inside this repository. In a browser, import the corresponding `src/*.mjs` file by relative URL.

| Module | What it does | TypeScript |
| --- | --- | --- |
| [`ren/audio`](src/audio.mjs) | Average PCM channels with `downmix` and measure signal level in fixed windows with `rms`. | [Types](src/audio.d.mts) |
| [`ren/signal`](src/signal.mjs) | Turn evenly spaced values into a signal with `uniform`. Sample, transform and trace it with `at`, `map`, `scale` and `explain`. | [Types](src/signal.d.mts) |
| [`ren/events`](src/events.mjs) | Store timed cues with `events` and place them on a frame timeline, including fractional rates such as 30000/1001 fps. | [Types](src/events.d.mts) |

<a id="studies"></a>

## Selected works

### Tidal · Code to video

[![Tidal moves from a clay render to a wave of color across 81 columns.](experiments/shot/tidal.jpg)](experiments/shot/tidal.mp4)

Retint the wave crests and keep the camera path. In this standalone Three.js, SVG and FFmpeg study, the change affected 48 frames before encoding. Decoding the two H.264 films revealed pixel differences in another 78 frames outside the edit.

[Film · MP4](experiments/shot/tidal.mp4) · [Compare frame 72](experiments/shot/compare-72.jpg) · [Shot code](experiments/shot/shot.mjs) · [Render notes](experiments/README.md#tidal)

### Pulse · Sound to shape

[![Pulse at 1, 3 and 5 seconds. An orange five-lobed shape sits between two teal three-lobed shapes.](experiments/pulse.svg)](experiments/pulse.mjs)

This standalone sketch uses 96 ellipses per shape. Changing three teal lobes to five orange ones for the middle two seconds required redrawing just 48 frames. All 144 frames matched a full redraw.

[Drawing code](experiments/pulse.mjs) · [Try your own audio](experiments/README.md#pulse) · [Frame timing](experiments/timing.mjs)

<a id="roadmap"></a>

## Roadmap

We want people and AI agents to write, run, understand and revise digital worlds as easily as they work on software together. Imagine drawing a line once, then using that gesture to move a camera, shape a sound and guide a particle trail.

- **v0.1 · In progress** — Bring a signal into an existing scene and test a handoff between independent agents.
- **v0.2** — Export one interactive work as a web page, a poster and a film that another creator can revise.
- **v0.3** — Choose the next integration from real projects, such as Blender, live performance or generative models.

[Architecture](ARCHITECTURE.md) · [Media roadmap](ARCHITECTURE.md#media) · [Agent interfaces](ARCHITECTURE.md#agents) · [12-week plan](ROADMAP.md#plan) · [Evaluation tasks](ROADMAP.md#tasks) *(in Chinese)*

## Contributing

A useful first contribution is a small sketch with one change you want to make and one thing you want to preserve. Include the command to run it and the result you expect.

Run `npm run demo` for the two-process sound and light example and `npm test` for the core and CLI tests. Both work without installing dependencies. See the [browser and type checks](examples/studio/README.md#tests) for more.

---

**Ren** takes its name from *Renaissance*. In Mandarin, *rén* can mean 人 (a person) or 仁 (humaneness). In the [Ember mark](site/previews/identity.png), the same two strokes form both 人 and the letter R.

[MIT License](LICENSE)
