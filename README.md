# Terreiro

A pixel-art scene of Terreiro do Paço during the rebuilding after the 1755 earthquake. People walk to random nearby places, and boats sail along the river.

Feel free to edit or remove any sprite, character, building or part of the map.

Run `npm start` with Node.js 22 or later, then open http://localhost:4180. No install or build step is needed. Drag to move and scroll to zoom.

## Sprites

All 17 PNG sprites are in [`assets/sprites/`](assets/sprites/).

| Sprite | File | Preview |
| --- | --- | --- |
| Caravel | [`caravel-e.png`](assets/sprites/caravel-e.png) | ![Caravel](assets/sprites/caravel-e.png) |
| Nau, east | [`nau-e.png`](assets/sprites/nau-e.png) | ![Nau, east](assets/sprites/nau-e.png) |
| Nau, south | [`nau-s.png`](assets/sprites/nau-s.png) | ![Nau, south](assets/sprites/nau-s.png) |
| Fragata, north | [`fragata-n.png`](assets/sprites/fragata-n.png) | ![Fragata, north](assets/sprites/fragata-n.png) |
| Fragata, south | [`fragata-s.png`](assets/sprites/fragata-s.png) | ![Fragata, south](assets/sprites/fragata-s.png) |
| Fragata, west | [`fragata-w.png`](assets/sprites/fragata-w.png) | ![Fragata, west](assets/sprites/fragata-w.png) |
| Falua, north | [`falua-n.png`](assets/sprites/falua-n.png) | ![Falua, north](assets/sprites/falua-n.png) |
| Falua, south | [`falua-s.png`](assets/sprites/falua-s.png) | ![Falua, south](assets/sprites/falua-s.png) |
| Falua, west | [`falua-w.png`](assets/sprites/falua-w.png) | ![Falua, west](assets/sprites/falua-w.png) |
| Anchor | [`anchor.png`](assets/sprites/anchor.png) | ![Anchor](assets/sprites/anchor.png) |
| Second anchor | [`anchor2.png`](assets/sprites/anchor2.png) | ![Second anchor](assets/sprites/anchor2.png) |
| Barrels | [`barrels.png`](assets/sprites/barrels.png) | ![Barrels](assets/sprites/barrels.png) |
| Second barrel stack | [`barrels2.png`](assets/sprites/barrels2.png) | ![Second barrel stack](assets/sprites/barrels2.png) |
| Cauldron | [`cauldron.png`](assets/sprites/cauldron.png) | ![Cauldron](assets/sprites/cauldron.png) |
| Ox cart | [`oxcart.png`](assets/sprites/oxcart.png) | ![Ox cart](assets/sprites/oxcart.png) |
| Rope | [`rope.png`](assets/sprites/rope.png) | ![Rope](assets/sprites/rope.png) |
| Sawpit | [`sawpit.png`](assets/sprites/sawpit.png) | ![Sawpit](assets/sprites/sawpit.png) |

The rest is drawn in code:

| Artwork | Source |
| --- | --- |
| Gentlemen, labourers, galego water carriers, varinas, ladies, capote figures, friars, soldiers and sailors | [`src/people.js`](src/people.js) |
| Houses, arcades, towers, warehouses, sheds, the church, Casa dos Bicos and the unfinished arch | [`src/buildings.js`](src/buildings.js); layout in [`src/world.js`](src/world.js) |
| Ship hulls under construction, scaffolds, cranes, fountains, fish and fruit stalls, timber, stones and rubble | [`src/solids.js`](src/solids.js) |
| Ground, quay walls, steps and the river surface | [`src/ground.js`](src/ground.js) |
| Gulls, smoke, boat wakes and water glints | [`src/life.js`](src/life.js) |

If you remove a PNG, also remove its name and uses from `src/life.js`. Run `npm test` to check the layout, routes and sprite references. See [NOTICE.md](NOTICE.md) for sources and credits.
