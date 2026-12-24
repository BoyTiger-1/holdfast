# Holdfast

A tree's roots go on gripping the soil after the tree is cut. Then they rot. The slope is weakest several years later, when most people have stopped thinking about it.

Holdfast is a field guide to one wooded slope. It follows the slope through a year: walk it in spring, mark which trees go and which stay in summer, plant in autumn, watch the rain in winter.

![The Holdfast front page: a wooded ridge with its roots showing](docs/home.png)

## Try it

See [RUN.md](RUN.md). One command, no build, no account and no API key.

1. On the front page, press "Try an example", answer or skip the three questions, then press "Walk the hill".
2. Open Mark, press "Cut the riskiest clearing", then "Which trees should stay?"
3. Press "Pick your own and compare", tap a few clumps or try "Steepest ground first", then "Show the model's pick". Press "Back to the plan".
4. Press "Keep 7 clumps and number them" and follow the ribbons.
5. Open All hills and search for a slope you know. It loads from open map data in the browser.

## What it does

- **Any hill.** Opens a square kilometre with its ground, trees, houses, roads and 30 years of rain.
- **Walk.** Picks six stops, joins them into a loop, and keeps your warning signs, notes and photos.
- **Mark.** Paint a cut on the 3D hill, drag through 40 years, and see where slides would run.
- **Keep.** Finds the clumps whose roots do the most, next to thinning the same number evenly.
- **Pick your own.** A game on the same cut: tap the clumps you would keep within the same budget, or try a rule of thumb (steepest, wettest or biggest first). Then the model's pick and even thinning are scored with the same ruler, and the page shows how steep and wet each choice's ground is. A water layer shades the ground that more of the slope drains through. Clumps can be picked by tapping or with the arrow keys and Enter.
- **Ribbons.** Numbers the clumps and points the way to the next one. Exports GPX, GeoJSON or a list.
- **Plant.** Compares planting now, planting later and leaving brush, then counts seedlings.
- **Watch.** Pour a day of rain on the hill, compare the 7 day forecast, add yearly checks to a calendar, log storms.
- **Hill guide.** Two printed sides for the crew and the neighbours, or a link that rebuilds the hill and cut.

Everything is saved in your browser, with a backup file to move it. Links leave out your notes and photos.

![The clumps worth keeping on the Portland example, numbered as ribbons](docs/keep.png)

On the Portland example, keeping 14% of the marked trees prevents 54% of the sliding the cut would add. Leaving the same number spread evenly prevents 21%. Those are model results for a 100 mm day in the weakest year, not observations.

## How it works

Heights become slope, plus the uphill area that drains through each 5 m cell. That area and the day's rain set how high water stands in the soil. A block the size of a real measured slide is then weighed against friction and against the roots pulling on its sides.

Nobody knows the soil under a given hill from a map, so Holdfast tries 512 plausible ones and counts how many slide. "Likely" means at least half do.

Running 512 soils over 57,600 cells for every brush stroke would be slow. Instead the equation is turned around and solved for the root strength each soil needs. That gives one table of slope, water and roots, and painting a cut becomes a lookup. On an M-series Mac the table takes about 100 ms to build and a keep plan 10 to 20 ms.

Old roots fade along published curves for six kinds of conifer while brush and replanted trees grow in. The keep plan works through 20 m clumps, each time keeping the one that prevents the most sliding per tree.

The walk stops come from the same model: ground that leans hardest on its roots, ground above buildings, and places where water gathers. The warning signs come from the US Geological Survey. The winter page works out the smallest daily rain at which a cut becomes clearly weaker than forest, and holds the forecast up against it.

![Three planting plans compared on the Portland example](docs/plant.png)

## Does it match real slides?

Somewhat. After the 1996 storms, Oregon's forestry department walked its study areas and mapped the slides. We compared 372 of them, leaving out those blamed on roads, with 6,000 random spots 60 to 400 m away.

| | Slide outranks random spot |
|---|---|
| Coin toss | 50% |
| Steepness alone | 60% |
| Holdfast | 64% (95% range 61% to 66%) |

It beat steepness in three study areas and tied in Mapleton. Ground marked likely to slide held 69% of the slides on 49% of the land. Nothing was tuned to these slides. That is enough to compare parts of one hill, and not enough to clear or condemn a single spot.

The timing was checked against the same survey's counts by stand age. For the first nine years the model lands inside the survey's wide range. After that it is too gloomy: most real stands aged 10 to 100 slid less than it expects. The surveyors also found the age differences were not statistically significant.

![Model and mapped slides on one square kilometre](docs/proof.png)

## What it cannot do

- Nobody has used it on a real job yet, and no engineer has reviewed it.
- It has not seen your soil, drainage, walls or bedrock.
- It covers shallow soil slides. Deep ones, like Oso in 2014, start below the roots.
- The decay curves are for conifers only.
- Terrain detail is about 10 m in the US and 30 m in much of the world.
- Regrowth reaching 90% in 26 years is an assumption from published modelling, not a measurement of your trees.
- Rain records come from ERA5, which tends to understate the most extreme days.
- The rain page knows one day of steady rain. It is not a landslide warning.
- Walks join the stops with straight lines. They do not know about fences, cliffs or private land.
- Seedling counts assume a square grid at the spacing you choose.
- New hills depend on free public servers. If houses fail to load, the page says so and offers a retry.

It is a screening tool. If a slope is moving, or a house depends on it, call a geotechnical engineer.

## Tests

`npm test` runs 43 unit tests, including the slope equation against known answers, the table against direct counting, and the keep plan against every possible three-clump choice on a small cut, and the game's scoring against the plan's own numbers. `tests/e2e.mjs` takes one hill through its whole year in a real browser, with 64 checks. `tests/tour.mjs` photographs 22 screens at three sizes and looks for script errors, overflow and overlapping text.

## Layout

`app/core` is the model, with no browser code. `app/js` is the interface. `app/data` holds the three example hills. [docs/PRODUCT.md](docs/PRODUCT.md) says who it is for, [docs/BUSINESS.md](docs/BUSINESS.md) how it could pay its way, and [docs/FIRST_RUN.md](docs/FIRST_RUN.md) what a first visit is like. `research` has the validation and the scripts that made the examples.

## Data and licences

| Source | Used for | Terms |
|---|---|---|
| [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (USGS 3DEP, SRTM, LINZ and others) | Ground height | Open, [attribution by source](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| [NLCD tree canopy 2021](https://www.mrlc.gov/data/type/tree-canopy), USDA Forest Service and MRLC | US tree cover | US federal data |
| Sentinel-2 10 m land cover, Impact Observatory, Microsoft and Esri | Tree cover elsewhere, and in the US if NLCD is down | Data CC BY 4.0, map service under Esri's terms |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, through Overpass and Nominatim | Houses, roads, search, base map | ODbL |
| [Open-Meteo](https://open-meteo.com/), ERA5 from Copernicus | Daily rain, 1991 to 2020, and the 7 day forecast | CC BY 4.0, free API for non-commercial use |
| USGS The National Map | US aerial photos | Public domain |
| [Sentinel-2 cloudless 2016](https://s2maps.eu) by EOX, modified Copernicus data | Photos elsewhere | CC BY 4.0 |
| [SLIDO 4.6](https://gis.dogami.oregon.gov/arcgis/rest/services/Public/SLIDO_Inventory/MapServer), Oregon DOGAMI | 1996 slide locations | Public state data, credited |
| three.js, Leaflet, National Park and Alegreya typefaces | 3D, map, type | MIT, BSD-2-Clause, OFL 1.1 |

The code is MIT licensed.

## Papers

- Schmidt and others 2001, [root cohesion in the Oregon Coast Range](https://people.wou.edu/~taylors/g473/refs/schmidt_etal_2001.pdf)
- Montgomery and Dietrich 1994, a physically based model for the topographic control on shallow landsliding
- Sidle and Terry 1992, [root decay and regrowth](https://iahs.info/uploads/dms/9017.289-298-209-Sidle.pdf)
- Pollen and Simon 2005, and Cronkite-Ratcliff and others 2022, [why older root models overstate strength](https://doi.org/10.3390/geohazards3030022)
- Lorente and others 2003, [how far hillslope flows run](https://nhess.copernicus.org/articles/3/683/2003/nhess-3-683-2003.pdf)
- Robison and others 1999, [Storm Impacts and Landslides of 1996](https://people.wou.edu/~taylors/g407/robison_etal_1999.pdf)
- US Geological Survey, [signs that can come before a landslide](https://www.usgs.gov/programs/landslide-hazards/what-are-signs-landslide-development-what-do-i-do-if-a-landslide-occurs)
- Froude and Petley 2018, global fatal landslide occurrence from 2004 to 2016
