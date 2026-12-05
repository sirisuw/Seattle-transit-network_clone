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
read_gtfs <- function(path, ...) read_csv(unz(feed, path), show_col_types = FALSE,
                                          name_repair = "minimal", ...)

routes <- read_gtfs("routes.txt", col_types = cols(route_id = col_character()))
trips <- read_gtfs("trips.txt",
                   col_types = cols(trip_id = col_character(), route_id = col_character()))

stops <- read_gtfs("stops.txt") %>%
  transmute(id = as.character(stop_id), stop_name,
            x = as.numeric(stop_lon), y = as.numeric(stop_lat))
stop_times <- read_gtfs("stop_times.txt", col_types = cols(trip_id = col_character(),
                                                         stop_id = col_character())) %>%
  transmute(trip_id = as.character(trip_id),
            stop_id = as.character(stop_id),
            stop_sequence = as.numeric(stop_sequence)) %>%
  arrange(trip_id, stop_sequence) %>%
  group_by(trip_id) %>%
  mutate(next_stop = lead(stop_id)) %>%
  ungroup() %>%
  filter(!is.na(next_stop), stop_id != next_stop)

route_edges <- stop_times %>%
  left_join(select(trips, trip_id, route_id), by = "trip_id", relationship = "many-to-one") %>%
  left_join(select(routes, route_id, route_short_name),
            by = "route_id", relationship = "many-to-one") %>%
  transmute(route_id, route_short_name,
            from = pmin(stop_id, next_stop), to = pmax(stop_id, next_stop)) %>%
  distinct() %>%
  arrange(route_id, from, to)
if (anyNA(route_edges$route_id) || any(!route_edges$route_id %in% routes$route_id)) {
  stop("Every consecutive-stop pair must map to a route in the feed.")
}

edges <- route_edges %>%
  distinct(from, to) %>%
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
write_csv(route_edges, "route_edges.csv")

feed_info <- read_gtfs("feed_info.txt")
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
