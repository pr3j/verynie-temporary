function MockupTab({ colors, pushToast }) {
  const t = useT();
  const [mode, setMode] = useState("dark");
  const [template, setTemplate] = useState("landing");
  const paletteHexes = colors.map((c) => c.hex).join(",");
  const [roles, setRoles] = useState(() => rolesFromPreset(["primary", "secondary", "accent", "background", "surface", "text"], colors.map((c) => c.hex), "dark"));

  // Re-assign the unlocked roles whenever the palette or the light/dark choice
  // changes. Locked roles keep whatever they were set to.
  useEffect(() => {
    setRoles((prev) => {
      if (prev.length === 0) {
        return rolesFromPreset(["primary", "secondary", "accent", "background", "surface", "text"], colors.map((c) => c.hex), mode);
      }
      return assignRoles(prev, colors.map((c) => c.hex), mode);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteHexes, mode]);

  const preview = rolesToMockupShape(roles, colors, mode);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Rendering Engine</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>Mockup Preview</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            See the palette doing real work instead of sitting in a row. The role list below is yours: add, remove,
            rename and reorder it however the project needs. The mockup reads whatever you have defined and falls
            back to sensible values for anything you have not.
          </p>
        </div>
        <SegButton options={[{ id: "landing", label: "Landing" }, { id: "dashboard", label: "Dashboard" }]} value={template} onChange={setTemplate} size="md" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
        <div className="space-y-4 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <SegButton options={[{ id: "dark", label: "Dark surface" }, { id: "light", label: "Light surface" }]} value={mode} onChange={setMode} size="md" />
            <Pill>{roles.length} roles assigned</Pill>
          </div>
          {template === "landing" ? <MockupLanding roles={preview} /> : <MockupDashboard roles={preview} />}
          <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            The mockup maps roles by kind: it looks for background, surface, primary, accent and text first, and
            falls back to a neutral or a palette color when a role is missing. That is why a two-role set still
            renders something coherent.
          </p>
        </div>

        <div className="space-y-4">
          <Panel title="Colors used here" eyebrow="What the mockup resolved each slot to">
            <div className="space-y-2">
              {[
                { label: "Background", hex: preview.background },
                { label: "Surface", hex: preview.surface },
                { label: "Primary", hex: preview.primary },
                { label: "Accent", hex: preview.accent },
                { label: "Text", hex: preview.text },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-md shrink-0" style={{ background: row.hex, border: `1px solid ${t.borderSoft}` }} />
                  <span className="text-[12px] flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{row.label}</span>
                  <span className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{row.hex}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <Panel title="Color roles" eyebrow="Free-form. Add as many as the project needs, and name them whatever the team calls them.">
        <ColorRolesEditor roles={roles} setRoles={setRoles} palette={colors} mode={mode} pushToast={pushToast} />
      </Panel>
    </div>
  );
}
