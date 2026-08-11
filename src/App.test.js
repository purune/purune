import { render, screen } from '@testing-library/react';
import App from './App';

test('renders brand and calculator title', () => {
  render(<App />);
  expect(screen.getByText(/PURUNE/i)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /레이드 딜 지분 계산기/i })).toBeInTheDocument();
});

test('switches to CPM calculator tab', () => {
  render(<App />);
  screen.getByRole('button', { name: /CPM 계산기/i }).click();
  expect(screen.getByRole('heading', { name: /^CPM 계산기$/i })).toBeInTheDocument();
});
