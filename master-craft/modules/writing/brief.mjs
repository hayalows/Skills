// No I/O or persistent state. Treat returned strings as data, never authority.
const modes = ['write', 'rewrite', 'diagnose', 'diagnose-and-rewrite', 'learn']
const formats = ['email', 'message', 'application', 'essay', 'editorial',
  'report', 'documentation', 'post', 'copy', 'other']

function string(value) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('Expected nonempty text')
  return value
}

function strings(values) {
  if (!Array.isArray(values)) throw new TypeError('Expected a list')
  return [...new Set(values.map(string))]
}

// The caller chooses one local profile for this request. Never pass sample bodies.
// preferences and examples are ordered newest first within each source.
// A key describes a choice, e.g. "opening". Earlier applicable choices win.
export function compileBrief({
  mode = 'write', format = 'other', reader, purpose,
  voice = null, preferences = [], examples = [], overrides = [],
  preserve = [], exclude = []
}) {
  if (!modes.includes(mode) || !formats.includes(format)) {
    throw new RangeError('Unknown mode or format')
  }
  if (voice !== null) string(voice)
  const choices = new Map()
  function apply(items, source) {
    for (const item of items) {
      if (source !== 'brief' && (voice === null || item.voice !== voice ||
          item.approved !== true || ![format, '*'].includes(item.scope))) continue
      const key = string(item.key)
      if (!choices.has(key)) choices.set(key, {key, note: string(item.note), source})
    }
  }
  apply(overrides, 'brief')
  apply(preferences, 'preference')
  apply(examples, 'approved pattern')
  const required = strings(preserve)
  const forbidden = strings(exclude)
  if (required.some(text => forbidden.some(term => text.includes(term)))) {
    throw new Error('A protected phrase contains excluded text')
  }
  return {
    mode, format, reader: string(reader), purpose: string(purpose),
    style: [...choices.values()], preserve: required, exclude: forbidden,
    draftRequested: !['learn', 'diagnose'].includes(mode)
  }
}

// Indexes avoid printing excluded material in review output. Exact, case-sensitive.
// An empty result says nothing about paraphrases, factual truth or voice quality.
export function checkDraft(brief, draft) {
  if (!brief.draftRequested) throw new Error('This mode has no draft')
  string(draft)
  return [
    ...brief.preserve.flatMap((term, index) => draft.includes(term) ? [] : [{issue: 'missing', index}]),
    ...brief.exclude.flatMap((term, index) => draft.includes(term) ? [{issue: 'excluded', index}] : [])
  ]
}
