import { describe, expect, it } from "vitest";
import { decodePng, similarity } from "../../src/core/checks/png.js";
import { encodePng } from "../helpers/png.js";

// A "screen": a blue header bar over white, with a button whose color varies.
const screen = (w: number, h: number, button: [number, number, number]) =>
  encodePng(w, h, (x, y) => (y < h * 0.15 ? [30, 60, 200, 255] : y > h * 0.8 && x > w * 0.2 && x < w * 0.8 ? [...button, 255] : [255, 255, 255, 255]));

describe("visual diff (D-096)", () => {
  it("decodes an RGBA PNG", () => {
    const img = decodePng(screen(20, 40, [0, 160, 0]))!;
    expect([img.width, img.height]).toEqual([20, 40]);
    expect([...img.data.subarray(0, 4)]).toEqual([30, 60, 200, 255]);
    expect(decodePng(Buffer.from("not a png"))).toBeNull();
  });

  it("scores a screenshot against its design regardless of device size", () => {
    const design = decodePng(screen(390, 844, [0, 160, 0]))!;
    expect(similarity(design, decodePng(screen(1170, 2532, [0, 160, 0]))!).score).toBeGreaterThan(98);
    const off = similarity(design, decodePng(screen(390, 844, [220, 40, 40]))!);
    expect(off.score).toBeLessThan(90);
    expect(off.aspectDelta).toBe(0);
  });
});
