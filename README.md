# Pindi Islamabad Drive

Asli map data par bana 3D driving aur walking simulator: poora Rawalpindi aur Islamabad (27 x 35 km).

## Chalana

`Game chalao.bat` par double click, ya:

```
npm install
npm run dev        # http://localhost:5190
```

## Controls

| Key | Kaam |
| --- | --- |
| W A S D / arrows | chalana, murna, paidal chalna |
| F | gaari/bike mein baithna, utarna; metro platform par bus mein charhna, utarna |
| Space | handbrake (paidal: jump) |
| Shift | dorna |
| E / L / K | horn / headlights / awaaz |
| C | camera: qareeb, door, driver seat |
| M | naksha, GPS rasta, kahin bhi pohanchna |
| G | garage |
| N | din ka waqt |
| R | sarak par wapas |

## Code

| File | Kya hai |
| --- | --- |
| `tools/fetch.sh`, `tools/ms-filter.mjs` | map data download aur cut |
| `tools/build.mjs` | raw data se `public/world` banata hai (`npm run map:build`) |
| `tools/landmarks.json` | landmarks aur mashhoor jaghein |
| `src/worker.ts` | har 480 m chunk ki sarkein, imaratein, taarein, collision |
| `src/world.ts` | chunk streaming, zameen ki unchai, collision |
| `src/models.ts` | gaariyan, bikes, log |
| `src/arid.ts`, `src/sites.ts` | PMAS Arid Agriculture University ka poora campus, metro stations ki jaghein |
| `src/campus.ts`, `src/campus-kit.ts`, `src/campus-data.ts` | baqi 20 universities; data `node tools/campus.mjs` se banta hai |
| `src/physics.ts`, `src/trailer.ts`, `src/fx.ts` | takkar, trailer, toot phoot |
| `src/signals.ts` / `src/metro.ts` | traffic lights / metro buses aur stations |
| `src/landmarks.ts` | Faisal Mosque, Monument, Centaurus waghaira |
| `src/player.ts` / `src/actors.ts` | driving physics / traffic aur log |
| `src/route.ts` / `src/ui.ts` | GPS / naksha aur garage |

`tools/raw` (download kiya hua data) sirf map dobara banane ke liye chahiye.

## Data

Roads, areas, shops: © OpenStreetMap contributors (ODbL). Building footprints: Microsoft Global ML Building Footprints (ODbL). Elevation: Terrain Tiles (AWS Open Data). Satellite colour: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016).

Gaariyon ke models (CC BY 4.0, Sketchfab, Objaverse ke zariye; rang, hisse aur detail game ke liye badle gaye):

- Suzuki Mehran: "Maruti 800" by Gouravsuthar, https://sketchfab.com/3d-models/f9cf3f22dcbb49be946974df5bd94856
- Suzuki Bolan aur Ravi: "Suzuki Carry Minivan" by ProPolyModels, https://sketchfab.com/3d-models/5c0007c0c6ed4d298b8c80646efa09d2
- Suzuki Swift: "Suzuki Swift" by CasacadeOperations, https://sketchfab.com/3d-models/218c3c0c6afd4d0eb343bd50d8868fd0
- Toyota Corolla 86: "Toyota Corolla (KE80)" by remtromol, https://sketchfab.com/3d-models/2b30faa611e64177a94a69098d27d1fb
- Honda Civic: "Honda civic" by Aldios, https://sketchfab.com/3d-models/ff844e296f214e709c0d0691d031c68b
- Honda City: "Honda City RS" by howtodrwcars, https://sketchfab.com/3d-models/1d5a7dc0b3674e779bf88afdd2f4fd46
- Land Cruiser V8: "Toyota Prado Car High Poly" by newtoneditingzone, https://sketchfab.com/3d-models/92d128bb234a4376bec537a526705895
- Hilux Revo: "Toyota Hilux Revo" by David_Holiday, https://sketchfab.com/3d-models/37c57ebdccbb448e96050f9a75dd0477
- Toyota Hiace 1982: "Toyota Hiace 1982" by raedalmaharmah6, https://sketchfab.com/3d-models/bb0b919780374dc2b190af711e3201d7
- Honda CG 125: "Motorcycle Honda cargo 150" by vic.salas, https://sketchfab.com/3d-models/e1a65acaccc2421c924197ff7eebdf8d
- Toyota GR Supra: "Toyota GR Supra" by thelightning, https://sketchfab.com/3d-models/9231f2d5e71a43dd87603dc0b339d99d
- Mitsubishi Minicab: "Mitsubishi Minicab 2005" by own.guest, https://sketchfab.com/3d-models/0203f5e1bda44380914a2280e4d99689
- CNG Rickshaw: "Autorickshaw1" by IanWhittaker, https://sketchfab.com/3d-models/51e82b5a013e4eb182a5ba69cef13b5a

Log aur un ki harkatein: Microsoft Rocketbox avatars and animations, Copyright (c) 2020 Microsoft, MIT licence (tools/people/ROCKETBOX-LICENSE.txt). Surface textures: Poly Haven (CC0).

Game public karne se pehle: ye credits rakhna zaroori hai, aur gaariyon ke asli naam (Suzuki, Honda, Toyota, Mitsubishi) trademarks hain.
