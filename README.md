# How Resilient Is Seattle's Transit Network?

A reproducible network analysis of King County Metro's GTFS schedule feed. Stops
are vertices; a tie joins two stops served consecutively on a trip. The report
measures network structure and tests static stop-removal strategies.

**Live report:** https://sirisuw.github.io/Seattle-transit-network_clone/

## Current findings

- The five highest-betweenness stops are on the SR 520 floating bridge corridor.
- Removing the highest-degree 4% of stops leaves 35.2% of the original stops in
  the largest connected component. At 5% removed, the network has 277 components
  and the largest contains 30.7% of the original stops.
- The largest component falls below half at 4% removed by degree, 12% by
  betweenness, and 14% under the mean of 100 random-removal trials.
- Grouping stop IDs by name and rounded coordinates leaves 5,388 stops and
  6,682 unique undirected links. The largest component contains 99.46% of
  grouped stops, compared with 99.47% of the original stop IDs.

The report describes the model's limits, including its undirected and unweighted
links, its fixed target rankings, and the lack of service frequency or passenger
journey data.

The interactive stop map can switch between the full county and the SR 520
corridor, show or hide direct links, and display a stop's ID, degree, and
betweenness when clicked. Close top-ranked stops are grouped into orange count
markers; clicking a group zooms in until the stops separate. The map uses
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
| `report-navigation.html` | Chapter navigation and scroll tracking |
| `nodes.csv` | 6,268 stops: id, name, coordinates, degree, betweenness |
| `edges.csv` | 7,022 unique undirected ties |

## Rebuild the report

Use the supplied King County Metro GTFS feed FAL26-161.6 (service November 23,
2026 to March 26, 2027). From this folder, run:

```sh
Rscript build_data.R path/to/google_transit.zip
Rscript -e 'rmarkdown::render("index.Rmd")'
```

The report needs `readr`, `dplyr`, `tidyr`, `tibble`, `knitr`, `igraph`,
`ggplot2`, `ggraph`, `ggrepel`, `scales`, `jsonlite`, and `rmarkdown`. The source feed
contains 142 routes and 31,454 trips. The R Markdown parameters fix the random seed, use 100
random-removal trials, and sample 300 stop pairs for the trip proxy.

## Data credit

King County Metro GTFS feed, version FAL26-161.6. Transit scheduling,
geographic, and real-time data provided by permission of King County.
