/* ============================== tab: color explorer ==============================

   A pure drill-down, and deliberately a deep one. The screen never shows you
   every color at once. Each step shows a set of headers, you choose one, and
   the next step is narrower than the last, until the final step is actual
   colors you can pick.

     World  ->  Family  ->  Tone  ->  color

   Warm / Cool / Earth, then red / orange / green, then vivid / deep / soft,
   then the named shades. Three headers deep before a single swatch appears,
   which is the whole point: the answer gets smaller, not longer.
   ============================================================================== */

function ColorExplorerTab({ dispatch, setInspectedHex, pushToast, colors }) {
  const t = useT();
  const [path, setPath] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const [lastPicked, setLastPicked] = useState(null);

  const node = path.length ? findNode(path[path.length - 1]) : null;
  const chain = useMemo(() => path.map((id) => findNode(id)).filter(Boolean), [path]);
  // The step we are standing on: either a set of headers to choose between, or
  // a set of colors to pick from.
  const level = node ? (node.children || []) : COLOR_ROOT;
  const isColorLevel = level.length > 0 && level.every((c) => !c.children || c.children.length === 0);
  const depth = chain.length;

  const underHere = useMemo(() => (node ? collectLeavesUnique(node) : COLLECT_ALL()), [node]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const pool = node ? collectLeavesUnique(node) : COLLECT_ALL();
    return pool.filter((c) => c.name.toLowerCase().includes(q) || c.hex.toLowerCase().includes(q)).slice(0, 120);
  }, [query, node]);

  const open = (id) => { setPath((p) => [...p, id]); setShowAll(false); setQuery(""); };
  const go = (depth) => { setPath((p) => p.slice(0, depth)); setShowAll(false); setQuery(""); };

  const pick = (hex, name) => {
    setInspectedHex(hex);
    setLastPicked({ hex, name });
    pushToast(`${name || hex} sent to the inspector`, "check");
  };

  const toPalette = (hex, name) => {
    dispatch({ type: "ADD", hex });
    pushToast(`${name || hex} added to the palette`, "check");
  };

  const total = totalColorCount();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Color Explorer</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>Start wide, then narrow</h1>
        <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {total} named colors as a tree you walk down one level at a time. Choose a world, then a family, then a tone,
          and only then the shades. Every step is narrower than the last. If you already know the name, search instead.
        </p>
      </div>

      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
        <Search size={14} style={{ color: t.textTertiary }} />
        <input
          value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or hex, for example terracotta or #C96F4A"
          className="flex-1 bg-transparent outline-none text-[13px]"
          style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        {query && <IconBtn icon={X} title="Clear" size={22} onClick={() => setQuery("")} />}
      </div>

      {/* Where you are, and every step back up. */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <CrumbButton label="All colors" active={!node} onSelect={() => go(0)} />
        {chain.map((b, i) => (
          <span key={b.id} className="flex items-center gap-1.5">
            <ChevronRight size={12} style={{ color: t.textTertiary }} />
            <CrumbButton label={b.name} hex={b.hex} active={i === chain.length - 1} onSelect={() => go(i + 1)} />
          </span>
        ))}
      </div>

      {searchResults ? (
        <Panel title={`${searchResults.length} match${searchResults.length === 1 ? "" : "es"}`} eyebrow={`Looking inside ${node ? node.name : "every color"}`}>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {searchResults.map((c) => (
              <ExplorerSwatch key={c.id} node={c} onPick={pick} onAdd={toPalette} colors={colors} />
            ))}
          </div>
          {searchResults.length === 0 && <EmptyState icon={Search} title="No match" body={`Nothing here is called "${query}". Try a broader word, or walk down from the top.`} />}
        </Panel>
      ) : (
        <>
          {node && (
            <div className="rounded-2xl p-4 flex items-center gap-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="w-16 h-16 rounded-2xl shrink-0" style={{ background: node.hex, border: `1px solid ${t.borderSoft}` }} />
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{node.name}</div>
                <p className="text-[12px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{node.note}</p>
              </div>
              <div className="text-right shrink-0 space-y-1.5">
                <div className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                  {underHere.length} colors under here
                </div>
                {!isColorLevel && (
                  <Btn size="sm" variant={showAll ? "primary" : "subtle"} icon={Layers3} onClick={() => setShowAll((v) => !v)}>
                    {showAll ? "Back to headers" : "Skip to all colors"}
                  </Btn>
                )}
              </div>
            </div>
          )}

          {!node && (
            <Panel
              title="Which world?"
              eyebrow={`Step 1 of 3. ${total} colors split three ways.`}
            >
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {level.map((child) => (
                  <ExplorerHeaderCard key={child.id} node={child} onOpen={() => open(child.id)} />
                ))}
              </div>
            </Panel>
          )}

          {node && !showAll && !isColorLevel && (
            <Panel
              title={`Step ${depth + 1}: narrow it down`}
              eyebrow={`${level.length} ${level.length === 1 ? "heading" : "headings"} to choose from. ${underHere.length} colors underneath.`}
            >
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {level.map((child) => (
                  <ExplorerHeaderCard key={child.id} node={child} onOpen={() => open(child.id)} />
                ))}
              </div>
            </Panel>
          )}

          {(showAll && node) || (node && isColorLevel) ? (
            <Panel
              title={isColorLevel ? `Shades of ${node.name}` : `Every color under ${node.name}`}
              eyebrow={isColorLevel ? `${level.length} named shades. Pick one.` : `${underHere.length} colors, every level flattened.`}
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {(isColorLevel ? level : underHere).map((c) => (
                  <ExplorerSwatch key={c.id} node={c} onPick={pick} onAdd={toPalette} colors={colors} />
                ))}
              </div>
            </Panel>
          ) : null}

          {lastPicked && (
            <Panel title="Just picked" eyebrow="The closest thing a person would call this">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl shrink-0" style={{ background: lastPicked.hex, border: `1px solid ${t.borderSoft}` }} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium mb-1.5" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{lastPicked.hex}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {nearestNamedColors(lastPicked.hex, 4).map((n, i) => (
                      <span key={i} className="flex items-center gap-1.5 px-2 py-1 rounded-lg" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
                        <span className="w-3 h-3 rounded" style={{ background: n.hex }} />
                        <span className="text-[10.5px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{n.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <Btn size="sm" variant="subtle" icon={Copy} onClick={() => { copyToClipboard(lastPicked.hex); pushToast("Hex copied", "check"); }}>Copy</Btn>
                  <Btn size="sm" variant="primary" icon={Plus} onClick={() => toPalette(lastPicked.hex, lastPicked.name)}>Add to palette</Btn>
                </div>
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}

/** One step back up the tree. */
function CrumbButton({ label, hex, active, onSelect }) {
  const t = useT();
  return (
    <button
      onClick={onSelect}
      className="px-2.5 py-1.5 rounded-lg text-[12px] flex items-center gap-2"
      style={{
        background: active ? t.surface2 : "transparent",
        color: active ? t.textPrimary : t.accent,
        border: `1px solid ${active ? t.borderSoft : "transparent"}`,
        fontFamily: FONT_BODY,
      }}
    >
      {hex && <span className="w-3.5 h-3.5 rounded-full" style={{ background: hex, border: `1px solid ${t.borderSoft}` }} />}
      {label}
    </button>
  );
}

/**
 * A step in the tree. It shows the colors inside it so you are never choosing
 * blind, but the whole card is one action: go deeper.
 */
function ExplorerHeaderCard({ node, onOpen }) {
  const t = useT();
  const leaves = collectLeavesUnique(node);
  const samples = leaves.slice(0, 18);
  const hasBranches = !!(node.children && node.children.length && node.children[0].children && node.children[0].children.length);
  return (
    <button
      onClick={onOpen}
      className="text-left rounded-2xl overflow-hidden transition-transform hover:-translate-y-0.5"
      style={{ background: t.surface, border: `1px solid ${t.border}`, fontFamily: FONT_BODY }}
    >
      <div className="h-20 flex">
        {samples.map((s, i) => (
          <span key={i} className="flex-1" style={{ background: s.hex }} />
        ))}
      </div>
      <div className="p-3.5" style={{ borderTop: `1px solid ${t.borderSoft}` }}>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="w-4 h-4 rounded-full shrink-0" style={{ background: node.hex, border: `1px solid ${t.borderSoft}` }} />
          <span className="text-[13.5px] font-semibold flex-1 truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{node.name}</span>
          <span className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{leaves.length} colors</span>
        </div>
        <p className="text-[11.5px] leading-relaxed mb-2.5" style={{ color: t.textTertiary }}>{node.note}</p>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: t.accent }}>
          {hasBranches ? "Narrow down" : "See the colors"}
          <ChevronRight size={12} />
        </span>
      </div>
    </button>
  );
}

/** Every named color in the tree, resolved once. */
function COLLECT_ALL() {
  return COLOR_ROOT.flatMap((w) => collectLeavesUnique(w));
}

function ExplorerSwatch({ node, onPick, onAdd, colors }) {
  const t = useT();
  const inPalette = colors.some((c) => c.hex.toLowerCase() === node.hex.toLowerCase());
  return (
    <div className="rounded-xl overflow-hidden group" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
      <button
        onClick={() => onPick(node.hex, node.name)}
        className="w-full h-16 block relative"
        style={{ background: node.hex }}
        title={`${node.name} ${node.hex}`}
      >
        <span className="absolute inset-x-0 bottom-0 px-1.5 py-1 text-left text-[10px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: "rgba(0,0,0,0.45)", color: "#fff", fontFamily: FONT_MONO }}>
          {node.hex}
        </span>
      </button>
      <div className="px-2 py-1.5 flex items-center gap-1">
        <span className="text-[10.5px] flex-1 truncate" style={{ color: t.textSecondary, fontFamily: FONT_BODY }} title={node.name}>{node.name}</span>
        <button
          onClick={() => onAdd(node.hex, node.name)}
          title={inPalette ? "Already in the palette" : "Add to the active palette"}
          className="p-1 rounded"
          style={{ background: inPalette ? t.surface2 : "transparent" }}
        >
          <Plus size={11} style={{ color: inPalette ? t.textTertiary : t.accent }} />
        </button>
      </div>
    </div>
  );
}

