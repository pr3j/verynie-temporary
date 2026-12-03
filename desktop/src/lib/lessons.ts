/**
 * The Learning Academy content.
 *
 * Two things live here: the lesson library, and the glossary. Both are plain
 * data, so the screen around them is free to change without touching any of
 * the writing.
 *
 * A lesson is a short course on one idea. It has sections, a few points worth
 * remembering, and usually a practice step that sends the reader into one of
 * the tools with something specific to try. The point is that reading and
 * doing happen in the same place.
 */

export interface LessonExample {
  label: string;
  note?: string;
  colors?: string[];
}

export interface LessonSection {
  heading: string;
  body: string[];
  bullets?: string[];
  example?: LessonExample;
}

export interface Lesson {
  id: string;
  title: string;
  track: string;
  /** How far in this lesson goes. */
  level: "starter" | "working" | "deep";
  minutes: number;
  summary: string;
  sections: LessonSection[];
  keyPoints: string[];
  practice?: { title: string; steps: string[] };
  related?: { tab: string; label: string };
}

export const LESSON_TRACKS = [
  { id: "foundations", label: "Foundations", blurb: "The handful of ideas everything else is built on." },
  { id: "building", label: "Building palettes", blurb: "Turning one color into a set that works together." },
  { id: "access", label: "Accessibility", blurb: "Making sure people can actually read and use what you make." },
  { id: "print", label: "Print and physical", blurb: "Paper, ink, greyscale and the way color behaves off screen." },
  { id: "systems", label: "Systems and tokens", blurb: "Naming colors and keeping them consistent across a whole product." },
  { id: "science", label: "Color science", blurb: "The measurement side. Useful the moment you need to be precise." },
  { id: "culture", label: "Meaning and culture", blurb: "What colors say, and where those meanings came from." },
  { id: "tools", label: "Working in Verynie", blurb: "Short walkthroughs of the screens you will use most." },
];

export const LESSONS: Lesson[] = [
  /* ------------------------------ foundations ------------------------------ */
  {
    id: "what-color-is",
    title: "What color actually is",
    track: "foundations",
    level: "starter",
    minutes: 6,
    summary: "Light enters your eye at different wavelengths, your brain turns that into color, and every tool you use is an approximation of the result.",
    sections: [
      {
        heading: "Start with light, not with paint",
        body: [
          "Color is not a property of an object. It is what happens when light of a certain wavelength reaches the receptors in your eye and your brain interprets the signal. A red apple is not red, it is an apple that reflects mostly long-wavelength light and absorbs the rest.",
          "This sounds like a philosophy detour, and it has one extremely practical consequence. If color is a perception, then color models are attempts to describe a perception with numbers, and every one of them is approximate in a different way. Knowing which approximation you are working in tells you which surprises to expect.",
        ],
      },
      {
        heading: "Two families of model",
        body: [
          "Screen models are additive, meaning they work by adding light. Start from black and add red, green and blue in varying amounts. Add all three at full strength and you get white. RGB, HSL and HSV are all just different ways of describing the same additive result.",
          "Ink models are subtractive, meaning they work by removing light. Start from white paper and lay down cyan, magenta and yellow ink, each of which absorbs part of the spectrum. Add all three and you approach black, which is why print adds a separate black ink instead of relying on the mix.",
        ],
        bullets: [
          "Additive (RGB): light, screens, projectors. Adding makes it brighter.",
          "Subtractive (CMYK): ink, paint, dye. Adding makes it darker.",
          "HSL and HSV are not separate color spaces. They are friendlier ways to address the RGB cube.",
        ],
      },
      {
        heading: "Where the models disagree",
        body: [
          "A vivid blue on your monitor may be impossible to print, because the ink cannot reflect that particular wavelength as strongly as the screen emits it. The range of colors a device can actually produce is its gamut, and a color outside the target gamut is called out of gamut.",
          "This is not a bug to be fixed. It is a physical limit. The useful skills are being able to predict when it will happen, and knowing which colors are safe when it matters.",
        ],
        example: {
          label: "Same hue, three gamuts",
          note: "All three look similar on screen. Only the middle one survives CMYK reasonably intact.",
          colors: ["#00E5FF", "#0091B3", "#0E7490"],
        },
      },
    ],
    keyPoints: [
      "Color is a perception, not a fixed property of an object.",
      "Screens add light; ink removes it. That is the root of every screen-to-print difference.",
      "Every model is an approximation aimed at one particular job.",
    ],
    practice: {
      title: "Find a color that will not print",
      steps: [
        "Open Color Intelligence and set it to a bright cyan or a hot magenta, something like #00E5FF.",
        "Read the gamut risk indicator.",
        "Now open Print Production and look at the suggested print-safe alternative beside the same color.",
      ],
    },
    related: { tab: "intelligence", label: "Analyze a color" },
  },
  {
    id: "hsl-hsv",
    title: "Hue, saturation, lightness and value",
    track: "foundations",
    level: "starter",
    minutes: 7,
    summary: "Four numbers that describe most color decisions you will ever make, and how they differ.",
    sections: [
      {
        heading: "Hue",
        body: [
          "Hue is position on the color wheel, measured from 0 to 360 degrees. Red sits near 0, yellow near 50, green near 130, cyan near 180, blue near 220, purple near 280, magenta near 310, and then it comes back around to red.",
          "Hue is the answer to what color is this. Everything else is how much and how bright.",
        ],
        bullets: [
          "0 to 30: reds and red-oranges",
          "30 to 70: oranges and yellows",
          "70 to 165: greens",
          "165 to 200: teals and cyans",
          "200 to 260: blues",
          "260 to 330: purples and magentas",
          "330 to 360: pinks and reds",
        ],
      },
      {
        heading: "Saturation",
        body: [
          "Saturation is how strongly the hue is present, from 0 percent which is a plain grey, up to 100 percent which is the most vivid version of that hue a screen can show.",
          "Low saturation is not a weaker color, it is a different design decision. Most of a well-built interface sits between 10 and 40 percent saturation, with the strong colors reserved for the things that genuinely need attention.",
        ],
      },
      {
        heading: "Lightness and value",
        body: [
          "HSL uses lightness, which runs from black at 0 through the fully saturated hue in the middle to white at 100. HSV uses value instead, which tops out at the most vivid version and never adds white. The two models produce different numbers for the same color, and neither is wrong.",
          "For most interface work lightness is the easier one to reason about, because it maps neatly onto tint and shade: raise lightness and you get a tint, lower it and you get a shade.",
        ],
      },
      {
        heading: "Why this matters in practice",
        body: [
          "Almost every color problem that feels mysterious turns out to be one of these three dials set badly. A color that feels too loud has saturation too high. A color that feels muddy has both saturation and lightness sitting in the middle, which is the dead zone. A set of colors that feels incoherent usually has hues scattered with no relationship between them.",
          "Name which dial is wrong and the fix is usually obvious.",
        ],
      },
    ],
    keyPoints: [
      "Hue is which color. Saturation is how much. Lightness is how bright.",
      "Mid saturation and mid lightness together produce mud. Avoid that combination.",
      "Most of an interface should sit in a narrow, low-saturation band.",
    ],
    practice: {
      title: "Diagnose a muddy color",
      steps: [
        "Open Palette Studio and pick any swatch.",
        "Note its saturation and lightness in the inspector.",
        "Move saturation up or lightness clearly up or down, and watch the muddiness disappear.",
      ],
    },
    related: { tab: "palette", label: "Open Palette Studio" },
  },
  {
    id: "tints-shades-tones",
    title: "Tints, shades and tones",
    track: "foundations",
    level: "starter",
    minutes: 5,
    summary: "Three ways to extend one color into a usable family, and why mixing them up causes problems.",
    sections: [
      {
        heading: "The three moves",
        body: [
          "A tint is the hue mixed toward white. A shade is the hue mixed toward black. A tone is the hue mixed toward grey, which lowers saturation while leaving lightness roughly where it was.",
          "These are simple operations, and people confusing them is the source of a lot of weak palettes. Reaching for black to darken a yellow gives you brown. Reaching for white to lighten a blue drains all the character out of it. Reaching for grey to quiet a red desaturates it properly, without changing how dark it is.",
        ],
        example: {
          label: "One blue, three extensions",
          note: "Left is the base. Then a tint, a shade, and a tone.",
          colors: ["#2563EB", "#93B4F5", "#1E3A8A", "#6B7A93"],
        },
      },
      {
        heading: "When to use which",
        body: [
          "Tints are the right move for backgrounds and hover states on light interfaces. They keep the hue identity while lowering visual weight.",
          "Shades are the right move for text set on a light background, and for pressed states. They keep the hue readable while gaining contrast.",
          "Tones are the right move when a color is too loud but still needs to be that hue. Muting a bright red into a dusty red keeps the warmth and removes the alarm.",
        ],
      },
      {
        heading: "The mixing trap",
        body: [
          "Mixing toward white and black in RGB harms saturation unevenly, which is why a naive tint ramp often looks like it is losing its color toward the light end. Mixing through a perceptual space, which is what Verynie's perceptual modes do, keeps the increments visually even instead.",
          "If a generated ramp looks wrong at the extremes, that is usually the explanation.",
        ],
      },
    ],
    keyPoints: [
      "Tint is toward white, shade is toward black, tone is toward grey.",
      "Darken with a shade, not with black, unless you actually want the color to lose saturation.",
      "Perceptual mixing keeps ramps looking even; naive RGB mixing does not.",
    ],
    practice: {
      title: "Build a tonal ramp by hand",
      steps: [
        "Open Gradient Studio and set two stops to the same hex.",
        "Change the second stop's lightness in the stop editor, keeping hue and saturation fixed.",
        "Switch interpolation between sRGB and Oklab and watch how differently the middle of the ramp behaves.",
      ],
    },
    related: { tab: "gradient", label: "Try it in Gradient Studio" },
  },
  {
    id: "terminology",
    title: "The words people mix up",
    track: "foundations",
    level: "starter",
    minutes: 5,
    summary: "Palette, brand color, accent, neutral, token, and the difference between a color and a role.",
    sections: [
      {
        heading: "Palette versus brand",
        body: [
          "A palette is a set of colors that work together. A brand color is a specific color a company has committed to and will defend in public. Every brand color lives in a palette, but most colors in a palette are not brand colors.",
          "The practical difference is what you are allowed to change. A palette is a working document. A brand color is an agreement.",
        ],
      },
      {
        heading: "Color versus role",
        body: [
          "A role is what a color is for: primary, background, danger, border. The same hex can hold different roles in different projects, and the same role can be a different hex. Keeping those two ideas separate is what lets a design system swap its theme without rewriting every screen.",
          "This is why Color Roles lets you define your own set. A two-color project and a twelve-token system are both valid, and forcing them into the same five slots helps neither.",
        ],
      },
      {
        heading: "The rest of the vocabulary",
        body: [
          "Neutral means low saturation, which includes greys but also browns and dusty tones. It does not mean grey specifically.",
          "A token is a named slot in a design system, usually written as a variable. The point of a token is that the name describes the job and the value can change.",
          "A ramp is one hue across a series of steps. A scale is usually the same idea with numbered stops, and the numbers do not have consistent meanings between systems, which is a common source of confusion when files get merged.",
        ],
      },
    ],
    keyPoints: [
      "Palette is a working set; a brand color is a commitment.",
      "A role describes what a color is for. The hex is just the current value.",
      "Token means a named slot. The name should describe the job, not the value.",
    ],
    related: { tab: "brand", label: "Open Color Roles" },
  },

  /* ------------------------------- building ------------------------------- */
  {
    id: "harmony-rules",
    title: "Harmony rules, and when each one fits",
    track: "building",
    level: "working",
    minutes: 9,
    summary: "Complementary, analogous, triadic and the rest, described by what they feel like rather than by their angles.",
    sections: [
      {
        heading: "Complementary",
        body: [
          "Two colors directly opposite each other. This produces the most contrast between hues of any relationship, which means the most energy and the most risk. It is excellent for one highlight against a dominant background, and tiring across a whole screen.",
          "A useful trick is to use the complement at a much lower area than the base. Ten percent of a screen in the complement reads as deliberate. Fifty percent reads as a fight.",
        ],
        example: { label: "Blue and its complement", colors: ["#1D4ED8", "#D97706"] },
      },
      {
        heading: "Analogous",
        body: [
          "Colors sitting next to each other on the wheel. The result is naturally coherent and low risk, and the failure mode is flatness. If every color has similar lightness, nothing stands out and the whole design reads as one soft blur.",
          "The fix is to force a lightness range. Pick your two adjacent hues and then spread them across a wide spread of lightness values.",
        ],
        example: { label: "Three neighbors", colors: ["#0E7490", "#0891B2", "#22D3EE"] },
      },
      {
        heading: "Triadic and tetradic",
        body: [
          "Triadic takes three colors evenly spaced at 120 degrees. It is vibrant without the direct tension of a complementary pair, which makes it a good fit for anything playful that still needs to look considered.",
          "Tetradic and square use four colors in two complementary pairs. They are rich, and they are genuinely hard to balance. Reserve them for work where one color is clearly dominant and the others are accents.",
        ],
        example: { label: "Triadic", colors: ["#E11D48", "#16A34A", "#2563EB"] },
      },
      {
        heading: "Monochromatic and near-neutral",
        body: [
          "A single hue across many lightness and saturation steps. It is the safest of all the rules and frequently the most professional looking, because it puts all the variation somewhere other than hue.",
          "The risk is looking like a template. Introducing one small, unexpected accent inside an otherwise single-hue palette is usually what fixes that.",
        ],
        example: { label: "One hue, five steps", colors: ["#312E81", "#4338CA", "#6366F1", "#A5B4FC", "#E0E7FF"] },
      },
      {
        heading: "Choosing by energy, not by angle",
        body: [
          "The angles are the mechanics. The actual decision is how much visual energy the thing should have. Complementary is high energy, analogous is low, triadic sits between, monochromatic is lowest for hue variation but can still be high contrast through lightness.",
          "Decide the energy first, then pick the rule that produces it. Starting from the wheel geometry tends to produce palettes that are technically correct and emotionally wrong.",
        ],
      },
    ],
    keyPoints: [
      "Complementary is high energy and high risk. Use the complement in small areas.",
      "Analogous is safe but goes flat without a wide lightness range.",
      "Monochromatic is the most professional and the most likely to look generic.",
      "Choose by desired energy level, not by which angle sounds most interesting.",
    ],
    practice: {
      title: "Compare two energies",
      steps: [
        "Open Palette Studio and generate a complementary palette from your base color.",
        "Note how loud it feels, then generate an analogous palette from the same base.",
        "Open Algorithm Labs and view the same two rules applied to several bases at once.",
      ],
    },
    related: { tab: "labs", label: "Compare rules side by side" },
  },
  {
    id: "reverse-colors",
    title: "Working backwards from a feeling",
    track: "building",
    level: "working",
    minutes: 7,
    summary: "How to find a color when you know the mood but not the hex, and how to narrow rather than guess.",
    sections: [
      {
        heading: "Most color work starts backwards",
        body: [
          "Palette generators are built the other way round. You give them a color and they give you a set. In real work the color is usually the last thing you decide, and what you actually have is a direction: warmer, calmer, more premium, less alarming.",
          "That means searching rather than generating, and searching works best with structure. Start wide, take a branch, look at what is inside, and keep narrowing. Each step should leave you with fewer but better options.",
        ],
      },
      {
        heading: "Narrow along one axis at a time",
        body: [
          "Change one thing per step. If you go from a wide red to a dusty brick in one move, you cannot tell whether it improved because it got less saturated or because it got darker. Pick a family, then pick a tonal range, then pick a specific shade.",
          "The explorer is built for exactly this. Red splits into vivid, deep, soft, dark and muted. Picking deep narrows to a dozen options before you have committed to any specific hex.",
        ],
      },
      {
        heading: "Name what you have found",
        body: [
          "Once you land on something, the nearest-name lookup tells you what a person would call it. That is genuinely useful for the next step, which is usually talking about the color with somebody else.",
          "Terracotta is easier to discuss than #C96F4A, and it comes with a set of expectations attached that you can then confirm or deliberately break.",
        ],
      },
    ],
    keyPoints: [
      "Searching beats guessing when you know the feeling but not the color.",
      "Change one axis per step so you can tell what helped.",
      "Once you have a candidate, name it. Names are how colors get discussed.",
    ],
    practice: {
      title: "Find an earthy orange in four clicks",
      steps: [
        "Open Color Explorer.",
        "Choose Orange, then Earth oranges, then look at the specific shades.",
        "Pick one, send it to the inspector, and read what its nearest name is.",
      ],
    },
    related: { tab: "explorer", label: "Open Color Explorer" },
  },
  {
    id: "neutrals",
    title: "Neutrals carry the most weight",
    track: "building",
    level: "working",
    minutes: 7,
    summary: "Most of any interface is grey, and the grey you pick quietly sets the temperature of everything else.",
    sections: [
      {
        heading: "The 80 percent nobody notices",
        body: [
          "Count the pixels in almost any finished screen and most of them are neutral. Backgrounds, cards, borders, spacing, body text. The bright brand color is usually a small fraction of the total area.",
          "That means the neutral choice has more effect on how the whole thing feels than the brand color does, even though it gets far less attention.",
        ],
      },
      {
        heading: "Temperature",
        body: [
          "A cool grey, leaning blue, reads technical and clean. A warm grey, leaning brown, reads paper-like and approachable. A dead neutral grey with no hue at all reads neutral in the sense of having no opinion.",
          "The common mistake is reaching for a pure grey with a cool brand color. The result feels slightly broken, because everything has a blue cast except the greys. Tinting neutrals a few degrees toward the brand hue is usually the fix.",
        ],
        example: {
          label: "Cool, pure and warm",
          note: "Same lightness, three different temperatures.",
          colors: ["#6B7280", "#808080", "#857F76"],
        },
      },
      {
        heading: "How many neutrals",
        body: [
          "Most projects need more than one and fewer than you would think. A usable minimum is three: a background, a border, and a body text color. A comfortable set is six to eight, covering two backgrounds, two lines and three text levels.",
          "Beyond that, the returns drop off quickly and the maintenance cost climbs, because every additional grey is another thing to keep consistent.",
        ],
      },
      {
        heading: "Black and white are not neutral defaults",
        body: [
          "Pure black on pure white is the highest-contrast pairing possible and it is genuinely uncomfortable to read for long periods on a screen. Almost all professionally set dark text is actually a very dark grey or a very dark tint of a hue.",
          "Likewise, a background of pure white under a screen's backlight is harsher than a near-white with a slight tint. Off-white backgrounds are the norm on screen for exactly this reason.",
        ],
      },
    ],
    keyPoints: [
      "Neutrals occupy most of the area in most designs, so they set the tone.",
      "Tint neutral greys slightly toward the brand hue rather than using pure grey.",
      "Three neutrals is the usable minimum. Eight is comfortable. More than that is usually clutter.",
      "Pure black on pure white is harsher than it looks in a swatch.",
    ],
    practice: {
      title: "Warm up an interface",
      steps: [
        "Open Theme Studio and pick the Graphite preset.",
        "Open the Surfaces group and raise the surface colors' warmth slightly, keeping their lightness steady.",
        "Watch the whole application change temperature without any brand color changing.",
      ],
    },
    related: { tab: "themestudio", label: "Open Theme Studio" },
  },
  {
    id: "roles-and-many-colors",
    title: "How many colors does a project actually need",
    track: "building",
    level: "working",
    minutes: 6,
    summary: "Two, five and twelve are all legitimate answers, and the right one depends on the project, not on convention.",
    sections: [
      {
        heading: "The honest minimum",
        body: [
          "A functioning interface can be built from two colors and a set of lightness steps: one background and one text color. Add a single brand color and you can build almost anything, because everything else can come from tints and shades of what you already have.",
          "This is worth remembering when a palette feels bloated. Very often three of the five colors in it are not doing any work.",
        ],
      },
      {
        heading: "When to add more",
        body: [
          "Add a color when a new thing genuinely needs to be distinguished from everything already there. A second brand color earns its place if there is a real second concept to signal. A tertiary only earns its place in systems that actually use three levels.",
          "Status colors are the clearest case where extra colors are justified, because success and danger need to be readable instantly and neither can be replaced by a brand tint without losing the meaning.",
        ],
      },
      {
        heading: "The cost of each addition",
        body: [
          "Every color you add multiplies the number of combinations that need checking. Six colors have fifteen possible pairs. Twelve colors have sixty-six. That is the real reason large palettes cause problems: not that they look bad, but that they cannot all be verified.",
          "Verynie's role checks exist to make that cheap, but the underlying math does not change. Fewer colors is less to maintain.",
        ],
      },
    ],
    keyPoints: [
      "Two colors plus lightness steps is enough for a complete interface.",
      "Add a color when a new concept needs distinguishing, not because the palette looks small.",
      "Six colors create 15 pairs to check. Twelve create 66. The cost grows fast.",
    ],
    practice: {
      title: "Try the two-color version",
      steps: [
        "Open Color Roles and switch to the Minimal preset.",
        "Open Mockup Preview and see how much still works with only two roles.",
        "Add roles back one at a time and watch what each one actually contributes.",
      ],
    },
    related: { tab: "mockup", label: "Open Mockup Preview" },
  },
  {
    id: "gradients-that-work",
    title: "Gradients that do not look cheap",
    track: "building",
    level: "working",
    minutes: 8,
    summary: "Why some gradients look professional and others look like a 2011 button, and what the difference actually is.",
    sections: [
      {
        heading: "The muddy middle",
        body: [
          "The single biggest cause of a cheap-looking gradient is a muddy middle. Blending blue to yellow in plain sRGB passes through grey, because the browser is averaging red, green and blue numbers rather than blending light. The eye sees the dip and reads it as wrong.",
          "Blending through a perceptual space, or through linear light, fixes the dip. The middle of the ramp stays vivid because the interpolation is happening in a space that behaves like perception.",
        ],
      },
      {
        heading: "Keep the hue close, or commit to the travel",
        body: [
          "A subtle, professional-looking gradient usually moves lightness and barely touches hue. A dramatic gradient usually travels a long way around the hue wheel on purpose. The weak ones sit in between, changing hue by twenty or thirty degrees, which reads as a mistake rather than a decision.",
          "When choosing stops, ask whether you want the hue to move at all. If yes, commit and move it a long way. If no, hold it fixed and vary lightness only.",
        ],
      },
      {
        heading: "Where gradients go and where they do not",
        body: [
          "Gradients work well as backgrounds, as large decorative fills, and as a way to suggest light. They work badly behind small text, behind icons, and as a substitute for a solid color on a primary button, where they add noise without adding meaning.",
          "The practical test is whether the gradient is doing something a flat color could not. If it is decoration only, that is fine, as long as it is clearly decoration.",
        ],
      },
      {
        heading: "Banding and dithering",
        body: [
          "Smooth ramps across large areas can show visible bands on 8-bit displays, because there are only 256 possible values per channel. Adding a very small amount of noise breaks the bands up and is invisible to the eye.",
          "This is a real technique used in video and print, not a hack. Verynie's gradient engine has a dither toggle for exactly this case.",
        ],
      },
    ],
    keyPoints: [
      "sRGB blending sags through grey between distant hues. Perceptual or linear blending does not.",
      "Either hold hue steady, or move it a long way. Small hue shifts look accidental.",
      "Gradients behind small text create readability problems. Add a scrim if you must.",
      "A touch of noise removes visible banding on large, smooth ramps.",
    ],
    practice: {
      title: "Hear the difference",
      steps: [
        "Open Gradient Studio and set a blue-to-yellow ramp.",
        "Compare the sRGB and Oklab preview bars. The grey dip is visible in the first one.",
        "Turn on dithering and look at the large preview for banding.",
      ],
    },
    related: { tab: "gradient", label: "Open Gradient Studio" },
  },

  /* ----------------------------- accessibility ----------------------------- */
  {
    id: "contrast-basics",
    title: "Contrast, in plain numbers",
    track: "access",
    level: "working",
    minutes: 8,
    summary: "Where 4.5:1 comes from, what each threshold is for, and why passing the check can still look wrong.",
    sections: [
      {
        heading: "The ratio itself",
        body: [
          "Contrast ratio compares the relative luminance of two colors, on a scale that runs from 1:1 for two identical colors to 21:1 for black against white. Luminance is weighted for how the eye actually responds, with green counting far more than blue.",
          "The formula is not a smooth measure of readability. It is a threshold test. Two pairings can have very different ratios and both be perfectly readable, and two pairings with similar ratios can differ a lot in comfort.",
        ],
      },
      {
        heading: "The thresholds",
        body: [
          "WCAG sets 4.5:1 for normal body text at the AA level, and 7:1 for AAA. Large text, meaning roughly 24px regular or 19px bold, only needs 3:1, because letterforms are large enough that the eye resolves them more easily at lower contrast.",
          "User interface components and graphical objects need 3:1 against their surroundings, which covers icons, input borders and focus indicators. This is a commonly missed requirement, and it is the one that makes interfaces unusable for people with low vision even when the body text is fine.",
        ],
        bullets: [
          "4.5:1: body text at AA. The usual target.",
          "7:1: body text at AAA. For content aimed at low-vision readers.",
          "3:1: large text, icons, borders and focus rings.",
          "1.5:1 to 2:1: decorative dividers. Not a WCAG threshold, just a practical floor.",
        ],
      },
      {
        heading: "Where the number lies",
        body: [
          "The ratio is calculated on solid colors, so it says nothing about text over an image, over a gradient, or over a translucent panel. Anything that varies behind the text needs to be checked against the worst case, not the average.",
          "It also ignores weight and size in the calculation itself. Thin, light-weight text at exactly 4.6:1 is much harder to read than the number suggests, which is why passing by a narrow margin is worth avoiding.",
        ],
      },
      {
        heading: "What to do when you cannot pass",
        body: [
          "Four options, roughly in order of how invisible the change is. Darken or lighten the text. Change the background instead if it has room to move. Add weight and size to the text. Or add an opaque scrim behind it.",
          "What does not work is relying on a subtle difference that the check happens to accept. The check is a floor, not a goal.",
        ],
      },
    ],
    keyPoints: [
      "4.5:1 is the body-text floor. 3:1 covers large text, icons and borders.",
      "The ratio assumes solid colors. Check anything over an image or gradient against its worst case.",
      "Passing by a thin margin is risky, especially with light font weights.",
      "Contrast is a floor, not a target. More is often better.",
    ],
    practice: {
      title: "Find a real failure",
      steps: [
        "Open Accessibility Lab and look at the contrast matrix for the current palette.",
        "Find the worst pairing in the grid.",
        "Use the text and background pickers to fix that specific pair and watch it update live.",
      ],
    },
    related: { tab: "accessibility", label: "Open Accessibility Lab" },
  },
  {
    id: "apca",
    title: "APCA and why contrast is being rethought",
    track: "access",
    level: "deep",
    minutes: 8,
    summary: "The newer contrast model, what it does differently, and why results sometimes disagree with WCAG.",
    sections: [
      {
        heading: "What the old ratio gets wrong",
        body: [
          "The WCAG 2 ratio treats all text as if it were the same. It does not know that light text on a dark background reads differently from dark text on a light background, even though everyone who has built a dark interface has noticed that it does.",
          "In practice, the old formula can pass pairings that look bad on a dark theme, and fail pairings that look fine. The disagreement is not subtle and it is well documented.",
        ],
      },
      {
        heading: "What APCA does differently",
        body: [
          "APCA produces a lightness contrast value, usually written as Lc, rather than a ratio. It accounts for polarity, meaning which color is the text and which is the background, and it is calibrated against actual reading performance rather than derived from luminance ratios.",
          "It also has a different set of thresholds that vary by text size and weight, so a heavier font genuinely needs less contrast rather than being shoehorned into two size buckets.",
        ],
        bullets: [
          "Lc 90 or above: excellent, suitable for the smallest text.",
          "Lc 75: a solid target for body copy.",
          "Lc 60: fine for larger text and headings.",
          "Lc 45: the floor for large, bold display text.",
          "Lc 30: the point below which text is effectively unreadable.",
        ],
      },
      {
        heading: "How to use both",
        body: [
          "The honest position is that neither is perfect and both are in use. Legal and contract work usually still refers to WCAG, so passing that is not optional in many contexts. APCA is a better predictor of whether something will actually be comfortable to read.",
          "The practical approach is to satisfy WCAG because you have to, and use APCA as a second opinion when a pairing passes on paper but looks wrong.",
        ],
      },
    ],
    keyPoints: [
      "The older ratio ignores polarity and text weight, which is why it disagrees with experience on dark themes.",
      "APCA returns an Lc value, with thresholds that shift by size and weight.",
      "Satisfy WCAG where it is required, and use APCA to catch pairings that pass but still read badly.",
    ],
    practice: {
      title: "See them disagree",
      steps: [
        "Open Accessibility Lab with a dark theme.",
        "Look at a pairing where WCAG passes and APCA looks weak, or the reverse.",
        "Open Algorithm Labs to compare the measurement methods side by side.",
      ],
    },
    related: { tab: "labs", label: "Compare the math" },
  },
  {
    id: "color-blindness",
    title: "Designing for color vision deficiency",
    track: "access",
    level: "working",
    minutes: 8,
    summary: "What people with each common condition actually see, and the one rule that fixes most problems.",
    sections: [
      {
        heading: "The conditions",
        body: [
          "Protanopia and deuteranopia reduce red and green sensitivity, and together they affect roughly one in twelve men and a much smaller fraction of women. Tritanopia affects blue and yellow and is far rarer. Achromatopsia, complete absence of color perception, is rarer still.",
          "The practical consequence is that red and green are frequently indistinguishable, and that yellow and blue remain a reliable axis. A palette built only on a red-green distinction will fail for a significant share of men.",
        ],
      },
      {
        heading: "The one rule that fixes most of it",
        body: [
          "Never let color carry meaning on its own. Add an icon, a label, a shape, a pattern, or a position. If the meaning survives having the color removed entirely, the design is safe for everyone.",
          "This is a stronger rule than it sounds. A form field with a red border is not enough. A red border plus an error icon plus the words is.",
        ],
      },
      {
        heading: "Where it goes wrong most often",
        body: [
          "Status indicators, form validation, chart series, and anything that uses a traffic-light convention. All four are places where red versus green is doing the work and nothing else is.",
          "Charts are the most common failure because they usually rely on legend colors alone. Labeling the series directly, or using clearly different lightness values, removes the dependency entirely.",
        ],
      },
      {
        heading: "Checking your work",
        body: [
          "Simulation is the fastest way to find the problems, and it is not a substitute for the rule above. Simulating tells you where the collisions are. Adding a second channel of information is what fixes them.",
          "Verynie's simulation is an approximation built on standard matrices, good for finding collisions and not a clinical model of any individual's vision.",
        ],
      },
    ],
    keyPoints: [
      "Red and green is the riskiest pairing, and it is also the most common convention.",
      "Never let color alone carry meaning. Add a shape, an icon or a label.",
      "Charts that rely on a legend alone are the most common failure.",
      "Simulation finds the collision; a second information channel fixes it.",
    ],
    practice: {
      title: "Break your own palette",
      steps: [
        "Open Accessibility Lab and turn on deuteranopia simulation.",
        "Find the pair of colors that collapse into each other.",
        "Open Health Report and see whether the same pair is flagged there.",
      ],
    },
    related: { tab: "accessibility", label: "Simulate color blindness" },
  },
  {
    id: "dark-mode",
    title: "Dark mode is not an inverted light mode",
    track: "access",
    level: "working",
    minutes: 7,
    summary: "Why flipping the colors produces something worse than either original, and what to change instead.",
    sections: [
      {
        heading: "Contrast needs to drop",
        body: [
          "Pure white text on pure black is the highest contrast a screen can produce, and it is uncomfortable for long reading. The bright pixels bleed into the dark ones, and thin letterforms look like they are vibrating.",
          "The usual fix is to lower both ends: a very dark grey rather than black for the background, and a light grey rather than white for the text. Aiming for around 12:1 instead of 21:1 is far more comfortable and still passes every threshold comfortably.",
        ],
      },
      {
        heading: "Saturated colors get louder",
        body: [
          "A vivid blue that reads as confident on a white background reads as glowing on a black one. The same hex has a much higher contrast ratio against dark, so colors that were fine become aggressive.",
          "The standard adjustment is to reduce saturation and raise lightness for the dark theme rather than reusing the light theme's values. This is why a proper dark theme has different hexes, not the same ones.",
        ],
      },
      {
        heading: "Elevation inverts",
        body: [
          "On light themes, raised surfaces are usually lighter or marked by shadow. On dark themes, shadows are nearly invisible, so elevation is communicated by making surfaces lighter than the background instead.",
          "That means a dark theme needs at least two surface levels above the canvas, and the steps between them are smaller than people usually expect.",
        ],
      },
      {
        heading: "Do not invert images or logos",
        body: [
          "Inverting a photograph produces something nobody wants. Logos and images either need a second dark-mode asset, or a container that keeps them on a neutral background.",
          "The same applies to illustrations and icons that depend on a light background to read.",
        ],
      },
    ],
    keyPoints: [
      "Aim for roughly 12:1, not the maximum 21:1, for dark-theme body text.",
      "Reduce saturation and raise lightness for brand colors in dark mode.",
      "Shadows do not read on dark backgrounds, so use lighter surfaces for elevation.",
      "Do not invert images and logos. Supply alternates or keep a neutral container.",
    ],
    practice: {
      title: "Build a proper dark theme",
      steps: [
        "Open Theme Studio with a light theme applied.",
        "Switch the mode to dark and watch which tokens change.",
        "Take the Graphite preset and adjust the two surface steps until elevation reads clearly.",
      ],
    },
    related: { tab: "themestudio", label: "Open Theme Studio" },
  },

  /* --------------------------------- print --------------------------------- */
  {
    id: "cmyk-basics",
    title: "What happens to your color on paper",
    track: "print",
    level: "working",
    minutes: 9,
    summary: "Ink limits, rich black, gamut, and the checks worth running before anything goes to press.",
    sections: [
      {
        heading: "Total ink coverage",
        body: [
          "Every ink laid down on paper has to dry. Lay down too much and the sheet stays wet, which causes set-off onto the next sheet, cracking along folds, and show-through from the reverse side. The practical ceiling is usually around 280 to 320 percent total coverage, depending on the press and the stock.",
          "Total coverage is the sum of the four ink percentages. A color with C80 M70 Y60 K50 is at 260 percent, which is fine. The same color with more of each starts to be a problem.",
        ],
      },
      {
        heading: "Rich black versus K-only black",
        body: [
          "Four-color process black built only from the K channel prints thin and slightly grey on large areas, because a single ink cannot lay down enough density to look truly black. Adding cyan, magenta and yellow underneath makes it denser and deeper. That combination is called rich black.",
          "A common recipe is roughly C60 M40 Y40 K100. The exact values depend on the press, so it is worth confirming with the printer. It is also worth knowing that rich black should not be used for small text or fine lines, because even tiny registration errors make them look blurry.",
        ],
      },
      {
        heading: "Gamut",
        body: [
          "Screens emit light and ink reflects it, so screens can produce more saturated colors than ink can. Vivid greens and bright cyans are the most common casualties, and oranges and purples also shift noticeably.",
          "The shift is not a mistake in your file. It is the ink running out of range. The usual approaches are to accept it, to deliberately choose a less extreme color that prints closer to intent, or to use a spot ink for the brand color when accuracy genuinely matters.",
        ],
      },
      {
        heading: "The pre-flight checklist",
        body: [
          "These are the checks that catch most real problems before money is spent on plates.",
        ],
        bullets: [
          "Total ink coverage under the ceiling your printer specifies.",
          "No pure black large areas. Use a rich black recipe instead.",
          "Fine text and thin lines in K only, never in rich black.",
          "Every brand color checked against the print gamut, with a documented fallback.",
          "A physical proof ordered before the full run.",
        ],
      },
    ],
    keyPoints: [
      "Total ink coverage above roughly 280 percent causes drying, cracking and show-through.",
      "Large black areas want a rich black recipe, not a single-channel black.",
      "Small text and fine lines should stay in K only to avoid registration blur.",
      "Screens show colors ink cannot reproduce. Decide your fallback on purpose.",
    ],
    practice: {
      title: "Run a pre-flight",
      steps: [
        "Put your brand colors into the active palette.",
        "Open Print Production and read the ink coverage and gamut risk for each one.",
        "Switch to the greyscale view to see how the same colors behave in a single-ink job.",
      ],
    },
    related: { tab: "print", label: "Open Print Production" },
  },
  {
    id: "greyscale-print",
    title: "Designing for black and white printing",
    track: "print",
    level: "working",
    minutes: 8,
    summary: "Most print in the world is single-color. What survives the conversion, and what disappears entirely.",
    sections: [
      {
        heading: "Most print is not four color",
        body: [
          "Receipts, invoices, contracts, internal documents, forms, packaging on kraft stock, and a large share of stationery run in one ink on one paper. If a design only works in full color, it does not work on a large fraction of the places it will be seen.",
          "Treating monochrome as a first-class output rather than an afterthought is one of the clearest differences between work that holds up and work that does not.",
        ],
      },
      {
        heading: "How a color becomes a grey",
        body: [
          "Grey conversion uses luminance, not an average of the channels, because the eye is much more sensitive to green than to blue. A bright yellow and a mid blue can have similar numeric values but convert to very different greys.",
          "The practical consequence is that two colors that look distinct in full color can convert to the same grey, and the distinction disappears completely. This is exactly the collision that the greyscale view is there to find.",
        ],
        example: {
          label: "Distinct in color, identical in grey",
          note: "The top pair looks different. The bottom shows what a mono printer does with them.",
          colors: ["#E11D48", "#2563EB"],
        },
      },
      {
        heading: "Grey is not one value",
        body: [
          "Black and white printing covers a continuous range, from paper white through every grey to solid black. That range is a usable palette on its own, and treating it as such is what makes a monochrome design look intentional rather than like a failed color one.",
          "A monochrome palette typically wants four or five clearly separated steps: a background, a mid grey, a dark grey for text, and black for emphasis. Separated by at least 15 to 20 percent in lightness, those steps read clearly even on poor paper.",
        ],
      },
      {
        heading: "What to check",
        body: ["Run these against any palette that will also be printed in one color."],
        bullets: [
          "Convert every color to grey and confirm no two are within a few percent of each other.",
          "Check that text and background still separate in grey, at the same 4.5:1 threshold.",
          "Decide whether the design still communicates when the hue is gone entirely.",
          "If two colors must stay distinct in mono, vary their lightness deliberately so the grey step does the work.",
        ],
      },
    ],
    keyPoints: [
      "Monochrome printing is the common case, not the edge case.",
      "Grey conversion is luminance-based, so hue-distant colors can convert to the same grey.",
      "Greys form a usable palette on their own if the steps are far enough apart.",
      "Vary lightness deliberately whenever a distinction must survive in mono.",
    ],
    practice: {
      title: "Find a collision",
      steps: [
        "Open Print Production and switch to the monochrome view.",
        "Look for two colors whose grey values sit close together.",
        "Change one of them in the palette so its monochrome value moves away, then re-check.",
      ],
    },
    related: { tab: "print", label: "Check mono output" },
  },
  {
    id: "media-and-finish",
    title: "Paper, coating and finish change everything",
    track: "print",
    level: "deep",
    minutes: 7,
    summary: "The same ink looks different on coated stock, uncoated stock, and kraft. Choosing the substrate is a color decision.",
    sections: [
      {
        heading: "Coated versus uncoated",
        body: [
          "Coated paper has a clay layer that stops ink soaking in. Colors stay brighter and more saturated, and fine detail holds up better. Uncoated paper absorbs ink, which causes the color to spread slightly and the result to look softer and slightly darker.",
          "For that reason, the same brand color often needs two defined values: one for coated stock and one for uncoated. This is standard practice in brand systems that print regularly.",
        ],
      },
      {
        heading: "Brightness and cast",
        body: [
          "Paper is never neutral white. A blue-white sheet makes colors look slightly cooler, a warm cream sheet makes them look warmer, and recycled stock often has a grey cast that mutes everything printed on it.",
          "The effect is strongest with light tints and pale colors, where the paper's own color is a large share of what the eye sees. Dark and saturated colors are affected much less.",
        ],
      },
      {
        heading: "Coatings and laminates",
        body: [
          "A matte varnish reduces contrast and gives a softer look. A gloss varnish or laminate increases contrast and saturation, and tends to make dark colors look deeper. A spot varnish applied over part of a design effectively creates a second visual layer.",
          "These are color decisions, because they change what the ink looks like, not only how the surface feels.",
        ],
      },
      {
        heading: "What this means for a palette",
        body: [
          "If a project prints on more than one substrate, each key color should be defined per substrate rather than assumed to be identical. Recording both values in the project notes is the difference between a brand system and a guess.",
          "The right time to make that decision is during palette design, not after the print run.",
        ],
      },
    ],
    keyPoints: [
      "Coated stock keeps colors bright. Uncoated absorbs ink and mutes them.",
      "Define separate values for coated and uncoated when both are used.",
      "Paper's own color matters most in pale tints.",
      "Matte and gloss finishes change apparent contrast and saturation.",
    ],
    related: { tab: "print", label: "Review print output" },
  },

  /* -------------------------------- systems -------------------------------- */
  {
    id: "naming-colors",
    title: "Naming colors so people can use them",
    track: "systems",
    level: "working",
    minutes: 7,
    summary: "Why blue-500 beats mediumBlue, and how naming affects whether a system actually gets used.",
    sections: [
      {
        heading: "Two ways to name",
        body: [
          "Descriptive names describe what a color is: blue-500, grey-200, red-600. Semantic names describe what a color does: background-surface, text-primary, danger.",
          "Both are needed, and they do different jobs. Descriptive names belong in the primitive layer, where the values are defined once. Semantic names belong in the token layer, where components refer to them. A component should almost never reference blue-500 directly, because that reference survives a rebrand and turns into a bug.",
        ],
      },
      {
        heading: "Why the numbers do not mean anything",
        body: [
          "In most systems the number in blue-500 is an index, not a lightness value. That is fine, and it is a common source of confusion when two systems get merged, because one system's 500 may be another's 300.",
          "If exact lightness matters, saying so in the documentation saves a lot of argument. If it does not, the index approach is simpler to maintain.",
        ],
      },
      {
        heading: "Semantic names should describe the job",
        body: [
          "Naming a token after where it appears is a common trap. button-blue tells you where it is used, not what it means, and the moment the button changes the name becomes a lie. Naming it primary-action, or action-primary, keeps the name valid.",
          "The same principle applies to layout: a color called sidebar-background breaks when the sidebar moves somewhere else.",
        ],
      },
      {
        heading: "A workable structure",
        body: ["Three layers keep most systems from collapsing into a mess."],
        bullets: [
          "Primitives: raw colors with descriptive names, defined once, rarely referenced directly.",
          "Semantic tokens: roles that reference primitives, like surface-raised or text-muted.",
          "Components: reference semantic tokens only, never primitives.",
        ],
      },
    ],
    keyPoints: [
      "Descriptive names for the raw layer, semantic names for the token layer.",
      "Components should reference the semantic layer, never a primitive directly.",
      "Name tokens after their job, not after where they currently appear.",
      "Numbers in names are usually indexes. Say so if exact values matter.",
    ],
    practice: {
      title: "Name your own set",
      steps: [
        "Open Color Roles and switch to the Design system preset.",
        "Rename each role with words that describe its job in your project.",
        "Export the set as CSS variables or design tokens and read the output.",
      ],
    },
    related: { tab: "brand", label: "Open Color Roles" },
  },
  {
    id: "theme-tokens",
    title: "Turning a design into a theme",
    track: "systems",
    level: "working",
    minutes: 6,
    summary: "How a theme maps onto the tokens an interface actually consumes, and how to build one that survives a rebrand.",
    sections: [
      {
        heading: "What a theme is",
        body: [
          "A theme is a complete set of values for the tokens an interface reads. In Verynie specifically, that is the seventeen tokens covering brand hues, surfaces, lines, text levels and status colors. Change any of them and the whole application updates in place.",
          "The important property is completeness. A theme that only defines two colors is a partial override, which is useful for a quick change and fragile as a shipped artifact.",
        ],
      },
      {
        heading: "Neutrals are the majority of the work",
        body: [
          "Two brand hues take a minute to choose. The eight or so neutral and text tokens take considerably longer, and they are what actually determines whether the result feels considered.",
          "Starting from a preset and adjusting is usually faster than starting from scratch, because the relationships between the surfaces are already sane. The work is then genuinely about taste rather than about fixing broken contrast.",
        ],
      },
      {
        heading: "Checking a theme",
        body: [
          "The theme check reports the six pairings that decide whether a theme is usable: body text on the canvas and on a surface, supporting text, small labels, text on the accent color, and the border visibility.",
          "A theme can look beautiful in the preview and fail three of those. Running the check before saving is the difference between a theme that gets used and one that gets abandoned after an hour.",
        ],
      },
      {
        heading: "Sharing a theme",
        body: [
          "Themes export as a small JSON file that carries every token plus the light or dark mode it belongs to. Importing one adds it to the gallery rather than applying it immediately, so an imported file never changes the interface without being asked.",
          "That also makes the file a reasonable thing to commit to a repository, since it diffs cleanly and the token names are readable.",
        ],
      },
    ],
    keyPoints: [
      "A theme is a full set of token values. Partial overrides are for quick changes, not for shipping.",
      "Neutrals take most of the effort and produce most of the quality.",
      "Six contrast pairings decide whether a theme is usable. Check them before saving.",
      "Exported theme files are readable JSON and diff well in version control.",
    ],
    practice: {
      title: "Build and ship a theme",
      steps: [
        "Open Theme Studio and start from a preset.",
        "Edit the surfaces and text tokens until the preview reads the way you want.",
        "Check the diagnostics, then save, export, and re-import the file to confirm it round-trips.",
      ],
    },
    related: { tab: "themestudio", label: "Open Theme Studio" },
  },
  {
    id: "scale-and-steps",
    title: "How many steps a color ramp needs",
    track: "systems",
    level: "working",
    minutes: 6,
    summary: "Enough steps to cover the use cases, few enough that people can remember which one to reach for.",
    sections: [
      {
        heading: "The usable range",
        body: [
          "Most systems settle somewhere between seven and eleven steps per hue. Fewer than seven and there are use cases the ramp cannot cover. More than eleven and nobody remembers what step six is for.",
          "The steps should also be perceptually even rather than mathematically even. Ten percent lightness intervals look increasingly cramped as you approach the dark end, because the eye is more sensitive to differences in dark tones.",
        ],
      },
      {
        heading: "What each step is for",
        body: [
          "The lightest steps are backgrounds and disabled states. The middle is where the actual brand color lives, usually called the 500 or 600. Darker steps are text, pressed states and borders.",
          "Deciding that mapping once removes a surprising amount of day-to-day debate, because the question becomes which step, not which color.",
        ],
      },
      {
        heading: "Perceptual evenness",
        body: [
          "A ramp generated by stepping HSL lightness evenly will look lumpy to most people. Perceptual spaces such as Oklab and CIE Lab distribute the same perceived difference across the steps, which is why professional digital ramps are usually built there.",
          "Verynie's perceptual modes shift work in those spaces. If a ramp looks subtly wrong and you cannot say why, this is usually the reason.",
        ],
      },
    ],
    keyPoints: [
      "Seven to eleven steps per hue is the practical range.",
      "Even perceptual steps beat even numeric steps.",
      "Decide what each step is for, once, and write it down.",
      "Lumpy ramps are usually a sign of HSL stepping where a perceptual space was needed.",
    ],
    practice: {
      title: "Compare two ramps",
      steps: [
        "Open Gradient Studio and build a five-stop single-hue ramp.",
        "Compare the sRGB preview against the Oklab preview.",
        "Open Algorithm Labs to see the same comparison across several hues at once.",
      ],
    },
    related: { tab: "labs", label: "Open Algorithm Labs" },
  },
  {
    id: "dataviz-color",
    title: "Color for charts",
    track: "systems",
    level: "working",
    minutes: 8,
    summary: "Categorical, sequential and diverging palettes, and why a brand palette usually fails as a chart palette.",
    sections: [
      {
        heading: "Three jobs, three kinds of palette",
        body: [
          "A categorical palette distinguishes things that have no order: regions, products, teams. The requirement is maximal distinguishability, and it should hold under color vision deficiency.",
          "A sequential palette encodes a value that goes from low to high, like temperature or density. The requirement is that equal steps in the data look like equal steps in the color, which means varying lightness monotonically.",
          "A diverging palette encodes a value with a meaningful middle, like a change, a surplus or a deficit. Lightness should rise toward each end, with a distinct neutral in the middle.",
        ],
      },
      {
        heading: "Why brand colors often fail",
        body: [
          "A brand palette is designed to look good as a group, which frequently means the colors sit at similar lightness and similar saturation. That is exactly the opposite of what a categorical chart needs, where colors must be distinguishable from each other at a glance and often in small areas.",
          "The usual compromise is to keep one or two brand colors as the leading members and add colors that are chosen for separation rather than for brand fit.",
        ],
      },
      {
        heading: "The rules that matter",
        body: ["A short list that catches most chart color problems."],
        bullets: [
          "Cap categorical palettes at around eight colors. Beyond that, colors stop being distinguishable.",
          "Vary lightness across categories, not only hue, so the palette survives color blindness and greyscale printing.",
          "Sequential palettes should change lightness monotonically, with hue drifts kept subtle.",
          "Diverging palettes need a genuinely neutral midpoint, not a pale version of one of the ends.",
          "Never rely on a legend alone. Label series directly wherever the chart allows it.",
        ],
      },
      {
        heading: "Checking a chart palette",
        body: [
          "Two checks catch most failures: run the palette under color blindness simulation, and convert it to greyscale. If any two series collapse in either check, the palette needs work before the chart ships.",
          "Verynie's chart palettes report a colorblind floor value that does exactly the first check, and the print screens handle the second.",
        ],
      },
    ],
    keyPoints: [
      "Categorical distinguishes, sequential orders, diverging shows a direction from a middle.",
      "Brand palettes usually fail as chart palettes because everything sits at similar lightness.",
      "Eight categories is the practical ceiling for a categorical palette.",
      "Check every chart palette in greyscale and under color blindness simulation.",
    ],
    practice: {
      title: "Generate and stress a chart palette",
      steps: [
        "Open Chart Palettes and generate a categorical set from a seed hue.",
        "Read the colorblind floor value.",
        "Convert the same set to greyscale in Print Production and look for collisions.",
      ],
    },
    related: { tab: "dataviz", label: "Open Chart Palettes" },
  },

  /* -------------------------------- science -------------------------------- */
  {
    id: "delta-e",
    title: "Delta-E, and what a number tells you",
    track: "science",
    level: "deep",
    minutes: 8,
    summary: "How color difference gets quantified, what the thresholds mean in practice, and which formula to trust.",
    sections: [
      {
        heading: "Distance in a perceptual space",
        body: [
          "Delta-E is the distance between two colors measured in a space designed so that equal numeric distance corresponds to roughly equal perceived difference. It exists because raw RGB distance is a poor predictor of whether two colors look different.",
          "Two colors can be far apart numerically in RGB and look nearly identical, and two others can be numerically close and look clearly different. Delta-E fixes that by measuring in CIE Lab or a similar space.",
        ],
      },
      {
        heading: "The thresholds that matter",
        body: ["These are the working numbers, not exact boundaries."],
        bullets: [
          "Under 1: not distinguishable except by instruments, and only side by side.",
          "1 to 2.3: the standard just-noticeable-difference boundary. Most people cannot see it without effort.",
          "2.3 to 10: visible at a glance, but still reads as two versions of one color.",
          "Above 10: reads as two different colors.",
          "Above 50: unrelated colors.",
        ],
      },
      {
        heading: "Which formula",
        body: [
          "Delta-E 76 is a plain Euclidean distance in Lab. It is fast and often good enough, and it overstates differences in saturated colors.",
          "Delta-E 2000 is the current standard, with corrections for lightness, chroma and hue that make it match perception much more closely. It is slower and worth it whenever accuracy matters, particularly when checking whether two brand colors are too close.",
        ],
      },
      {
        heading: "Where it is genuinely useful",
        body: [
          "Checking a rebrand, where the new color must be either clearly different or indistinguishable on purpose. Auditing a palette for redundancy, where two colors meant to be distinct have drifted toward each other. And print checking, where the distance between intended and achievable color tells you whether the difference will be noticed.",
          "It is much less useful for anything involving aesthetics. Delta-E can tell you two colors are far apart. It cannot tell you that either one was a good choice.",
        ],
      },
    ],
    keyPoints: [
      "Delta-E measures perceptual distance, not numeric RGB distance.",
      "Around 2.3 is the boundary most people can just notice; above 10 reads as a different color.",
      "Delta-E 2000 is the accurate formula. 76 is the fast approximation.",
      "It answers whether colors differ, never whether they are good.",
    ],
    practice: {
      title: "Audit for redundancy",
      steps: [
        "Open Similarity with a palette that has several similar colors.",
        "Find the pair with the lowest Delta-E.",
        "Open Algorithm Labs and compare Delta-E 76, 94 and 2000 for the same pair.",
      ],
    },
    related: { tab: "similarity", label: "Open Similarity" },
  },
  {
    id: "color-spaces",
    title: "sRGB, Display P3, and wide gamut",
    track: "science",
    level: "deep",
    minutes: 8,
    summary: "Which colors a screen can show, why the same hex looks different on different devices, and where P3 fits.",
    sections: [
      {
        heading: "What a color space defines",
        body: [
          "A color space defines three things: a set of primary colors, a white point, and a transfer function describing how numeric values map to light output. Two spaces can share the same hex value and produce visibly different colors, because the numbers mean different things in each.",
          "sRGB is the baseline and is defined for older, less capable displays. Practically every screen can show it, and it is the safe default for anything distributed online.",
        ],
      },
      {
        heading: "P3 and its siblings",
        body: [
          "Display P3 uses more saturated primaries, so it can show colors that simply do not exist in sRGB, mostly in the vivid greens, cyans and reds. Adobe RGB is a different, older wide-gamut space, mostly relevant in photography and print workflows.",
          "A color specified in P3 and viewed in an sRGB context will either be clipped toward the closest sRGB color or, if the pipeline is unaware, displayed incorrectly entirely.",
        ],
      },
      {
        heading: "The practical position",
        body: [
          "Define everything in sRGB for anything that ships broadly. It is the intersection of what nearly every device can show, which makes it the safest place to establish a brand color.",
          "P3 is best treated as an enhancement layer. Extend into it where the extra vividness genuinely helps, and confirm the sRGB fallback looks intentional. If the fallback is ugly, the P3 version is decoration rather than a color decision.",
        ],
      },
      {
        heading: "Why the same color looks different",
        body: [
          "Two screens showing the same hex can look different because of panel technology, calibration, brightness, and ambient light. The difference is often larger than the difference between two similar but distinct colors in a palette.",
          "This is the argument for not over-tuning a palette to a single display. Checking on a few devices and trusting the numbers beats chasing a perfect match on one.",
        ],
      },
    ],
    keyPoints: [
      "A color space defines primaries, a white point and a transfer function. The same hex means different things in each.",
      "sRGB is the safe baseline. P3 extends beyond it with more saturated primaries.",
      "Establish colors in sRGB, then extend into wide gamut as an enhancement with a good fallback.",
      "Panel and calibration differences can outweigh the difference between two similar colors.",
    ],
    related: { tab: "intelligence", label: "Inspect a color" },
  },
  {
    id: "luminance-and-lightness",
    title: "Luminance is not lightness",
    track: "science",
    level: "deep",
    minutes: 6,
    summary: "Two words that sound like synonyms and behave completely differently, and why it matters for contrast.",
    sections: [
      {
        heading: "The difference",
        body: [
          "Lightness in HSL is a coordinate in a model, defined so that 0 is black and 100 is white with the saturated hue at 50. It is a description of a position, and it does not claim to correspond to any particular amount of light.",
          "Relative luminance is a physical quantity, derived from the actual light a color emits after accounting for the eye's varying sensitivity across the spectrum. It is what contrast ratios are built on.",
        ],
      },
      {
        heading: "Why they diverge",
        body: [
          "Two colors can have the same HSL lightness and dramatically different luminance. A saturated yellow at 50 percent lightness is far brighter than a saturated blue at 50 percent lightness, because the eye is much more sensitive to yellow-green than to blue.",
          "This is why a palette of colors all set to the same lightness value still looks uneven, and why contrast checks sometimes fail for a pairing that looks fine.",
        ],
        example: {
          label: "Same lightness, different brightness",
          note: "All three sit near the middle of the HSL lightness range.",
          colors: ["#8080BF", "#80BF80", "#BF8080"],
        },
      },
      {
        heading: "What to do about it",
        body: [
          "When building a palette where colors need to feel equally prominent, match perceptual lightness rather than HSL lightness. Perceptual spaces such as Oklab make this straightforward, since their lightness axis is designed to correspond to perceived brightness.",
          "When checking readability, always use luminance, which is what the contrast ratio already does. Lightness values are for building. Luminance is for verifying.",
        ],
      },
    ],
    keyPoints: [
      "Lightness is a coordinate in a model. Luminance is a physical measurement.",
      "Equal HSL lightness does not mean equal perceived brightness.",
      "Build ramps in a perceptual space when colors need equal visual weight.",
      "Verifying readability always means luminance, which is what the contrast ratio uses.",
    ],
    related: { tab: "intelligence", label: "Compare two colors" },
  },

  /* -------------------------------- culture -------------------------------- */
  {
    id: "color-meaning",
    title: "What colors mean, and why the answer is always contextual",
    track: "culture",
    level: "starter",
    minutes: 7,
    summary: "Color symbolism is learned rather than innate, and it varies enough that assumption is a bad strategy.",
    sections: [
      {
        heading: "Learned, not built in",
        body: [
          "There is a persistent idea that color meanings are universal and hardwired. The evidence for that is weak. Almost all robust color association is learned, and it accumulates from the environment, from language, and from cultural convention.",
          "A useful check on any claim about color meaning is to ask who it came from. Much of the widely repeated guidance traces back to specific Western marketing literature from the mid twentieth century, which is presented as universal despite being quite particular.",
        ],
      },
      {
        heading: "Where cultures genuinely diverge",
        body: ["A handful of examples where the same color carries opposite or unrelated meanings."],
        bullets: [
          "White: purity and bridal in much of Europe and North America, mourning in parts of East Asia.",
          "Red: danger and urgency in Western contexts, celebration and good fortune in China, bridal in parts of South Asia.",
          "Green: growth and money in the West, and also the color of sacred association in several traditions, while having political associations elsewhere.",
          "Yellow: caution and optimism in many places, mourning in parts of Latin America, and a range of political meanings.",
          "Black: formal and premium in many markets, mourning in others, and inexpensive rather than expensive in some.",
        ],
      },
      {
        heading: "How to use this",
        body: [
          "The practical conclusion is not to memorize a table. It is to treat color meaning as a design input you should check rather than assume, particularly when a project crosses markets.",
          "Where a color will be the primary carrier of meaning, a five-minute conversation with someone from that context is worth more than any chart. Where the color is decorative, the risk is much lower and the effort is better spent elsewhere.",
        ],
      },
    ],
    keyPoints: [
      "Most color symbolism is learned, not innate.",
      "Much of the widely circulated guidance comes from one specific Western marketing tradition.",
      "White, red, green, yellow and black all carry meaning that flips between cultures.",
      "Check meaning with people from the market rather than assuming it.",
    ],
    practice: {
      title: "Read the differences",
      steps: [
        "Open Color Psychology and pick a hue family.",
        "Read the Western association, then the other regions listed beside it.",
        "Note where they contradict each other.",
      ],
    },
    related: { tab: "psychology", label: "Open Color Psychology" },
  },
  {
    id: "brand-color-history",
    title: "Why every bank is the same blue",
    track: "culture",
    level: "working",
    minutes: 7,
    summary: "Convergence in brand color is real, and it comes from a mix of psychology, fashion cycles and simple mimicry.",
    sections: [
      {
        heading: "The pattern",
        body: [
          "Look across industries and specific colors dominate. Banks and insurers are blue. Fast food is red and yellow. Health and wellness is green or teal. Luxury is black, white and one metallic. Sustainable products are green, to the point where the color has stopped carrying much information.",
          "The pattern is strong enough that a single unusual color in a category is immediately noticeable, which is exactly why challenger brands use it.",
        ],
      },
      {
        heading: "Why it happens",
        body: [
          "Three forces, roughly in order of strength. First, the category genuinely has an association that works, which is why blue does read as trustworthy in a financial context. Second, designers and agencies have preferred palettes in different eras, and those become the default option. Third, and strongest of all, competitors copy what is working.",
          "The third force is what produces the tight clusters. Once three banks are blue, blue starts to read as banking, and every fourth bank has to argue for anything else.",
        ],
      },
      {
        heading: "When to follow and when to break",
        body: [
          "Follow the convention when the color is doing functional work, such as signaling that something is safe, edible, or a warning. Breaking it there mostly causes confusion.",
          "Break it when the whole strategic point is to be distinguishable from the category. That is a deliberate position, and it needs the rest of the brand to support it rather than a color chosen alone.",
          "The failure mode in between is the most common one: a color that is neither convincingly conventional nor distinct, chosen because it tested well in isolation.",
        ],
      },
    ],
    keyPoints: [
      "Category color convergence is real and strong.",
      "It comes from genuine association, designer fashion cycles, and competitor copying.",
      "Follow the convention when the color carries functional meaning.",
      "Break it only as a deliberate strategic position, with the rest of the brand behind it.",
    ],
    related: { tab: "brand", label: "Open Brand Strategy" },
  },

  /* --------------------------------- tools --------------------------------- */
  {
    id: "tool-overview",
    title: "How the workspace is organized",
    track: "tools",
    level: "starter",
    minutes: 6,
    summary: "Six groups, one active palette, and the three or four screens that most work actually passes through.",
    sections: [
      {
        heading: "Start here",
        body: [
          "The sidebar is grouped rather than flat, because there are a lot of screens and an alphabetical list would be worse than useless. Start here holds the four screens most sessions begin with: the overview, color analysis, the palette itself, and extraction from an image.",
        ],
      },
      {
        heading: "One palette, everywhere",
        body: [
          "The dock at the bottom is the active palette. Every screen reads from it, and most screens can write back to it. That single source of truth is why you can extract colors from a photo, carry them into the gradient screen, and then send a two-color subset onward without copying anything by hand.",
          "Lock a swatch and it stops changing when you regenerate. In practice, locking two or three colors and regenerating the rest is how most palettes actually get made.",
        ],
      },
      {
        heading: "The groups",
        body: ["A quick map of what lives where."],
        bullets: [
          "Start here: overview, color analysis, palette studio, extraction.",
          "Design and produce: brand strategy, gradients, chart colors, typography, mockups, export.",
          "Check and compare: accessibility, similarity, algorithm labs, print, health report.",
          "Organize: projects, assets, history.",
          "Automate: the assistant, batch operations, workflows.",
          "Customize: theme studio, plugins. Learn: psychology and the academy.",
        ],
      },
      {
        heading: "Things worth knowing early",
        body: [
          "Everything saves automatically, in one workspace. There is no save button for the overall state, and the reset is in the settings menu if you want to start clean.",
          "Ctrl or Cmd+K opens a command palette that reaches every screen by name. Escape closes whatever is open. Ctrl or Cmd+Z undoes palette changes.",
        ],
      },
    ],
    keyPoints: [
      "The bottom dock is the active palette that every screen reads from.",
      "Locked swatches survive regeneration. Lock a few, regenerate the rest.",
      "Ctrl or Cmd+K reaches any screen by name.",
      "The whole workspace saves automatically.",
    ],
    related: { tab: "overview", label: "Go to the overview" },
  },
  {
    id: "tool-extraction",
    title: "Getting a palette out of an image",
    track: "tools",
    level: "working",
    minutes: 6,
    summary: "Two extraction methods, what each is good at, and why the same photo gives different answers.",
    sections: [
      {
        heading: "Frequency versus k-means",
        body: [
          "Frequency counting buckets every pixel into a quantized grid and reports the most common buckets. It is fast and it is good at finding the genuinely dominant colors, like the sky in a landscape.",
          "K-means clustering groups pixels by visual similarity in a perceptual space. It is slower and better at finding the colors that feel like the palette of the image, even when none of them occupy many pixels. It is usually the better choice for logos, illustrations and photos with a clear subject.",
        ],
      },
      {
        heading: "Thumbnail versus full resolution",
        body: [
          "By default extraction analyzes a small downscaled copy, which is fast and usually sufficient, since dominant colors survive downscaling well. It can miss small but visually important details, like a thin accent line in a logo.",
          "The full resolution option analyzes the original image natively. It is slower and catches the details, and it is worth using when the palette has to be accurate rather than merely representative.",
        ],
      },
      {
        heading: "Why results vary",
        body: [
          "The requested count changes the answer, because clustering into four groups and into eight groups produces different centroids. Asking for more colors does not reveal more of the truth, it partitions the same pixels more finely.",
          "So the number is a dial for granularity, not a measure of accuracy. Four to six usually gives the most useful starting point, and picking individual swatches from a higher count is a reasonable second pass.",
        ],
      },
    ],
    keyPoints: [
      "Frequency finds dominant pixels. K-means finds the colors that read as the image's palette.",
      "Thumbnail extraction is fast; full resolution catches small details like logo accents.",
      "The requested count changes the result. It is a granularity dial, not an accuracy setting.",
      "Four to six colors is usually the most useful starting point.",
    ],
    practice: {
      title: "Compare the two methods",
      steps: [
        "Open Extract and load an image with a clear subject.",
        "Run the perceptual method, then the frequency method, with the same count.",
        "Compare which one better captures what the image actually feels like.",
      ],
    },
    related: { tab: "extract", label: "Open Extract" },
  },
  {
    id: "tool-workflows",
    title: "Making the boring parts repeatable",
    track: "tools",
    level: "starter",
    minutes: 5,
    summary: "Workflows record a sequence of steps and replay them, which is useful exactly as often as you repeat yourself.",
    sections: [
      {
        heading: "The idea",
        body: [
          "A workflow is a saved sequence: generate a harmony, save the palette, apply a theme mode, export. Building one takes about a minute, and it pays for itself the second time you need the same sequence.",
          "The value is not automation for its own sake. It is that the tenth time you do something, you do it identically to the first time.",
        ],
      },
      {
        heading: "What the steps cover",
        body: ["The available steps map to the actions that come up repeatedly."],
        bullets: [
          "Generate a harmony from a base color and count.",
          "Regenerate unlocked colors, or shuffle them.",
          "Save the current palette under a name.",
          "Switch the interface between light and dark.",
          "Copy the palette out as CSS or JSON.",
          "Navigate directly to any screen.",
        ],
      },
      {
        heading: "Keeping them useful",
        body: [
          "Three or four steps is usually the sweet spot. Long macros become hard to reason about and hard to fix when something upstream changes.",
          "Name them after when you use them rather than what they do. Friday export tells you more than macro 3.",
        ],
      },
    ],
    keyPoints: [
      "Workflows make repeated sequences identical, not just faster.",
      "Three or four steps is a good length. Longer macros are harder to maintain.",
      "Name a workflow after when you use it.",
    ],
    related: { tab: "workflows", label: "Open Workflows" },
  },
  {
    id: "tool-ai",
    title: "Using the assistant well",
    track: "tools",
    level: "working",
    minutes: 6,
    summary: "What it is good at, what it is bad at, and how to run it entirely on your own machine.",
    sections: [
      {
        heading: "What it is for",
        body: [
          "The assistant sees the active palette and can propose changes to it. It is genuinely useful for the loose, descriptive requests that are hard to express as a rule: make this feel calmer, push the palette more premium, suggest a fourth color that fits.",
          "It is not a substitute for the checks. It will happily propose a palette that fails contrast, because it does not run the contrast math. It is a fast way to generate candidates, and every candidate still needs verifying.",
        ],
      },
      {
        heading: "Running it locally",
        body: [
          "Ollama and LM Studio are both supported. Neither sends anything off the machine and neither needs an API key, which makes them the sensible choice for anything confidential or for working offline.",
          "Local models vary a lot in how well they follow the instruction to reply with structured data. Larger models do this more reliably, and a failed parse usually means the model rambled before answering rather than that anything is broken.",
        ],
        bullets: [
          "Ollama: start the Ollama service, then list the installed models in Settings.",
          "LM Studio: start the local server from the app, then list the loaded models in Settings.",
          "Both accept a custom server address if the model is running on another machine on your network.",
        ],
      },
      {
        heading: "Getting better answers",
        body: [
          "Be specific about the direction rather than the color. Something should feel less corporate and more hand-made is a request a model can act on. Make it better is not.",
          "Ask for one change at a time. A model asked to simultaneously change hue, saturation, contrast and count will usually do several of those badly.",
        ],
      },
    ],
    keyPoints: [
      "Use it to generate candidates from description, then verify them with the real checks.",
      "Ollama and LM Studio both run entirely locally with no key.",
      "Describe the direction, not the color.",
      "One change per request produces noticeably better results.",
    ],
    practice: {
      title: "Run it locally",
      steps: [
        "Open the AI Assistant and switch the provider to Ollama or LM Studio.",
        "In Settings, list the available models and pick one.",
        "Ask for a single specific change to the active palette, then check the result in Accessibility Lab.",
      ],
    },
    related: { tab: "ai", label: "Open the assistant" },
  },
];

/* -------------------------------- glossary -------------------------------- */

export interface GlossaryTerm {
  term: string;
  category: string;
  def: string;
  detail?: string;
}

export const GLOSSARY: GlossaryTerm[] = [
  // Color models
  { term: "Hue", category: "Color models", def: "Position on the color wheel, measured 0 to 360 degrees.", detail: "Hue is the attribute that separates red from blue from green. Changing hue is the only one of the three properties that changes which color you are looking at, rather than how it appears." },
  { term: "Saturation", category: "Color models", def: "How strongly a hue is present. 0 percent is grey, 100 percent is the most vivid version.", detail: "Also called chroma in some contexts, though the two are not exactly interchangeable. Most interface design lives between 10 and 40 percent saturation." },
  { term: "Lightness", category: "Color models", def: "How close a color sits to black or white in HSL, not a physical measure of light.", detail: "Distinct from luminance, which is a physical quantity. Two colors with the same lightness can differ enormously in how bright they look." },
  { term: "Value", category: "Color models", def: "The HSV equivalent of lightness. Tops out at the most vivid version of a hue rather than at white.", detail: "HSV is often easier for picking colors in a picker, and HSL is often easier for reasoning about tints and shades." },
  { term: "Chroma", category: "Color models", def: "The intensity of a color relative to a neutral grey of the same lightness.", detail: "Used in CIE Lab and Oklch. Closely related to saturation but defined to be perceptually meaningful rather than a simple ratio." },
  { term: "RGB", category: "Color models", def: "Red, green and blue. An additive model for anything that emits light.", detail: "Adding more of each channel makes the result brighter. Full red, green and blue together produce white." },
  { term: "CMYK", category: "Color models", def: "Cyan, magenta, yellow and key. A subtractive model for ink.", detail: "Each ink absorbs part of the spectrum. The key channel exists because mixing the other three produces a muddy dark brown rather than a true black." },
  { term: "HSL and HSV", category: "Color models", def: "Two cylindrical ways to address the RGB cube, built around hue.", detail: "Neither is a separate color space. They are alternative coordinate systems for the same additive results, chosen because they are easier for people to reason about." },
  { term: "HEX", category: "Color models", def: "Six hexadecimal digits encoding a red, green and blue value.", detail: "An eight-digit form adds alpha. Widely supported in CSS and the most compact way to write a color in code." },
  { term: "Alpha", category: "Color models", def: "How opaque a color is, from fully transparent to fully solid.", detail: "Alpha is not a color property in the same sense as hue. It controls how much of whatever is behind shows through." },
  { term: "Gamut", category: "Color models", def: "The full range of colors a device or medium can produce.", detail: "A screen's gamut is generally larger than an ink's, which is the root cause of most screen-to-print color shifts." },
  { term: "Out of gamut", category: "Color models", def: "A color that a target device or medium cannot reproduce.", detail: "The color is not wrong, it simply cannot be shown. How the target handles it depends on the rendering intent." },
  { term: "Color space", category: "Color models", def: "A set of primaries, a white point and a transfer function defining what numbers mean.", detail: "The same hex value means different colors in different spaces. sRGB, Display P3 and Adobe RGB are the common ones." },
  { term: "sRGB", category: "Color models", def: "The baseline color space for the web. Supported by effectively every display.", detail: "Defined decades ago for less capable hardware, which is why wide-gamut spaces can show colors it cannot." },
  { term: "Display P3", category: "Color models", def: "A wider color space with more saturated primaries, common on modern displays.", detail: "Extends beyond sRGB mostly in vivid greens, cyans and reds. Best treated as an enhancement with a solid sRGB fallback." },

  // Harmony
  { term: "Complementary", category: "Harmony", def: "Two colors directly opposite each other on the wheel, 180 degrees apart.", detail: "The highest contrast of any hue relationship. Very effective in small areas and tiring across large ones." },
  { term: "Analogous", category: "Harmony", def: "Colors sitting next to each other on the wheel.", detail: "Naturally coherent and low risk. Prone to flatness unless lightness varies widely across the set." },
  { term: "Triadic", category: "Harmony", def: "Three colors evenly spaced 120 degrees apart.", detail: "Vibrant without the direct tension of a complementary pair. A good middle ground for playful and considered work." },
  { term: "Split complementary", category: "Harmony", def: "A base color plus the two neighbors of its complement.", detail: "Keeps most of the contrast of a complementary pair with less direct opposition." },
  { term: "Tetradic", category: "Harmony", def: "Four colors forming two complementary pairs.", detail: "Rich and difficult to balance. Works best when one color clearly dominates and the others are accents." },
  { term: "Square", category: "Harmony", def: "Four colors evenly spaced 90 degrees apart.", detail: "A specific, evenly weighted case of a tetradic scheme." },
  { term: "Monochromatic", category: "Harmony", def: "Variations in lightness and saturation of a single hue.", detail: "The safest of the classic rules and a common look for professional work. Risk of reading as a template." },
  { term: "Tint", category: "Harmony", def: "A hue mixed toward white.", detail: "Keeps the hue and increases lightness. The right move for hover states and light backgrounds." },
  { term: "Shade", category: "Harmony", def: "A hue mixed toward black.", detail: "Keeps the hue and decreases lightness. The right move for text and pressed states." },
  { term: "Tone", category: "Harmony", def: "A hue mixed toward grey, reducing saturation without much change in lightness.", detail: "The right move when a color is too loud but should remain recognizably that hue." },
  { term: "Color wheel", category: "Harmony", def: "A circular arrangement of hues used to reason about relationships.", detail: "There are several underlying models, which is why identical-sounding rules can produce slightly different colors in different tools." },

  // Accessibility
  { term: "Contrast ratio", category: "Accessibility", def: "A measure from 1:1 to 21:1 of the luminance difference between two colors.", detail: "Defined by WCAG. It is a threshold test rather than a smooth measure of readability, and it assumes solid colors." },
  { term: "WCAG", category: "Accessibility", def: "The Web Content Accessibility Guidelines, which set the contrast thresholds most projects are held to.", detail: "4.5:1 for body text at AA, 3:1 for large text and interface components, 7:1 at AAA." },
  { term: "APCA", category: "Accessibility", def: "A perceptual contrast algorithm intended to eventually replace the WCAG 2 ratio.", detail: "Produces an Lc value that accounts for polarity and text weight, which the older ratio does not." },
  { term: "Relative luminance", category: "Accessibility", def: "The physical brightness of a color, weighted for the eye's sensitivity across the spectrum.", detail: "Green contributes far more than blue. This weighting is why luminance and HSL lightness disagree." },
  { term: "Color vision deficiency", category: "Accessibility", def: "Reduced ability to distinguish certain hues. Red-green forms are the most common.", detail: "Affects roughly one in twelve men and a much smaller proportion of women. The fix is never to let color carry meaning alone." },
  { term: "Protanopia", category: "Accessibility", def: "Reduced red sensitivity, one of the two common red-green conditions.", detail: "Reds appear darker and less saturated, and red-green distinctions weaken." },
  { term: "Deuteranopia", category: "Accessibility", def: "Reduced green sensitivity, the most common color vision condition.", detail: "Red, orange, yellow and green shift toward each other and can become hard to separate." },
  { term: "Tritanopia", category: "Accessibility", def: "Reduced blue sensitivity, affecting blue and yellow distinctions.", detail: "Much rarer than the red-green forms." },
  { term: "Achromatopsia", category: "Accessibility", def: "Complete absence of color perception.", detail: "Rare, and the clearest argument for varying lightness rather than relying on hue." },
  { term: "Focus indicator", category: "Accessibility", def: "The visible mark showing which control currently has keyboard focus.", detail: "Needs 3:1 against its surroundings, and removing it is one of the most common accessibility failures on the web." },
  { term: "Scrim", category: "Accessibility", def: "A translucent layer placed behind text to guarantee contrast over a variable background.", detail: "The standard solution for text over images and gradients." },
  { term: "Just noticeable difference", category: "Accessibility", def: "The smallest color difference most people can detect, around 2.3 in Delta-E.", detail: "Used as the boundary between effectively identical and visibly different." },

  // Color science
  { term: "CIE Lab", category: "Color science", def: "A color space designed so equal numeric distance corresponds to roughly equal perceived difference.", detail: "Not perfectly uniform in practice, which is why Delta-E 2000 exists as a refinement." },
  { term: "Oklab", category: "Color science", def: "A modern perceptual color space designed to fix several weaknesses of CIE Lab.", detail: "Particularly good at preserving hue during blending, which makes it an excellent choice for gradients." },
  { term: "Oklch", category: "Color science", def: "The cylindrical form of Oklab, expressed as lightness, chroma and hue.", detail: "Useful for gradients that travel around the hue wheel at constant lightness." },
  { term: "Delta-E", category: "Color science", def: "The numeric distance between two colors in a perceptual space.", detail: "Below 2.3 is effectively identical, above 10 reads as a different color, above 50 is unrelated." },
  { term: "Delta-E 76", category: "Color science", def: "The original Delta-E, a plain Euclidean distance in Lab.", detail: "Fast, and it overstates differences between saturated colors." },
  { term: "Delta-E 2000", category: "Color science", def: "The current standard color difference formula, with corrections for lightness, chroma and hue.", detail: "Slower than 76 and considerably more accurate, particularly for saturated colors." },
  { term: "Color temperature", category: "Color science", def: "The perceived warmth or coolness of a color, loosely tied to hue.", detail: "Orange and red read warm, blue and cyan read cool. Green and purple are ambiguous and depend on context." },
  { term: "White point", category: "Color science", def: "The color treated as neutral white in a given color space.", detail: "D50 is standard in print, D65 in screens. This difference is one of the reasons colors shift between the two." },
  { term: "Metamerism", category: "Color science", def: "Two colors that match under one light source and not under another.", detail: "A classic problem in print matching, particularly with neutrals and with colors on different substrates." },
  { term: "Simultaneous contrast", category: "Color science", def: "The way a surrounding color changes how a color appears.", detail: "The same grey looks lighter on black and darker on white. A common cause of palettes that look fine in isolation and wrong in place." },
  { term: "Chromatic adaptation", category: "Color science", def: "The eye's adjustment to the color of the ambient light.", detail: "Why a white page still looks white under warm indoor lighting." },
  { term: "Perceptual uniformity", category: "Color science", def: "The property of a color space where equal numeric steps produce equal perceived steps.", detail: "RGB and HSL are not perceptually uniform, which is why naive ramps look uneven." },

  // Print
  { term: "Ink coverage", category: "Print", def: "The sum of the four CMYK ink percentages for a color.", detail: "Above roughly 280 to 320 percent, drying, cracking and show-through become real risks. The exact ceiling depends on press and stock." },
  { term: "Rich black", category: "Print", def: "A black built from all four inks rather than only the key channel.", detail: "A common recipe is around C60 M40 Y40 K100. Never use it for small text, where registration errors blur the result." },
  { term: "K-only black", category: "Print", def: "A black built from the key channel alone.", detail: "Correct for small text and fine lines. Looks thin and grey over large solid areas." },
  { term: "Registration", category: "Print", def: "The alignment of the separate ink plates as they print.", detail: "Small misalignments are invisible in large areas and obvious in fine detail, which is why fine text stays in one channel." },
  { term: "Spot color", category: "Print", def: "A single premixed ink used instead of, or alongside, the four process inks.", detail: "The usual answer when brand color accuracy genuinely matters and process CMYK cannot reach it." },
  { term: "Substrate", category: "Print", def: "The material being printed on.", detail: "Coated, uncoated, kraft and recycled stocks all change the apparent color of the same ink." },
  { term: "Coated stock", category: "Print", def: "Paper with a clay coating that keeps ink near the surface.", detail: "Colors stay brighter and more saturated, and fine detail holds better." },
  { term: "Uncoated stock", category: "Print", def: "Paper without a coating, so ink soaks in.", detail: "Colors appear softer, slightly darker and slightly less saturated." },
  { term: "Proof", category: "Print", def: "A physical sample produced before the full run.", detail: "The only reliable way to see how a job will look, since a screen preview cannot simulate the substrate." },
  { term: "Greyscale conversion", category: "Print", def: "Turning a color into the grey it would print as.", detail: "Based on luminance rather than a channel average, so hue-distant colors can convert to nearly the same grey." },
  { term: "Halftone", category: "Print", def: "Simulating continuous tone with a pattern of dots.", detail: "The mechanism by which any greyscale or color image prints at all. Finer screens hold more detail." },
  { term: "Bleed", category: "Print", def: "Color extended past the trim line so small cutting errors do not leave white edges.", detail: "Not a color decision, but a frequent cause of reprints." },

  // Design systems
  { term: "Design token", category: "Design systems", def: "A named value that describes a job rather than a specific color.", detail: "The point is that the name stays valid when the value changes, which is what makes theming and rebranding possible." },
  { term: "Semantic color", category: "Design systems", def: "A color named after what it is for, such as text-muted or surface-raised.", detail: "Preferred over descriptive names in the layer that components reference." },
  { term: "Primitive color", category: "Design systems", def: "A raw color with a descriptive name, like blue-500.", detail: "Defined once and referenced by semantic tokens, rather than used directly by components." },
  { term: "Ramp", category: "Design systems", def: "A series of steps across one hue.", detail: "Typically seven to eleven steps, spanning light backgrounds through to text and borders." },
  { term: "Theme", category: "Design systems", def: "A complete set of token values for an interface.", detail: "Partial overrides are useful for quick changes and fragile as a shipped artifact." },
  { term: "Dark mode", category: "Design systems", def: "A theme built for dark backgrounds.", detail: "Not an inversion of a light theme. Contrast should be lower, saturation reduced and elevation communicated by lightening surfaces." },
  { term: "Elevation", category: "Design systems", def: "The visual indication that a surface sits above another.", detail: "Shadows on light themes, lighter surfaces on dark themes." },
  { term: "Neutral", category: "Design systems", def: "A low-saturation color, including greys, browns and dusty tones.", detail: "Neutrals occupy most of the area in most interfaces, so they set the overall temperature of a design." },

  // Data
  { term: "Categorical palette", category: "Data", def: "Colors that distinguish items with no inherent order.", detail: "Optimized for distinguishability, including under color vision deficiency. Around eight colors is the practical ceiling." },
  { term: "Sequential palette", category: "Data", def: "Colors encoding a value that runs low to high.", detail: "Lightness should change monotonically so equal data steps look like equal color steps." },
  { term: "Diverging palette", category: "Data", def: "Colors encoding a value with a meaningful midpoint.", detail: "Lightness rises toward both ends, with a distinct neutral in the middle." },
  { term: "Colorblind floor", category: "Data", def: "The smallest color difference remaining in a palette under color blindness simulation.", detail: "A single number summarizing whether a chart palette will survive the most common conditions." },

  // Tools
  { term: "Harmony", category: "Verynie", def: "A generated set of colors derived from a base color and a relationship rule.", detail: "Verynie offers ten rules, from complementary through to shades, tints and tones." },
  { term: "Active palette", category: "Verynie", def: "The set of colors in the dock at the bottom of the window.", detail: "Every screen reads from it, and most can write back to it." },
  { term: "Lock", category: "Verynie", def: "Marking a swatch so it survives regeneration.", detail: "Locking two or three colors and regenerating the rest is the most common way palettes actually get made." },
  { term: "Role", category: "Verynie", def: "A named job for a color, such as primary, background or danger.", detail: "The same hex can hold different roles in different projects, and a role can hold any hex." },
  { term: "Theme Studio", category: "Verynie", def: "The screen that edits the interface's own seventeen tokens.", detail: "Themes save, export and import as small JSON files that diff cleanly in version control." },
  { term: "Color Explorer", category: "Verynie", def: "A drill-down browser of named colors, organized by family and tone.", detail: "Built for working backwards from a direction rather than forwards from a hex." },
];
