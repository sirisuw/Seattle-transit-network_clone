## Rebuild the network tables from a King County Metro GTFS ZIP.
## Usage: Rscript build_data.R path/to/google_transit.zip

args <- commandArgs(trailingOnly = TRUE)
if (length(args) != 1L || !file.exists(args[[1]])) {
  stop("Pass the path to the GTFS ZIP as the only argument.")
}

suppressPackageStartupMessages({
  library(readr)
  library(dplyr)
  library(igraph)
})

feed <- normalizePath(args[[1]], winslash = "/", mustWork = TRUE)
read_gtfs <- function(path) read_csv(unz(feed, path), show_col_types = FALSE,
                                     name_repair = "minimal")

stops <- read_gtfs("stops.txt") %>%
  transmute(id = as.character(stop_id), stop_name,
            x = as.numeric(stop_lon), y = as.numeric(stop_lat))
stop_times <- read_gtfs("stop_times.txt") %>%
  transmute(trip_id = as.character(trip_id),
            stop_id = as.character(stop_id),
            stop_sequence = as.numeric(stop_sequence)) %>%
  arrange(trip_id, stop_sequence) %>%
  group_by(trip_id) %>%
  mutate(next_stop = lead(stop_id)) %>%
  ungroup() %>%
  filter(!is.na(next_stop), stop_id != next_stop)

edges <- stop_times %>%
  transmute(from = pmin(stop_id, next_stop), to = pmax(stop_id, next_stop)) %>%
  distinct() %>%
  arrange(from, to)

g <- graph_from_data_frame(edges, vertices = stops, directed = FALSE)
stop_degree <- degree(g)
stop_betweenness <- betweenness(g, directed = FALSE, normalized = TRUE)
nodes <- stops %>%
  mutate(name = stop_name,
         degree = as.integer(stop_degree[match(id, names(stop_degree))]),
         betweenness = as.numeric(stop_betweenness[match(id, names(stop_betweenness))])) %>%
  select(id, name, x, y, degree, betweenness)

if (anyNA(nodes$degree) || anyNA(nodes$betweenness)) {
  stop("Could not match every precomputed metric to a stop id.")
}

write_csv(nodes, "nodes.csv")
write_csv(edges, "edges.csv")

feed_info <- read_gtfs("feed_info.txt")
routes <- read_gtfs("routes.txt")
trips <- read_gtfs("trips.txt")
write_csv(tibble(feed_version = feed_info$feed_version[[1]],
                 feed_start_date = as.character(feed_info$feed_start_date[[1]]),
                 feed_end_date = as.character(feed_info$feed_end_date[[1]]),
                 routes = nrow(routes), trips = nrow(trips)),
          "feed_metadata.csv")
message(sprintf("Built %s stops and %s unique undirected ties from feed %s (%s to %s; %s routes, %s trips).",
                format(vcount(g), big.mark = ","), format(ecount(g), big.mark = ","),
                feed_info$feed_version[[1]], feed_info$feed_start_date[[1]],
                feed_info$feed_end_date[[1]], format(nrow(routes), big.mark = ","),
                format(nrow(trips), big.mark = ",")))
