import test from "node:test";
import assert from "node:assert/strict";
import { getEnv as nodeEnv } from "fabric/node";
import { IText, Textbox, StaticCanvas, setEnv } from "fabric";
import {
  applyTextStyle,
  textGradient,
  pickerHex,
} from "../src/editor/textAppearance.js";

for (const Type of [IText, Textbox])
  test(
    Type.type +
      " keeps unrelated inline styles and renders a serializable gradient",
    async () => {
      setEnv(nodeEnv());
      const canvas = new StaticCanvas(null, { width: 480, height: 150 });
      const restored = new StaticCanvas(null, { width: 480, height: 150 });
      try {
        const object = new Type("MMMMMM", {
          left: 20,
          top: 20,
          originX: "left",
          originY: "top",
          fontSize: 62,
          width: 430,
          fontFamily: "Arial",
          fill: "#000000",
        });
        object.setSelectionStyles({ fill: "red", fontStyle: "italic" }, 0, 2);
        applyTextStyle(object, { fill: "#11aa22" });
        assert.equal(object.styleHas("fill"), false);
        assert.equal(object.getStyleAtPosition(1, true).fontStyle, "italic");
        assert.equal(object.getStyleAtPosition(1, true).fill, "#11aa22");
        applyTextStyle(object, {
          fill: textGradient("#ff0000", "#0000ff"),
          textBackgroundColor: "#ffcc00",
          stroke: "#112233",
          strokeWidth: 2.5,
        });
        canvas.add(object);
        await restored.loadFromJSON(canvas.toObject());
        const [copy] = restored.getObjects();
        assert.equal(copy.type, object.type);
        assert.equal(copy.strokeWidth, 2.5);
        assert.equal(copy.textBackgroundColor, "#ffcc00");
        assert.equal(typeof copy.fill.toLive, "function");
        applyTextStyle(copy, { textBackgroundColor: "", strokeWidth: 0 });
        restored.renderAll();
        const pixels = restored.getContext().getImageData(0, 0, 480, 150).data;
        let red = 0,
          blue = 0;
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i + 3] > 180) {
            if (pixels[i] > pixels[i + 2] + 60) red++;
            if (pixels[i + 2] > pixels[i] + 60) blue++;
          }
        assert.ok(
          red > 50 && blue > 50,
          "both gradient colors must reach rendered glyphs",
        );
        assert.equal(pickerHex("rgb(1, 34, 255)"), "#0122ff");
      } finally {
        await canvas.dispose();
        await restored.dispose();
      }
    },
  );
