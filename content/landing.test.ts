import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { features, heroImage, logos } from "@/content/landing";

const publicDir = path.join(process.cwd(), "public");

describe("landing page content", () => {
  it.each(logos)("logo $name points at an SVG whose size matches", (logo) => {
    const svg = readFileSync(path.join(publicDir, logo.src), "utf8");

    expect(svg).toContain(`viewBox="0 0 ${logo.width} ${logo.height}"`);
  });

  it("gives every logo and feature a unique name", () => {
    const logoNames = logos.map((logo) => logo.name);
    const featureTitles = features.map((feature) => feature.title);

    expect(new Set(logoNames).size).toBe(logoNames.length);
    expect(new Set(featureTitles).size).toBe(featureTitles.length);
  });

  it("declares the hero image's real pixel size", () => {
    const png = readFileSync(path.join(publicDir, heroImage.src));

    // PNG stores width and height as big-endian integers in the IHDR chunk.
    expect(png.readUInt32BE(16)).toBe(heroImage.width);
    expect(png.readUInt32BE(20)).toBe(heroImage.height);
  });
});
