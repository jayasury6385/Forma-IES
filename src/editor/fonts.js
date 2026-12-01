import { cache } from "fabric";

import { premium, normal, googleStylesheet } from "../data/fonts.js";
const googleFamilies = new Set([...premium, ...normal]);
const sheets = new Map();
function stylesheet(family) {
  if (sheets.has(family)) return sheets.get(family);
  const promise = new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = googleStylesheet(family);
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
  if (!googleFamilies.has(family)) return;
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
    if (googleFamilies.has(o.fontFamily)) {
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
