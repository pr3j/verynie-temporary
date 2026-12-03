/* ============================== learning academy ============================== */

const LEVEL_META = {
  starter: { label: "Starter", tone: "default", blurb: "No background needed" },
  working: { label: "Working", tone: "accent", blurb: "Assumes the basics" },
  deep: { label: "Deep dive", tone: "warning", blurb: "Goes into the details" },
};

/** The full lesson, opened as its own window so it can be read properly. */
function LessonModal({ lesson, onClose, onGoTo }) {
  const t = useT();
  const meta = LEVEL_META[lesson.level] || LEVEL_META.starter;
  const track = LESSON_TRACKS.find((x) => x.id === lesson.track);

  return (
    <ModalShell onClose={onClose} width={780} align="top">
      <div className="max-h-[76vh] overflow-y-auto">
        <div className="sticky top-0 z-10 px-6 pt-5 pb-4" style={{ background: t.surface, borderBottom: `1px solid ${t.borderSoft}` }}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Pill tone={meta.tone}>{meta.label}</Pill>
                <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{track ? track.label : ""}</span>
                <span className="text-[11px] flex items-center gap-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                  <Clock3 size={11} /> {lesson.minutes} min
                </span>
              </div>
              <h2 className="text-[19px] font-semibold leading-snug" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{lesson.title}</h2>
            </div>
            <IconBtn icon={X} title="Close" size={30} onClick={onClose} />
          </div>
        </div>

        <div className="px-6 py-5">
          <p className="text-[13.5px] leading-relaxed mb-6 pb-5" style={{ color: t.textSecondary, fontFamily: FONT_BODY, borderBottom: `1px solid ${t.borderSoft}` }}>
            {lesson.summary}
          </p>

          <div className="space-y-7">
            {lesson.sections.map((section, si) => (
              <div key={si}>
                <h3 className="text-[15px] font-semibold mb-2.5 flex items-center gap-2" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>
                  <span className="text-[11px] w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: t.surface2, color: t.textTertiary, fontFamily: FONT_MONO }}>{si + 1}</span>
                  {section.heading}
                </h3>
                <div className="space-y-3 pl-7">
                  {section.body.map((para, pi) => (
                    <p key={pi} className="text-[13px] leading-[1.7]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{para}</p>
                  ))}
                  {section.bullets && (
                    <ul className="space-y-2">
                      {section.bullets.map((b, bi) => (
                        <li key={bi} className="flex gap-2.5 text-[13px] leading-[1.65]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                          <span className="mt-[7px] w-1.5 h-1.5 rounded-full shrink-0" style={{ background: t.accent }} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {section.example && (
                    <div className="rounded-xl p-3.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
                      <div className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Example</div>
                      {section.example.colors && (
                        <div className="flex rounded-lg overflow-hidden mb-2.5" style={{ border: `1px solid ${t.borderSoft}` }}>
                          {section.example.colors.map((hex, hi) => (
                            <div key={hi} className="flex-1 h-12" style={{ background: hex }} title={hex} />
                          ))}
                        </div>
                      )}
                      <div className="text-[12.5px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{section.example.label}</div>
                      {section.example.note && (
                        <div className="text-[12px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{section.example.note}</div>
                      )}
                      {section.example.colors && (
                        <div className="text-[10.5px] mt-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{section.example.colors.join("   ")}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-xl p-4" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-2.5 flex items-center gap-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
              <Lightbulb size={12} /> Worth remembering
            </div>
            <ul className="space-y-2">
              {lesson.keyPoints.map((k, ki) => (
                <li key={ki} className="flex gap-2.5 text-[12.5px] leading-relaxed" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>
                  <Check size={14} style={{ color: t.accent, flexShrink: 0, marginTop: 2 }} />
                  <span>{k}</span>
                </li>
              ))}
            </ul>
          </div>

          {lesson.practice && (
            <div className="mt-4 rounded-xl p-4" style={{ background: `${t.accent}12`, border: `1px solid ${t.accent}44` }}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-2 flex items-center gap-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                <Wand2 size={12} /> Try it now
              </div>
              <div className="text-[13.5px] font-semibold mb-2.5" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{lesson.practice.title}</div>
              <ol className="space-y-2 mb-3.5">
                {lesson.practice.steps.map((s, si) => (
                  <li key={si} className="flex gap-2.5 text-[12.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                    <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[9.5px]" style={{ background: t.accent, color: t.onAccent, fontFamily: FONT_MONO }}>{si + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              {lesson.related && (
                <Btn variant="primary" icon={ArrowRight} onClick={() => { onGoTo(lesson.related.tab); onClose(); }}>{lesson.related.label}</Btn>
              )}
            </div>
          )}

          <div className="flex justify-end mt-5">
            <Btn variant="ghost" onClick={onClose}>Done</Btn>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

/** A glossary term, opened in its own window. */
function TermModal({ entry, onClose }) {
  const t = useT();
  return (
    <ModalShell onClose={onClose} width={520} align="center">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{entry.category}</div>
            <h3 className="text-[17px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{entry.term}</h3>
          </div>
          <IconBtn icon={X} title="Close" size={28} onClick={onClose} />
        </div>
        <p className="text-[13.5px] leading-relaxed mb-3" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{entry.def}</p>
        {entry.detail && (
          <p className="text-[13px] leading-[1.7]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{entry.detail}</p>
        )}
        <div className="flex justify-end mt-4">
          <Btn variant="ghost" onClick={onClose}>Close</Btn>
        </div>
      </div>
    </ModalShell>
  );
}

function LearningTab({ setActiveTab }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState("all");
  const [openLesson, setOpenLesson] = useState(null);
  const [openTerm, setOpenTerm] = useState(null);
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  const q = query.trim().toLowerCase();

  const filteredLessons = LESSONS.filter((l) => {
    const inTrack = track === "all" || l.track === track;
    if (!inTrack) return false;
    if (!q) return true;
    return (
      l.title.toLowerCase().includes(q) ||
      l.summary.toLowerCase().includes(q) ||
      l.sections.some((s) => s.heading.toLowerCase().includes(q) || s.body.some((b) => b.toLowerCase().includes(q)))
    );
  });

  const filteredGlossary = GLOSSARY.filter((g) =>
    !q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q) || (g.detail || "").toLowerCase().includes(q)
  );

  const categories = [...new Set(GLOSSARY.map((g) => g.category))];
  const totalMinutes = LESSONS.reduce((sum, l) => sum + l.minutes, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Learning Academy</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>Color, explained properly</h1>
        <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {LESSONS.length} lessons and {GLOSSARY.length} glossary entries, about {Math.round(totalMinutes / 60)} hours of
          reading in total. Every lesson opens as its own window with worked examples and something to try in the
          tools once you are done. Read in any order, or start with Foundations.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl flex-1 min-w-[240px]" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
          <Search size={14} style={{ color: t.textTertiary }} />
          <input
            value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lessons and glossary"
            className="flex-1 bg-transparent outline-none text-[13px]"
            style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
          />
        </div>
        <Btn
          variant={glossaryOpen ? "primary" : "subtle"}
          icon={BookMarked}
          onClick={() => setGlossaryOpen((v) => !v)}
        >
          Glossary ({filteredGlossary.length})
        </Btn>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setTrack("all")}
          className="px-3 py-1.5 rounded-lg text-[12px]"
          style={{ background: track === "all" ? t.accent : t.surface2, color: track === "all" ? t.onAccent : t.textSecondary, border: `1px solid ${track === "all" ? t.accent : t.borderSoft}`, fontFamily: FONT_BODY }}
        >
          All lessons
        </button>
        {LESSON_TRACKS.map((tr) => {
          const count = LESSONS.filter((l) => l.track === tr.id).length;
          return (
            <button
              key={tr.id} onClick={() => setTrack(tr.id)} title={tr.blurb}
              className="px-3 py-1.5 rounded-lg text-[12px]"
              style={{ background: track === tr.id ? t.accent : t.surface2, color: track === tr.id ? t.onAccent : t.textSecondary, border: `1px solid ${track === tr.id ? t.accent : t.borderSoft}`, fontFamily: FONT_BODY }}
            >
              {tr.label} <span style={{ opacity: 0.7 }}>{count}</span>
            </button>
          );
        })}
      </div>

      {LESSON_TRACKS.filter((tr) => track === "all" || tr.id === track).map((tr) => {
        const lessons = filteredLessons.filter((l) => l.track === tr.id);
        if (lessons.length === 0) return null;
        return (
          <div key={tr.id}>
            <div className="flex items-baseline gap-2.5 mb-3">
              <h2 className="text-[15px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr.label}</h2>
              <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr.blurb}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {lessons.map((lesson) => {
                const meta = LEVEL_META[lesson.level] || LEVEL_META.starter;
                return (
                  <button
                    key={lesson.id}
                    onClick={() => setOpenLesson(lesson)}
                    className="text-left rounded-2xl p-4 flex flex-col h-full transition-transform"
                    style={{ background: t.surface, border: `1px solid ${t.border}` }}
                  >
                    <div className="flex items-center gap-2 mb-2.5">
                      <Pill tone={meta.tone}>{meta.label}</Pill>
                      <span className="text-[10.5px] flex items-center gap-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                        <Clock3 size={10} /> {lesson.minutes} min
                      </span>
                    </div>
                    <div className="text-[13.5px] font-semibold mb-1.5 leading-snug" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{lesson.title}</div>
                    <p className="text-[12px] leading-relaxed mb-3 flex-1" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{lesson.summary}</p>
                    <div className="flex items-center gap-1.5 text-[11.5px]" style={{ color: t.accent, fontFamily: FONT_BODY }}>
                      Open lesson <ChevronRight size={12} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {filteredLessons.length === 0 && (
        <EmptyState icon={Search} title="No matching lessons" body={`Nothing in the academy matches "${query}". Try the glossary, or clear the search.`} />
      )}

      {glossaryOpen && (
        <Panel title={`Glossary (${filteredGlossary.length})`} eyebrow="Click any term for the full explanation">
          {categories.map((cat) => {
            const terms = filteredGlossary.filter((g) => g.category === cat);
            if (terms.length === 0) return null;
            return (
              <div key={cat} className="mb-5 last:mb-0">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{cat}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {terms.map((g) => (
                    <button
                      key={g.term}
                      onClick={() => setOpenTerm(g)}
                      className="text-left p-3 rounded-xl"
                      style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}
                    >
                      <div className="text-[12.5px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{g.term}</div>
                      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{g.def}</p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {filteredGlossary.length === 0 && (
            <EmptyState icon={Search} title="No matching terms" body={`Nothing in the glossary matches "${query}".`} />
          )}
        </Panel>
      )}

      {openLesson && <LessonModal lesson={openLesson} onClose={() => setOpenLesson(null)} onGoTo={setActiveTab} />}
      {openTerm && <TermModal entry={openTerm} onClose={() => setOpenTerm(null)} />}
    </div>
  );
}
