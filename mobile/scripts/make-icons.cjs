// Replaces Capacitor's default launcher icons and splash screens with the SOC Sentinel logo.
// Run: npm run icons   (needs ../build/icon.png, the 1024px logo)
const path = require("node:path");
const fs = require("node:fs");
const sharp = require("sharp");

const SRC = path.join(__dirname, "..", "..", "build", "icon.png");
const RES = path.join(__dirname, "..", "android", "app", "src", "main", "res");
const BG = { r: 10, g: 15, b: 28, alpha: 1 }; // #0a0f1c
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

async function logo(size) {
  return sharp(SRC).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}

(async () => {
  for (const [d, k] of Object.entries(DENS)) {
    const dir = path.join(RES, `mipmap-${d}`);
    const full = Math.round(48 * k);
    const fg = Math.round(108 * k);
    // legacy square + round icons
    const base = await sharp({ create: { width: full, height: full, channels: 4, background: BG } })
      .composite([{ input: await logo(Math.round(full * 0.86)), gravity: "center" }]).png().toBuffer();
    fs.writeFileSync(path.join(dir, "ic_launcher.png"), base);
    const mask = Buffer.from(`<svg width="${full}" height="${full}"><circle cx="${full / 2}" cy="${full / 2}" r="${full / 2}"/></svg>`);
    fs.writeFileSync(path.join(dir, "ic_launcher_round.png"), await sharp(base).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer());
    // adaptive foreground: logo inside the central 66% safe zone
    fs.writeFileSync(path.join(dir, "ic_launcher_foreground.png"),
      await sharp({ create: { width: fg, height: fg, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([{ input: await logo(Math.round(fg * 0.6)), gravity: "center" }]).png().toBuffer());
  }
  fs.writeFileSync(path.join(RES, "values", "ic_launcher_background.xml"),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A0F1C</color>\n</resources>\n`);
  // splash screens: logo centred on the dark background
  for (const dir of fs.readdirSync(RES).filter((n) => n.startsWith("drawable-") && fs.existsSync(path.join(RES, n, "splash.png")))) {
    const file = path.join(RES, dir, "splash.png");
    const { width, height } = await sharp(file).metadata();
    const s = Math.round(Math.min(width, height) * 0.4);
    fs.writeFileSync(file, await sharp({ create: { width, height, channels: 4, background: BG } })
      .composite([{ input: await logo(s), gravity: "center" }]).png().toBuffer());
  }
  const single = path.join(RES, "drawable", "splash.png");
  if (fs.existsSync(single)) {
    const { width, height } = await sharp(single).metadata();
    fs.writeFileSync(single, await sharp({ create: { width, height, channels: 4, background: BG } })
      .composite([{ input: await logo(Math.round(Math.min(width, height) * 0.4)), gravity: "center" }]).png().toBuffer());
  }
  // iOS: one 1024px icon (no transparency) and the splash images
  const IOS = path.join(__dirname, "..", "ios", "App", "App", "Assets.xcassets");
  if (fs.existsSync(IOS)) {
    fs.writeFileSync(path.join(IOS, "AppIcon.appiconset", "AppIcon-512@2x.png"),
      await sharp({ create: { width: 1024, height: 1024, channels: 3, background: BG } })
        .composite([{ input: await logo(880), gravity: "center" }]).png().toBuffer());
    for (const f of fs.readdirSync(path.join(IOS, "Splash.imageset")).filter((n) => n.endsWith(".png"))) {
      fs.writeFileSync(path.join(IOS, "Splash.imageset", f),
        await sharp({ create: { width: 2732, height: 2732, channels: 3, background: BG } })
          .composite([{ input: await logo(1000), gravity: "center" }]).png().toBuffer());
    }
  }
  console.log("icons done");
})();
