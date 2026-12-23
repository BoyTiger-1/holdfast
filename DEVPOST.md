# Holdfast

**Tagline:** Tree roots hold hills up, and keep holding for years after the tree is cut. See which trees your slope needs before anyone starts a saw.

## Inspiration

Washington State's guide for bluff owners has a sentence that is easy to miss: "barely stable slopes may fail several years after clearing or thinning." Cut a tree and its roots go on gripping the soil. They rot over three to nine years, and new roots need decades to replace them.

So the dangerous year is not the one with the chainsaw. The guide can tell you that, but not which trees matter on your slope. The tools that can estimate it are mostly made for people with GIS software and training.

## What it does

Open any square kilometre on a map and Holdfast builds the hill in 3D, sliced open so you can see the roots. Paint the trees you want to cut, then drag through 40 years. Old roots fade, new ones grow in, and ground that would probably slide in a heavy storm turns red. It can also show where slides would run and count the mapped buildings in the way.

Then press "Which trees should stay?" Holdfast picks the clumps whose roots do the most. On our Portland example, keeping 14% of the marked trees prevents 54% of the sliding the cut would add. The same number of trees spread evenly prevents 21%. These are model results.

You can print the plan with a checklist, export it for a GPS app, load a boundary file, or send a link that rebuilds the hill. A separate page compares how fast six kinds of conifer let go.

## How we built it

The app is plain JavaScript with no server and no API key. It reads open terrain, tree cover, rain and building data straight into the browser.

The model finds slope and drainage, works out how high rain stands in the soil, and balances a slide-sized block against friction and roots. Because no map knows the soil under a hill, it tries 512 plausible soils and counts how many fail.

Doing that for 57,600 cells on every brush stroke would be far too slow. We turned the equation around: for each soil, how much root strength does this patch need? The answers fit in one table that builds in about a tenth of a second, and after that painting is a lookup. The keep plan takes 10 to 20 milliseconds.

The 3D hill uses three.js with custom shaders. The roots in the cut face shrink and regrow with the model's numbers.

## Challenges we ran into

The published root strengths were too high. Older models assume every root snaps at once, and newer studies show they break one after another. With the old numbers, a fresh clear-cut came out about eight times as likely to slide as old forest, well above what surveyors counted in Oregon. We now halve root strength, based on those newer studies.

Percentages can also mislead. An early version would announce that a plan "prevented 67%" on a cut that hardly affected the hill. Now it says the cut barely changes the slope, and every plan shows how much sliding the percentage refers to.

## Accomplishments that we're proud of

We tested it against 372 real landslides that Oregon's forestry department mapped on foot after the 1996 storms, and put the result in the app. Given one slide and one random spot nearby, Holdfast ranks the slide higher 64% of the time. Steepness alone gets 60%, and a coin gets 50%. That is a modest win, and we say so. Nothing was tuned to those slides.

The keep plan is tested too. On a small cut, it lands within 3% of the best answer found by trying every combination of three clumps.

## What we learned

The model gets the timing roughly right early on, then stays too pessimistic. Most real stands between 10 and 100 years old slid less than it expects. We left that chart in the app.

Kind of tree matters more than we expected. In the model, radiata pine drops to 33% of its root strength by year 5, while spruce and hemlock never fall below 72%.

## What's next for Holdfast

- Decay curves for broadleaf trees, which the model does not cover yet
- Soil maps, to narrow the 512 guesses for a given place
- Finer lidar terrain where it is free
- A review by a geotechnical engineer before anyone relies on it for a permit

Holdfast is a screening tool for shallow soil slides. It is not an engineering report.

## Built with

javascript, three.js, webgl, glsl, leaflet, indexeddb, openstreetmap, open-meteo, usgs, sentinel-2, html, css, node.js

---

Notes for the submission form (not part of the write-up)

- Gallery images, in order: `docs/home.png`, `docs/plan.png`, `docs/runout.png`, `docs/evidence.png`, `docs/roots.png`, `docs/hill.png`
- Data credits and licences are in `README.md`
- Still needed: repository link, live link, demo video
