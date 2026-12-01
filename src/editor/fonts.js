import { cache } from "fabric";

export const GOOGLE_FONTS = [
  "Inter",
  "Roboto",
  "Open Sans",
  "Lato",
  "Montserrat",
  "Poppins",
  "Raleway",
  "Nunito",
  "Work Sans",
  "DM Sans",
  "Oswald",
  "Manrope",
  "Playfair Display",
  "Merriweather",
  "Lora",
  "PT Serif",
  "Space Grotesk",
  "IBM Plex Mono",
  "Bebas Neue",
  "DM Serif Display",
];
const sheets = new Map();
const singleWeight = new Set(["Bebas Neue", "DM Serif Display"]);
const noItalic = new Set(["Oswald", "Manrope", "Space Grotesk", "Bebas Neue"]);
function stylesheet(family) {
  if (sheets.has(family)) return sheets.get(family);
  const promise = new Promise((resolve, reject) => {
    const link = document.createElement("link");
    const axes = singleWeight.has(family)
      ? ""
      : noItalic.has(family)
        ? ":wght@400;700"
        : ":ital,wght@0,400;0,700;1,400;1,700";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=" +
      encodeURIComponent(family).replaceAll("%20", "+") +
      axes +
      "&display=swap";
    const failure = () => {
      clearTimeout(timer);
      link.remove();
      sheets.delete(family);
      reject(
        new Error(
          "Could not load " +
            family +
            ". Check your font connection and try again.",
        ),
      );
    };
    const timer = setTimeout(failure, 8000);
    link.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    link.onerror = failure;
    document.head.append(link);
  });
  sheets.set(family, promise);
  return promise;
}
export async function ensureFont(
  family,
  weight = "normal",
  style = "normal",
  text = "Aa",
) {
  if (!GOOGLE_FONTS.includes(family)) return;
  await stylesheet(family);
  const faces = await document.fonts.load(
    style + " " + weight + ' 32px "' + family + '"',
    text || "Aa",
  );
  if (!faces.length) throw new Error("The font " + family + " is unavailable.");
  cache.clearFontCache(family);
}
export async function loadSceneFonts(objects) {
  const styles = new Map();
  for (const o of objects)
    if (GOOGLE_FONTS.includes(o.fontFamily)) {
      const key = [o.fontFamily, o.fontWeight, o.fontStyle].join("/");
      const prior = styles.get(key);
      styles.set(key, {
        ...o,
        text: [...new Set((prior?.text || "") + (o.text || "Aa"))].join(""),
      });
    }
  const items = [...styles.values()];
  const results = await Promise.allSettled(
    items.map((o) =>
      ensureFont(o.fontFamily, o.fontWeight, o.fontStyle, o.text),
    ),
  );
  return [
    ...new Set(
      items
        .filter((_, i) => results[i].status === "rejected")
        .map((o) => o.fontFamily),
    ),
  ];
}
