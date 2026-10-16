# Sources and credits

The art style takes its cues from the isometric pixel art of the game Thronglets. No image, sprite or other asset from that game is included here.

The buildings, the arch under construction, ground, water, people, ships on the slipways, scaffolds, fountains, flames, gulls and smoke are drawn by the code in `src/`.

The sprites added for the market, the works yard and the governor's works (`edital`, `sacks`, `lime`, `crates`, `iron`, `tiles`, `icons`, `statue`, `lamp-oil`) are drawn pixel by pixel by `tools/make-sprites.mjs`, which writes the PNG files with no dependencies. Run `node tools/make-sprites.mjs` to draw them again.

The other boats and props in `assets/sprites/` were generated for this project with the image tool of the OpenAI Codex CLI. Each sheet was reduced to the map's pixel grid by a palette vote per pixel, loose pixels and broken rigging were removed, and every boat was given the Portuguese flag of 1765: a white field with the royal arms, painted pixel by pixel.

The map is a stylised, compressed reconstruction around 1765. Building positions, sizes and construction stages are approximate. Historical references: the 1758 reconstruction plan of Eugénio dos Santos and Carlos Mardel; the timber cage (gaiola pombalina) of the new houses; the Ribeira das Naus shipyard; the aftershocks that kept frightening Lisbon for years after 1755; the Jesuit Gabriel Malagrida, who preached that the earthquake was God's punishment and was silenced by Pombal (the preachers in the scene are fictional); and the equestrian statue of King José I, inaugurated in 1775, which is why the square is still empty when the scene opens. Street names follow the Pombaline plan in outline.
