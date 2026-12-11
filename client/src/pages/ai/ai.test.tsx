/**
 * pages/ai/ai.test.tsx
 * AI Insights page: the review-before-acting label, the summary with "Based on N items",
 * the chat flow (example question -> POST /api/ai/ask -> answer with its data and label),
 * the fallback notice, and safe text rendering.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { AIInsightResponse, GroundingItem } from '../../lib/types';
import { LocationScopeProvider } from '../../state/LocationScope';
import { jsonResponse, renderWithProviders } from '../../test/render';
import { AiInsightsPage } from './AiInsightsPage';
import { AnswerText } from './AnswerText';

const item: GroundingItem = {
  productId: 7, sku: 'GRO-002', productName: 'Toor Dal 1kg', category: 'Grocery', locationName: 'Chennai T. Nagar Store',
  status: 'OutOfStock', onHand: 0, available: 0, reorderPoint: 120, maxStock: 420, avgDailySales: 16,
  daysOfCover: 0, suggestedReorderQty: 420, stockValue: 0,
};

function insight(answer: string, overrides: Partial<AIInsightResponse> = {}): AIInsightResponse {
  return {
    answer,
    provider: 'mock',
    model: null,
    usedFallback: false,
    notice: null,
    basedOn: { description: 'Items with 7 days of cover or less', scope: 'All locations', itemCount: 1, totalMatching: 12, metrics: [{ label: 'Matching items', value: '12' }], items: [item] },
    generatedAt: '2026-12-05T08:00:00.000Z',
    disclaimer: 'AI-generated from your inventory data. Review the numbers before acting on them.',
    ...overrides,
  };
}

describe('AnswerText', () => {
  it('turns "- " lines into a list and never renders HTML', () => {
    render(<AnswerText text={'Two items:\n- A <b>bold</b>\n- B'} />);
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('A <b>bold</b>')).toBeInTheDocument(); // shown as text, not markup
  });
});

describe('AiInsightsPage', () => {
  let fetchMock: Mock<(url: string, init?: RequestInit) => Promise<Response>>;

  beforeEach(() => {
    window.localStorage.setItem(
      'ivd.session',
      JSON.stringify({ token: 't', user: { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null } }),
    );
    fetchMock = vi.fn((url: string, init?: RequestInit): Promise<Response> => {
      if (url.startsWith('/api/ai/status')) return Promise.resolve(jsonResponse({ provider: 'mock', model: null, warning: null }));
      if (url.startsWith('/api/ai/summary')) return Promise.resolve(jsonResponse(insight('Inventory summary for All locations:\n- 14 items are out of stock.')));
      if (url.startsWith('/api/ai/ask')) {
        const { question } = JSON.parse(String(init?.body)) as { question: string };
        return Promise.resolve(
          jsonResponse(
            insight(`Answer to: ${question}\n- Toor Dal 1kg at Chennai T. Nagar Store: 0 available`, {
              understoodAs: 'Out of stock · Grocery',
              followUp: question === 'What about Pune?',
              suggestions: ['What about Pune?'],
            }),
          ),
        );
      }
      if (url.startsWith('/api/locations')) return Promise.resolve(jsonResponse([]));
      return Promise.resolve(jsonResponse({ user: { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null } }));
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  const renderPage = () =>
    renderWithProviders(
      <LocationScopeProvider>
        <AiInsightsPage />
      </LocationScopeProvider>,
      { route: '/ai' },
    );

  it('always shows the review-before-acting notice', () => {
    renderPage();
    expect(screen.getByRole('note')).toHaveTextContent(/Always review the numbers before acting/);
  });

  it('shows the daily summary with the data it was based on', async () => {
    renderPage();
    expect(await screen.findByText('14 items are out of stock.')).toBeInTheDocument();
    expect(screen.getByText(/Based on 1 item \(top 1 of 12\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/AI-generated: review before acting/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Offline assistant').length).toBeGreaterThan(0);
  });

  it('asks an example question and shows the grounded answer', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Which items will run out this week?' }));

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ai/ask',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ question: 'Which items will run out this week?' }) }),
    );
    const log = screen.getByRole('log');
    expect(await within(log).findByText('Answer to: Which items will run out this week?')).toBeInTheDocument();
    expect(within(log).getByRole('link', { name: 'Toor Dal 1kg' })).toHaveAttribute('href', '/products/7');
    expect(within(log).getByText(/AI-generated: review before acting/)).toBeInTheDocument();
  });

  it('sends a typed question and clears the box', async () => {
    renderPage();
    const input = screen.getByLabelText('Ask a question about your inventory');
    await userEvent.type(input, 'What is low in Pune?{Enter}');
    expect(await screen.findByText('Answer to: What is low in Pune?')).toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('offers follow-up suggestions and sends the previous question with them', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'What is out of stock right now?' }));
    const log = screen.getByRole('log');
    expect(await within(log).findByText('Out of stock · Grocery')).toBeInTheDocument(); // "Understood as ..."

    await userEvent.click(await screen.findByRole('button', { name: 'What about Pune?' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ai/ask',
      expect.objectContaining({ body: JSON.stringify({ question: 'What about Pune?', previousQuestion: 'What is out of stock right now?' }) }),
    );
    expect(await within(log).findByText('Follow-up')).toBeInTheDocument();
  });

  it('shows the fallback notice when the offline assistant stepped in', async () => {
    const defaultImpl = fetchMock.getMockImplementation();
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url.startsWith('/api/ai/summary')) {
        return Promise.resolve(jsonResponse(insight('Summary', { usedFallback: true, notice: 'The AI service was unavailable, so the offline assistant wrote this answer from the same data.' })));
      }
      if (url.startsWith('/api/ai/status')) return Promise.resolve(jsonResponse({ provider: 'llm', model: 'claude-opus-5-5', warning: null }));
      return defaultImpl ? defaultImpl(url, init) : Promise.resolve(jsonResponse([]));
    });
    renderPage();
    expect(await screen.findByText(/The AI service was unavailable/)).toBeInTheDocument();
    expect(await screen.findByText('Claude (claude-opus-5-5)')).toBeInTheDocument();
  });
});
