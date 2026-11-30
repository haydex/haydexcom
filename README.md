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

## 3D glass logo

`glass/` renders the HAYDEX logo as real-time 3D glass (three.js, loaded from jsDelivr): physically based transmission with dispersion, a studio lighting environment, glass presets, sliders and a 4K still render. The logo outline was traced from `images/haydexlogo.png` into `images/haydexlogo.svg`.
