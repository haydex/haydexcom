# haydexcom

Personal portfolio for HAYDEX (Hayder the astronaut), live at https://www.haydex.com and mirrored at https://haydex.github.io/haydexcom/.

A single static page with no build step:

- `index.html`: content and structure
- `presentation/index.css`: design tokens (light and dark themes) and layout
- `behaviour/index.js`: mobile menu, section highlighting, image viewer, copy buttons
- `images/`, `videos/`: media

To work on it locally, serve the folder (for example `python3 -m http.server`) and open http://localhost:8000.

Note: `images/vtracker.png`, `images/btracker.png`, `images/covid-19.png`, `images/narrative-analysis.png` and `images/haydexfavicon.png` are on the live server but not yet in this repository. Until they are added, the COSMOS cards show a drawn placeholder.

## Interactive portfolio app

`app/` is an app-style version of the portfolio (served at `/app/`): an orbit of project categories, a searchable and filterable project hangar with a detail viewer, a journey route with a timeline, a searchable toolbox and a contact composer. Press ⌘K / Ctrl K (or `/`) anywhere to jump to any project, place or tool.

All of its content lives in `app/data.js`. Add a project by adding an entry to `projects` there.

## 3D logo sculpture

`glass/` shows the HAYDEX logo as a real sculpture you can turn in real time (three.js, loaded from jsDelivr). The circle of the logo is a round glass bowl, open at the top. Inside it is a sculpted head with closed eyes, a nose, lips, a chin and ears. A cup of ink is set into the top of the head, and a round paintbrush with a lacquered handle, a metal ferrule and a tuft of hair stands in the cup. The head is in `glass/haydex-sculpt.glb` (meshopt-compressed); the bowl, cup and brush are built in code.

- Three spot lights (key, rim, fill) cast soft shadows on a studio sweep. Drag their glowing orbs to move them, and change colour, brightness and softness per light.
- Material looks: porcelain and gold, glass, ink ceramic, bronze and studio clay. The glass bowl can be switched off.
- **Ray-traced** switches to a progressive GPU path tracer (three-gpu-pathtracer) with true refraction through the bowl, soft area light and bounce light.
- **Render 4K still** saves a 3840×2160 image (128 samples when ray-traced).
