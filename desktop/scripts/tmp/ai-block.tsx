/* ============================== tab: ai assistant ============================== */

const AI_PROVIDERS = [
  { id: "anthropic", label: "Anthropic", local: false, blurb: "Claude, running on Anthropic's servers. Needs an API key." },
  { id: "openai", label: "OpenAI", local: false, blurb: "GPT models, running on OpenAI's servers. Needs an API key." },
  { id: "ollama", label: "Ollama", local: true, blurb: "Your own machine. No key, no network, nothing leaves the computer.", defaultBase: "http://127.0.0.1:11434" },
  { id: "lmstudio", label: "LM Studio", local: true, blurb: "Your own machine. No key, no network, nothing leaves the computer.", defaultBase: "http://127.0.0.1:1234" },
];

function AITab({ colors, dispatch, pushToast }) {
  const t = useT();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState("anthropic");
  const [keyStatus, setKeyStatus] = useState(null);
  const [models, setModels] = useState([]);
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [listingModels, setListingModels] = useState(false);
  const [modelError, setModelError] = useState("");

  const providerDef = AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];
  const isLocal = providerDef.local;

  useEffect(() => {
    let cancelled = false;
    if (!isTauri()) { setKeyStatus({}); return; }
    listApiKeyStatus().then((rows) => {
      if (cancelled) return;
      const map = {};
      rows.forEach((r) => { map[r.provider] = r.hasKey; });
      setKeyStatus(map);
    }).catch(() => { if (!cancelled) setKeyStatus({}); });
    return () => { cancelled = true; };
  }, []);

  // Restore the last provider, model and server address used. These are
  // preferences rather than data, so they live in the small key-value store.
  useEffect(() => {
    if (!window.storage) return;
    let cancelled = false;
    (async () => {
      try {
        const savedProvider = await window.storage.get("prefs:aiProvider", false);
        if (!cancelled && savedProvider?.value) {
          const known = AI_PROVIDERS.some((p) => p.id === savedProvider.value);
          if (known) setProvider(savedProvider.value);
        }
      } catch (e) {}
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!window.storage) return;
    let cancelled = false;
    (async () => {
      try {
        const [savedModel, savedBase] = await Promise.all([
          window.storage.get(`prefs:aiModel:${provider}`, false),
          window.storage.get(`prefs:aiBase:${provider}`, false),
        ]);
        if (cancelled) return;
        setModel(savedModel?.value || "");
        setBaseUrl(savedBase?.value || providerDef.defaultBase || "");
        setModels([]);
        setModelError("");
      } catch (e) {}
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  const chooseProvider = (id) => {
    setProvider(id);
    setModelError("");
    if (window.storage) window.storage.set("prefs:aiProvider", id, false);
  };
  const chooseModel = (value) => {
    setModel(value);
    if (window.storage) window.storage.set(`prefs:aiModel:${provider}`, value, false);
  };
  const changeBase = (value) => {
    setBaseUrl(value);
    if (window.storage) window.storage.set(`prefs:aiBase:${provider}`, value, false);
  };

  const refreshModels = async () => {
    if (!isTauri()) return;
    setListingModels(true);
    setModelError("");
    try {
      const list = await listLocalModels(provider, baseUrl);
      setModels(list);
      if (list.length > 0 && !list.includes(model)) chooseModel(list[0]);
      pushToast(`Found ${list.length} model${list.length === 1 ? "" : "s"}`, "check");
    } catch (e) {
      setModels([]);
      setModelError((e && e.message) || "Could not reach the local server.");
    } finally {
      setListingModels(false);
    }
  };

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    setMessages((prev) => [...prev, { role: "user", content: msg }]);
    setInput("");
    setLoading(true);
    try {
      const result = await askVerynieAI(msg, colors.map((c) => c.hex), provider, { model, baseUrl });
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: result.message || "Here is what came back.",
        colors: result.type === "palette" ? result.colors : null,
      }]);
    } catch (e) {
      const raw = (e && e.message) || String(e) || "";
      let friendly;
      if (/no .* api key saved/i.test(raw)) {
        friendly = `No ${providerDef.label} API key is saved yet. Add one in Settings, using the gear icon in the top right.`;
      } else if (isLocal && /could not reach|is the server running/i.test(raw)) {
        friendly = `${providerDef.label} is not answering at ${baseUrl || providerDef.defaultBase}. Start the server there, or change the address above.`;
      } else if (isLocal && /model/i.test(raw)) {
        friendly = `That model was not accepted. List the installed models above and pick one of those.`;
      } else if (/json/i.test(raw)) {
        friendly = "The model answered, but not in the format Verynie expects. Larger models follow the instruction more reliably. Ask for one specific change and try again.";
      } else {
        friendly = "That request did not go through. Please try again in a moment.";
      }
      setMessages((prev) => [...prev, { role: "assistant", content: friendly, error: true }]);
    } finally {
      setLoading(false);
    }
  };

  const missingKey = !isLocal && keyStatus && keyStatus[provider] === false;
  const modelReady = !isLocal || Boolean(model);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-5">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>AI Engine</div>
        <h1 className="text-[22px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>AI Assistant</h1>
        <p className="text-[12.5px] max-w-xl leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          It sees your active palette and can propose a replacement set. Use it to turn a description into
          candidates, then check them with the real accessibility and print tools, because it does not run the math
          itself.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {AI_PROVIDERS.map((p) => (
          <button
            key={p.id}
            onClick={() => chooseProvider(p.id)}
            title={p.blurb}
            className="px-3 py-1.5 rounded-lg text-[12px] flex items-center gap-1.5"
            style={{
              background: provider === p.id ? t.accent : t.surface2,
              color: provider === p.id ? t.onAccent : t.textSecondary,
              border: `1px solid ${provider === p.id ? t.accent : t.borderSoft}`,
              fontFamily: FONT_BODY,
            }}
          >
            {p.label}
            {p.local && <span className="text-[9.5px] px-1.5 py-0.5 rounded" style={{ background: provider === p.id ? "rgba(0,0,0,0.18)" : t.surface }}>local</span>}
          </button>
        ))}
      </div>

      <Panel title={`${providerDef.label} setup`} eyebrow={isLocal ? "Runs entirely on this machine. No key, no upload." : "Runs on the provider's servers, using your own key."}>
        <p className="text-[12px] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{providerDef.blurb}</p>

        {isLocal ? (
          <div className="space-y-3">
            <div>
              <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Server address</div>
              <div className="flex gap-2">
                <input
                  value={baseUrl}
                  onChange={(e) => changeBase(e.target.value)}
                  placeholder={providerDef.defaultBase}
                  className="flex-1 px-3 py-2 rounded-lg text-[12.5px] outline-none"
                  style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
                />
                <Btn variant="subtle" icon={RefreshCw} onClick={() => changeBase(providerDef.defaultBase)}>Default</Btn>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Model</span>
                <Btn size="sm" variant="subtle" icon={listingModels ? Loader2 : ListTree} onClick={refreshModels} disabled={listingModels}>
                  {listingModels ? "Looking" : "List installed models"}
                </Btn>
              </div>
              {models.length > 0 ? (
                <Select value={model} onChange={chooseModel} options={models.map((m) => ({ id: m, label: m }))} style={{ width: "100%" }} />
              ) : (
                <input
                  value={model}
                  onChange={(e) => chooseModel(e.target.value)}
                  placeholder="Type a model name, or list the installed ones"
                  className="w-full px-3 py-2 rounded-lg text-[12.5px] outline-none"
                  style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
                />
              )}
              {modelError && (
                <p className="text-[11.5px] mt-2 leading-relaxed" style={{ color: t.warning, fontFamily: FONT_BODY }}>{modelError}</p>
              )}
              <p className="text-[11px] mt-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                Local models differ a lot in how reliably they follow the structured reply format. If a request comes
                back unreadable, a larger model usually fixes it.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            {missingKey ? (
              <Pill tone="warning" icon={KeyRound}>No {providerDef.label} key saved. Add one in Settings.</Pill>
            ) : keyStatus && keyStatus[provider] ? (
              <Pill tone="success" icon={ShieldCheck}>Key saved in the OS keychain</Pill>
            ) : (
              <Pill tone="default">Key status unknown</Pill>
            )}
          </div>
        )}
      </Panel>

      {messages.length === 0 && (
        <EmptyState
          icon={Sparkles}
          title="Ask about the palette you have open"
          body="Try a suggestion, or describe the direction you want in your own words."
          action={
            <div className="flex flex-wrap gap-2 justify-center max-w-md">
              {AI_SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="px-3 py-1.5 rounded-full text-[12px]" style={{ background: t.surface2, color: t.textSecondary, border: `1px solid ${t.borderSoft}`, fontFamily: FONT_BODY }}>
                  {s}
                </button>
              ))}
            </div>
          }
        />
      )}

      <div className="space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[82%] rounded-2xl px-4 py-3" style={{ background: m.role === "user" ? t.accent : t.surface2, color: m.role === "user" ? t.onAccent : t.textPrimary }}>
              <p className="text-[13.5px] leading-relaxed" style={{ fontFamily: FONT_BODY }}>{m.content}</p>
              {m.colors && m.colors.length > 0 && (
                <div>
                  <div className="flex gap-1.5 mt-3 mb-2.5">
                    {m.colors.map((hex, ci) => <div key={ci} className="flex-1 h-10 rounded-lg" style={{ background: hex, border: "1px solid rgba(0,0,0,0.15)" }} title={hex} />)}
                  </div>
                  <Btn size="sm" variant="primary" icon={Check} onClick={() => { dispatch({ type: "REPLACE_ALL", colors: m.colors }); pushToast("Applied to active palette", "check"); }}>
                    Apply to palette
                  </Btn>
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 flex items-center gap-2" style={{ background: t.surface2 }}>
              <Loader2 size={14} className="animate-spin" style={{ color: t.textTertiary }} />
              <span className="text-[12.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>Working on it</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sticky bottom-0 pt-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={modelReady ? "Ask about this palette" : "Pick a model above first"}
          className="flex-1 px-3.5 py-2.5 rounded-xl outline-none text-[13.5px]"
          style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        <IconBtn icon={Send} title="Send" onClick={() => send()} size={40} style={{ background: t.accent, color: t.onAccent }} />
      </div>
    </div>
  );
}
