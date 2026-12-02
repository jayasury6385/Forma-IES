# Forma Design Studio

Forma is a browser-local React design editor built with Fabric.js 7.4, Zustand, Tailwind CSS, Vite and Lucide React. The workspace starts with an editable poster and restores the current document on reload when local storage is available.

## Run

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Run `npm test` for core and mounted-workspace integration tests. Run `npm run build` to generate a static site in `dist/` and `npm run preview` to serve it. The test suite uses Fabric's Node adapter and its optional native canvas dependency.

## Editor files

| File                                       | Responsibility                                                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `src/components/LeftSidebar.jsx`           | Template gallery, text and paired styles, shapes, image import, backgrounds and document navigation         |
| `src/components/PropertiesPanel.jsx`       | Selection-dependent layer, geometry, typography, image filter and shape controls                            |
| `src/components/TopToolbar.jsx`            | Project title, JSON file menu, zoom, undo/redo, resize, preview and export actions                          |
| `src/components/CanvasEditor.jsx`          | One Fabric canvas, scene transactions, view transforms, magnetic guides, drop handling and export rendering |
| `src/store/useEditorStore.js`              | Live canvas reference, command dispatch, selection, document metadata and bounded snapshot history          |
| `src/editor/templates.js`                  | Four editable JSON documents with native Fabric layers                                                      |
| `src/editor/assets.js`                     | Text presets, shapes, gradients and image import                                                            |
| `src/editor/fonts.js` and `customFonts.js` | On-demand Google Fonts CSS API and embedded WOFF2 faces                                                     |
| `src/editor/inspector.js`                  | Layer ordering, transform locks and Fabric image filters                                                    |
| `src/editor/project.js` and `snap.js`      | Forma v1 document validation and artboard-space alignment                                                   |
| `src/App.jsx`                              | Workspace layout, mobile drawers, dialogs and downloads                                                     |
| `test/`                                    | History, alignment, serialization, export and mounted React/Fabric interaction tests                        |

## Editing

- Choose a template to replace the artboard. Undo restores the preceding design. Text combinations insert two editable layers selected together. Click outside the selection, then double-click a text layer to edit its contents.
- Pick or drop local PNG, JPEG or WebP files. Dropping on the artboard positions the image at the pointer. Multiple images are staggered. Images larger than 2400 px on their longest side are reduced on import.
- Use the Background tab for solid fills, directional gradients, the ten Premium Palette swatches and cover-fit images. Shape and text fill controls operate on the selected layer.
- Use the inspector for transforms, layer order, opacity, locks, duplication and deletion. Text layers expose 100 on-demand Google font families, custom WOFF2 import, formatting and shadow settings. Image layers expose flipping, centered aspect-ratio crops, brightness, contrast, saturation and blur.
- The Document tab lists all layers, including hidden and locked layers, and the current session's history. Locked objects remain selectable for unlocking.
- Smart guides snap the moving selection to artboard or neighboring layer edges and centers within five screen pixels. Hold Alt while dragging to bypass snapping. Guides are drawn on the editing canvas and excluded from exports.
- Use the project menu beside the title to save or open JSON. PNG/JPG exports support 1× and 2× document dimensions. Artwork, local images and imported fonts travel with the JSON file. Google font families load on demand via the Google Fonts CSS API. Offline reopening uses fallback type for unavailable Google fonts.
- Each project contains one artboard with integer dimensions from 64 to 4096 px per side and up to 500 layers. A resize retains object geometry. Undo history is bounded to 50 snapshots and prunes older snapshots for image-heavy projects. View, zoom and selection changes stay outside undo history. Step 1 JSON projects remain compatible.
- Designs are saved in the browser's local storage. When storage is unavailable or full the toolbar shows “Download to save”. Use JSON export for portable backups.

## Shortcuts

| Action             | Keys                                                         |
| ------------------ | ------------------------------------------------------------ |
| Select / pan       | V / H                                                        |
| Temporary pan      | Hold Space and drag                                          |
| Nudge              | Arrow keys (Shift for 10 px)                                 |
| Undo / redo        | Ctrl or Cmd + Z / Y (Shift + Z also redoes with Ctrl or Cmd) |
| Duplicate          | Ctrl or Cmd + D                                              |
| Delete selection   | Delete or Backspace                                          |
| Zoom at pointer    | Ctrl or Cmd + scroll                                         |
| Shortcut reference | ?                                                            |

## Background removal and text appearance

Select an unlocked image and choose **Remove Background**. The editor loads IMG.LY 1.7.0 in a dedicated module worker using the CPU WebAssembly backend from ONNX Runtime Web 1.21.0. Its first run downloads the quantized model and runtime (about 56 MB total) from IMG.LY. Subsequent loads can reuse the browser's HTTP cache. The image and resulting transparent PNG are processed locally. The worker requires WebAssembly, module workers, OffscreenCanvas and createImageBitmap.

Successful removal replaces the layer's original image data, keeps the crop, filters, transform and stacking order, and creates one undo entry. A failed attempt leaves the original editable. JSON saves embed the cutout PNG.

Text fill supports solid and two-stop horizontal gradients. Solid fill accepts a color picker, presets and three- or six-digit hex input. The inspector also controls highlight, outline and shadow. Styling applies to the entire selected text layer and preserves inline formatting outside the properties edited. Slider drags preview live and commit on release.

The background-removal dependency is distributed under the GNU AGPL v3. Its license and third-party notices are in `public/licenses/`. The deployed project menu provides the complete editor source under **Download editor source**.

## Effects, canvas sizes and fonts

The image inspector includes seven one-click filter presets with previews generated from the selected image. Original clears the filter stack. The vignette darkens image edges, while shadow intensity controls a separate outer shadow. Rounded corners use a Fabric rectangular clip path. The six text presets apply editable fills, strokes and shadows to the selected text layer. Each preset is a single undoable edit.

Choose **Resize** to search by platform, format or dimensions. Selecting one of the 14 presets fits the new artboard into the workspace. The custom form supports a locked aspect ratio with integer pixel rounding. **Background → Premium Palette** contains eight three-stop gradients and two matte solids.

The font dropdown contains 40 Premium and 60 Normal Google families. These are editorial groupings. Visible rows request previews on opening or scrolling, and focusing or selecting a family also loads it. Local and imported fonts are available in their own section. The complete catalogs live in `src/data/fonts.js` and `src/data/presets.js`.

### Poster and typography tools

Select an unlocked image and choose **Split Poster (Text & Objects)** in Uploads or Properties. The first use downloads English OCR and foreground-segmentation models. Both run locally. The result occupies the original layer position, with editable text above the extracted subjects and a reconstructed background. Touching subjects can form one layer. OCR estimates lettering and surrounding pixels supply missing background detail. Undo restores the original image in one step.

**Replace Image** accepts PNG, JPEG and WebP files and fits the replacement to the selected frame. For text, open **Text Back-Effects** to adjust a backdrop or choose a **Text Shapes** silhouette and layout. Double-click shaped text to edit the underlying words. Effects follow the text and are included in project JSON and bitmap exports.

Text Shapes maps the pixels of one rendering of the editable text into the selected silhouette, including the spaces between letters. Double-click to edit the original string. Text Fill Materials offers 20 repeatable procedural patterns. Front Overlay adds surface detail, while Text Back-Effects controls the colors, spread and offsets behind the letters. The project stores the material recipe and effect settings so these can be edited after reopening a design. Shape artwork credits are in public/licenses/Text-silhouettes.txt.
