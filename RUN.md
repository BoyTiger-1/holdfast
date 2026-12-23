# Run Holdfast

There is no build step. From this folder:

```sh
python3 -m http.server 5131 --bind 127.0.0.1 --directory app
```

Open http://localhost:5131/

## Publish

Serve the `app/` folder from any static host. All paths are relative and routes use the URL hash, so a subfolder such as GitHub Pages works.

## Test

```sh
npm install
npm test                          # 39 unit tests, no browser or network
node tests/e2e.mjs                # 58 checks in a real browser (server and internet needed)
OFFLINE=1 node tests/e2e.mjs      # the same without opening a brand new place
node tests/tour.mjs shots         # 21 screens at 3 sizes: script errors, overflow, small text, overlapping text
WIDE=1 node tests/tour.mjs shots  # adds 1920x1080
```

The browser tests look for Playwright's headless Chromium in `~/Library/Caches/ms-playwright`. Set `CHROME=/path/to/chrome` to use another one, and `URL=` to test another address.

## Rebuild the research files (optional)

```sh
node research/validation/fetch.mjs      # download the surveyed slides and terrain
node research/validation/validate.mjs   # slides against random spots
node research/validation/age.mjs        # stand age comparison
node research/samples.mjs               # rebuild the three example hills
```
