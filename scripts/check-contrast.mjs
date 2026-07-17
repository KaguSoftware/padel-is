// Verifies every text/background pairing in the design system against WCAG AA,
// in BOTH themes, and checks each color is actually renderable in sRGB.
//
//   npm run check:contrast
//
// This is not decoration. It caught two real bugs on day one: a lime "text"
// token that only reached 3.54:1 on white, and a darkened lime that was out of
// sRGB gamut (browsers would clip it to a different color than authored).
//
// The token values below MUST mirror src/app/globals.css. If you change a color
// there, change it here and re-run. A failure is a bug, not a suggestion.

const lin2srgb = (c) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;

/** OKLCH -> linear sRGB (Björn Ottosson's matrices). */
function oklch2rgb(L, C, Hdeg) {
  const H = (Hdeg * Math.PI) / 180;
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const relLum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const inGamut = (rgb) => rgb.every((c) => c >= -0.001 && c <= 1.001);
const toHex = (rgb) =>
  "#" +
  rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, lin2srgb(c))) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

function contrast(fg, bg) {
  const [hi, lo] = [relLum(oklch2rgb(...fg)), relLum(oklch2rgb(...bg))].sort(
    (a, b) => b - a,
  );
  return (hi + 0.05) / (lo + 0.05);
}

// ---- Tokens (mirror of globals.css) ----------------------------------------
const LIME = [0.835, 0.184, 115.5]; // #c5d61d — the brand, exactly
const LIME_INK = [0.54, 0.123, 115.5]; // --accent-ink: lime as text on light
const ON_LIME = [0.16, 0.03, 115.5]; // --accent-foreground

const light = {
  bg: [1, 0, 0],
  fg: [0.145, 0, 0],
  muted: [0.97, 0, 0],
  mutedFg: [0.44, 0, 0],
  primary: [0.145, 0, 0],
  primaryFg: [0.99, 0, 0],
  destructive: [0.577, 0.245, 27.325],
  destructiveFg: [0.99, 0, 0],
  sidebar: [0.985, 0, 0],
};

const dark = {
  bg: [0.145, 0, 0],
  fg: [0.96, 0, 0],
  card: [0.195, 0, 0],
  muted: [0.26, 0, 0],
  mutedFg: [0.715, 0, 0],
  primary: [0.985, 0, 0],
  primaryFg: [0.145, 0, 0],
  // Held at L 0.58, not lightened for dark mode: a white label on L 0.65 only
  // reaches 3.45:1. This check caught that.
  destructive: [0.58, 0.2, 25],
  destructiveFg: [0.99, 0, 0],
  sidebar: [0.115, 0, 0],
};

const AA_TEXT = 4.5;
const AA_LARGE = 3.0;

let failures = 0;
function check(label, fg, bg, min = AA_TEXT) {
  const ratio = contrast(fg, bg);
  const ok = ratio >= min;
  if (!ok) failures++;
  console.log(
    `  ${ok ? "PASS" : "FAIL"}  ${label.padEnd(40)} ${ratio.toFixed(2).padStart(6)}:1  (min ${min})`,
  );
}

function gamut(label, v) {
  const rgb = oklch2rgb(...v);
  const ok = inGamut(rgb);
  if (!ok) failures++;
  console.log(
    `  ${ok ? "PASS" : "FAIL"}  ${label.padEnd(40)} ${toHex(rgb)}  ${ok ? "" : "<- CLIPPED, browser will not render this"}`,
  );
}

console.log("\nsRGB gamut");
gamut("--accent (brand lime)", LIME);
gamut("--accent-ink (lime as text)", LIME_INK);

console.log("\nLight");
check("body text", light.fg, light.bg);
check("muted text on background", light.mutedFg, light.bg);
check("muted text on muted surface", light.mutedFg, light.muted);
check("primary button label", light.primaryFg, light.primary);
check("text on lime accent", ON_LIME, LIME);
check("accent-ink as text", LIME_INK, light.bg);
check("accent-ink on sidebar", LIME_INK, light.sidebar);
check("destructive button label", light.destructiveFg, light.destructive);

console.log("\nDark");
check("body text", dark.fg, dark.bg);
check("muted text on background", dark.mutedFg, dark.bg);
check("muted text on card", dark.mutedFg, dark.card);
check("primary button label", dark.primaryFg, dark.primary);
check("text on lime accent", ON_LIME, LIME);
check("lime as text on background", LIME, dark.bg);
check("lime as text on sidebar", LIME, dark.sidebar);
check("destructive button label", dark.destructiveFg, dark.destructive);

console.log("\nThe rule (why --primary is black, not lime)");
const onLimeWhite = contrast([0.99, 0, 0], LIME);
const onLimeBlack = contrast(ON_LIME, LIME);
console.log(
  `  white text on lime ${onLimeWhite.toFixed(2)}:1 — unusable, never do this`,
);
console.log(`  black text on lime ${onLimeBlack.toFixed(2)}:1 — the brand's own logic`);
if (onLimeWhite >= AA_LARGE) {
  console.log("  UNEXPECTED: white-on-lime passed. Re-read DESIGN.md before trusting it.");
  failures++;
}

console.log(
  failures === 0
    ? "\nAll pairings pass.\n"
    : `\n${failures} failure(s). Fix globals.css before shipping.\n`,
);
process.exit(failures === 0 ? 0 : 1);
