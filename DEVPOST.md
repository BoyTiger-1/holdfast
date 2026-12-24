# Holdfast

**Tagline:** Tree roots hold hills up, and keep holding for years after the tree is cut. A field guide for choosing which trees stay, then looking after the slope.

## Inspiration

Washington State's guide for bluff owners has a sentence that is easy to miss: "barely stable slopes may fail several years after clearing or thinning." Cut a tree and its roots go on gripping the soil. They rot over three to nine years, and new roots need decades to replace them.

So the dangerous year is not the one with the chainsaw. The guide can tell you that, but not which trees matter on your slope. The tools that can estimate it are mostly made for people with GIS software and training.

## What it does

Holdfast is a field guide to one wooded slope. Open any square kilometre and it takes you through a year.

- **Spring, walk.** It picks six stops where the slope leans on its roots, where water gathers or where a building sits below, and joins them in a loop. You tick warning signs and add notes and photos. If you find new cracks, that warning stays with you.
- **Summer, mark.** Paint the trees you want to cut on a 3D hill and drag through 40 years. Old roots fade, new ones grow in, and ground that would probably slide in heavy rain turns red.
- **Which trees should stay?** Holdfast finds the clumps whose roots do the most. On our Portland example, keeping 14% of the marked trees prevents 54% of the sliding the cut would add. The same number spread evenly prevents 21%. These are model results.
- **Pick your own.** A small game for learning what the model sees. Tap the clumps you would keep, within the same budget, or try a rule of thumb. Then the model's pick and even thinning are scored the same way. On the Portland example, keeping the steepest ground first prevents 35% of the added sliding, the model's clumps 48% and even thinning 21%, for the same 14% of trees. The page then shows why: both picks sit on 30° ground, but the model's collect water from nearly three times as much slope above. A water layer on the map shows where that is.
- **Ribbons.** Each clump gets a number. A compass points the crew from one to the next, and the list goes to a GPS app.
- **Autumn, plant.** Compare planting now, planting later and leaving brush, then count the seedlings.
- **Winter, watch.** Pour a day of rain on the hill, check the 7 day forecast against what this cut can take this year, put yearly checks in your calendar, and log storms.

At the end it prints a two-sided hill guide for the crew and the neighbours. Everything is saved in the browser, with no account.

## How we built it

The app is plain JavaScript with no server and no API key. It reads open terrain, tree cover, rain and building data straight into the browser.

The model finds slope and drainage, works out how high rain stands in the soil, and balances a slide-sized block against friction and roots. Because no map knows the soil under a hill, it tries 512 plausible soils and counts how many fail.

Doing that for 57,600 cells on every brush stroke would be far too slow. We turned the equation around: for each soil, how much root strength does this patch need? The answers fit in one table that builds in about a tenth of a second, and after that painting is a lookup. The keep plan takes 10 to 20 milliseconds.

The 3D hill uses three.js with custom shaders. The roots in the cut face shrink and regrow with the model's numbers. The flat park map is drawn tree by tree on a canvas, from the same data.

The navigation is a trail signpost, and each season prints the hill in its own ink colours.

## Challenges we ran into

The published root strengths were too high. Older models assume every root snaps at once, and newer studies show they break one after another. With the old numbers, a fresh clear-cut came out about eight times as likely to slide as old forest, well above what surveyors counted in Oregon. We now halve root strength, based on those newer studies.

Holdfast began as one clever screen, and it left people at the most dangerous point: after the cut, with years of weak roots ahead. We rebuilt it around the whole year, so the answer turns into ribbons, seedlings and dates.

Percentages can also mislead. An early version would announce that a plan "prevented 67%" on a cut that hardly affected the hill. Now it says the cut barely changes the slope, and every plan shows how much sliding the percentage refers to.

## Accomplishments that we're proud of

We tested it against 372 real landslides that Oregon's forestry department mapped on foot after the 1996 storms, and put the result in the app. Given one slide and one random spot nearby, Holdfast ranks the slide higher 64% of the time. Steepness alone gets 60%, and a coin gets 50%. That is a modest win, and we say so. Nothing was tuned to those slides.

The game uses the same scoring as the plan, and a unit test checks that scoring the plan's own clumps gives back the plan's number. The keep plan is tested too. On a small cut, it lands within 3% of the best answer found by trying every combination of three clumps.

## What we learned

The model gets the timing roughly right early on, then stays too pessimistic. Most real stands between 10 and 100 years old slid less than it expects. We left that chart in the app.

Kind of tree matters more than we expected. In the model, a second-growth stand of radiata pine replanted after one year drops to 33% of its root strength around year 5. Spruce and hemlock never fall below 72%.

## What's next for Holdfast

- Decay curves for broadleaf trees, which the model does not cover yet
- Soil maps, to narrow the 512 guesses for a given place
- Finer lidar terrain where it is free
- A test with people who look after real slopes. Nobody has used it on a real job yet
- A review by a geotechnical engineer before anyone relies on it for a permit

Holdfast is a screening tool for shallow soil slides. It is not an engineering report or a landslide warning.

## Built with

javascript, three.js, webgl, glsl, leaflet, indexeddb, openstreetmap, open-meteo, usgs, sentinel-2, html, css, node.js

---

Notes for the submission form (not part of the write-up)

- Gallery images, in order: `docs/home.png`, `docs/keep.png`, `docs/guess.png`, `docs/mark.png`, `docs/walk.png`, `docs/crew.png`, `docs/plant.png`, `docs/watch.png`, `docs/guide.png`, `docs/proof.png`
- Data credits and licences are in `README.md`
- Live link: https://boytiger-1.github.io/holdfast/ (shows this version once it is published)
- Still needed: repository link, demo video
