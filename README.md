# Forma · Step 1

A single-artboard, browser-local design workspace built with React, Vite, Tailwind CSS, Lucide React, Fabric.js and Zustand.

## Run

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

The development server prints its local URL. Run `npm test` for the editor regression checks and `npm run build` to generate the static production site in `dist/`. Use `npm run preview` to serve that build locally. The test suite uses Fabric's Node adapter and its optional native canvas dependency.

## Edit the sample

Select an object on the poster or choose its layer. Drag handles to scale or rotate. Double-click text to edit it. The hand tool pans the workspace. The floating toolbar adjusts zoom or fits the artboard. Smart guides align moving objects with the artboard or neighboring objects. Hold Alt while dragging to bypass snapping.

Open the menu beside the project title to save or open a versioned JSON project. Embedded artwork travels with the file. Preview and raster exports render at the document dimensions independently of the current viewport. Closing an edit, moving an object, changing paper color, or resizing the artboard updates the local browser copy. Download JSON to keep a portable backup.

## Project structure

```text
forma/
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── README.md
├── vite.config.js
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── styles.css
│   ├── assets/
│   │   └── folded-torus.webp
│   ├── components/
│   │   ├── CanvasEditor.jsx
│   │   ├── Controls.jsx
│   │   └── DocumentPanels.jsx
│   ├── editor/
│   │   ├── project.js
│   │   ├── sample.js
│   │   └── snap.js
│   └── store/
│       └── useEditorStore.js
└── test/
    └── editor.test.js
```

## Architecture

- `CanvasEditor.jsx` owns the Fabric instance, event subscriptions, asynchronous initialization, zoom and pan, transformations, snapshots and rendering. It exposes a command interface to the React workspace. The built-in sample combines editable text, vector details and an original rendered sculpture.
- `useEditorStore.js` holds the document metadata, viewport state and a bounded history of 50 snapshots. Editing after undo drops the redo branch. History moves only after asynchronous restoration succeeds. Imported scenes are hydrated on a temporary canvas before replacing the active scene.
- `App.jsx` connects the command interface to the toolbar, responsive panels and dialogs. `DocumentPanels.jsx` provides document navigation and artboard settings. The Step 2 asset library and object-specific inspector can use the same command boundary.
- Camera movement, tool changes, panel state and selection stay outside document history. Undo history lasts for the current editing session. The latest document survives a refresh when browser storage is available.
- One document contains one artboard, with integer dimensions between 64 and 4096 px per side. A resize preserves layer coordinates. JSON import accepts the versioned Forma envelope and supported Fabric layer types. Files up to 16 MiB can be imported.
