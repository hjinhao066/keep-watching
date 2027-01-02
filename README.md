# Keep Watching · 接着看

A Chrome extension for Bilibili and YouTube. It puts a small button on every thumbnail: click to queue the video, and when one ends, the next one starts.

[中文说明](README.zh-CN.md)

![Queue three videos, drag to reorder, play them back to back](media/demo-en.gif)

[Watch the demo as a video](media/demo-en.mp4). The extension is real; the page is an offline stand-in for Bilibili, with artwork drawn for this demo.

## Why

You spot five things worth watching, but you can only open one, and autoplay moves on to something else. This lets you pick them all up front, in order, and just let them run.

## What it does

- **Queue from the thumbnail.** Hover and click the button. Shift-click puts it first.
- **Plays on by itself.** The next video loads in the same page, so fullscreen and playback speed stay as they were, and the comments below switch too.
- **Drag to reorder.** The panel shows the total time left and when you will finish.
- **Keeps what you did not finish in the queue.** Close the tab or quit Chrome: the video goes back to the top and resumes where you stopped. Skip it with Next and it moves to the end.
- **Skips sponsored segments.** On Bilibili only when at least two signals agree; on YouTube it uses segments marked by the [SponsorBlock](https://sponsor.ajay.app) community. You can undo a skip or turn it off.
- **Quieter Bilibili home page.** Off by default: hide live streams, ads and banners, filter by view count, use a true black background.
- **Optional AI.** Off by default. Connect your own OpenAI, Anthropic, Gemini or OpenAI-compatible account and it writes one line about each queued video.
- **Shift+N** plays the next one.

The interface is in English or Chinese. It follows your browser language, except on Bilibili pages, where it stays Chinese unless you pick English in the settings. Issues and pull requests are welcome.

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/keep-watching/nffpcelmgnpnlggcfekmhkhbjoppodkb). Updates arrive by themselves.

The store version can be a few days behind this repository. To run the newest code:

1. Download this repository ([ZIP](https://github.com/hjinhao066/keep-watching/archive/refs/heads/main.zip)) and unzip it somewhere you will keep it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `src` folder.

Needs Chrome 120 or later.

## Privacy

No account, no analytics, no server of mine. The queue and history stay in your browser. The extension talks to Bilibili and YouTube, the sites you are already on, to SponsorBlock on YouTube, and to an AI provider only if you set one up. Details are in [PRIVACY.md](PRIVACY.md). On Bilibili, looking for sponsored segments adds about 4 to 15 small requests per video to Bilibili itself.

## Development

Plain JavaScript, no build step. `src/bg.js` is the only place that changes the queue; `src/page.js` and `src/yt-page.js` do the in-page video switch.

```bash
npm install
npm test
```

`node test/e2e.cjs` and `node test/yt.cjs` run the extension in a real Chromium against offline copies of both sites. They look for the Playwright build of Chromium; set `BQ_CHROME` to use another one. The full behaviour spec is in [docs/SPEC.md](docs/SPEC.md) (Chinese).

Both sites change their pages often. If queueing stops working, please open an issue with the page address.

## License

[MIT](LICENSE). Not affiliated with Bilibili or YouTube. Built with Claude Code.
