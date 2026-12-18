# TianQiong Drone Lab

**Community Edition 1.1.0** · [中文](README.md) · [Local setup](#local-setup) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

Explore a quadcopter, reassemble it, fly a practice route or race the clock. You can also observe aircraft from the ground in a first-person exercise. The lab runs in a WebGL 2 browser with Three.js and optional MediaPipe hand tracking. The interface is in Chinese. No account or physical aircraft is required.

## New in 1.1 · First-person drone identification and response

Choose **反制实训** at the top right of the workbench. You can start midway through assembly and return to the same parts afterward.

![Gameplay showing a moving quadcopter, handheld viewer and training prompts](docs/images/guard.jpg)

Choose **开始教学** for a guided session. Distinguish a bird from a quadcopter, check the simulated flight record and decide whether to log an authorized flight or report an unmatched aircraft. Only a simulated approval unlocks the return animation. The software does not communicate with real aircraft or radio equipment.

**独立考核** shuffles the three targets and removes the alignment aid and tool suggestions. Identifying a target correctly on the first try earns 10 points. Each correct first decision on the two flight records earns 20 points. Each error-free round adds 10 points, for 100 total. Review mistakes and export a JSON report at the end.

| Control | Action |
| --- | --- |
| `WASD`, `Shift`, `C` | Walk, run or crouch |
| Drag, right-click | Look around or toggle zoom |
| `1 / 2 / 3`, `E` | Select the viewer, verifier or response terminal and use the selected tool |
| `F`, `Esc` | Center the target in guided mode, or pause and resume |

On mobile, use landscape orientation. Move with the left stick, drag to look around and tap the equipment bar to switch tools.

## Other exercises

| Assembly | Flight practice | Yunling time trial |
| --- | --- | --- |
| ![Assembly workbench](docs/images/assembly.jpg) | ![Practice field](docs/images/training.jpg) | ![Solo time trial](docs/images/circuit.jpg) |
| Remove and replace 12 components in 24 steps. Review errors and export a report. | Hold a stable hover for eight seconds and land, or follow nine checkpoints. | Pass ten gates per lap for two laps at up to 25 m/s. The clock keeps running when you miss a gate. |

Complete assembly and choose **模拟飞行**. On the practice field, use `T/L` to take off or land, `WASD` to move, `Q/E` to turn, `R/F` to change height, Space to hover and Esc to pause. On the circuit, use `W` to accelerate, `S` or Space to brake, `A/D` to steer, `R/F` to change height and Esc to return.

## Local setup

Use Python 3.10+ and a WebGL 2 browser. Extract the source archive, then double-click `start.cmd` on Windows or run the following from the repository root. No npm install is needed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open [the workbench](http://127.0.0.1:8000/) or [the first-person exercise](http://127.0.0.1:8000/#guard). Keep the terminal open, then press `Ctrl+C` to stop. Opening `index.html` directly will prevent modules from loading.

## Optional hand tracking

The assembly workbench supports mouse and touch by default. Review the [Hand Landmarker documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) before installing the separately distributed weights. Use either command with Node.js 22+.

```sh
node tools/install-gestures.mjs
node tools/install-gestures.mjs /path/to/hand_landmarker.task
```

The first downloads the model from Google. The second reads a local file. Both verify SHA-256 before writing `web/vendor/hand_landmarker.task`. Reload, click **开启摄像头** and allow camera access. Pinch to grab and release to place. Inference runs locally. Delete the file to uninstall the model.

## Scope and license

Progress and best times stay in this browser. Flight practice and first-person training each retain their own last 20 records. Export reports before clearing site data. This single-player edition excludes accounts, cloud sync, admin tools and multiplayer. The exercises are for education only.

Run `node --test tests/*.test.js` with Node.js 22+. See `web/guard/` for the first-person module. Original code is licensed under [GPL-3.0-only](LICENSE). See the [third-party notices](THIRD_PARTY_NOTICES.md) and [security policy](SECURITY.md).
