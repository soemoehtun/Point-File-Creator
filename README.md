# Point File Creator

A browser app for mapping coordinates and exporting point placemarks to Google Earth KMZ.

## Features

- Import CSV, TSV, Excel, TXT, KML, KMZ, ZIP Shapefile, and MapInfo TAB data and map coordinate fields. Select all GIS companion files together or upload a ZIP containing them.
- Draw points from latitude and longitude. Optionally map a name column and customize icons, colors, labels, and popup fields.
- Switch between Satellite, OpenStreetMap, and Topographic maps.
- Search and filter site data and preview attributes beneath the map.
- Measure point-to-point distance and azimuth, draw polygons, and save measurements as GIS files.
- Export filtered points as a Google Earth KMZ. GIS datasets contribute point and multipoint features.
- Use the responsive mobile layout with a collapsible settings drawer.

Imported files are processed locally. Online map tiles and other map resources require an internet connection and are requested from their respective providers.

## Development

Requirements: Node.js and npm. The optional standalone server also requires Go.

```sh
npm ci
npm run dev
```

## Build

```sh
npm run build
```

The production website is built into dist/. Run npm run build:all to also build the standalone Go server, then start kml-creator.exe on Windows or ./kml-creator on macOS or Linux.

## Tests

```sh
node --test src/utils/earthBalloon.test.js src/utils/kmzCore.test.js
```

## Project structure

- `src/`: React UI, MapLibre map, import utilities, and JavaScript export support.
- `main.go`: Standalone Go server embedding the production build.

Map data and imagery belong to their respective providers, including Esri and OpenStreetMap contributors. Provider terms apply to map services.
