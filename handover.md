# HPlayer handover

Updated: 2026-12-06

## Current state

- The integration journey and playground were merged into `staging` in
  [PR #15](https://github.com/hiren3897/hplayer/pull/15), merge commit
  `3e67bd743cb768c28c31bebc69cdc437bd1c69c6`.
- The [staging demo](https://hiren3897.github.io/hplayer/) deployed successfully
  in [run 47593858707](https://github.com/hiren3897/hplayer/actions/runs/47593858707).
  Basic guide playback was checked in the deployed browser.
- The guide uses an experience → build → continue flow. The basic guide loads a
  source into the real player and generates a snippet from the last successful
  load. Standard feature guides show the actual example configuration.
- Local verification for PR #15 passed 33 unit and 71 Chromium browser tests,
  including playback, source switching, mobile layout, and running the
  generated integration snippet.
- Production has **not** been promoted. Production hosting and exact tested
  artifact promotion are not yet configured.

## Work saved for tomorrow

- Branch `feature/live-source-handover` starts from the deployed staging merge.
  It saves the local development player's live DASH source experiment from
  `src/js/index.js`; this experiment was not independently tested or merged.
- `.vscode/settings.json` is local editor configuration and was intentionally
  left untracked.
- The user was dissatisfied with a superficial theme-only redesign. Continue
  pushing the demo and guide experience beyond conventional side-by-side docs:
  make it genuinely useful, distinctive, interactive, and honest about what
  works. Do not invent or simulate AI capabilities.
- Specialized demos still use legacy layouts and controls; their references and
  the broader legacy documentation need a deeper UX and content refresh.
- The tags example is under investigation; custom audio needs a configured
  service. Initial playback is not proof that every feature works.
- Live, DRM, Cast, Safari, Firefox, real mobile devices and every demo
  interaction need dedicated validation. The simulated HLS test is not a real
  live encoder or low-latency validation.

## Workflow

Use feature branch → review and browser tests → PR to `staging` → validate the
deployed staging build → production promotion only after remaining release and
device requirements are resolved. Preserve unrelated local changes.

Useful commands:

```sh
pnpm run build-demo
pnpm test
pnpm exec playwright test
```

GitHub SSH authentication previously failed. If needed, use the HTTPS remote
with the GitHub CLI credential helper:

```sh
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push https://github.com/hiren3897/hplayer.git <branch>
```
