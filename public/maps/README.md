# Offline audience geography

The 1:110m land polygons are from Natural Earth, a public-domain cartographic dataset. Original: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson (Natural Earth terms: https://www.naturalearthdata.com/about/terms-of-use/). Coordinates rounded to four decimals and non-geometric properties omitted for the local geographic overview. The SVG is a flat equirectangular rendering of that same geometry for the non-WebGL fallback.

The globe uses these static local assets by default, not remote basemap tiles. It is an aggregate geography overview, not a street map. If a deployment explicitly sets VITE_MAP_STYLE_URL, that map style may load its public map tiles. User counts and sample location points stay local in the UI.
