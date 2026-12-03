import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import { raids } from './data/raids';

test('renders brand and calculator title', () => {
  render(<App />);
  expect(screen.getByText(/PURUNE/i)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '컷 한눈에 보기' })).toBeInTheDocument();
  expect(within(screen.getByRole('navigation', { name: '기능 탭' })).getAllByRole('button')[0]).toHaveTextContent('컷 한눈에 보기');
  fireEvent.click(screen.getByRole('button', { name: '딜 지분 계산기' }));
  expect(screen.getByRole('heading', { name: /레이드 딜 지분 계산기/i })).toBeInTheDocument();
});

test('switches to CPM calculator tab', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /CPM 계산기/i }));
  expect(screen.getByRole('heading', { name: /^CPM 계산기$/i })).toBeInTheDocument();
});

test('shows every raid and difficulty without selecting options', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: '컷 한눈에 보기' }));
  expect(screen.getByRole('heading', { name: '컷 한눈에 보기' })).toBeInTheDocument();
  for (const raid of raids) {
    expect(screen.getByRole('heading', { name: raid.name + ' ' + raid.partySize + '인' })).toBeInTheDocument();
  }
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(
    raids.reduce((count, raid) => count + raid.difficulties.length, 0),
  );
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('filters configured raids and applies difficulty visibility', () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: '컷 한눈에 보기' }));
  const filters = screen.getByRole('group', { name: '레이드 필터' });
  fireEvent.click(within(filters).getByRole('button', { name: raids[0].name }));
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: '레이드 설정' }));
  const dialog = screen.getByRole('dialog', { name: '레이드 설정' });
  const raid = within(dialog).getByRole('group', { name: raids[0].name });
  fireEvent.click(within(raid).getByRole('checkbox', { name: raids[0].difficulties[0].name }));
  fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(
    raids.reduce((count, raid) => count + raid.difficulties.length, 0) - 1,
  );
  expect(JSON.parse(localStorage.getItem('purune-cuts-visible'))[raids[0].id])
    .not.toContain(raids[0].difficulties[0].id);
  localStorage.removeItem('purune-cuts-visible');
});
