import { useEffect, useState } from "react";
import { imageEffects, textEffects } from "../data/presets";
import { buildFilters } from "../editor/effects";

function thumbnails(element) {
  const canvas = document.createElement("canvas");
  canvas.width = 144;
  canvas.height = 82;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const scale = Math.max(
    canvas.width / element.width,
    canvas.height / element.height,
  );
  ctx.drawImage(
    element,
    (canvas.width - element.width * scale) / 2,
    (canvas.height - element.height * scale) / 2,
    element.width * scale,
    element.height * scale,
  );
  const original = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return imageEffects.map((preset) => {
    const imageData = ctx.createImageData(original.width, original.height);
    imageData.data.set(original.data);
    for (const filter of buildFilters(preset)) filter.applyTo2d({ imageData });
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL("image/png");
  });
}
export function ImageEffectGallery({ object, execute }) {
  const [images, setImages] = useState([]);
  const source = object.getSrc();
  useEffect(() => {
    const image = document.createElement("img");
    image.onload = () => setImages(thumbnails(image));
    image.onerror = () => setImages([]);
    image.src = source;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [source]);
  return (
    <div className="fx-grid" aria-label="Image effects">
      {imageEffects.map((effect, i) => (
        <button
          key={effect.name}
          onClick={() => execute("imageEffect", effect.name)}
        >
          {images[i] && <img src={images[i]} alt="" />}
          <span>{effect.name}</span>
        </button>
      ))}
    </div>
  );
}
export function TextEffectGallery({ execute }) {
  return (
    <section>
      <h3>Text effects</h3>
      <div className="fx-grid text-fx">
        {textEffects.map((p, i) => (
          <button key={p.name} onClick={() => execute("textEffect", p.name)}>
            <b aria-hidden="true" className={"sample-effect sample-" + i}>
              Aa
            </b>
            <span>{p.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
