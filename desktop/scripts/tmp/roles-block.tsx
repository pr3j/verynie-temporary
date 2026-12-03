/**
 * Maps a free-form role list onto the five slots the mockup renderers
 * understand. Anything the user has not defined falls back to a sensible
 * value pulled from the palette, so a two-role set still renders a full
 * interface instead of breaking.
 */
function rolesToMockupShape(roles: ColorRole[], palette: any[], mode: string) {
  const pick = (kinds: string[]) => roles.find((r) => kinds.includes(r.kind))?.hex;
  const fallbackBg = mode === "dark" ? "#111827" : "#F7F9FC";
  const background = pick(["background"]) || pick(["neutral"]) || fallbackBg;
  const primary = pick(["primary"]) || pick(["secondary"]) || palette[0]?.hex || "#3D32B8";
  const accent = pick(["accent"]) || pick(["tertiary"]) || palette[1]?.hex || "#00C7C2";
  const surface = pick(["surface"]) || shiftLightness(background, mode === "dark" ? 6 : -4);
  const text =
    pick(["text"]) ||
    (contrastRatio("#FFFFFF", background) > contrastRatio("#0A0A0A", background) ? "#FFFFFF" : "#0A0A0A");
  return { background, surface, primary, accent, text };
}

/**
 * The role editor.
 *
 * A role list is something the user owns: add as many as the project needs,
 * remove the ones it does not, rename them, choose what kind each one is, and
 * reorder them. Every kind carries sensible behavior when auto-assigning, and
 * anything not covered can be set to custom and named freely.
 */
function ColorRolesEditor({ roles, setRoles, palette, mode, pushToast, showChecks = true }) {
  const t = useT();
  const [newKind, setNewKind] = useState("secondary");
  const [presetId, setPresetId] = useState("classic");

  const applyPreset = (id) => {
    const preset = ROLE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setPresetId(id);
    setRoles(rolesFromPreset(preset.kinds, palette.map((c: any) => c.hex), mode));
    pushToast(`${preset.label.replace(/\s*\(.*\)$/, "")} role set applied`, "check");
  };

  const addRole = () => {
    const kind = kindById(newKind);
    setRoles([
      ...roles,
      { id: kitUid(), kind: kind.id, label: kind.label, hex: palette[0]?.hex || "#888888", locked: false },
    ]);
  };

  const update = (id, patch) => setRoles(roles.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id) => setRoles(roles.filter((r) => r.id !== id));
  const move = (index, delta) => {
    const next = [...roles];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setRoles(next);
  };
  const reassign = () => {
    setRoles(assignRoles(roles, palette.map((c: any) => c.hex), mode));
    pushToast("Unlocked roles re-assigned from the palette", "check");
  };

  const checks = useMemo(() => checkRoles(roles, mode), [JSON.stringify(roles), mode]);
  const failing = checks.filter((c) => c.level === "fail").length;
  const warning = checks.filter((c) => c.level === "warn").length;

  const exportPayload = (kind: "css" | "tokens" | "json") => {
    if (kind === "css") return rolesToCssVariables(roles);
    if (kind === "tokens") return rolesToDesignTokens(roles);
    return rolesToJson(roles);
  };
  const copyExport = (kind: "css" | "tokens" | "json") => {
    copyToClipboard(exportPayload(kind));
    pushToast(`${kind === "css" ? "CSS variables" : kind === "tokens" ? "Design tokens" : "Role JSON"} copied`, "check");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Start from</span>
          <Select value={presetId} onChange={applyPreset} options={ROLE_PRESETS.map((p) => ({ id: p.id, label: p.label }))} />
        </div>
        <Btn size="sm" variant="subtle" icon={RefreshCw} onClick={reassign}>Assign from palette</Btn>
        <div className="flex items-center gap-1.5 ml-auto">
          <Select value={newKind} onChange={setNewKind} options={ROLE_KINDS.map((k) => ({ id: k.id, label: `Add ${k.label}` }))} />
          <Btn size="sm" variant="primary" icon={Plus} onClick={addRole}>Add role</Btn>
        </div>
      </div>

      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        {ROLE_PRESETS.find((p) => p.id === presetId)?.blurb || ""} Change any of it. Locking a role keeps its color when the rest are
        re-assigned, so lock the two you are happy with and let the others fall into place.
      </p>

      <div className="space-y-2">
        {roles.length === 0 && (
          <EmptyState icon={Tags} title="No roles yet" body="Add one, or pick a starting set above. Two roles is enough to be useful." />
        )}
        {roles.map((role, index) => {
          const kind = kindById(role.kind);
          return (
            <div key={role.id} className="flex items-center gap-2 p-2 rounded-xl flex-wrap" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
              <div className="flex flex-col gap-0.5 shrink-0">
                <button onClick={() => move(index, -1)} disabled={index === 0} className="disabled:opacity-25" title="Move up" style={{ background: "none", border: "none", cursor: "pointer", padding: 0, lineHeight: 1 }}>
                  <ChevronUp size={13} style={{ color: t.textTertiary }} />
                </button>
                <button onClick={() => move(index, 1)} disabled={index === roles.length - 1} className="disabled:opacity-25" title="Move down" style={{ background: "none", border: "none", cursor: "pointer", padding: 0, lineHeight: 1 }}>
                  <ChevronDown size={13} style={{ color: t.textTertiary }} />
                </button>
              </div>

              <AdvancedColorPicker
                value={role.hex}
                swatches={palette.map((c: any) => c.hex)}
                size={32} rounded="rounded-lg"
                title={`Color for ${roleLabelBlank(role)}`}
                onChange={(hex) => update(role.id, { hex })}
              />

              <input
                value={role.label}
                onChange={(e) => update(role.id, { label: e.target.value })}
                placeholder={kind.label}
                className="w-32 px-2 py-1.5 rounded-lg text-[12.5px] outline-none"
                style={{ background: t.surface, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
              />

              <Select
                value={role.kind}
                onChange={(v) => update(role.id, { kind: v, label: role.label.trim() === kind.label ? kindById(v).label : role.label })}
                options={ROLE_KINDS.map((k) => ({ id: k.id, label: k.label }))}
              />

              <span className="text-[10.5px] px-2 py-1 rounded-md hidden md:inline-block" style={{ background: t.surface, color: t.textTertiary, fontFamily: FONT_MONO }} title={kind.hint}>
                {role.hex}
              </span>

              <div className="flex items-center gap-1.5 ml-auto">
                <IconBtn
                  icon={role.locked ? Lock : Unlock}
                  title={role.locked ? "Unlock this role" : "Lock this role"}
                  size={26}
                  active={role.locked}
                  onClick={() => update(role.id, { locked: !role.locked })}
                />
                <IconBtn icon={Trash2} title="Remove this role" size={26} danger onClick={() => remove(role.id)} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <Btn size="sm" variant="subtle" icon={Copy} onClick={() => copyExport("css")} disabled={roles.length === 0}>Copy CSS variables</Btn>
        <Btn size="sm" variant="subtle" icon={Copy} onClick={() => copyExport("tokens")} disabled={roles.length === 0}>Copy design tokens</Btn>
        <Btn size="sm" variant="subtle" icon={Copy} onClick={() => copyExport("json")} disabled={roles.length === 0}>Copy JSON</Btn>
      </div>

      {showChecks && roles.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Checks</span>
            {failing > 0 ? (
              <Pill tone="danger" icon={AlertTriangle}>{failing} to fix</Pill>
            ) : warning > 0 ? (
              <Pill tone="warning" icon={AlertTriangle}>{warning} to review</Pill>
            ) : (
              <Pill tone="success" icon={Check}>All clear</Pill>
            )}
            <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{roles.length} roles</span>
          </div>
          <div className="space-y-1.5">
            {checks.map((c, i) => (
              <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl" style={{ background: t.surface2 }}>
                <div className="w-5 h-5 rounded-md shrink-0 mt-0.5" style={{ background: c.hex, border: `1px solid ${t.borderSoft}` }} />
                <div className="flex-1 min-w-0">
                  <div className="text-[12px] mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{c.label}</div>
                  <div className="text-[11px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{c.note}</div>
                </div>
                {typeof c.ratio === "number" && (
                  <span
                    className="text-[11.5px] shrink-0"
                    style={{ color: c.level === "fail" ? t.danger : c.level === "warn" ? t.warning : t.textSecondary, fontFamily: FONT_MONO }}
                  >
                    {c.ratio.toFixed(2)}:1
                  </span>
                )}
                {typeof c.ratio !== "number" && (
                  <span className="w-2 h-2 rounded-full shrink-0 mt-1.5" style={{ background: c.level === "warn" ? t.warning : c.level === "info" ? t.textTertiary : t.success }} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
