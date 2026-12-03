import {
  act as reactAct,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import DuoApp from './DuoApp';
import { moveCharacter } from './PairBoard';

test('교환과 해제 후 반대쪽 캐릭터와 원본 배열을 보존한다', () => {
  const pairs = [
    { id: 'first', l: 'a', r: 'x' },
    { id: 'second', l: 'b', r: 'y' },
  ];
  const switched = moveCharacter(pairs, { id: 'a', side: 'left' }, 'second');
  expect(switched).toEqual([
    { id: 'first', l: 'b', r: 'x' },
    { id: 'second', l: 'a', r: 'y' },
  ]);
  expect(moveCharacter(switched, { id: 'a', side: 'left' }, 'pool')[1]).toEqual(
    { id: 'second', l: null, r: 'y' },
  );
  expect(pairs[0].l).toBe('a');
});

test('미매칭 캐릭터를 채워진 칸에 놓으면 기존 캐릭터가 빠진다', () => {
  const pairs = [{ id: 'first', l: 'a', r: 'x' }];
  expect(moveCharacter(pairs, { id: 'z', side: 'right' }, 'first')).toEqual([
    { id: 'first', l: 'a', r: 'z' },
  ]);
});

test('숙제, 원정대 등록, 통계 화면을 서버 데이터로 전환한다', async () => {
  const original = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      week: '2026-12-02',
      revision: '1',
      rosters: [
        { id: 'a', side: 'left', representative: '첫 원정대' },
        { id: 'b', side: 'left', representative: '둘째 원정대' },
        { id: 'c', side: 'right', representative: '벳포 원정대 대표' },
      ],
      characters: [],
      plans: [],
      records: [],
      history: [],
      gates: [],
      pairs: [],
      carry: [],
    }),
  });
  try {
    render(<DuoApp />);
    fireEvent.click(
      (await screen.findAllByRole('button', { name: '원정대 등록' }))[0],
    );
    expect(
      screen.getAllByRole('textbox', { name: '대표 캐릭터명' }),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '골드 통계' }));
    expect(
      await screen.findByRole('heading', { name: '원정대·캐릭터 상세 수익' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(3);
  } finally {
    global.fetch = original;
  }
});

test('레이드 체크 시 최고 난이도를 선택하고 뱃지로 난이도를 변경한다', () => {
  const Management = require('./Management').default;
  const act = jest.fn();
  const c = {
    id: 'c',
    roster_id: 'r',
    side: 'left',
    name: '테스트',
    class: '직업',
    level: 1780,
    active: true,
    memo: '',
  };
  render(
    <Management
      tab="캐릭터 설정"
      act={act}
      d={{
        characters: [c],
        rosters: [
          { id: 'r', side: 'left', representative: '대표', server: '서버' },
        ],
        plans: [],
        gates: ['하드', '노말', '나이트메어'].map((difficulty) => ({
          raid: 'belgardin',
          name: '벨가르딘',
          difficulty,
          gate: 1,
        })),
      }}
    />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: '벨가르딘' }));
  expect(act).toHaveBeenCalledWith(
    'plan',
    expect.objectContaining({ difficulty: '나이트메어', gold: true }),
  );
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('원정대별 미완료 레이드 수를 집계하고 캐릭터 카드에서는 골드를 숨긴다', () => {
  const { Homework } = require('./Homework');
  const characters = [
    {
      id: 'a',
      roster_id: 'r',
      side: 'left',
      active: true,
      name: '캐릭터A',
      class: '직업',
      level: 1780,
      memo: '',
    },
    {
      id: 'b',
      roster_id: 'r',
      side: 'left',
      active: true,
      name: '캐릭터B',
      class: '직업',
      level: 1780,
      memo: '',
    },
  ];
  render(
    <Homework
      act={jest.fn()}
      manage={jest.fn()}
      d={{
        characters,
        rosters: [
          { id: 'r', side: 'left', representative: '대표', server: '서버' },
        ],
        pairs: [],
        carry: [],
        plans: characters.map((c) => ({
          character: c.id,
          raid: 'serka',
          difficulty: '하드',
          gold: true,
        })),
        gates: [1, 2].map((gate) => ({
          raid: 'serka',
          name: '세르카',
          difficulty: '하드',
          gate,
          trade: 100,
          bound: 50,
        })),
        records: [
          { character: 'a', raid: 'serka', gate: 1, trade: 100, bound: 50 },
        ],
        history: [],
        week: '2026-12-03',
      }}
    />,
  );
  expect(screen.getByText('2개 남음')).toBeInTheDocument();
  expect(document.querySelector('.duo-remaining-chips b')).toHaveTextContent(
    '2',
  );
  expect(document.querySelector('.duo-trade-gold strong')).toHaveTextContent(
    '100',
  );
  expect(document.querySelector('.duo-bound-gold strong')).toHaveTextContent(
    '50',
  );
  for (const card of document.querySelectorAll('.duo-character-line')) {
    expect(card.textContent).not.toMatch(/거래|귀속|골드| G/);
  }
});

test('통계의 소유자 필터가 현재 수익·남은 금액·캐릭터 상세에 함께 적용된다', () => {
  const { Stats } = require('./Homework');
  const d = {
    week: '2026-12-02',
    rosters: [
      { id: 'a', side: 'left', representative: '푸룬대표' },
      { id: 'b', side: 'right', representative: '벳포대표' },
    ],
    characters: [
      {
        id: 'x',
        roster_id: 'a',
        side: 'left',
        name: '푸룬캐릭',
        active: true,
        level: 1780,
      },
      {
        id: 'y',
        roster_id: 'b',
        side: 'right',
        name: '벳포캐릭',
        active: true,
        level: 1780,
      },
    ],
    plans: [
      { character: 'x', raid: 'r', difficulty: '하드', gold: true },
      { character: 'y', raid: 'r', difficulty: '하드', gold: true },
    ],
    gates: [1, 2].map((gate) => ({
      raid: 'r',
      difficulty: '하드',
      gate,
      trade: 100,
      bound: 20,
      name: '레이드',
    })),
    records: [{ character: 'x', raid: 'r', gate: 1, trade: 100, bound: 20 }],
    carry: [],
    history: [
      { week: '2026-12-02', character: 'x', trade: 100, bound: 20, pending: 0 },
    ],
  };
  render(<Stats d={d} />);
  fireEvent.click(
    within(screen.getByRole('group', { name: '수익 소유자' })).getByRole(
      'button',
      { name: '푸룬' },
    ),
  );
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(screen.getAllByRole('table')).toHaveLength(1);
  expect(screen.queryByText('벳포캐릭')).not.toBeInTheDocument();
  const progress = document.querySelector('.duo-progress-card');
  expect(progress.textContent).toContain('현재 획득');
  expect(progress.textContent).toContain('남은 획득 가능');
  expect(
    progress.querySelectorAll('.duo-trade-gold strong')[0],
  ).toHaveTextContent('100');
  expect(
    progress.querySelectorAll('.duo-trade-gold strong')[1],
  ).toHaveTextContent('100');
});

function checkFixture() {
  return {
    week: '2026-12-02',
    revision: '1',
    rosters: [
      { id: 'r', side: 'left', representative: '대표', server: '서버' },
    ],
    characters: [
      {
        id: 'a',
        roster_id: 'r',
        side: 'left',
        active: true,
        name: '대기열캐릭터',
        class: '직업',
        level: 1780,
        memo: '',
      },
    ],
    plans: ['serka', 'belgardin'].map((raid) => ({
      character: 'a',
      raid,
      difficulty: '노말',
      gold: true,
    })),
    gates: ['serka', 'belgardin'].flatMap((raid) =>
      [1, 2].map((gate) => ({
        raid,
        difficulty: '노말',
        gate,
        name: raid === 'serka' ? '세르카' : '벨가르딘',
        trade: 100,
        bound: 50,
      })),
    ),
    records: [],
    pairs: [],
    carry: [],
  };
}
const response = (value) => ({ ok: true, json: async () => value });
function changeResponse(body, revision) {
  return {
    week: body.week,
    revision,
    patch: {
      removed: [],
      added: [1, 2].map((gate) => ({
        week: body.week,
        character: 'a',
        raid: body.raid,
        difficulty: '노말',
        gate,
        trade: 100,
        bound: 50,
      })),
    },
  };
}
test('저장 응답 전에도 연속 체크하고 최신 버전으로 순차 저장하며 통계는 탭 진입 시 조회한다', async () => {
  const original = global.fetch;
  let finish;
  const bodies = [];
  global.fetch = jest.fn((url, options) => {
    if (!options?.body) {
      if (String(url).includes('history=1'))
        return Promise.resolve(
          response({ week: '2026-12-02', revision: '3', history: [] }),
        );
      return Promise.resolve(response(checkFixture()));
    }
    const body = JSON.parse(options.body);
    bodies.push(body);
    if (bodies.length === 1)
      return new Promise((resolve) => {
        finish = () => resolve(response(changeResponse(body, '2')));
      });
    return Promise.resolve(response(changeResponse(body, '3')));
  });
  try {
    render(<DuoApp />);
    const first = await screen.findByRole('checkbox', { name: /세르카/ });
    const second = screen.getByRole('checkbox', { name: /벨가르딘/ });
    fireEvent.click(first);
    expect(first).toBeChecked();
    expect(second).toBeEnabled();
    fireEvent.click(second);
    expect(second).toBeChecked();
    expect(bodies).toHaveLength(1);
    await reactAct(async () => finish());
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies.map((b) => b.revision)).toEqual(['1', '2']);
    expect(
      global.fetch.mock.calls.filter(([url]) =>
        String(url).includes('history'),
      ),
    ).toHaveLength(0);
    expect(
      global.fetch.mock.calls.filter(([, options]) => !options?.body),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '골드 통계' }));
    await screen.findByRole('heading', { name: '원정대·캐릭터 상세 수익' });
    expect(
      global.fetch.mock.calls.filter(([url]) =>
        String(url).includes('history=1'),
      ),
    ).toHaveLength(1);
  } finally {
    global.fetch = original;
  }
});

test('저장 충돌 시 최신 버전을 읽고 재시도한다', async () => {
  const original = global.fetch;
  const revisions = [];
  let gets = 0;
  global.fetch = jest.fn((url, options) => {
    if (!options?.body)
      return Promise.resolve(
        response({ ...checkFixture(), revision: ++gets === 1 ? '1' : '5' }),
      );
    const body = JSON.parse(options.body);
    revisions.push(body.revision);
    if (revisions.length === 1)
      return Promise.resolve({
        ok: false,
        status: 409,
        json: async () => ({ error: '충돌' }),
      });
    return Promise.resolve(response(changeResponse(body, '6')));
  });
  try {
    render(<DuoApp />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /세르카/ }));
    await waitFor(() => expect(revisions).toEqual(['1', '5']));
    await waitFor(() =>
      expect(screen.queryByText(/저장 중 ·/)).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('checkbox', { name: /세르카/ })).toBeChecked();
  } finally {
    global.fetch = original;
  }
});

test('저장 실패 시 서버 상태로 되돌리고 오류를 표시한다', async () => {
  const original = global.fetch;
  global.fetch = jest.fn((url, options) =>
    options?.body
      ? Promise.reject(new Error('연결 실패'))
      : Promise.resolve(response(checkFixture())),
  );
  try {
    render(<DuoApp />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /세르카/ }));
    await screen.findByRole('alert');
    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: /세르카/ }),
      ).not.toBeChecked(),
    );
  } finally {
    global.fetch = original;
  }
});

test('같은 레이드의 대기 중 반복 클릭은 최종 상태로 합치고 주차 변경 시 이전 요청을 버린다', async () => {
  const original = global.fetch;
  let finish;
  const bodies = [];
  let gets = 0;
  global.fetch = jest.fn((url, options) => {
    if (!options?.body)
      return Promise.resolve(
        response({
          ...checkFixture(),
          week: ++gets === 1 ? '2026-12-02' : '2026-12-09',
        }),
      );
    const body = JSON.parse(options.body);
    bodies.push(body);
    return new Promise((resolve) => {
      finish = () =>
        resolve({
          ok: false,
          status: 409,
          json: async () => ({ error: '주차 변경' }),
        });
    });
  });
  try {
    render(<DuoApp />);
    const box = await screen.findByRole('checkbox', { name: /세르카/ });
    fireEvent.click(box);
    fireEvent.click(box);
    fireEvent.click(box);
    expect(box).toBeChecked();
    expect(screen.getByText('저장 중 · 2건')).toBeInTheDocument();
    await reactAct(async () => finish());
    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: /세르카/ }),
      ).not.toBeChecked(),
    );
    expect(bodies).toHaveLength(1);
    expect(screen.getByRole('alert')).toHaveTextContent('주차가 변경');
  } finally {
    global.fetch = original;
  }
});

test('상단에는 원정대 합계를 표시하고 원정대에 마우스를 올리면 개별 집계를 표시한다',()=>{
  const {Homework}=require('./Homework');
  const characters=[['a','r1'],['b','r2'],['c','r2']].map(([id,roster_id])=>({id,roster_id,side:'left',active:true,name:id,class:'직업',level:1780,memo:''}));
  render(<Homework act={jest.fn()} manage={jest.fn()} d={{
    week:'2026-12-02',characters,rosters:[{id:'r1',side:'left',representative:'첫대표',server:'서버'},{id:'r2',side:'left',representative:'둘째대표',server:'서버'}],
    plans:characters.map(c=>({character:c.id,raid:'serka',difficulty:'하드',gold:true})),
    gates:[1,2].map(gate=>({raid:'serka',difficulty:'하드',gate,name:'세르카',trade:100,bound:50})),
    records:[],carry:[],pairs:[]
  }}/>);
  const summary=screen.getByLabelText('푸룬 원정대 요약');
  expect(summary.querySelector('.duo-remaining-chips b')).toHaveTextContent('3');
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  fireEvent.mouseEnter(within(summary).getByRole('button',{name:/첫대표/}));
  expect(screen.getByRole('tooltip').querySelector('b')).toHaveTextContent('1');
  fireEvent.mouseEnter(within(summary).getByRole('button',{name:/둘째대표/}));
  expect(screen.getByRole('tooltip').querySelector('b')).toHaveTextContent('2');
  fireEvent.mouseLeave(summary.querySelector('.duo-roster-info-list'));
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});
