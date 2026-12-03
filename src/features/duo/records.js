const key = (record) =>
  [record.week, record.character, record.raid, record.gate].join(':');

export function applyRecordPatch(state, response) {
  const removed = new Set(response.patch.removed.map(key));
  const records = new Map(
    state.records.filter((r) => !removed.has(key(r))).map((r) => [key(r), r]),
  );
  response.patch.added.forEach((r) => records.set(key(r), r));
  return {
    ...state,
    week: response.week,
    revision: response.revision,
    records: [...records.values()],
  };
}

export function previewChecks(state, operations) {
  if (!state) return state;
  let records = [...state.records];
  for (const operation of operations) {
    if (operation.week !== state.week) continue;
    const { ids, raid, difficulty, done } = operation;
    if (!done) {
      records = records.filter(
        (r) => !(ids.includes(r.character) && r.raid === raid),
      );
      continue;
    }
    for (const id of ids) {
      const plan = state.plans.find(
        (p) =>
          p.character === id && p.raid === raid && p.difficulty === difficulty,
      );
      if (!plan) continue;
      for (const gate of state.gates.filter(
        (g) => g.raid === raid && g.difficulty === difficulty,
      )) {
        if (
          [...records, ...state.carry].some(
            (r) =>
              r.character === id && r.raid === raid && r.gate === gate.gate,
          )
        )
          continue;
        records.push({
          week: state.week,
          character: id,
          raid,
          gate: gate.gate,
          difficulty,
          gold: true,
          trade: gate.trade,
          bound: gate.bound,
        });
      }
    }
  }
  return { ...state, records };
}
