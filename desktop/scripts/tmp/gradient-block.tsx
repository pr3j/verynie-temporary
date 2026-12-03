/* ============================== tab: gradient studio ============================== */

/* A faint noise overlay, used to break up visible banding on wide, smooth
   ramps. The exact same trick video and print workflows use. */
const GRADIENT_NOISE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/></filter><rect width='140' height='140' filter='url(%23n)' opacity='0.55'/></svg>")`;

/** Keeps the blend-midpoint array the same length as the gaps between stops. */
function resizeHints(hints: number[], count: number): number[] {
  const out = hints.slice(0, count);
  while (out.length < count) out.push(0.5);
  return out;
}

/** The color a ramp shows at a given percentage, sampled as finely as needed. */
function colorAtPosition(spec: GradientSpec, pos: number): string {
  const samples = sampleGradient(sortedStops(spec), 101, spec.space);
  return samples[clamp(Math.round(pos), 0, 100)] || samples[0] || "#888888";
}

const GRADIENT_EXPORT_FORMATS = [
  { id: "css", label: "CSS" },
  { id: "tailwind", label: "Tailwind" },
  { id: "scss", label: "SCSS" },
  { id: "svg", label: "SVG" },
  { id: "json", label: "JSON" },
];

/**
 * The stop editor. Handles are draggable, clicking the empty part of the bar
 * drops a new stop in at that exact color, and the selected stop gets its own
 * row of controls below.
 */
function GradientStopBar({ spec, onChange, selectedId, onSelect }) {
  const t = useT();
  const barRef = useRef(null);
  const dragRef = useRef(null);
  const sorted = sortedStops(spec);
  const previewCss = buildGradientCss(spec);

  const posFromEvent = (e) => {
    const rect = barRef.current.getBoundingClientRect();
    return clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
  };

  const startDrag = (stop) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = stop.id;
    onSelect(stop.id);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const moveDrag = (e) => {
    if (!dragRef.current) return;
    const pos = posFromEvent(e);
    onChange({ ...spec, stops: sorted.map((s) => (s.id === dragRef.current ? { ...s, pos } : s)) });
  };
  const endDrag = () => { dragRef.current = null; };

  const addStopAt = (e) => {
    if (e.target !== e.currentTarget) return;
    const pos = posFromEvent(e);
    const hex = colorAtPosition(spec, pos);
    const stop = makeStop(hex, pos, 1);
    const next = [...sorted, stop].sort((a, b) => a.pos - b.pos);
    const insertAt = next.findIndex((s) => s.id === stop.id);
    const hints = [...spec.hints];
    hints.splice(Math.max(0, insertAt - 1), 0, 0.5);
    onChange({ ...spec, stops: next, hints: resizeHints(hints, next.length - 1) });
    onSelect(stop.id);
  };

  return (
    <div>
      <div
        ref={barRef}
        onClick={addStopAt}
        className="h-14 rounded-xl mb-4 relative cursor-copy"
        style={{ background: previewCss, border: `1px solid ${t.borderSoft}` }}
        title="Click anywhere on the ramp to add a stop there"
      >
        {spec.dither && (
          <div className="absolute inset-0 rounded-xl pointer-events-none" style={{ backgroundImage: GRADIENT_NOISE, opacity: 0.25, mixBlendMode: "overlay" }} />
        )}
      </div>

      <div className="relative h-6 mb-4">
        {sorted.map((s) => (
          <button
            key={s.id}
            onPointerDown={startDrag(s)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="absolute -translate-x-1/2 top-0 w-4 h-4 rounded-full touch-none cursor-ew-resize"
            style={{
              left: `${s.pos}%`,
              background: s.hex,
              opacity: s.alpha >= 0.999 ? 1 : 0.55 + s.alpha * 0.45,
              border: selectedId === s.id ? `2px solid ${t.accent}` : `2px solid ${t.surface}`,
              boxShadow: "0 1px 4px rgba(0,0,0,0.4)",
            }}
            title={`${s.hex} at ${s.pos.toFixed(1)}%`}
          />
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap mb-4">
        <Btn size="sm" variant="subtle" icon={MoveHorizontal} onClick={() => onChange({ ...spec, stops: distributeStops(sorted) })}>Even spacing</Btn>
        <Btn size="sm" variant="subtle" icon={ArrowDownUp} onClick={() => onChange({ ...spec, stops: reverseStops(sorted), hints: [...spec.hints].reverse() })}>Reverse</Btn>
        <Btn size="sm" variant="subtle" icon={ArrowLeftRight} onClick={() => onChange({ ...spec, stops: normalizeStops(sorted) })}>Fit to 0-100</Btn>
        <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{spec.stops.length} stops</span>
      </div>

      <div className="space-y-1.5">
        {sorted.map((s, i) => (
          <div
            key={s.id}
            onClick={() => onSelect(s.id)}
            className="flex items-center gap-2.5 p-2 rounded-xl"
            style={{ background: selectedId === s.id ? t.surface2 : "transparent", border: `1px solid ${selectedId === s.id ? t.border : "transparent"}` }}
          >
            <AdvancedColorPicker
              value={s.hex}
              swatches={sorted.map((x) => x.hex)}
              size={26} rounded="rounded-lg"
              title={`Stop ${i + 1}`}
              onChange={(hex) => onChange({ ...spec, stops: sorted.map((x) => (x.id === s.id ? { ...x, hex } : x)) })}
            />
            <input
              type="number" min={0} max={100} step={0.5}
              value={Number(s.pos.toFixed(1))}
              onChange={(e) => onChange({ ...spec, stops: sorted.map((x) => (x.id === s.id ? { ...x, pos: clamp(Number(e.target.value), 0, 100) } : x)) })}
              className="w-16 px-1.5 py-1 rounded-md text-[11.5px] outline-none"
              style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
            />
            <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>%</span>
            <div className="flex items-center gap-2 flex-1 min-w-[130px]">
              <span className="text-[10px] uppercase tracking-wide shrink-0" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Alpha</span>
              <input
                type="range" min={0} max={100} value={Math.round(s.alpha * 100)}
                onChange={(e) => onChange({ ...spec, stops: sorted.map((x) => (x.id === s.id ? { ...x, alpha: Number(e.target.value) / 100 } : x)) })}
                className="flex-1"
              />
              <span className="text-[10.5px] w-8 text-right" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{Math.round(s.alpha * 100)}</span>
            </div>
            <IconBtn
              icon={Trash2} title="Remove this stop" size={24} danger
              disabled={spec.stops.length <= 2}
              onClick={(e) => {
                e.stopPropagation();
                if (spec.stops.length <= 2) return;
                const next = sorted.filter((x) => x.id !== s.id);
                onChange({ ...spec, stops: next, hints: resizeHints(spec.hints, next.length - 1) });
                onSelect(next[0]?.id || null);
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function GradientTab({ colors, pushToast }) {
  const t = useT();
  const [spec, setSpec] = useState(() => makeSpec(colors.map((c) => c.hex)));
  const [selectedId, setSelectedId] = useState(null);
  const [format, setFormat] = useState("css");
  const [previewMode, setPreviewMode] = useState("fill");
  const [showText, setShowText] = useState(false);
  const [glass, setGlass] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [sampleCount, setSampleCount] = useState(6);

  const colorKey = colors.map((c) => c.hex).join(",");
  useEffect(() => {
    const next = makeSpec(colors.map((c) => c.hex));
    setSpec((prev) => ({ ...prev, stops: next.stops, hints: next.hints }));
    setSelectedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorKey]);

  const sorted = sortedStops(spec);
  const gradientCss = buildGradientCss(spec);
  const advice = useMemo(() => analyzeGradient(spec), [JSON.stringify(spec.stops), spec.space, JSON.stringify(spec.hints), spec.type, spec.angle]);
  const bands = useMemo(() => visibleBandCount(spec), [JSON.stringify(spec.stops), spec.space]);
  const monoCss = useMemo(() => buildGradientCss(grayscaleSpec(spec)), [JSON.stringify(spec.stops), spec.space]);
  const samples = useMemo(() => paletteFromGradient(spec, sampleCount), [JSON.stringify(spec.stops), spec.space, sampleCount]);

  const exportText = () => {
    switch (format) {
      case "tailwind": return buildTailwindClass(spec);
      case "scss": return buildScss(spec);
      case "svg": return buildGradientSvg(spec);
      case "json": return buildJson(spec);
      default: return buildGradientDeclaration(spec);
    }
  };
  const text = exportText();

  const setHint = (index, value) => {
    const hints = [...spec.hints];
    hints[index] = value;
    setSpec({ ...spec, hints });
  };
  const applyEasingToAll = (value) => setSpec({ ...spec, hints: new Array(Math.max(1, sorted.length - 1)).fill(value) });

  const isRadial = spec.type.includes("radial");
  const isConic = spec.type.includes("conic");

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Gradient Engine</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>Gradient Studio</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            Six gradient types, six interpolation spaces, per-gap blend midpoints, per-stop transparency and export
            to CSS, Tailwind, SCSS, SVG or JSON. The preview and the exported code are generated from the same data,
            so they always agree.
          </p>
        </div>
        <Btn variant="subtle" icon={SwatchBook} onClick={() => setShowPresets(true)}>Presets</Btn>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {GRADIENT_TYPES.map((g) => (
          <button
            key={g.id}
            onClick={() => setSpec({ ...spec, type: g.id as GradientType })}
            title={g.hint}
            className="px-3 py-1.5 rounded-lg text-[12px]"
            style={{
              background: spec.type === g.id ? t.accent : t.surface2,
              color: spec.type === g.id ? t.onAccent : t.textSecondary,
              border: `1px solid ${spec.type === g.id ? t.accent : t.borderSoft}`,
              fontFamily: FONT_BODY,
            }}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${t.border}` }}>
            <div className="h-80 relative" style={{ background: gradientCss }}>
              {spec.dither && (
                <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: GRADIENT_NOISE, opacity: 0.28, mixBlendMode: "overlay" }} />
              )}
              {glass && (
                <div className="absolute inset-6 rounded-2xl" style={{ background: "rgba(255,255,255,0.14)", backdropFilter: "blur(18px)", border: "1px solid rgba(255,255,255,0.35)" }} />
              )}
              {showText && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                  <div className="text-[26px] font-bold mb-1" style={{ color: advice.textColor, fontFamily: FONT_DISPLAY }}>Overlay headline</div>
                  <p className="text-[12.5px] max-w-xs" style={{ color: advice.textColor, opacity: 0.85, fontFamily: FONT_BODY }}>
                    Worst-case contrast on this ramp is {advice.worstContrast.toFixed(2)}:1.
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 px-3 py-2 flex-wrap" style={{ background: t.surface, borderTop: `1px solid ${t.borderSoft}` }}>
              <span className="text-[10.5px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Preview</span>
              <SegButton
                options={[{ id: "fill", label: "Fill" }, { id: "wheel", label: "Wheel" }, { id: "card", label: "Card" }]}
                value={previewMode} onChange={setPreviewMode}
              />
              <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} /> Text sample
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                <input type="checkbox" checked={glass} onChange={(e) => setGlass(e.target.checked)} /> Glass panel
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                <input type="checkbox" checked={spec.dither} onChange={(e) => setSpec({ ...spec, dither: e.target.checked })} /> Dither
              </label>
            </div>
          </div>

          {previewMode === "wheel" && (
            <Panel title="Rendered as a wheel" eyebrow="The ramp swept around a full circle">
              <div className="h-52 rounded-2xl" style={{ background: gradientCss, borderRadius: "50%", border: `1px solid ${t.borderSoft}` }} />
            </Panel>
          )}
          {previewMode === "card" && (
            <Panel title="Applied to a card" eyebrow="A realistic surface with real content on top">
              <div className="rounded-2xl p-6" style={{ background: gradientCss, border: `1px solid ${t.borderSoft}` }}>
                <div className="text-[11px] font-semibold mb-2" style={{ color: advice.textColor, opacity: 0.8, fontFamily: FONT_MONO }}>
                  FEATURED
                </div>
                <div className="text-[20px] font-semibold mb-2" style={{ color: advice.textColor, fontFamily: FONT_DISPLAY }}>Everything here is one gradient</div>
                <p className="text-[12.5px] max-w-md mb-4" style={{ color: advice.textColor, opacity: 0.86, fontFamily: FONT_BODY }}>
                  The card background, the label and the button all read from the same ramp. Text color was picked
                  automatically from the worst case contrast across the whole thing.
                </p>
                <span className="inline-block px-4 py-2 rounded-xl text-[12.5px] font-medium" style={{ background: advice.textColor, color: advice.textColor === "#FFFFFF" ? "#0A0D14" : "#FFFFFF", fontFamily: FONT_BODY }}>
                  Get started
                </span>
              </div>
            </Panel>
          )}

          <Panel title="Stops" eyebrow="Drag a handle, click the ramp to add one, or edit the row">
            <GradientStopBar spec={spec} onChange={setSpec} selectedId={selectedId} onSelect={setSelectedId} />
          </Panel>

          {sorted.length > 2 && (
            <Panel title="Blend midpoints" eyebrow="Where the change between each pair of stops actually happens">
              <div className="space-y-3">
                {sorted.slice(0, -1).map((s, i) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 w-28 shrink-0">
                      <div style={{ width: 14, height: 14, borderRadius: 4, background: s.hex, border: `1px solid ${t.borderSoft}` }} />
                      <ArrowRight size={11} style={{ color: t.textTertiary }} />
                      <div style={{ width: 14, height: 14, borderRadius: 4, background: sorted[i + 1].hex, border: `1px solid ${t.borderSoft}` }} />
                    </div>
                    <input
                      type="range" min={10} max={90} value={Math.round((spec.hints[i] ?? 0.5) * 100)}
                      onChange={(e) => setHint(i, Number(e.target.value) / 100)}
                      className="flex-1"
                    />
                    <span className="text-[11px] w-10 text-right" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{Math.round((spec.hints[i] ?? 0.5) * 100)}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {HINT_EASINGS.map((e) => (
                  <Btn key={e.id} size="sm" variant="subtle" title={e.hint} onClick={() => applyEasingToAll(e.value)}>{e.label}</Btn>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Monochrome check" eyebrow="What the same ramp does in a one-ink job">
            <div className="h-12 rounded-xl mb-2" style={{ background: monoCss, border: `1px solid ${t.borderSoft}` }} />
            <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              Grey conversion uses luminance, so two stops that look clearly different in color can land on nearly
              the same grey. If this bar loses a distinction you need, change the lightness of one of the stops.
            </p>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Geometry">
            <div className="space-y-4">
              {(spec.type === "linear" || isConic) && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{isConic ? "Start angle" : "Angle"}</span>
                    <span className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{spec.angle} deg</span>
                  </div>
                  <input type="range" min={0} max={360} value={spec.angle} onChange={(e) => setSpec({ ...spec, angle: Number(e.target.value) })} className="w-full" />
                  {!isConic && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {LINEAR_DIRECTIONS.map((d) => (
                        <button
                          key={d.id} onClick={() => setSpec({ ...spec, angle: d.angle })}
                          className="px-2 py-1 rounded-md text-[10.5px]"
                          style={{ background: spec.angle === d.angle ? t.surface2 : "transparent", color: t.textTertiary, border: `1px solid ${t.borderSoft}`, fontFamily: FONT_MONO }}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(isRadial || isConic) && (
                <>
                  <div>
                    <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Center</div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <div className="text-[10px] mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>X {spec.centerX}%</div>
                        <input type="range" min={-20} max={120} value={spec.centerX} onChange={(e) => setSpec({ ...spec, centerX: Number(e.target.value) })} className="w-full" />
                      </div>
                      <div className="flex-1">
                        <div className="text-[10px] mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Y {spec.centerY}%</div>
                        <input type="range" min={-20} max={120} value={spec.centerY} onChange={(e) => setSpec({ ...spec, centerY: Number(e.target.value) })} className="w-full" />
                      </div>
                    </div>
                  </div>
                  {isRadial && (
                    <>
                      <div>
                        <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Shape</div>
                        <SegButton options={RADIAL_SHAPES} value={spec.radialShape} onChange={(v) => setSpec({ ...spec, radialShape: v })} />
                      </div>
                      <div>
                        <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Size</div>
                        <Select value={spec.radialSize} onChange={(v) => setSpec({ ...spec, radialSize: v })} options={RADIAL_SIZES} style={{ width: "100%" }} />
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </Panel>

          <Panel title="Interpolation" eyebrow="How the blend travels between stops">
            <div className="space-y-1.5">
              {GRADIENT_SPACES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSpec({ ...spec, space: s.id as InterpSpace })}
                  className="w-full text-left px-2.5 py-2 rounded-lg"
                  style={{ background: spec.space === s.id ? t.surface2 : "transparent", border: `1px solid ${spec.space === s.id ? t.border : "transparent"}` }}
                >
                  <div className="text-[12px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{s.label}</div>
                  <div className="text-[10.5px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{s.hint}</div>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10.5px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Precision</span>
              <input
                type="range" min={0} max={3} value={spec.precision}
                onChange={(e) => setSpec({ ...spec, precision: Number(e.target.value) })}
                className="flex-1"
              />
              <span className="text-[11px] w-12 text-right" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{spec.precision} dp</span>
            </div>
            <p className="text-[10.5px] mt-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              Browsers always blend in sRGB, so a perceptual space is written out as sampled micro-stops. That makes
              the exported string longer and exactly matches what you see above.
            </p>
          </Panel>

          <Panel title="Reading the ramp">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>Safe text color</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{advice.textColor}</span>
                  <div style={{ width: 18, height: 18, borderRadius: 5, background: advice.textColor, border: `1px solid ${t.borderSoft}` }} />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>Worst contrast</span>
                <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{advice.worstContrast.toFixed(2)}:1</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>Stop evenness</span>
                <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{Math.round(advice.evenness)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>Visible bands</span>
                <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{bands}</span>
              </div>
              <p className="text-[11.5px] leading-relaxed pt-1.5" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{advice.note}</p>
              {bands < 12 && !advice.flat && (
                <p className="text-[11px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                  Few visible bands suggests the ramp changes slowly. Adding a touch of dither will keep large areas
                  from banding.
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title="Palette from this ramp"
            action={<Btn size="sm" variant="subtle" icon={Copy} onClick={() => { copyToClipboard(samples.join("\n")); pushToast("Sampled colors copied", "check"); }}>Copy</Btn>}
          >
            <div className="flex items-center gap-2 mb-2.5">
              <input type="range" min={3} max={12} value={sampleCount} onChange={(e) => setSampleCount(Number(e.target.value))} className="flex-1" />
              <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{sampleCount} colors</span>
            </div>
            <div className="flex rounded-lg overflow-hidden mb-2" style={{ border: `1px solid ${t.borderSoft}` }}>
              {samples.map((hex, i) => <div key={i} className="flex-1 h-9" style={{ background: hex }} title={hex} />)}
            </div>
            <div className="text-[10.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{samples.join("  ")}</div>
          </Panel>

          <Panel
            title="Export"
            action={<IconBtn icon={Copy} title="Copy" onClick={() => { copyToClipboard(text); pushToast("Copied", "check"); }} />}
          >
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {GRADIENT_EXPORT_FORMATS.map((f) => (
                <button
                  key={f.id} onClick={() => setFormat(f.id)}
                  className="px-2.5 py-1 rounded-md text-[11px]"
                  style={{ background: format === f.id ? t.accent : t.surface2, color: format === f.id ? t.onAccent : t.textSecondary, border: `1px solid ${format === f.id ? t.accent : t.borderSoft}`, fontFamily: FONT_MONO }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <pre className="text-[10.5px] rounded-lg p-2.5 whitespace-pre-wrap break-all max-h-44 overflow-y-auto" style={{ background: t.surface2, color: t.textPrimary, fontFamily: FONT_MONO }}>{text}</pre>
            <div className="flex gap-2 mt-2.5">
              <Btn
                size="sm" variant="primary" icon={Download} full
                onClick={() => downloadDataUrl("verynie-gradient.png", renderGradientToDataUrl(spec, 1200, 1200))}
              >
                Save as PNG
              </Btn>
            </div>
            {format === "svg" && isConic && (
              <p className="text-[10.5px] mt-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                SVG has no conic gradient, so this exports a linear approximation. Use the CSS output when the sweep
                direction matters.
              </p>
            )}
          </Panel>
        </div>
      </div>

      {showPresets && (
        <ModalShell onClose={() => setShowPresets(false)} width={620}>
          <div className="p-5">
            <h3 className="text-[15px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>Gradient presets</h3>
            <p className="text-[12px] mb-4" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              Starting points built from real palettes. Applying one replaces the current stops and geometry.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GRADIENT_PRESETS.map((p) => {
                const spec2 = specFromPreset(p);
                return (
                  <button
                    key={p.id}
                    onClick={() => { setSpec({ ...spec2, dither: spec.dither, precision: spec.precision }); setSelectedId(null); setShowPresets(false); pushToast(`${p.name} applied`, "check"); }}
                    className="text-left rounded-xl overflow-hidden"
                    style={{ border: `1px solid ${t.borderSoft}` }}
                  >
                    <div className="h-16" style={{ background: buildGradientCss(spec2) }} />
                    <div className="p-2.5">
                      <div className="text-[12.5px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{p.name}</div>
                      <div className="text-[11px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{p.blurb}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
