# How Resilient Is Seattle's Transit Network?

A reproducible network analysis of King County Metro's GTFS schedule feed. Stops
are vertices; a tie joins two stops served consecutively on a trip. The report
measures network structure and tests static stop-removal strategies.
It also simulates suspending Metro Route 255 while keeping links served by
another route in the same feed.

**Live report:** https://sirisuw.github.io/seattle-transit-resilience/

## Current findings

- The five highest-betweenness stops are on the SR 520 floating bridge corridor.
- Removing the highest-degree 4% of stops leaves 35.2% of the original stops in
  the largest connected component when ties in degree are ordered by stop name.
  Ordering those ties by stop ID moves the first step below half from 4% to 5%.
  At 5% removed under the stop name ordering, the network has 277 components
  and the largest contains 30.7% of the original stops.
- The largest component falls below half at 4% removed by degree, 12% by
  betweenness, and 14% under the mean of 100 random-removal trials.
- Grouping stop IDs by name and rounded coordinates leaves 5,388 stops and
  6,682 unique undirected links. The largest component contains 99.46% of
  grouped stops, compared with 99.47% of the original stop IDs.
- Suspending Route 255 removes 53 of its 79 links. Other routes keep 26 of
  those links, while 40 stop IDs lose every connection in the graph.

The report describes the model's limits, including its undirected and unweighted
links, its fixed target rankings, and the lack of service frequency or passenger
journey data.

The interactive stop map can switch between the full county and the SR 520
corridor, show or hide direct links, and display a stop's ID, degree, and
betweenness when clicked. The orange count marker opens the SR 520 view, and the stop picker shows details
for each of the five highest scores. The map uses
MapLibre GL JS and OpenStreetMap tiles, so it needs an internet connection.

The reference project collects live vehicle positions, trip updates, and alerts
with Redpanda, Flink, and PostGIS. This report analyzes stop connectivity from
one scheduled GTFS feed. It uses MapLibre for the stop map and leaves out the
streaming stack because this analysis does not use live data. A future live
service view should be a separate section with a visible snapshot time.

The figures show the distribution of direct connections, the sizes of connected
components, and the share of sampled stop pairs linked by a path. Path length
counts the links along the shortest path between two stops.

## Files

| File | What it is |
|---|---|
| `index.html` | Rendered report served by GitHub Pages |
| `index.Rmd` | R Markdown source for the report |
| `build_data.R` | Rebuilds the network CSVs from a GTFS ZIP |
| `feed_metadata.csv` | Feed version, dates, route count, and trip count |
| `report.css` | Report styles |
| `report-map.js` | Map controls, layers, and stop lookup |
| `report-navigation.html` | Chapter navigation and scroll tracking |
| `nodes.csv` | 6,268 stops: id, name, coordinates, degree, betweenness |
| `edges.csv` | 7,022 unique undirected ties |
| `route_edges.csv` | Undirected stop pairs by route ID and short name |

## Rebuild the report

### Render from the included CSVs

Install R, Pandoc, and these R packages: `readr`, `dplyr`, `tidyr`, `tibble`,
`knitr`, `igraph`, `ggplot2`, `ggraph`, `ggrepel`, `scales`, `jsonlite`,
`htmltools`, and `rmarkdown`. Use the Pandoc bundled with RStudio or make a standalone
Pandoc installation available on your command path.

From the repository root, run:

```sh
Rscript -e 'rmarkdown::render("index.Rmd")'
```

This reads the included `nodes.csv`, `edges.csv`, `route_edges.csv`, and `feed_metadata.csv` and
recreates `index.html`. The report fixes the random seed, runs 100 random
removal trials, and samples 300 stop pairs.

### Optional: rebuild the CSVs from GTFS

To recreate the inputs, use the original King County Metro GTFS ZIP, version
FAL26-161.6 (service November 23, 2026 to March 26, 2027). From the repository
root, run:

```sh
Rscript build_data.R "path/to/google_transit.zip"
```

This replaces the four CSVs. Render the report again with the command above.
The report checks its results against this feed version, so a newer ZIP may
produce different numbers and fail those checks.

## Data credit

King County Metro GTFS feed, version FAL26-161.6. Transit scheduling,
geographic, and real-time data provided by permission of King County.
