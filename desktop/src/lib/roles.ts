/**
 * Color roles.
 *
 * A palette on its own is just a list of colors. A role is the thing that says
 * what a color is *for*: this one is the primary, that one is a neutral, this
 * other one is the danger color. Verynie used to hardcode a fixed set of five,
 * which is fine until someone is working with a design system that has twelve
 * tokens, or with only two.
 *
 * So roles here are a list the user owns. Add as many as the project needs,
 * remove the ones it does not, rename them, pick what kind each one is, and
 * drag them into whatever order makes sense. Every role kind carries sensible
 * behavior (primary wants the most saturated color, background wants the
 * darkest, and so on), and any role can be switched to "custom" when none of
 * the built-in kinds fit.
 */
import {
  clamp,
  contrastRatio,
  hexToHsl,
  hslToHex,
  hslToRgb,
  rgbToHex,
  rgbToHsl,
  hexToRgb,
  uid,
} from "./colorKit";

export interface RoleKind {
  id: string;
  label: string;
  hint: string;
}

/** The role types a person can pick from. Deliberately covers more than UI design. */
export const ROLE_KINDS: RoleKind[] = [
  { id: "primary", label: "Primary", hint: "The main brand color. Used most often, on the most important actions." },
  { id: "secondary", label: "Secondary", hint: "The supporting brand color. Used for less important actions." },
  { id: "tertiary", label: "Tertiary", hint: "A third brand color, for accents within an already brand-colored area." },
  { id: "accent", label: "Accent", hint: "The color that draws the eye without carrying meaning." },
  { id: "neutral", label: "Neutral", hint: "A low-saturation color. Backgrounds, dividers, and quiet surfaces." },
  { id: "background", label: "Background", hint: "The page or canvas color everything else sits on." },
  { id: "surface", label: "Surface", hint: "Raised areas: cards, panels, modals." },
  { id: "text", label: "Text", hint: "The color body copy is set in. Chosen for maximum contrast." },
  { id: "border", label: "Border", hint: "Dividers and outlines. Needs to be visible, not readable." },
  { id: "success", label: "Success", hint: "Confirmations. Usually green, but it can be any color your brand can defend." },
  { id: "warning", label: "Warning", hint: "Caution states. Amber by convention because it reads as neither safe nor broken." },
  { id: "danger", label: "Danger", hint: "Errors and destructive actions." },
  { id: "info", label: "Info", hint: "Neutral notices that are not successes or failures." },
  { id: "link", label: "Link", hint: "Interactive text. Often the primary color, and it must pass contrast on background." },
  { id: "focus", label: "Focus ring", hint: "The outline on a focused control. Must be visible against everything it sits on." },
  { id: "shadow", label: "Shadow", hint: "Usually a very dark version of the background hue rather than pure black." },
  { id: "highlight", label: "Highlight", hint: "Selected rows, matches in search, temporary emphasis." },
  { id: "muted", label: "Muted text", hint: "Secondary copy. Lower contrast on purpose, but still readable." },
  { id: "custom", label: "Custom", hint: "Anything else. Name it whatever the project calls it." },
];

export function kindById(id: string): RoleKind {
  return ROLE_KINDS.find((k) => k.id === id) || ROLE_KINDS[ROLE_KINDS.length - 1];
}

export interface ColorRole {
  id: string;
  kind: string;
  /** User-editable name. Defaults to the kind's label when first added. */
  label: string;
  hex: string;
  locked: boolean;
}

/** Common sizes to start from, so nobody has to build a set from scratch. */
export const ROLE_PRESETS: { id: string; label: string; blurb: string; kinds: string[] }[] = [
  {
    id: "minimal",
    label: "Minimal (2)",
    blurb: "One brand color and a neutral. The smallest set that still works.",
    kinds: ["primary", "neutral"],
  },
  {
    id: "core",
    label: "Core (3)",
    blurb: "Brand, support and a neutral. Enough for a simple interface.",
    kinds: ["primary", "secondary", "neutral"],
  },
  {
    id: "classic",
    label: "Classic (5)",
    blurb: "What most brand books document: primary, secondary, accent, neutral, plus text.",
    kinds: ["primary", "secondary", "accent", "neutral", "text"],
  },
  {
    id: "interface",
    label: "Interface (8)",
    blurb: "Enough to build a real screen: brand, surfaces, text and status colors.",
    kinds: ["primary", "accent", "background", "surface", "text", "border", "success", "danger"],
  },
  {
    id: "design-system",
    label: "Design system (12)",
    blurb: "A full token set, the kind a product team would hand to engineering.",
    kinds: [
      "primary", "secondary", "tertiary", "accent", "background", "surface",
      "text", "muted", "border", "success", "warning", "danger",
    ],
  },
  {
    id: "complete",
    label: "Complete (17)",
    blurb: "Everything Verynie knows how to assign, for when the audit matters more than the headcount.",
    kinds: [
      "primary", "secondary", "tertiary", "accent", "background", "surface",
      "text", "muted", "border", "success", "warning", "danger", "info",
      "link", "focus", "shadow", "highlight",
    ],
  },
];

/** The hue each status role prefers, so auto-assignment starts somewhere sane. */
const STATUS_HUES: Record<string, number> = {
  success: 145,
  warning: 42,
  danger: 356,
  info: 212,
  link: 220,
  focus: 265,
};

function fromHue(hue: number, s: number, l: number): string {
  return hslToHex({ h: hue, s, l });
}

/**
 * Works out which color from a palette best fills a given role kind. `taken`
 * is the set of hex values already spoken for, so two roles do not come out
 * identical when there is a real choice available.
 */
function pickForKind(
  kind: string,
  palette: string[],
  mode: "dark" | "light",
  taken: Set<string>
): string {
  const hsl = palette.map((hex) => ({ hex, ...hexToHsl(hex) }));
  if (hsl.length === 0) return "#888888";

  const free = hsl.filter((c) => !taken.has(c.hex)) as typeof hsl;
  const pool = free.length > 0 ? free : hsl;

  const bySaturation = [...pool].sort((a, b) => b.s - a.s);
  const byLightness = [...pool].sort((a, b) => a.l - b.l);
  const distanceTo = (hex: string, target: string) => {
    const a = hexToHsl(hex);
    const b = hexToHsl(target);
    let dh = Math.abs(a.h - b.h);
    if (dh > 180) dh = 360 - dh;
    return dh * 1.6 + Math.abs(a.s - b.s) * 0.4 + Math.abs(a.l - b.l) * 0.2;
  };

  switch (kind) {
    case "primary":
      return bySaturation[0]?.hex || pool[0].hex;

    case "secondary": {
      const primary = bySaturation[0]?.hex || pool[0].hex;
      const ranked = [...pool].sort((a, b) => distanceTo(b.hex, primary) - distanceTo(a.hex, primary));
      return ranked[0]?.hex || pool[0].hex;
    }

    case "tertiary": {
      const primary = bySaturation[0]?.hex || pool[0].hex;
      const secondary = [...pool]
        .sort((a, b) => distanceTo(b.hex, primary) - distanceTo(a.hex, primary))
        .find((c) => c.hex !== primary)?.hex || primary;
      const ranked = [...pool].sort((a, b) => {
        const d = (hex: string) => Math.min(distanceTo(hex, primary), distanceTo(hex, secondary));
        return d(b.hex) - d(a.hex);
      });
      return ranked[0]?.hex || pool[0].hex;
    }

    case "accent": {
      const primary = bySaturation[0]?.hex || pool[0].hex;
      const ranked = [...pool]
        .filter((c) => c.hex !== primary)
        .sort((a, b) => {
          const bal = (c: typeof a) => c.s * 1.2 + contrastRatio(c.hex, primary) * 12 - Math.abs(c.l - 55) * 0.4;
          return bal(b) - bal(a);
        });
      return ranked[0]?.hex || primary;
    }

    case "neutral":
      return [...pool].sort((a, b) => a.s - b.s)[0]?.hex || pool[0].hex;

    case "background": {
      const candidate = mode === "dark" ? byLightness[0]?.hex : byLightness[byLightness.length - 1]?.hex;
      return candidate || pool[0].hex;
    }

    case "surface": {
      const bg = mode === "dark" ? byLightness[0]?.hex : byLightness[byLightness.length - 1]?.hex;
      return bg ? shiftLightness(bg, mode === "dark" ? 6 : -4) : pool[0].hex;
    }

    case "text": {
      const bg = mode === "dark" ? byLightness[0]?.hex : byLightness[byLightness.length - 1]?.hex;
      const candidates = [...pool.map((c) => c.hex), "#FFFFFF", "#0A0A0A"];
      return candidates.reduce(
        (best, c) => (contrastRatio(c, bg) > contrastRatio(best, bg) ? c : best),
        candidates[0]
      );
    }

    case "muted": {
      const bg = mode === "dark" ? byLightness[0]?.hex : byLightness[byLightness.length - 1]?.hex;
      const text = pool.reduce(
        (best, c) => (contrastRatio(c.hex, bg) > contrastRatio(best, bg) ? c.hex : best),
        pool[0].hex
      );
      return blendHex(text, bg, 0.35);
    }

    case "border": {
      const bg = mode === "dark" ? byLightness[0]?.hex : byLightness[byLightness.length - 1]?.hex;
      return blendHex(mode === "dark" ? "#FFFFFF" : "#000000", bg, 0.75);
    }

    case "shadow":
      return blendHex("#000000", byLightness[0]?.hex || "#000000", 0.25);

    case "highlight": {
      const accent = bySaturation[0]?.hex || pool[0].hex;
      return blendHex(accent, mode === "dark" ? "#0A0A0A" : "#FFFFFF", 0.7);
    }

    default: {
      // Status colors and anything else: keep the palette's character when one
      // of its hues is already close to the role's convention, otherwise reach
      // for the conventional hue so the meaning still reads correctly.
      const target = STATUS_HUES[kind];
      if (target === undefined) return bySaturation[0]?.hex || pool[0].hex;

      const near = [...pool].sort((a, b) => {
        const dh = (c: typeof a) => {
          let d = Math.abs(c.h - target);
          if (d > 180) d = 360 - d;
          return d;
        };
        return dh(a) - dh(b);
      })[0];

      if (near && Math.abs(((near.h - target + 540) % 360) - 180) > 140) return near.hex;
      return fromHue(target, kind === "warning" ? 78 : 68, kind === "warning" ? 46 : 45);
    }
  }
}

function shiftLightness(hex: string, delta: number): string {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return rgbToHex(hslToRgb({ h, s, l: clamp(l + delta, 0, 100) }));
}

function blendHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  });
}

/** Builds a role list from a preset, assigning real colors from the palette. */
export function rolesFromPreset(
  kinds: string[],
  palette: string[],
  mode: "dark" | "light"
): ColorRole[] {
  const taken = new Set<string>();
  return kinds.map((kind) => {
    const hex = pickForKind(kind, palette, mode, taken);
    taken.add(hex);
    return { id: uid(), kind, label: kindById(kind).label, hex, locked: false };
  });
}

/**
 * Fills in a color for every unlocked role. Locked roles are left alone, which
 * is what makes "assign the rest" safe to press after hand-picking a few.
 */
export function assignRoles(roles: ColorRole[], palette: string[], mode: "dark" | "light"): ColorRole[] {
  const taken = new Set(roles.filter((r) => r.locked).map((r) => r.hex));
  return roles.map((role) => {
    if (role.locked) return role;
    const hex = pickForKind(role.kind, palette, mode, taken);
    taken.add(hex);
    return { ...role, hex };
  });
}

export function roleLabelBlank(role: ColorRole): string {
  return role.label.trim() || kindById(role.kind).label;
}

/* -------------------------------- checks --------------------------------- */

export interface RoleCheck {
  roleId: string;
  label: string;
  hex: string;
  level: "pass" | "warn" | "fail" | "info";
  note: string;
  ratio?: number;
}

/**
 * Reviews a role set the way a designer would: does text actually read on the
 * background, is the primary distinguishable from the secondary, is anything
 * duplicated that probably should not be.
 */
export function checkRoles(roles: ColorRole[], mode: "dark" | "light"): RoleCheck[] {
  const out: RoleCheck[] = [];
  const byKind = (kind: string) => roles.find((r) => r.kind === kind);

  const background = byKind("background") || byKind("neutral");
  const text = byKind("text");
  const muted = byKind("muted");
  const border = byKind("border");
  const primary = byKind("primary");
  const secondary = byKind("secondary");

  if (text && background) {
    const ratio = contrastRatio(text.hex, background.hex);
    out.push({
      roleId: text.id,
      label: `${roleLabelBlank(text)} on ${roleLabelBlank(background)}`,
      hex: text.hex,
      ratio,
      level: ratio >= 4.5 ? "pass" : ratio >= 3 ? "warn" : "fail",
      note:
        ratio >= 4.5
          ? "Body copy is readable."
          : ratio >= 3
          ? "Only large text is safe at this contrast. Darken it or lighten the background."
          : "This pairing is not readable. Body copy needs 4.5:1.",
    });
  }

  if (muted && background) {
    const ratio = contrastRatio(muted.hex, background.hex);
    out.push({
      roleId: muted.id,
      label: `${roleLabelBlank(muted)} on ${roleLabelBlank(background)}`,
      hex: muted.hex,
      ratio,
      level: ratio >= 4.5 ? "pass" : ratio >= 3 ? "warn" : "fail",
      note:
        ratio >= 4.5
          ? "Secondary copy is readable too."
          : "Secondary copy is below the body-text threshold, which is fine for decoration but not for sentences.",
    });
  }

  if (border && background) {
    const ratio = contrastRatio(border.hex, background.hex);
    out.push({
      roleId: border.id,
      label: `${roleLabelBlank(border)} against ${roleLabelBlank(background)}`,
      hex: border.hex,
      ratio,
      level: ratio >= 1.5 ? "pass" : "warn",
      note:
        ratio >= 1.5
          ? "The border is visible without being distracting."
          : "This border will be almost invisible. Nudge it further from the background.",
    });
  }

  if (primary && secondary) {
    const a = hexToHsl(primary.hex);
    const b = hexToHsl(secondary.hex);
    let dh = Math.abs(a.h - b.h);
    if (dh > 180) dh = 360 - dh;
    const tooClose = dh < 12 && Math.abs(a.l - b.l) < 10;
    out.push({
      roleId: secondary.id,
      label: `${roleLabelBlank(primary)} and ${roleLabelBlank(secondary)}`,
      hex: secondary.hex,
      level: tooClose ? "warn" : "pass",
      note: tooClose
        ? "These two will be hard to tell apart. Push one of them further around the wheel."
        : `They sit ${Math.round(dh)} degrees apart on the wheel, so they read as separate colors.`,
    });
  }

  // Duplicate detection across the whole set, which is usually a mistake.
  const seen = new Map<string, ColorRole[]>();
  roles.forEach((r) => {
    const list = seen.get(r.hex.toLowerCase()) || [];
    list.push(r);
    seen.set(r.hex.toLowerCase(), list);
  });
  seen.forEach((list, hex) => {
    if (list.length > 1) {
      out.push({
        roleId: list[1].id,
        label: `${list.map(roleLabelBlank).join(", ")}`,
        hex,
        level: "info",
        note: `${list.length} roles share this exact color. That is fine when they genuinely mean the same thing, and a mistake when they do not.`,
      });
    }
  });

  const onBg = (hex: string) =>
    background ? contrastRatio(hex, background.hex) : contrastRatio(hex, mode === "dark" ? "#111827" : "#F7F9FC");

  ["success", "warning", "danger", "info", "link", "focus"].forEach((kind) => {
    const role = byKind(kind);
    if (!role) return;
    const ratio = onBg(role.hex);
    out.push({
      roleId: role.id,
      label: `${roleLabelBlank(role)} on ${background ? roleLabelBlank(background) : "the background"}`,
      hex: role.hex,
      ratio,
      level: ratio >= 3 ? "pass" : ratio >= 2 ? "warn" : "fail",
      note:
        ratio >= 3
          ? "Visible against the background."
          : "Barely stands out against the background. Deepen it, or lighten it for dark themes.",
    });
  });

  return out;
}

/* ------------------------------- exporting -------------------------------- */

export function rolesToCssVariables(roles: ColorRole[]): string {
  const lines = roles.map((r) => {
    const name = roleLabelBlank(r)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return `  --color-${name || r.kind}: ${r.hex};`;
  });
  return `:root {\n${lines.join("\n")}\n}`;
}

export function rolesToDesignTokens(roles: ColorRole[]): string {
  const tokens: Record<string, { value: string; type: string }> = {};
  roles.forEach((r) => {
    tokens[r.kind === "custom" ? roleLabelBlank(r).toLowerCase().replace(/\s+/g, "-") : r.kind] = {
      value: r.hex,
      type: "color",
    };
  });
  return JSON.stringify(tokens, null, 2);
}

export function rolesToJson(roles: ColorRole[]): string {
  return JSON.stringify(
    {
      verynieRoles: true,
      version: 1,
      roles: roles.map((r) => ({ name: roleLabelBlank(r), kind: r.kind, color: r.hex })),
    },
    null,
    2
  );
}
