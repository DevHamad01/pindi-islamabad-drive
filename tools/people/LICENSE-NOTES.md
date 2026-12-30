# People in the game
Bodies, faces, clothes and motion capture shipped in public/people come from Microsoft Rocketbox (https://github.com/microsoft/Microsoft-Rocketbox), MIT licence, see ROCKETBOX-LICENSE.txt. Built by rb.mjs.
The notes below cover the older MakeHuman pipeline (build.mjs), which is no longer shipped.

# People assets: sources and licences

All third-party people assets are CC0 1.0 (public domain dedication). Attribution is not required.

| Source | URL | Used for | Licence evidence |
|---|---|---|---|
| MakeHuman base mesh, targets, rig weights | https://github.com/makehumancommunity/makehuman | body shapes, faces, skin weights | `LICENSE.ASSETS.md` (CC0 1.0); `base.mhclo` header: assets "explicitly released as CC0 in september 2020"; `default_weights.mhw` licence field: CC0 |
| MakeHuman system assets pack | https://files1.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip (page: https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) | skins, brown eye, eyebrows 001/002/008/009/012, hair short02/short04/ponytail01, male_casualsuit01/03/05, shoes01/03/04/05 | same CC0 statement in the `.mhclo` headers |

Copyright holders named in the headers: Data Collection AB, Joel Palmius, Jonas Hauquier.

The MakeHuman program code is AGPL. None of it is used or shipped; only the CC0 data files are read by our own parser.

Made for this project: all motion (procedural, no mocap), shalwar, kameez extension, waistcoat, shawls, dupatta, chador, cap, helmet and beards.

Faces are blends of generic MakeHuman targets, not the likeness of any real person.
`raw/` holds the downloads and is only needed to rebuild. It does not ship.
