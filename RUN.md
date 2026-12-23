# Run Holdfast

There is no build step. From this folder:

```sh
python3 -m http.server 5113 --bind 127.0.0.1 --directory app
```

Open http://localhost:5113/

## Publish

Serve the `app/` folder from any static host. All paths are relative and routes use the URL hash, so a subfolder such as GitHub Pages works.

## Test

```sh
npm install
npm test                 # 23 unit tests, no browser or network
node tests/sweep.mjs     # 8 pages at 3 widths: script errors, overflow, tiny text (server must be running)
node tests/e2e.mjs       # 20 checks in a real browser (server and internet needed)
```

The browser tests look for Playwright's headless Chromium in `~/Library/Caches/ms-playwright`. Set `CHROME=/path/to/chrome` to use another one, and `URL=` to test another address.

## Rebuild the research files (optional)

```sh
node research/validation/fetch.mjs      # download the surveyed slides and terrain
node research/validation/validate.mjs   # slides against random spots
node research/validation/age.mjs        # stand age comparison
node research/samples.mjs               # rebuild the three example hills
```
