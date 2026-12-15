# TianQiong Drone Lab

**Community Edition 1.0.0** · [中文](README.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

Explore a quadcopter one part at a time, reassemble it, then fly the same model on a practice field or a timed circuit. The interface is in Chinese. No account, application backend or physical aircraft is required.

![Exploded quadcopter view and assembly checklist](docs/images/assembly.jpg)

| Exercise | Objective |
| --- | --- |
| Assembly | Explore 12 components. Each first removal and return earns credit once, for 24 steps in a full round. Review mistakes and export JSON. |
| Flight practice | Hold a stable hover for eight seconds and land on the pad, or follow a nine-checkpoint route. Review the last 20 local flight records. |
| Yunling time trial | Pass 10 gates per lap for two laps at up to 25 m/s. Miss a gate and retry it while the clock keeps running. Beat your local best. |

| Practice field | Yunling circuit |
| --- | --- |
| ![Flight lesson](docs/images/training.jpg) | ![Solo time trial](docs/images/circuit.jpg) |

## Start locally

Use Python 3.10+ and a WebGL 2 browser. Run `start.cmd` on Windows or run this from the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open [the workbench](http://127.0.0.1:8000/). Keep the terminal open. Stop with `Ctrl+C`. Do not open `index.html` directly. No npm install is needed.

Click **模拟飞行** to choose a map. On **飞行训练场** use `T/L` to take off or land, `WASD` to move, `Q/E` to turn, `R/F` to change height, Space to hover and Esc to pause. On **云岭竞速场** use `W` to accelerate, `S` or Space to brake, `A/D` to steer, `R/F` to change height and Esc to return. Touch controls work best in landscape.

## Optional hand tracking

Review the [Hand Landmarker documentation and terms](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) before installing the separately distributed weights. With Node.js 22+, use either command:

```sh
node tools/install-gestures.mjs
node tools/install-gestures.mjs /path/to/hand_landmarker.task
```

The first downloads the model from Google. The second reads a local file. Both check SHA-256 before writing `web/vendor/hand_landmarker.task`. Reload, click **开启摄像头** and allow camera access. Open your thumb and index finger, pinch to grab, move and release. Inference runs locally. Mouse and touch controls work without the model.

## Scope and license

Progress and best times stay in this browser, tied to the site origin. Export reports before clearing site data. Accounts, cloud sync, admin tools, multiplayer, invites and matchmaking are outside this edition. The simulation is an educational approximation, not a real-world service manual or certification tool.

Run `node --test tests/*.test.js` with Node.js 22+. Original code is licensed under [GPL-3.0-only](LICENSE), which allows commercial use subject to its terms. See [third-party notices](THIRD_PARTY_NOTICES.md) and [security policy](SECURITY.md).
