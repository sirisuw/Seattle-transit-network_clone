function showNetworkMap(stopData, topData, edgeData, maxBetweennessRoot) {
  const mapElement = document.getElementById('network-map');
  const status = document.getElementById('network-map-status');
  const allButton = document.getElementById('network-fit-all');
  const corridorButton = document.getElementById('network-fit-sr520');
  const stopsToggle = document.getElementById('network-show-stops');
  const linksToggle = document.getElementById('network-show-links');
  const rankedToggle = document.getElementById('network-show-top-five');
  const stopPicker = document.getElementById('network-ranked-stop');
  const stopDetails = document.getElementById('network-stop-detail');
  const pointLayers = ['network-top-five-points', 'network-stops'];
  let map;
  let ready = false;
  let rankedMarker;
  const overviewZoom = 11;

  function describeStop(feature) {
    const { id, stop_name, degree, betweenness, top5 } = feature.properties;
    const title = document.createElement('strong');
    title.textContent = stop_name || 'Stop ' + id;
    const metrics = document.createElement('span');
    metrics.textContent = 'Stop ID ' + id + ' · ' + degree + ' direct connections · Betweenness ' +
      Number(betweenness).toFixed(3) + (top5 ? ' · Top five' : '');
    const box = document.createElement('div');
    box.className = 'network-stop-detail';
    box.append(title, metrics);
    stopDetails.replaceChildren(box);
    return box;
  }

  stopPicker.disabled = false;
  stopPicker.addEventListener('change', () => {
    const feature = topData.features.find(stop => String(stop.properties.id) === stopPicker.value);
    if (!feature) {
      stopDetails.textContent = 'No stop selected.';
      return;
    }
    describeStop(feature);
    if (!ready) return;
    popup.remove();
    rankedToggle.checked = true;
    updateLayers();
    map.easeTo({ center: feature.geometry.coordinates, zoom: 16, duration: 450 });
  });

  function showUnavailable() {
    mapElement.hidden = true;
    status.textContent = 'The interactive map couldn’t load. You can still look up the five ranked stops below.';
  }

  if (typeof maplibregl === 'undefined') {
    showUnavailable();
    return;
  }

  try {
    map = new maplibregl.Map({
      container: mapElement,
      center: [-122.25, 47.52],
      zoom: 8,
      cooperativeGestures: true,
      style: {
        version: 8,
        sources: { osm: {
          type: 'raster',
          tileSize: 256,
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          attribution: '&copy; OpenStreetMap contributors'
        } },
        layers: [{ id: 'osm', type: 'raster', source: 'osm',
          paint: { 'raster-saturation': -0.8, 'raster-opacity': 0.72 } }]
      }
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  } catch (error) {
    showUnavailable();
    console.warn('Transit map initialization failed.', error);
    return;
  }

  function fitStops(features, maxZoom, duration) {
    const bounds = new maplibregl.LngLatBounds();
    features.forEach(stop => bounds.extend(stop.geometry.coordinates));
    const padding = mapElement.clientWidth < 480 ? 24 : 44;
    map.fitBounds(bounds, { padding, maxZoom, duration });
  }

  function updateLayers() {
    map.setLayoutProperty('network-links', 'visibility', linksToggle.checked ? 'visible' : 'none');
    map.setLayoutProperty('network-stops', 'visibility', stopsToggle.checked ? 'visible' : 'none');
    map.setFilter('network-stops', rankedToggle.checked ? ['==', ['get', 'top5'], false] : null);
    updateRankedMarkers();
  }

  function updateRankedMarkers() {
    const showOverviewMarker = rankedToggle.checked && map.getZoom() < overviewZoom;
    rankedMarker.getElement().hidden = !showOverviewMarker;
    map.setLayoutProperty('network-top-five-points', 'visibility',
      rankedToggle.checked && !showOverviewMarker ? 'visible' : 'none');
  }

  function showView(corridor) {
    popup.remove();
    if (corridor) {
      rankedToggle.checked = true;
      updateLayers();
    }
    fitStops(corridor ? topData.features : stopData.features, corridor ? 13 : 9, 450);
    status.textContent = corridor ? 'Showing the SR 520 corridor.' : 'Showing the whole network.';
  }

  map.once('load', () => {
    map.addSource('network-stops', { type: 'geojson', data: stopData });
    map.addSource('network-links', { type: 'geojson', data: edgeData });
    map.addSource('network-top-stops', { type: 'geojson', data: topData });
    map.addLayer({ id: 'network-links', type: 'line', source: 'network-links',
      layout: { visibility: 'none' },
      paint: { 'line-color': '#597986', 'line-opacity': 0.34,
        'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.45, 12, 1.25] } });
    map.addLayer({ id: 'network-stops', type: 'circle', source: 'network-stops',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 'betweenness']],
          0, 1.5, maxBetweennessRoot, 4.8],
        'circle-color': ['step', ['get', 'degree'], '#8FC3CB', 3, '#1F7A8C',
          5, '#E0A93B', 9, '#D9614C'],
        'circle-opacity': 0.82, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 0.25 } });
    map.addLayer({ id: 'network-top-five-points', type: 'circle', source: 'network-top-stops',
      paint: { 'circle-radius': 3.8, 'circle-color': '#F28E2B',
        'circle-opacity': 1, 'circle-stroke-color': '#54361A', 'circle-stroke-width': 1.3 } });
    const markerButton = document.createElement('button');
    markerButton.type = 'button';
    markerButton.className = 'network-map-overview-marker';
    markerButton.textContent = String(topData.features.length);
    markerButton.addEventListener('click', event => {
      event.stopPropagation();
      // The overview marker disappears at corridor zoom, so move keyboard focus.
      corridorButton.focus({ preventScroll: true });
      showView(true);
    });
    const rankedBounds = new maplibregl.LngLatBounds();
    topData.features.forEach(stop => rankedBounds.extend(stop.geometry.coordinates));
    rankedMarker = new maplibregl.Marker({ element: markerButton })
      .setLngLat(rankedBounds.getCenter()).addTo(map);
    markerButton.setAttribute('aria-label', 'Zoom to the five highlighted stops on SR 520');
    map.on('zoom', updateRankedMarkers);

    fitStops(stopData.features, 9, 0);
    updateLayers();
    ready = true;
    [allButton, corridorButton, stopsToggle, linksToggle, rankedToggle].forEach(control => {
      control.disabled = false;
    });
    allButton.addEventListener('click', () => showView(false));
    corridorButton.addEventListener('click', () => showView(true));
    [stopsToggle, linksToggle, rankedToggle].forEach(toggle => toggle.addEventListener('change', updateLayers));
    status.textContent = 'Select a dot to see its stop details. Select a numbered orange marker to zoom in.';

    map.on('mousemove', event => {
      map.getCanvas().style.cursor = map.queryRenderedFeatures(event.point, { layers: pointLayers }).length ?
        'pointer' : '';
    });
    map.on('click', event => {
      const hits = map.queryRenderedFeatures(event.point, { layers: pointLayers });
      const feature = hits[0];
      if (!feature) return;
      const details = describeStop(feature);
      stopPicker.value = feature.properties.top5 ? String(feature.properties.id) : '';
      popup.setLngLat(feature.geometry.coordinates)
        .setDOMContent(details.cloneNode(true))
        .addTo(map);
    });
  });
  const popup = new maplibregl.Popup({ offset: 10, maxWidth: '270px' });
}
