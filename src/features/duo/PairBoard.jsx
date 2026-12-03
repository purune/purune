import { useState } from 'react';
import { powerText } from './format';
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';

export function moveCharacter(pairs, c, target) {
  const rows = pairs.map((p) => ({ ...p }));
  const key = c.side === 'left' ? 'l' : 'r';
  const source = rows.find((p) => p[key] === c.id);
  if (source?.id === target) return rows;
  if (target === 'new')
    rows.push({ id: crypto.randomUUID(), l: null, r: null });
  const dest =
    target === 'new'
      ? rows[rows.length - 1]
      : rows.find((p) => p.id === target);
  if (source) source[key] = dest?.[key] || null;
  if (dest) dest[key] = c.id;
  return rows.filter((p) => p.l || p.r);
}
function MatchCard({ c }) {
  if (!c) return null;
  return (
    <div className="duo-match-card">
      <span className="duo-portrait">
        {c.image && (
          <img
            src={c.image}
            alt=""
            draggable={false}
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        )}
      </span>
      <span>
        <strong>{c.name}</strong>
        <small>{c.class}</small>
        <b>
          Lv.{' '}
          {Number(c.level).toLocaleString('ko-KR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </b>
        <small>{powerText(c)}</small>
      </span>
    </div>
  );
}
function Drag({ id, children }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id,
  });
  return (
    <button
      type="button"
      className="duo-drag"
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ opacity: isDragging ? 0.55 : 1 }}
    >
      {children}
    </button>
  );
}
function Drop({ id, children, className = '' }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      className={'duo-drop ' + className + (isOver ? ' over' : '')}
      ref={setNodeRef}
    >
      {children}
    </div>
  );
}
export default function PairBoard({ d, act }) {
  const [selected, setSelected] = useState('');
  const [dragging, setDragging] = useState(null);
  const chars = d.characters.filter((c) => c.active);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const character = (id) => chars.find((c) => c.id === id);
  const draggedCharacter = dragging?.startsWith('char:')
    ? character(dragging.slice(5))
    : null;
  function collisions(args) {
    const kind = String(args.active.id).split(':')[0];
    const owner = character(String(args.active.id).slice(5))?.side;
    const hits = pointerWithin(args).filter((hit) => {
      const [zone, target] = String(hit.id).split(':');
      if (kind === 'group') return zone === 'group';
      if (zone === 'mate') return character(target)?.side !== owner;
      return zone === owner || zone === 'both';
    });
    return hits.sort(
      (a, b) =>
        Number(String(b.id).startsWith('mate:')) -
        Number(String(a.id).startsWith('mate:')),
    );
  }
  const save = (pairs) => act('pairs', { pairs });
  function reorder(from, to) {
    const rows = [...d.pairs];
    if (to < 0 || to >= rows.length || from === to) return;
    rows.splice(to, 0, rows.splice(from, 1)[0]);
    save(rows);
  }
  function drop({ active, over }) {
    setDragging(null);
    if (!over) return;
    const [kind, id] = active.id.split(':');
    const [zone, target] = over.id.split(':');
    if (kind === 'group') {
      const to = d.pairs.findIndex((p) => p.id === target);
      if (to >= 0)
        reorder(
          d.pairs.findIndex((p) => p.id === id),
          to,
        );
    } else {
      const c = chars.find((x) => x.id === id);
      if (zone === 'mate') {
        const mate = chars.find((x) => x.id === target);
        if (!c || !mate || mate.side === c.side) return;
        const rows = moveCharacter(d.pairs, mate, 'new');
        save(moveCharacter(rows, c, rows[rows.length - 1].id));
      } else if (c && (zone === c.side || zone === 'both'))
        save(moveCharacter(d.pairs, c, target));
    }
  }
  const picked = chars.find((c) => c.id === selected);
  return (
    <section>
      <h2>캐릭터 매칭</h2>
      <DndContext
        sensors={sensors}
        collisionDetection={collisions}
        onDragStart={({ active }) => setDragging(String(active.id))}
        onDragCancel={() => setDragging(null)}
        onDragEnd={drop}
      >
        <div className="duo-matching-grid">
          {d.pairs.map((p, i) => (
            <Drop key={p.id} id={'group:' + p.id} className="duo-pair">
              <div className="duo-controls">
                <Drag id={'group:' + p.id}>그룹 {i + 1} ↕</Drag>
                <button
                  disabled={!i}
                  aria-label="그룹 위로"
                  onClick={() => reorder(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  disabled={i === d.pairs.length - 1}
                  aria-label="그룹 아래로"
                  onClick={() => reorder(i, i + 1)}
                >
                  ↓
                </button>
              </div>
              <div className="duo-cols">
                {[
                  ['left', 'l'],
                  ['right', 'r'],
                ].map(([side, k]) => (
                  <Drop key={k} id={side + ':' + p.id}>
                    {p[k] ? (
                      <Drag id={'char:' + p[k]}>
                        <MatchCard c={character(p[k])} />
                      </Drag>
                    ) : (
                      <span className="duo-empty-slot">
                        {side === 'left' ? '푸룬 캐릭터' : '벳포 캐릭터'} 놓기
                      </span>
                    )}
                  </Drop>
                ))}
              </div>
            </Drop>
          ))}
        </div>
        <Drop id="both:new">새 그룹에 놓기</Drop>
        <div className="duo-unmatched-grid">
          {['left', 'right'].map((side) => {
            const available = chars.filter(
              (c) =>
                c.side === side &&
                !d.pairs.some((p) => p.l === c.id || p.r === c.id),
            );
            return (
              <Drop
                key={side}
                id={side + ':pool'}
                className={'duo-unmatched ' + side}
              >
                <h3>
                  {side === 'left'
                    ? '푸룬 미매칭 캐릭터'
                    : '벳포 미매칭 캐릭터'}{' '}
                  <small>{available.length}명</small>
                </h3>
                <div className="duo-unmatched-cards">
                  {available.map((c) => (
                    <Drop key={c.id} id={'mate:' + c.id}>
                      <Drag id={'char:' + c.id}>
                        <MatchCard c={c} />
                      </Drag>
                    </Drop>
                  ))}
                </div>
                <p className="duo-release-hint">이곳에 끌어 놓으면 매칭 해제</p>
              </Drop>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div className="duo-drag-preview">
              {draggedCharacter ? (
                <MatchCard c={draggedCharacter} />
              ) : (
                <strong>
                  그룹{' '}
                  {d.pairs.findIndex((p) => 'group:' + p.id === dragging) + 1}
                </strong>
              )}
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <div className="duo-controls">
        <select
          aria-label="이동할 캐릭터"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          <option value="">캐릭터 선택</option>
          {chars.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="이동할 그룹"
          disabled={!picked}
          value=""
          onChange={(e) => save(moveCharacter(d.pairs, picked, e.target.value))}
        >
          <option value="">이동할 위치</option>
          <option value="new">새 그룹</option>
          <option value="pool">매칭 해제</option>
          {d.pairs.map((p, i) => (
            <option key={p.id} value={p.id}>
              그룹 {i + 1}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
