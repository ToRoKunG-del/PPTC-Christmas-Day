// Optional artwork rebuild: install sharp locally, then run node sprites.mjs.
// The production server serves the finished WebP and does not require sharp.
import { createRequire } from "node:module";
import { deer, colors } from "./art.js";
const sharp = createRequire(import.meta.url)("sharp");
const width = 192,
  height = 120,
  frames = 20;
const pieces = [];
for (const [i] of colors.entries()) {
  for (let f = 0; f <= frames; f++) {
    const idle = f === frames;
    const phase = (2 * Math.PI * f) / frames;
    const wave = Math.cos(phase),
      lift = Math.sin(phase * 2);
    let far = false;
    const svg = deer(i, true)
      .replace(
        'viewBox="0 0 700 420"',
        'width="384" height="240" viewBox="-10 -32 720 450"',
      )
      .replace(
        'class="runner"',
        `transform="translate(0 ${idle ? 0 : -9 - 12 * wave})"`,
      )
      .replace(
        'class="head"',
        `transform="rotate(${idle ? 0 : -2 + 4 * wave} 490 204)"`,
      )
      .replace(
        'class="sled"',
        `transform="rotate(${idle ? 0 : lift * 1.7} 165 365)"`,
      )
      .replace(
        'class="reins"',
        `transform="rotate(${idle ? 0 : -2 - 2 * wave} 231 260)"`,
      )
      .replace(
        /class="haunch (hind|fore) (far)?"|class="ankle"/g,
        (tag, leg, back) => {
          if (leg) far = !!back;
          const p = phase + (far ? 1.75 : 0);
          const angle =
            leg === "hind"
              ? 7 + 48 * Math.cos(p)
              : leg === "fore"
                ? -11 - 43 * Math.cos(p)
                : 24 - 26 * Math.sin(p);
          return `transform="rotate(${idle ? (leg ? (far ? -5 : 9) : 0) : angle})"`;
        },
      );
    const input = await sharp(Buffer.from(svg))
      .resize(width, height)
      .png()
      .toBuffer();
    pieces.push({ input, left: f * width, top: i * height });
  }
}
await sharp({
  create: {
    width: width * (frames + 1),
    height: height * colors.length,
    channels: 4,
    background: "#0000",
  },
})
  .composite(pieces)
  .webp({ quality: 90, alphaQuality: 95 })
  .toFile("racers.webp");
