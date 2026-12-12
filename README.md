# HPlayer by Parenox

HPlayer is a browser video player built on Shaka Player.

## Migration note

This development version introduces breaking changes to the previous player
branding. Update custom CSS selectors, element IDs, notification styles,
configuration keys, and event names to use the `h_player` prefix. For example,
the platform configuration is now `h_player_configurations` and the playback
error event is `h_player_player_error`. The corresponding static event
constant is `HPlayer.H_PLAYER_ERROR`.

The former deployment configuration was removed; production deployment is
not configured by this repository yet.

The platform and custom-audio examples require customer-provided service
endpoints. Their `example.invalid` addresses are placeholders, not Parenox
services. The independent Cast receiver has not yet been upgraded or validated.

## Local development

Use Node.js 22.15 or newer and the pnpm version pinned in `package.json`.
With Corepack installed, enable it before installing dependencies:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm start
```

The development player runs at <http://localhost:8081>. It uses the source
configured in `src/js/index.js`; playback requires access to that media.

```bash
pnpm run build-dev   # development build
pnpm run build-prod  # SDK bundle and CSS in dist/
pnpm run build-demo  # builds the SDK, then the demo in dist/demo/
pnpm run demo        # builds the SDK and serves the demo
pnpm test            # run regression tests
```

`pnpm-lock.yaml` is the lockfile. Do not use npm to install dependencies.

### Browser tests and release flow

Browser tests need FFmpeg with `libx264`, plus Playwright's Chromium browser:

```bash
pnpm exec playwright install chromium
pnpm run build-demo
pnpm run test:e2e
```

The browser tests package the current production bundle and use a locally
generated MP4, DASH and HLS video; build first to avoid testing an old bundle.
They cover Chromium playback, a bundled synthetic encrypted DASH fixture using
Clear Key, simulated live HLS, and a real local FFmpeg live HLS encoder with
both brief and sustained segment failures. They also cover a failed load,
thumbnails and multi-player playlist isolation. Clear Key is a test key system; this does not validate
Widevine, PlayReady, FairPlay or a license provider. The live fixture is not a
production stream or low-latency test; the recovery test uses configured
retries for HTTP 503 failures. The sustained test blocks segment requests for
at least eight seconds, verifies an error and buffering, then checks playback
recovery; playlist requests and the encoder continue throughout. Another test
blocks both segment and playlist requests for at least eight seconds, verifies
buffering and an error, and confirms that both requests and playback resume.
The encoder continues in both cases. These tests do not simulate a device
disconnect, encoder restart, or expired live window. Cast, Safari, Firefox and
real mobile devices are not yet covered.

The Clear Key fixture is a generated test pattern, not customer media. It uses
public test keys in `test/e2e/clearkey.spec.cjs` and is kept as a fixture
because FFmpeg versions can produce incompatible encrypted segments.
The segments were generated with FFmpeg 8.1 using `testsrc2` at 160x90/15fps,
libx264, one-second DASH segments, and `cenc-aes-ctr` with the test key and ID
from the test. The manifest adds DASH `ContentProtection` metadata.

The basic staging demo uses a bundled, generated test-pattern video instead of
depending on an external sample. Regenerate it with FFmpeg using:

```bash
ffmpeg -f lavfi -i testsrc2=size=320x180:rate=15 -t 10 -c:v libx264 -pix_fmt yuv420p -movflags +faststart demo/assets/demo.mp4
ffmpeg -i demo/assets/demo.mp4 -vf 'hue=h=180' -c:v libx264 -pix_fmt yuv420p -movflags +faststart demo/assets/demo-alt.mp4
ffmpeg -i demo/assets/demo.mp4 -frames:v 1 -q:v 3 demo/assets/demo-poster.jpg
```

The demo home page includes an interactive preview and searchable example
library. Many VOD examples use the local samples; the browser suite checks
their initial playback, playlist switching, chapter navigation, custom-button
notifications, and subtitle language selection and rendering.
Initial playback alone does not validate every feature. Examples marked as
requiring setup use external media, services or devices. Live, DRM, Cast and
device-specific functionality still need dedicated end-to-end validation.
The screenshot example tests PNG capture in Chromium using local clear video.
Cross-origin capture requires CORS, and protected content may be unavailable
to the canvas or appear blank.
The forward and backward demo controls skip three seconds so they can be
tested within the ten-second local sample; applications can configure their
own skip intervals.
The share example opens external share services and its underlying widget may
request share counters. Use public, non-sensitive URLs and metadata.

The demo's playground lets you switch between local samples or load a public
HTTPS media URL and copy the last successfully loaded configuration. Media is
requested directly from the browser and must support CORS; avoid entering
credentials or secret-bearing URLs. It does not configure DRM, authentication,
or an AI service.
The basic integration guide also lets you load a source and copy a matching
starting snippet. Standard feature guides show the actual example configuration;
their reference content and the specialized demo pages still need modernization.

The DRM lab accepts a protected HTTPS manifest and license URL, and a FairPlay
certificate URL when relevant. It also offers an opt-in public Widevine sample
from the [Shaka tutorial](https://shaka-project.github.io/shaka-player/docs/api/tutorial-license-server-auth.html).
It configures Shaka through HPlayer's `player_configurations` and creates a
snippet; it does not supply credentials, authentication headers, or
provider-specific FairPlay transforms. It is not a validation of PlayReady or
FairPlay playback. Use non-secret test URLs and content you are authorized to
access. Requests go directly from the browser to the media and license services.

### Opt-in Widevine validation

The public Widevine tests open a separate visible Chrome session and contact
Shaka's public test media and license servers. Install Chrome and run:

```bash
pnpm exec playwright test -c playwright.widevine.config.cjs
```

They test the deployed staging SDK with an unauthenticated license, Shaka's
public test header, and a missing-header failure. Successful tests seek past
the sample's clear lead and verify playback advances with Widevine. These tests
depend on external services and Chrome's Widevine component, so they are not
part of offline CI. Do not use real credentials in these tests or traces.

On December 12, 2026, Chrome 158.0.8127.108 on macOS 27.0.1 passed these
scenarios with the staging SDK. This is one browser and test provider, not a
general DRM or device compatibility guarantee. FairPlay, PlayReady, license
renewal and physical TV playback remain unverified.

Work on feature branches and open a PR to `staging`. GitHub Actions checks for
high and critical dependency advisories, runs the unit tests, builds the SDK
and demo, and runs browser tests. A successful
staging push saves the built SDK and demo as a workflow artifact. Test that
exact build in the public [staging demo](https://hiren3897.github.io/hplayer/)
before opening a PR from `staging` to `main`. After validation succeeds, GitHub
Actions deploys the built demo to Pages without rebuilding it. Production should
promote the validated build, not silently rebuild it. Production deployment
and artifact promotion are not configured yet.

GitHub branch protection requires pull requests and the `Build and test` check
for both `staging` and `main`. Production PRs also require the
`Require staging for production PRs` check. Branches must be up to date before
merging. Force pushes and branch deletion are disabled for non-administrators.
No approving review is required yet for the single-maintainer workflow, and
administrators can bypass these rules for recovery; review is still expected.

## SDK integration

The production build exposes the `HPlayer` global from `dist/HPlayer.bundle.js`
and styles from `dist/index.css`:

The npm package includes the same UMD bundle and CSS; browser bundlers can
import `hplayer` and `hplayer/dist/index.css`. The SDK requires a browser.
`npm pack` or publishing runs the production build before packaging.

```js
const player = new HPlayer(videoElement, containerElement, {
  basic: { source: 'https://example.com/manifest.mpd' }
});

await player.init_();
// When the website removes the player:
await player.destroy();
```

`init_()` and `loadAssets_()` return promises. Playback errors are also
dispatched on `player.controls_` as `h_player_player_error` events; a playback
failure can be reported by event without rejecting the promise. Call `init_()`
before requesting configuration changes. Changes requested during initialization
or another change are processed in order; an invalid configuration rejects.
Always await `destroy()` when removing a player, and create a new instance
instead of reusing a destroyed one.

Use `player.setVideoMetaData(metadata)` to update one player's metadata.
For the legacy document `loadmetadata` event, set `event.player` to target a
specific instance; without it, the event still updates every player.
`loadmetadata_success` events include the originating `event.player`.

The SDK uses Shaka 5. Existing `addBigPlayButton`, `airplay`, and string DRM
robustness options are translated for compatibility. Other Shaka-specific
configuration changes may require updating an integration; consult the
[Shaka upgrade guide](https://shaka-player-demo.appspot.com/docs/api/tutorial-upgrade.html)
and verify the streams, browser support, DRM and Cast setup used by your site.

## Low-latency live streams

Live synchronization is opt-in. Pass Shaka's configuration through HPlayer:

```js
player_configurations: {
  streaming: {
    lowLatencyMode: true,
    liveSync: {
      enabled: true,
      targetLatency: 1.5,
      targetLatencyTolerance: 0.5,
      minPlaybackRate: 0.95,
      maxPlaybackRate: 1.1
    }
  }
}
```

The stream and server must support the desired latency; this is a target, not a
guarantee. Shaka's live sync uses its seek range and a symmetric tolerance. It
does not reproduce the experimental manager's 10-second hard seek to live.

## Docker

```bash
docker build -f Dockerfile.dev -t hplayer:dev .
docker run --rm -p 8081:8081 hplayer:dev

docker build -t hplayer:demo .
docker run --rm -p 8080:80 hplayer:demo
```

The production demo image builds the SDK before building the demo. The Cast
receiver in `cast_receiver/` currently uses a separate, checked-in Shaka
bundle; updating the SDK dependency does not update that receiver.
