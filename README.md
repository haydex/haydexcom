# haydexcom

Personal portfolio for HAYDEX (Hayder the astronaut), live at https://www.haydex.com and mirrored at https://haydex.github.io/haydexcom/.

Static pages with no build step. To work on them locally, serve the folder (for example `python3 -m http.server`) and open http://localhost:8000.

## The 3D portfolio (home page)

`index.html` is one scroll-driven journey through "HAYDEX space". The camera starts at the logo sculpture, then visits a dial of orbits (experience), a ring of frames (work), six constellations (toolbox) and a dotted globe (journey), and comes back to the sculpture for the contact chapter. A single brush stroke of ink runs through every chapter. All of the text is real HTML laid over the scene.

- `app/data.js`: every word and number. The 3D portfolio and the portfolio app both read it, so content is edited in one place.
- `behaviour/portfolio-content.js`: builds the chapters from the data. It does not need WebGL, so the page stays a readable plain page when the 3D stage cannot start.
- `behaviour/portfolio.js`: the director. It builds the camera path from the page layout, moves the camera with the scroll position, places the floating labels and fits each card to the room it has.
- `behaviour/portfolio-stage.js`: the sculpture, the lights, the sky, the stars and the brush stroke.
- `behaviour/portfolio-worlds.js`: the orbit dial, the gallery, the constellations, the globe and the signal rings.
- `behaviour/portfolio-land.js`: the land mask for the globe (Natural Earth, public domain).
- `presentation/portfolio.css`: type, colour and layout.
- `models/haydex-head.glb`: the sculpted lion's head, 400,000 triangles, as meshopt-compressed glTF. `models/haydex-head-lite.glb` is the 150,000-triangle version that phones and slower machines load.

The lion on the home page wears its living finish: natural fur colours, amber eyes and whiskers. For the white porcelain finish with gold eyes, add `data-look="porcelain"` to `<canvas id="space">` in `index.html` (or `?look=porcelain` to the address to try it).

three.js is loaded from jsDelivr through an import map. There are two quality tiers, chosen automatically (phones and slower machines get the lighter one). Add `?q=low` or `?q=high` to the address to force one.

In a wide window (6:5 or wider) the words sit beside the scene. In any other window they sit in a card under it. A card that cannot show everything in the room it has is trimmed by the script and gets a "Read more" button, so a card always fits its screen and the rest is one press away.

## The classic page

`classic.html` is the earlier single page, kept as a plain alternative:

- `presentation/index.css`: design tokens (light and dark themes) and layout
- `behaviour/index.js`: mobile menu, section highlighting, image viewer, copy buttons
- `images/`, `videos/`: media

Note: `images/vtracker.png`, `images/btracker.png`, `images/covid-19.png`, `images/narrative-analysis.png` and `images/haydexfavicon.png` are on the live server but not yet in this repository. Until they are added, the COSMOS cards on the classic page show a drawn placeholder.

## Interactive portfolio app

`app/` is an app-style version of the portfolio (served at `/app/`): an orbit of project categories, a searchable and filterable project hangar with a detail viewer, a journey route with a timeline, a searchable toolbox and a contact composer. Press ⌘K / Ctrl K (or `/`) anywhere to jump to any project, place or tool.

All of its content lives in `app/data.js`. Add a project by adding an entry to `projects` there.

## 3D logo sculpture

`glass/` shows the HAYDEX logo as a real sculpture you can turn in real time (three.js, loaded from jsDelivr). The circle of the logo is a round glass bowl, open at the top. Inside it is a lion's head: a broad muzzle with whisker pits, carved eyes under a heavy brow, round ears, and a full mane of separate locks, each made of strands. A cup of ink sits on the head between the ears, and a round paintbrush with a lacquered handle, a metal ferrule and a tuft of hair stands in the cup. The lion is in `glass/haydex-sculpt.glb` (2 million triangles, meshopt-compressed); the bowl, cup, brush and whiskers are built in code.

- Every vertex of the lion carries its true normal and three baked values: how open that point is to the sky (ambient occlusion from 64 rays), which way its hair runs, and its natural tone. The materials use them, so creases stay dark under any light, highlights stretch across the hair, and glazes and patinas gather where the surface is closed in.
- Three spot lights (key, rim, fill) cast soft shadows on a studio sweep. Drag their glowing orbs to move them, and change colour, brightness and softness per light.
- Material looks: living lion (natural fur colours, amber eyes and whiskers), porcelain and gold, glass, ink ceramic, bronze and studio clay. The glass bowl can be switched off.
- **Ray-traced** switches to a progressive GPU path tracer (three-gpu-pathtracer) with true refraction through the bowl, soft area light and bounce light.
- **Render 4K still** saves a 3840×2160 image (128 samples when ray-traced).
- The picture is composed in the room above the controls, so the whole sculpture stays in view at any window size. Phones and tablets load the 400,000-triangle model from `models/`.
- A copy of the page for a host that cannot serve `.glb` files can carry the models as base64 text: the 400,000-triangle one inside a `<script type="application/octet-stream" id="model-data">` block, and the full one in a text file named by that block's `data-full` attribute.

### Rebuilding the lion

The lion is an original sculpt, written as code. `tools/lion/lion.c` describes the face and the body of the mane as a signed distance field, `mane.py` grows the locks along the flow of the hair, `mesh.py` turns the field into triangles and bakes the data on the vertices, and `pack.py` writes the compressed models. `tools/lion/build.sh` runs all of it and replaces the three `.glb` files. It needs gcc, Python 3 with numpy, scipy and scikit-image, and gltfpack; the script's header has the details.
