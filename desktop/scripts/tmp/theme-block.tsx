/** A compact strip showing what a theme actually looks like, using its own tokens. */
function ThemeSwatchStrip({ tokens, height = 44, rounded = "rounded-lg" }: { tokens: ThemeTokens; height?: number; rounded?: string }) {
  return (
    <div className={`flex overflow-hidden ${rounded}`} style={{ height, border: `1px solid ${tokens.borderSoft}` }}>
      <div style={{ flex: 2, background: tokens.canvas }} />
      <div style={{ flex: 2, background: tokens.surface }} />
      <div style={{ flex: 2, background: tokens.surface2 }} />
      <div style={{ flex: 1, background: tokens.primary }} />
      <div style={{ flex: 1, background: tokens.primaryBright }} />
      <div style={{ flex: 1, background: tokens.accent }} />
      <div style={{ flex: 1, background: tokens.danger }} />
      <div style={{ flex: 1, background: tokens.textPrimary }} />
    </div>
  );
}

/** A tiny interface rendered entirely from a token set, for the gallery cards. */
function ThemeMiniPreview({ tokens }: { tokens: ThemeTokens }) {
  return (
    <div className="rounded-xl p-3" style={{ background: tokens.canvas, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center gap-2 mb-2.5">
        <div className="w-5 h-5 rounded-md" style={{ background: tokens.primary }} />
        <div className="w-5 h-5 rounded-md" style={{ background: tokens.accent }} />
        <div className="flex-1 h-2 rounded-full" style={{ background: tokens.textTertiary, opacity: 0.5 }} />
      </div>
      <div className="rounded-lg p-2.5 mb-2" style={{ background: tokens.surface, border: `1px solid ${tokens.borderSoft}` }}>
        <div className="h-2 rounded-full mb-1.5 w-3/4" style={{ background: tokens.textPrimary }} />
        <div className="h-2 rounded-full w-1/2" style={{ background: tokens.textSecondary }} />
      </div>
      <div className="rounded-lg p-2 mb-2" style={{ background: tokens.surface2 }}>
        <div className="h-2 rounded-full w-2/3" style={{ background: tokens.textTertiary }} />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="px-2.5 py-1 rounded-md text-[9px] font-medium" style={{ background: tokens.accent, color: tokens.onAccent }}>Action</span>
        <span className="px-2.5 py-1 rounded-md text-[9px]" style={{ background: tokens.surface, color: tokens.textSecondary, border: `1px solid ${tokens.borderSoft}` }}>Secondary</span>
        <span className="w-2 h-2 rounded-full ml-auto" style={{ background: tokens.success }} />
        <span className="w-2 h-2 rounded-full" style={{ background: tokens.warning }} />
        <span className="w-2 h-2 rounded-full" style={{ background: tokens.danger }} />
      </div>
    </div>
  );
}

function ThemeStudioTab({
  mode, onSetMode, override, onApply, savedThemes, onSaveTheme, onUpdateTheme,
  onLoadTheme, onDeleteTheme, onDuplicateTheme, onExportTheme, onExportAll,
  onImportTheme, colors,
}) {
  const t = useT();
  const fileRef = useRef(null);
  const [view, setView] = useState("editor");
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [working, setWorking] = useState(() => ({ ...(override || BASE_THEMES[mode]) }));

  // Re-seed the editor when the mode changes or a different theme is opened,
  // but never while the user is mid-edit on the same theme.
  useEffect(() => {
    setWorking({ ...(override || BASE_THEMES[mode]) });
    setEditingId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const applyLive = (tokens) => {
    setWorking(tokens);
    onApply({ ...tokens });
  };

  const setToken = (key, hex) => applyLive({ ...working, [key]: hex });

  const diagnostics = useMemo(() => themeDiagnostics(working), [JSON.stringify(working)]);
  const separation = useMemo(() => brandSeparation(working.primary, working.accent), [working.primary, working.accent]);
  const failures = diagnostics.filter((d) => d.level !== "pass").length;

  const resetToBrand = () => { onApply(null); setWorking({ ...BASE_THEMES[mode] }); setEditingId(null); setName(""); };
  const startFromPreset = (preset: ThemePreset) => {
    onSetMode(preset.mode);
    setWorking({ ...preset.tokens });
    onApply({ ...preset.tokens });
    setEditingId(null);
    setName(preset.name);
  };
  const startFromPalette = () => {
    const p = colors[0]?.hex || BASE_THEMES[mode].primary;
    const a = colors[1]?.hex || colors[0]?.hex || BASE_THEMES[mode].accent;
    const tokens = themeFromBrand(mode, p, a);
    setWorking(tokens);
    onApply(tokens);
    setEditingId(null);
  };
  const openSaved = (th: SavedTheme) => {
    setWorking({ ...th.tokens });
    setEditingId(th.id);
    setName(th.name);
    if (th.mode !== mode) onSetMode(th.mode);
    setView("editor");
  };
  const saveCurrent = () => {
    const clean = name.trim();
    if (!clean) return;
    if (editingId && onUpdateTheme) onUpdateTheme(editingId, { name: clean, mode, tokens: { ...working } });
    else { onSaveTheme(clean, { mode, tokens: { ...working } }); }
    setName(clean);
  };

  const importFromFile = async () => {
    if (isTauri()) {
      const parsed = await openJsonFileNative();
      if (parsed) onImportTheme(parsed);
    } else if (fileRef.current) {
      fileRef.current.click();
    }
  };
  const readThemeFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try { onImportTheme(JSON.parse(e.target.result)); }
      catch (err) { onImportTheme(null); }
    };
    reader.readAsText(file);
  };

  const filtered = savedThemes.filter((th) => th.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Theme Studio</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>Retune the whole interface</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            Every screen runs on seventeen named tokens. Edit any of them and the whole application updates as you
            type. Themes save, rename, duplicate, export and import, and an imported file always lands in the
            gallery rather than changing your interface without asking.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SegButton options={[{ id: "editor", label: "Editor" }, { id: "gallery", label: `Gallery (${savedThemes.length})` }]} value={view} onChange={setView} size="md" />
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { readThemeFile(e.target.files[0]); e.target.value = ""; }} />
          <Btn size="sm" variant="subtle" icon={Upload} onClick={importFromFile}>Import</Btn>
          <Btn size="sm" variant="subtle" icon={Download} onClick={onExportAll} disabled={savedThemes.length === 0}>Export all</Btn>
        </div>
      </div>

      {view === "gallery" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
            <Search size={14} style={{ color: t.textTertiary }} />
            <input
              value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search saved themes"
              className="flex-1 bg-transparent outline-none text-[13px]"
              style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
            />
          </div>

          {savedThemes.length === 0 ? (
            <EmptyState
              icon={Paintbrush}
              title="No saved themes yet"
              body="Build one in the editor and hit Save, or import a theme file somebody shared with you."
              action={<Btn variant="primary" icon={Pencil} onClick={() => setView("editor")}>Open the editor</Btn>}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((th) => {
                const active = override && override.primary === th.tokens.primary && override.accent === th.tokens.accent && th.mode === mode;
                return (
                  <div key={th.id} className="rounded-2xl overflow-hidden flex flex-col" style={{ background: t.surface, border: `1px solid ${active ? t.accent : t.border}` }}>
                    <div className="p-3">
                      <ThemeMiniPreview tokens={th.tokens} />
                    </div>
                    <div className="px-3 pb-3 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[13.5px] font-semibold truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{th.name}</span>
                        {active && <Pill tone="accent">Applied</Pill>}
                      </div>
                      <div className="text-[10.5px] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                        {th.mode} mode, {themeSummary(th.tokens)}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-auto">
                        <Btn size="sm" variant="primary" icon={Check} onClick={() => onLoadTheme(th.id)}>Apply</Btn>
                        <Btn size="sm" variant="subtle" icon={Pencil} onClick={() => openSaved(th)}>Edit</Btn>
                        <IconBtn icon={Copy} title="Duplicate" size={26} onClick={() => onDuplicateTheme && onDuplicateTheme(th.id)} />
                        <IconBtn icon={Download} title="Export as JSON" size={26} onClick={() => onExportTheme(th)} />
                        <IconBtn icon={Trash2} title="Delete" size={26} danger onClick={() => onDeleteTheme(th.id)} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {savedThemes.length > 0 && filtered.length === 0 && (
            <EmptyState icon={Search} title="No themes match" body={`Nothing here is named "${query}".`} />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6">
          <div className="space-y-5 min-w-0">
            <Panel title="Live preview" eyebrow="Rendered from the tokens you are editing right now" noPad>
              <div className="p-4" style={{ background: working.canvas }}>
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg" style={{ background: working.primary }} />
                  <div className="w-8 h-8 rounded-lg" style={{ background: working.accent }} />
                  <span className="text-[13px] ml-1" style={{ color: working.textPrimary, fontFamily: FONT_DISPLAY }}>Verynie</span>
                  <span className="ml-auto text-[11px]" style={{ color: working.textTertiary, fontFamily: FONT_MONO }}>{mode}</span>
                </div>

                <div className="flex items-center gap-2 mb-4 flex-wrap">
                  <span className="px-3.5 py-2 rounded-lg text-[12px] font-medium" style={{ background: working.accent, color: working.onAccent, fontFamily: FONT_BODY }}>Primary action</span>
                  <span className="px-3.5 py-2 rounded-lg text-[12px]" style={{ background: working.surface2, color: working.textSecondary, border: `1px solid ${working.border}`, fontFamily: FONT_BODY }}>Secondary</span>
                  <span className="px-3.5 py-2 rounded-lg text-[12px]" style={{ background: working.surface, color: working.textPrimary, border: `1px solid ${working.border}`, fontFamily: FONT_BODY }}>Neutral</span>
                </div>

                <div className="rounded-xl p-3.5 mb-3" style={{ background: working.surface, border: `1px solid ${working.border}` }}>
                  <div className="h-2 rounded-full mb-2" style={{ width: "70%", background: `linear-gradient(90deg, ${working.primary}, ${working.accent})` }} />
                  <div className="text-[11px] mb-2" style={{ color: working.textTertiary, fontFamily: FONT_MONO }}>
                    surface, border and text tokens in place
                  </div>
                  <div className="flex gap-1.5">
                    <span className="w-3 h-3 rounded-full" style={{ background: working.success }} />
                    <span className="w-3 h-3 rounded-full" style={{ background: working.warning }} />
                    <span className="w-3 h-3 rounded-full" style={{ background: working.danger }} />
                  </div>
                </div>

                <div className="rounded-xl p-3" style={{ background: working.surface2, border: `1px solid ${working.borderSoft}` }}>
                  <div className="text-[13px] mb-1" style={{ color: working.textPrimary, fontFamily: FONT_DISPLAY }}>A heading in primary text</div>
                  <div className="text-[12px] mb-1" style={{ color: working.textSecondary, fontFamily: FONT_BODY }}>Supporting copy in secondary text.</div>
                  <div className="text-[10.5px]" style={{ color: working.textTertiary, fontFamily: FONT_MONO }}>LABEL IN TERTIARY TEXT</div>
                </div>
              </div>
            </Panel>

            <Panel
              title="Contrast checks"
              eyebrow="The six pairings that decide whether a theme is usable"
              action={failures === 0 ? <Pill tone="success" icon={Check}>All clear</Pill> : <Pill tone="warning" icon={AlertTriangle}>{failures} to review</Pill>}
            >
              <div className="space-y-2">
                {diagnostics.map((d, i) => (
                  <div key={i} className="flex items-center gap-3 py-1.5" style={{ borderTop: i > 0 ? `1px solid ${t.borderSoft}` : "none" }}>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: d.level === "pass" ? t.success : d.level === "warn" ? t.warning : t.danger }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12.5px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{d.label}</div>
                      <div className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{d.note}</div>
                    </div>
                    <span className="text-[12px] shrink-0" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{d.ratio.toFixed(2)}:1</span>
                  </div>
                ))}
              </div>
              <p className="text-[11.5px] mt-3 leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{separation.note}</p>
            </Panel>

            <Panel title="Start from somewhere" eyebrow="Replaces the working tokens, not your saved themes">
              <div className="flex flex-wrap gap-2 mb-3.5">
                <Btn size="sm" variant="subtle" icon={RefreshCw} onClick={resetToBrand}>Brand default</Btn>
                <Btn size="sm" variant="subtle" icon={Palette} onClick={startFromPalette}>Active palette</Btn>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {THEME_PRESETS.map((p) => (
                  <button
                    key={p.id} onClick={() => startFromPreset(p)} title={p.blurb}
                    className="text-left rounded-lg overflow-hidden"
                    style={{ border: `1px solid ${t.borderSoft}` }}
                  >
                    <ThemeSwatchStrip tokens={p.tokens} height={30} rounded="rounded-none" />
                    <div className="px-2 py-1.5">
                      <div className="text-[11.5px] font-medium truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{p.name}</div>
                      <div className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{p.mode}</div>
                    </div>
                  </button>
                ))}
              </div>
            </Panel>
          </div>

          <div className="space-y-5 min-w-0">
            <Panel title="Save this theme" action={editingId ? <Pill tone="accent">Editing a saved theme</Pill> : <Pill>New theme</Pill>}>
              <div className="flex items-center gap-2 mb-3">
                <SegButton options={[{ id: "dark", label: "Dark" }, { id: "light", label: "Light" }]} value={mode} onChange={onSetMode} />
                <div className="flex-1" />
                <Btn size="sm" variant="ghost" icon={RefreshCw} onClick={resetToBrand} disabled={!override}>Reset</Btn>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="Name this theme"
                  onKeyDown={(e) => e.key === "Enter" && saveCurrent()}
                  className="flex-1 px-3 py-2 rounded-lg text-[13px] outline-none"
                  style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
                />
                <Btn variant="primary" icon={Save} onClick={saveCurrent} disabled={!name.trim()}>{editingId ? "Update" : "Save"}</Btn>
              </div>
              {editingId && (
                <div className="flex items-center gap-2 mt-2.5">
                  <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>Working on a saved theme. Saving overwrites it.</span>
                  <Btn size="sm" variant="ghost" onClick={() => { setEditingId(null); setName(""); }}>Save as new instead</Btn>
                </div>
              )}
            </Panel>

            <Panel title="Tokens" eyebrow="Grouped the way the interface uses them" noPad>
              <div className="p-4 space-y-5 max-h-[560px] overflow-y-auto">
                {THEME_TOKEN_GROUPS.map((group) => (
                  <div key={group.id}>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{group.label}</div>
                    <p className="text-[11px] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{group.hint}</p>
                    <div className="space-y-2">
                      {group.tokens.map((token) => (
                        <div key={token.key} className="flex items-center gap-2.5" title={token.hint}>
                          <AdvancedColorPicker
                            value={working[token.key]}
                            swatches={colors.map((c) => c.hex)}
                            size={30} rounded="rounded-lg"
                            title={token.hint}
                            onChange={(hex) => setToken(token.key, hex)}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{token.label}</div>
                            <div className="text-[10.5px] truncate" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{working[token.key]}</div>
                          </div>
                          <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{token.key}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
