#!/bin/bash
# Downloads the source data for the map (OpenStreetMap, ODbL)
cd "$(dirname "$0")/raw"
B="33.48,72.90,33.79,73.19"
q(){ [ -s $1.json ] && return; for u in https://overpass-api.de/api/interpreter https://overpass.kumi.systems/api/interpreter https://overpass-api.de/api/interpreter; do
 curl -s --compressed -m 400 -A "osm-game-builder/1.0" --data-urlencode "data=[out:json][timeout:300][maxsize:1500000000][bbox:$B];$2" $u -o $1.json; if tail -c 200 $1.json | grep -q '^}' && grep -q '"elements"' $1.json && ! grep -q '"remark"' $1.json; then break; fi; echo "retry $1"; sleep 15; done; ls -la $1.json; }
q roads 'way[highway];out body geom;'
q rail 'way[railway~"rail|platform|station"];out body geom;'
q areas '(way[landuse];way[natural];way[leisure];way[waterway];way["amenity"~"parking|grave_yard|school|university|hospital|place_of_worship|college|fuel"];way[aeroway];rel[natural=water];rel[landuse];rel[leisure];rel[natural=wood];);out body geom;'
q buildings '(way[building];rel[building];);out body geom;'
q pois '(node[shop];node[amenity];node[tourism];node[highway=traffic_signals];node[highway=bus_stop];node[place];node[natural=tree];node[historic];node[office];node[natural=peak];);out body;'
