export const PRESETS = [
  { name: "Poster", width: 1080, height: 1350 },
  { name: "Instagram Post", width: 1080, height: 1080 },
  { name: "YouTube Thumbnail", width: 1280, height: 720 },
];
export const LOCAL_KEY = "forma.document.v1";
export const FIELDS = ["id", "name"];
export const validSize = (n) => Number.isInteger(n) && n >= 64 && n <= 4096;

// Only the object types the Step 1 editor creates are accepted at the file boundary.
export function validateProject(value) {
  if (
    !value ||
    value.format !== "forma" ||
    value.version !== 1 ||
    typeof value.title !== "string" ||
    value.title.length > 120 ||
    !validSize(value.width) ||
    !validSize(value.height) ||
    !Array.isArray(value.scene?.objects) ||
    value.scene.objects.length > 500 ||
    !/^#[a-f\d]{6}$/i.test(value.scene.background)
  ) {
    throw new Error("Choose a valid Forma v1 project (64–4096 px per side).");
  }
  const ids = new Set();
  for (const item of value.scene.objects) {
    if (
      !item ||
      !["IText", "Image", "Rect", "Path", "Textbox", "Text"].includes(
        item.type,
      ) ||
      typeof item.id !== "string" ||
      ids.has(item.id) ||
      !Number.isFinite(item.left) ||
      !Number.isFinite(item.top) ||
      typeof item.name !== "string"
    ) {
      throw new Error("The project contains an unsupported or damaged layer.");
    }
    if (
      item.type === "Image" &&
      !/^data:image\/(webp|png|jpeg);base64,/.test(item.src)
    ) {
      throw new Error(
        "Project images must be embedded PNG, JPEG or WebP files.",
      );
    }
    ids.add(item.id);
  }
  return value;
}

export function download(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}
