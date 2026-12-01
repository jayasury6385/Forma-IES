const installed = new Map();
export async function installFaces(fonts) {
  await Promise.all(
    fonts.map(async (font) => {
      if (installed.get(font.family) === font.data) return;
      const face = new FontFace(font.family, "url(" + font.data + ")");
      await face.load();
      for (const previous of document.fonts)
        if (previous.family === font.family) document.fonts.delete(previous);
      document.fonts.add(face);
      installed.set(font.family, font.data);
    }),
  );
}
export function readFont(file) {
  return new Promise((resolve, reject) => {
    if (!/\.woff2$/i.test(file.name) || file.size > 2 * 1024 * 1024) {
      reject(new Error("Choose a WOFF2 font under 2 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the font file."));
    reader.onload = () =>
      resolve({
        family: "Custom-" + crypto.randomUUID(),
        label: file.name.replace(/\.woff2$/i, ""),
        data: "data:font/woff2;base64," + reader.result.split(",")[1],
      });
    reader.readAsDataURL(file);
  });
}
