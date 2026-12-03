/* ============================== brand brief (the reverse direction) ==============================

   The panels below answer "what does this palette say?". This answers the
   question people actually walk in with: "I want it to say this, so what
   should the palette be?". Pick an archetype, a suitability, or both at once,
   and the same six dimensions get searched in the other direction.

   The search is step by step on purpose. World, then family, then tone, then
   the colors themselves, each level showing only its own best fit, so the
   answer arrives in pieces small enough to judge.
   ============================================================================== */

function BrandBrief({ dispatch, pushToast }) {
  const t = useT();
  const [archetypeId, setArchetypeId] = useState("");
  const [industryId, setIndustryId] = useState("");
  const [mode, setMode] = useState("combos");
  const [path, setPath] = useState([]);

  const weights = useMemo(() => briefWeights(archetypeId || null, industryId || null), [archetypeId, industryId]);
  const target = useMemo(() => (weights ? briefTarget(weights) : null), [weights]);
  const solos = useMemo(() => (weights ? rankSolos(weights, 80) : []), [weights]);
  const combos = useMemo(
    () => (weights ? rankCombos(weights, solos.slice(0, 44), generateHarmonyPalette, 12) : []),
    [weights, solos]
  );

  // Changing the brief invalidates wherever you had walked to.
  useEffect(() => { setPath([]); }, [archetypeId, industryId]);

  const node = path.length ? findNode(path[path.length - 1]) : null;
  const chain = useMemo(() => path.map((id) => findNode(id)).filter(Boolean), [path]);
  const level = node ? (node.children || []) : COLOR_ROOT;
  const isColorLevel = level.length > 0 && level.every((c) => !c.children || c.children.length === 0);
  const ranked = useMemo(() => {
    if (!weights || !node) return [];
    return collectLeavesUnique(node)
      .map((l) => ({ id: l.id, name: l.name, hex: l.hex, score: fitOf(l.hex, weights) }))
      .sort((a, b) => b.score - a.score);
  }, [node, weights]);

  const pick = (hex, name) => pushToast(`${name || hex} sent to the inspector`, "check");
  const addSolo = (hex, name) => {
    dispatch({ type: "APPEND_MANY", colors: [hex] });
    pushToast(`${name || hex} added to the palette`, "check");
  };
  const loadCombo = (combo) => {
    dispatch({ type: "REPLACE_ALL", colors: combo.colors });
    pushToast("Combo loaded into the active palette", "check");
  };
  const addCombo = (combo) => {
    dispatch({ type: "APPEND_MANY", colors: combo.colors });
    pushToast(`${combo.colors.length} colors added to the palette`, "check");
  };

  const quickBriefs = [
    { label: "Ruler in luxury", a: "ruler", i: "luxury" },
    { label: "Sage in finance", a: "sage", i: "finance" },
    { label: "Jester for kids", a: "jester", i: "kids" },
    { label: "Caregiver in wellness", a: "caregiver", i: "health" },
    { label: "Explorer in creative", a: "explorer", i: "entertainment" },
  ];

  return (
    <Panel
      eyebrow="The other direction"
      title="You pick the brief, the engine finds the colors"
      action={weights ? (
        <Btn size="sm" variant="subtle" icon={X} onClick={() => { setArchetypeId(""); setIndustryId(""); }}>Clear brief</Btn>
      ) : null}
    >
      <p className="text-[12px] leading-relaxed mb-4 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        Normally the palette comes first and the archetype is inferred from it. Flip it around: choose the archetype,
        the suitability, or both, and every one of the named colors gets scored against the brief you just set.
      </p>

      <div className="grid sm:grid-cols-2 gap-3 mb-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Archetype</div>
          <Select
            value={archetypeId}
            onChange={setArchetypeId}
            options={[{ id: "", label: "Any archetype" }, ...ARCHETYPES.map((a) => ({ id: a.id, label: a.name }))]}
            style={{ width: "100%" }}
          />
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Suitability</div>
          <Select
            value={industryId}
            onChange={setIndustryId}
            options={[{ id: "", label: "Any suitability" }, ...INDUSTRIES.map((i) => ({ id: i.id, label: i.name }))]}
            style={{ width: "100%" }}
          />
        </div>
      </div>

      {!weights && (
        <div className="rounded-xl p-4" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
          <div className="text-[12.5px] mb-2.5" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
            Pick at least one above, or start from one of these.
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickBriefs.map((q) => (
              <button
                key={q.label}
                onClick={() => { setArchetypeId(q.a); setIndustryId(q.i); }}
                className="px-2.5 py-1.5 rounded-lg text-[11.5px]"
                style={{ background: t.surface, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {target && (
        <>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
            What that brief is asking for
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-5">
            {DIM_ORDER.map((d) => (
              <div key={d} className="rounded-lg px-2.5 py-2" style={{ background: t.surface2 }}>
                <div className="text-[9.5px] uppercase tracking-wide mb-1.5 truncate" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{DIM_LABEL[d]}</div>
                <div className="h-1.5 rounded-full overflow-hidden mb-1.5" style={{ background: t.surface }}>
                  <div className="h-full rounded-full" style={{ width: `${target[d]}%`, background: `linear-gradient(90deg, ${t.primary}, ${t.accent})` }} />
                </div>
                <div className="text-[10.5px]" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{target[d]}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <SegButton
              options={[{ id: "combos", label: "Combos" }, { id: "solos", label: "Single colors" }]}
              value={mode}
              onChange={setMode}
            />
            <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {mode === "combos"
                ? `${combos.length} sets ranked by how well the whole set reads`
                : `${solos.length} colors ranked one at a time, then walked down by family`}
            </span>
          </div>

          {mode === "combos" ? (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
              {combos.map((combo) => (
                <BriefComboCard
                  key={combo.id}
                  combo={combo}
                  onPick={(hex, name) => pick(hex, name)}
                  onLoad={() => loadCombo(combo)}
                  onAddAll={() => addCombo(combo)}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                  The twelve best single colors
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                  {solos.slice(0, 12).map((c) => (
                    <BriefColorTile key={c.id} item={c} onPick={() => pick(c.hex, c.name)} onAdd={() => addSolo(c.hex, c.name)} />
                  ))}
                </div>
              </div>

              <div className="rounded-xl p-3.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <CrumbButton label="Every color" active={!node} onSelect={() => setPath([])} />
                  {chain.map((b, i) => (
                    <span key={b.id} className="flex items-center gap-1.5">
                      <ChevronRight size={12} style={{ color: t.textTertiary }} />
                      <CrumbButton label={b.name} hex={b.hex} active={i === chain.length - 1} onSelect={() => setPath(path.slice(0, i + 1))} />
                    </span>
                  ))}
                </div>

                {isColorLevel ? (
                  <>
                    <div className="text-[11.5px] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                      {ranked.length} shades of {node.name}, best fit first.
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                      {ranked.map((c) => (
                        <BriefColorTile key={c.id} item={c} onPick={() => pick(c.hex, c.name)} onAdd={() => addSolo(c.hex, c.name)} />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {level.map((child) => (
                      <BriefBranchCard
                        key={child.id}
                        node={child}
                        weights={weights}
                        onOpen={() => setPath([...path, child.id])}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

/** One step of the walk. Shows its own best fit so you never choose blind. */
function BriefBranchCard({ node, weights, onOpen }) {
  const t = useT();
  const leaves = collectLeavesUnique(node);
  const samples = leaves.slice(0, 18);
  const best = useMemo(() => bestInBranch(node, weights), [node, weights]);
  const hasBranches = !!(node.children && node.children.length && node.children[0].children && node.children[0].children.length);
  return (
    <button
      onClick={onOpen}
      className="text-left rounded-xl overflow-hidden transition-transform hover:-translate-y-0.5"
      style={{ background: t.surface, border: `1px solid ${t.borderSoft}` }}
    >
      <div className="h-14 flex">
        {samples.map((s, i) => (
          <span key={i} className="flex-1" style={{ background: s.hex }} />
        ))}
      </div>
      <div className="p-3">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-[12.5px] font-semibold flex-1 truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{node.name}</span>
          <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{leaves.length}</span>
        </div>
        {best && (
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="w-3.5 h-3.5 rounded shrink-0" style={{ background: best.hex, border: `1px solid ${t.borderSoft}` }} />
            <span className="text-[10.5px] truncate flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{best.name}</span>
            <span className="text-[10.5px] font-medium" style={{ color: t.accent, fontFamily: FONT_MONO }}>{best.score}</span>
          </div>
        )}
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium" style={{ color: t.accent, fontFamily: FONT_BODY }}>
          {hasBranches ? "Narrow down" : "See the shades"}
          <ChevronRight size={11} />
        </span>
      </div>
    </button>
  );
}

/** A single color with the score it earned against the current brief. */
function BriefColorTile({ item, onPick, onAdd }) {
  const t = useT();
  const name = colorDisplayName(item.hex);
  return (
    <div className="rounded-xl overflow-hidden" style={{ background: t.surface, border: `1px solid ${t.borderSoft}` }}>
      <button
        onClick={onPick}
        className="w-full h-12 block relative"
        style={{ background: item.hex }}
        title={`${item.name || name} ${item.hex}`}
      >
        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded text-[9.5px] font-medium" style={{ background: "rgba(0,0,0,0.42)", color: "#fff", fontFamily: FONT_MONO }}>
          {item.score}
        </span>
      </button>
      <div className="px-2 py-1.5 flex items-center gap-1">
        <span className="text-[10px] flex-1 truncate" style={{ color: t.textSecondary, fontFamily: FONT_BODY }} title={item.name}>{item.name || name}</span>
        <button onClick={onAdd} title="Add to the active palette" className="p-0.5 rounded">
          <Plus size={11} style={{ color: t.accent }} />
        </button>
      </div>
    </div>
  );
}

/** One ready-made set: swatches, how it reads, and the cost of taking it. */
function BriefComboCard({ combo, onPick, onLoad, onAddAll }) {
  const t = useT();
  const harmonyLabel = (HARMONY_TYPES.find((h) => h.id === combo.harmony) || { label: combo.harmony }).label;
  return (
    <div className="rounded-xl p-3.5 flex flex-col gap-2.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
      <div className="flex items-center gap-2">
        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ background: `${t.accent}1E`, color: t.accent, fontFamily: FONT_MONO }}>{combo.score}</span>
        <span className="text-[12px] font-medium flex-1 truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{harmonyLabel}</span>
        <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{Math.round(combo.spread * 100)}% spread</span>
      </div>

      <div className="flex gap-1.5">
        {combo.colors.map((hex, i) => (
          <button
            key={`${hex}-${i}`}
            onClick={() => onPick(hex, colorDisplayName(hex))}
            className="flex-1 h-10 rounded-md"
            style={{ background: hex, border: `1px solid ${t.borderSoft}` }}
            title={`${colorDisplayName(hex)} ${hex}`}
          />
        ))}
      </div>

      <div className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        Built on {combo.baseName} ({colorDisplayName(combo.base)}), {combo.colors.length} colors, fits the brief at {combo.fit}.
      </div>

      <div className="flex items-center gap-2 mt-auto">
        <Btn size="sm" variant="primary" icon={Check} onClick={onLoad} full>Load this combo</Btn>
        <Btn size="sm" variant="subtle" icon={Plus} onClick={onAddAll}>Add</Btn>
      </div>
    </div>
  );
}

