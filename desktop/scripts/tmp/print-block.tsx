/* ============================== tab: print production ============================== */

/**
 * Media and press profiles.
 *
 * These are simplified models, not ICC profiles. Each one captures the handful
 * of effects that decide whether a color survives a given process: how much
 * ink the paper drinks, how much the dot spreads, and what the total ink
 * ceiling is before drying and cracking become real problems. Real numbers
 * vary by press and by stock, so every one of them says so.
 */
const PRINT_SUBSTRATES = [
  { id: "coated-gloss", label: "Coated gloss", absorb: 0.06, dotGain: 0.10, inkLimit: 320, note: "Ink stays on the surface. Colors read brightest and most saturated here." },
  { id: "coated-matte", label: "Coated matte", absorb: 0.10, dotGain: 0.12, inkLimit: 310, note: "Almost the saturation of gloss with noticeably less glare. A common default for books." },
  { id: "uncoated", label: "Uncoated", absorb: 0.22, dotGain: 0.18, inkLimit: 280, note: "Ink soaks in, so everything softens and darkens slightly. Expect muted results." },
  { id: "recycled", label: "Recycled / kraft", absorb: 0.30, dotGain: 0.20, inkLimit: 260, note: "The stock's own color shows through, which cools or warms everything printed on it." },
  { id: "newsprint", label: "Newsprint", absorb: 0.42, dotGain: 0.28, inkLimit: 240, note: "Very porous and fast to yellow. Detail and saturation both suffer badly." },
  { id: "vinyl", label: "Vinyl / signage", absorb: 0.05, dotGain: 0.08, inkLimit: 330, note: "Non-porous, so ink sits on top and stays vivid. Needs a curing step to stay that way." },
  { id: "textile", label: "Textile / screen print", absorb: 0.35, dotGain: 0.24, inkLimit: 300, note: "Fabric pulls ink into the weave. Fine detail fills in and colors read darker." },
  { id: "laser", label: "Mono laser", absorb: 0.18, dotGain: 0.16, inkLimit: 240, note: "Single-color toner on plain paper. Greys are built entirely from dot density." },
];

const PRINT_OUTPUT_MODES = [
  { id: "process", label: "Process color", hint: "Four-color CMYK, the standard commercial print setup." },
  { id: "mono", label: "Black and white", hint: "One ink, every grey from that ink's dot density. Most of the world's print runs this way." },
  { id: "duotone", label: "Duotone", hint: "Two inks, usually a dark and a light, blended to build a richer range than a single ink can." },
  { id: "spot", label: "Spot accent", hint: "One premixed brand ink plus single-channel black for everything else." },
];

/** Simulates what the ink does on a given stock, without pretending to be an ICC profile. */
function simulateOnSubstrate(hex, substrate, outputMode) {
  if (outputMode === "mono") return toGrayscale(hex, 1 + substrate.dotGain);
  const softened = mixInSpace(hex, toGrayscale(hex), substrate.absorb, "oklab");
  if (outputMode === "duotone") return mixInSpace(softened, toGrayscale(softened), 0.35, "oklab");
  // Dot gain darkens midtones slightly without touching the extremes much.
  const { h, s, l } = hexToHsl(softened);
  const gain = substrate.dotGain * 100 * (l > 8 && l < 92 ? Math.sin((l / 100) * Math.PI) : 0);
  return hslToHex({ h, s: clamp(s + substrate.absorb * 8, 0, 100), l: clamp(l - gain * 0.35, 0, 100) });
}

/** Findings that only make sense when two or more colors are on the sheet together. */
function printCollisions(colors, mode) {
  const out = [];
  const greys = colors.map((c) => ({ hex: c.hex, grey: toGrayscale(c.hex), ink: grayscaleInk(c.hex) }));
  for (let i = 0; i < greys.length; i++) {
    for (let j = i + 1; j < greys.length; j++) {
      const a = greys[i];
      const b = greys[j];
      const delta = Math.abs(a.ink - b.ink);
      if (delta < 4) {
        out.push({
          a: a.hex, b: b.hex, delta,
          note: `These two convert to within ${delta.toFixed(1)} percent of the same grey, so a single-ink job will not separate them.`,
        });
      }
    }
  }
  return out;
}

function PrintProductionTab({ colors, pushToast }) {
  const t = useT();
  const [outputMode, setOutputMode] = useState("process");
  const [substrateId, setSubstrateId] = useState("coated-matte");
  const [inkLimit, setInkLimit] = useState(null);
  const [showHalftone, setShowHalftone] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const substrate = PRINT_SUBSTRATES.find((s) => s.id === substrateId) || PRINT_SUBSTRATES[1];
  const limit = inkLimit ?? substrate.inkLimit;
  const riskTone = { low: "success", moderate: "warning", high: "danger" };

  const rows = useMemo(() => colors.map((c) => {
    const rgb = hexToRgb(c.hex);
    const cmyk = rgbToCmyk(rgb);
    const coverage = inkCoverage(cmyk);
    const grey = toGrayscale(c.hex);
    const greyInk = grayscaleInk(c.hex);
    return {
      id: c.id,
      hex: c.hex,
      cmyk,
      coverage,
      overLimit: coverage > limit,
      richBlack: richBlackAdvice(c.hex),
      risk: gamutRisk(c.hex),
      safeVariant: gamutRisk(c.hex) !== "low" ? printSafeVariant(c.hex) : null,
      grey,
      greyInk,
      simulated: simulateOnSubstrate(c.hex, substrate, outputMode),
    };
  }), [colors.map((c) => c.hex).join(","), substrateId, outputMode, limit]);

  const collisions = useMemo(() => printCollisions(colors, outputMode), [colors.map((c) => c.hex).join(","), outputMode]);

  const monoRamp = useMemo(() => {
    const sorted = [...colors].map((c) => grayscaleInk(c.hex)).sort((a, b) => a - b);
    return sorted;
  }, [colors.map((c) => c.hex).join(",")]);

  const tooManyInk = rows.filter((r) => r.overLimit).length;
  const highRisk = rows.filter((r) => r.risk === "high").length;

  const buildSpecSheet = () => {
    const lines = [];
    lines.push("# Print specification sheet");
    lines.push("");
    lines.push(`Output mode: ${PRINT_OUTPUT_MODES.find((m) => m.id === outputMode).label}`);
    lines.push(`Substrate: ${substrate.label}`);
    lines.push(`Ink limit applied: ${limit} percent total coverage`);
    lines.push(`Generated: ${new Date().toISOString()}`);
    lines.push("");
    lines.push("## Colors");
    lines.push("");
    lines.push("| Hex | C | M | Y | K | Total | Grey | Mono ink | Risk |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
    rows.forEach((r) => {
      lines.push(
        `| ${r.hex} | ${r.cmyk.c.toFixed(0)} | ${r.cmyk.m.toFixed(0)} | ${r.cmyk.y.toFixed(0)} | ${r.cmyk.k.toFixed(0)} | ${r.coverage.toFixed(0)}% | ${r.grey} | ${r.greyInk.toFixed(0)}% | ${r.risk} |`
      );
    });
    lines.push("");
    if (collisions.length > 0) {
      lines.push("## Monochrome collisions");
      lines.push("");
      collisions.forEach((c) => lines.push(`- ${c.a} and ${c.b}: ${c.delta.toFixed(1)} percent apart in grey.`));
      lines.push("");
    }
    lines.push("## Notes");
    lines.push("");
    lines.push(`- ${substrate.note}`);
    if (tooManyInk > 0) lines.push(`- ${tooManyInk} color(s) exceed the ${limit} percent ink ceiling for this stock.`);
    if (highRisk > 0) lines.push(`- ${highRisk} color(s) carry high gamut risk in CMYK.`);
    lines.push("- Always request a physical proof before a production run. These figures are general guidance, not a press profile.");
    return lines.join("\n");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Print Production Engine</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>Will this survive print?</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            Ink coverage, rich black, gamut risk, and the single-ink case, which is how most print in the world is
            actually produced. Not every job is four colors, so black and white output and the full range of greys
            are treated here as a first-class result rather than a fallback.
          </p>
        </div>
        <Btn variant="subtle" icon={FileDown} onClick={() => { downloadTextFile("verynie-print-spec.md", buildSpecSheet(), "text/markdown"); pushToast("Spec sheet saved", "check"); }}>
          Spec sheet
        </Btn>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-4 min-w-0">
          {rows.map((r) => {
            const isOpen = expanded === r.id;
            return (
              <Panel key={r.id} noPad>
                <div className="flex items-center gap-4 p-4 flex-wrap">
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-14 h-14 rounded-xl" style={{ background: r.hex, border: `1px solid ${t.borderSoft}` }} title="As designed" />
                    <div className="w-14 h-14 rounded-xl relative overflow-hidden" style={{ border: `1px solid ${t.borderSoft}` }} title={`Simulated on ${substrate.label}`}>
                      <div className="absolute inset-0" style={{ background: r.simulated }} />
                      {showHalftone && (
                        <div
                          className="absolute inset-0"
                          style={{
                            backgroundImage: `radial-gradient(circle, rgba(0,0,0,${0.18 + substrate.dotGain}) 28%, transparent 30%)`,
                            backgroundSize: `${Math.max(3, Math.round(9 - substrate.dotGain * 22))}px ${Math.max(3, Math.round(9 - substrate.dotGain * 22))}px`,
                          }}
                        />
                      )}
                    </div>
                    <div className="w-14 h-14 rounded-xl" style={{ background: r.grey, border: `1px solid ${t.borderSoft}` }} title="Converted to grey" />
                  </div>

                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[13px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{r.hex}</span>
                      {outputMode === "process" && <Pill tone={riskTone[r.risk]}>{r.risk === "low" ? "Print-safe" : r.risk === "moderate" ? "Moderate gamut risk" : "High gamut risk"}</Pill>}
                      {r.overLimit && <Pill tone="danger" icon={AlertTriangle}>Ink {r.coverage.toFixed(0)}%</Pill>}
                      <Pill tone="default">Grey {r.greyInk.toFixed(0)}%</Pill>
                    </div>
                    <div className="text-[11.5px] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                      C{r.cmyk.c.toFixed(0)} M{r.cmyk.m.toFixed(0)} Y{r.cmyk.y.toFixed(0)} K{r.cmyk.k.toFixed(0)} · {r.coverage.toFixed(0)}% total coverage
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: t.surface2, maxWidth: 260 }}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${clamp((r.coverage / Math.max(limit + 80, 1)) * 100, 0, 100)}%`, background: r.overLimit ? t.danger : t.success }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {r.safeVariant && (
                      <div className="text-center">
                        <div className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>Safer alt</div>
                        <div className="w-9 h-9 rounded-lg mx-auto" style={{ background: r.safeVariant, border: `1px solid ${t.borderSoft}` }} title={r.safeVariant} />
                      </div>
                    )}
                    <IconBtn icon={isOpen ? ChevronUp : ChevronDown} title="Details" size={28} onClick={() => setExpanded(isOpen ? null : r.id)} />
                  </div>
                </div>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-2.5" style={{ borderTop: `1px solid ${t.borderSoft}`, paddingTop: 12 }}>
                    <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                      On {substrate.label}, this color is expected to land around {r.simulated}. {substrate.note} Dot gain for this
                      stock is about {Math.round(substrate.dotGain * 100)} percent, so fine detail will fill in slightly more than the file suggests.
                    </p>
                    {outputMode !== "mono" && r.risk !== "low" && (
                      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                        Vivid, highly saturated colors in the green through blue range are the ones most likely to shift toward
                        duller tones in CMYK. The suggested alternative trades a little saturation for print stability.
                      </p>
                    )}
                    {outputMode !== "mono" && r.overLimit && (
                      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                        Total ink coverage above {limit} percent risks slow drying, cracking along folds, or show-through on this
                        stock. Lower the K channel or lighten the mix, and confirm the ceiling with your printer.
                      </p>
                    )}
                    {r.richBlack && <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{r.richBlack}</p>}
                    <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                      In a single-ink job this becomes a {r.greyInk.toFixed(0)} percent dot, printed as {r.grey}. Two colors only
                      collide in mono when their dot percentages sit within a few points of each other.
                    </p>
                  </div>
                )}
              </Panel>
            );
          })}

          <Panel
            title="Single-ink ramp"
            eyebrow="Your palette reduced to the one thing a black and white printer can lay down"
          >
            <div className="flex rounded-lg overflow-hidden mb-3" style={{ border: `1px solid ${t.borderSoft}` }}>
              {[...colors]
                .map((c) => ({ hex: c.hex, ink: grayscaleInk(c.hex) }))
                .sort((a, b) => a.ink - b.ink)
                .map((c, i) => (
                  <div key={i} className="flex-1 h-16 relative" style={{ background: toGrayscale(c.hex) }} title={`${c.hex} becomes ${c.ink.toFixed(0)} percent ink`}>
                    {showHalftone && (
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage: `radial-gradient(circle, rgba(0,0,0,0.3) 30%, transparent 32%)`,
                          backgroundSize: `${Math.max(3, Math.round(10 - (c.ink / 100) * 7))}px ${Math.max(3, Math.round(10 - (c.ink / 100) * 7))}px`,
                        }}
                      />
                    )}
                  </div>
                ))}
            </div>
            <div className="text-[10.5px] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
              {monoRamp.map((v) => `${v.toFixed(0)}%`).join("   ")}
            </div>
            {collisions.length === 0 ? (
              <Pill tone="success" icon={Check}>Every color keeps its own grey step</Pill>
            ) : (
              <div className="space-y-2">
                {collisions.map((c, i) => (
                  <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: t.surface2 }}>
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: c.a }} />
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: toGrayscale(c.a) }} />
                    <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>and</span>
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: c.b }} />
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: toGrayscale(c.b) }} />
                    <span className="text-[11.5px] flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{c.note}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Output">
            <div className="space-y-1.5 mb-4">
              {PRINT_OUTPUT_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setOutputMode(m.id)}
                  className="w-full text-left px-2.5 py-2 rounded-lg"
                  style={{ background: outputMode === m.id ? t.surface2 : "transparent", border: `1px solid ${outputMode === m.id ? t.border : "transparent"}` }}
                >
                  <div className="text-[12px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{m.label}</div>
                  <div className="text-[10.5px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{m.hint}</div>
                </button>
              ))}
            </div>

            <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Substrate</div>
            <Select value={substrateId} onChange={(v) => { setSubstrateId(v); setInkLimit(null); }} options={PRINT_SUBSTRATES.map((s) => ({ id: s.id, label: s.label }))} style={{ width: "100%" }} />
            <p className="text-[11px] leading-relaxed mt-2" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{substrate.note}</p>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Ink ceiling</span>
                <span className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{limit}%</span>
              </div>
              <input type="range" min={200} max={360} value={limit} onChange={(e) => setInkLimit(Number(e.target.value))} className="w-full" />
              <button onClick={() => setInkLimit(null)} className="text-[10.5px] mt-1.5" style={{ color: t.accent, fontFamily: FONT_BODY, background: "none", border: "none", padding: 0, cursor: "pointer" }}>
                Use the recommendation for {substrate.label}
              </button>
            </div>

            <label className="flex items-center gap-2 mt-4 cursor-pointer">
              <input type="checkbox" checked={showHalftone} onChange={(e) => setShowHalftone(e.target.checked)} />
              <span className="text-[12px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>Show halftone dots</span>
            </label>
          </Panel>

          <Panel title="Where this applies" eyebrow="Print is not the only fixed-output medium">
            <div className="space-y-2.5">
              {[
                { label: "Documents and forms", body: "Usually one ink. Greys do all the work, so the ramp matters more than any hue." },
                { label: "Packaging", body: "Often two or three spot inks on kraft. The substrate's own color is part of the palette." },
                { label: "Signage and vinyl", body: "Non-porous and vivid. Colors hold better than on paper, and last longer outdoors." },
                { label: "Textile", body: "Ink follows the weave. Fine lines fill in, so bold shapes and flat colors survive best." },
                { label: "Engraving and cutting", body: "Monochrome by definition. Value separation is the only thing that communicates anything." },
                { label: "Fax and photocopy", body: "Still the test many legal documents quietly have to pass. Run the mono check for anything contractual." },
              ].map((row, i) => (
                <div key={i}>
                  <div className="text-[12px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{row.label}</div>
                  <div className="text-[11px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{row.body}</div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Pre-flight" eyebrow="The checks worth running before anything goes to press">
            <div className="space-y-2">
              {[
                { label: "Ink coverage within the ceiling", ok: tooManyInk === 0, detail: tooManyInk === 0 ? "Every color is under the limit for this stock." : `${tooManyInk} color(s) exceed ${limit} percent.` },
                { label: "Gamut risk reviewed", ok: highRisk === 0, detail: highRisk === 0 ? "Nothing is far outside CMYK." : `${highRisk} color(s) will shift noticeably.` },
                { label: "Monochrome separation holds", ok: collisions.length === 0, detail: collisions.length === 0 ? "No two colors collapse to the same grey." : `${collisions.length} pair(s) collide in single-ink output.` },
                { label: "Text stays in one channel", ok: true, detail: "Keep small text and thin lines in K only, so registration errors cannot blur them." },
                { label: "Physical proof ordered", ok: false, detail: "No screen preview can stand in for a real proof on the real stock." },
              ].map((row, i) => (
                <div key={i} className="flex items-start gap-2.5 py-1.5" style={{ borderTop: i > 0 ? `1px solid ${t.borderSoft}` : "none" }}>
                  <span className="mt-[3px] shrink-0">
                    {row.ok ? <Check size={13} style={{ color: t.success }} /> : <CircleDot size={13} style={{ color: t.warning }} />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{row.label}</div>
                    <div className="text-[10.5px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{row.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
