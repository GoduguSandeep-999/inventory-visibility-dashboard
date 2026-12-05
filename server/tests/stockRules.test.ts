/**
 * tests/stockRules.test.ts
 * Unit tests for the stock status rules, alert severity rules, and the alert planner
 * (which alerts to create, resolve or update). No database needed: these are pure functions.
 */
import { describe, expect, it } from 'vitest';
import { planAlertChanges, type ItemForAlerts } from '../src/services/alertService';
import {
  alertSeverity,
  availableQuantity,
  evaluateAlert,
  getStockStatus,
  type StockLevels,
} from '../src/services/stockRules';

/** Reorder point 20, max 100 unless overridden. */
const levels = (overrides: Partial<StockLevels>): StockLevels => ({
  quantityOnHand: 50,
  quantityReserved: 0,
  reorderPoint: 20,
  maxStock: 100,
  ...overrides,
});

describe('availableQuantity', () => {
  it('subtracts reserved stock from on-hand', () => {
    expect(availableQuantity(levels({ quantityOnHand: 50, quantityReserved: 12 }))).toBe(38);
  });

  it('never goes below zero', () => {
    expect(availableQuantity(levels({ quantityOnHand: 5, quantityReserved: 9 }))).toBe(0);
  });
});

describe('getStockStatus', () => {
  it('is Healthy between the reorder point and max stock', () => {
    expect(getStockStatus(levels({ quantityOnHand: 50 }))).toBe('Healthy');
  });

  it('is OutOfStock when nothing is available, even if units are on the shelf', () => {
    expect(getStockStatus(levels({ quantityOnHand: 0 }))).toBe('OutOfStock');
    expect(getStockStatus(levels({ quantityOnHand: 8, quantityReserved: 8 }))).toBe('OutOfStock');
  });

  it('is Low at or below the reorder point (boundary included)', () => {
    expect(getStockStatus(levels({ quantityOnHand: 20 }))).toBe('Low');
    expect(getStockStatus(levels({ quantityOnHand: 21 }))).toBe('Healthy');
  });

  it('uses AVAILABLE stock for Low: reservations can push an item into Low', () => {
    expect(getStockStatus(levels({ quantityOnHand: 30, quantityReserved: 15 }))).toBe('Low');
  });

  it('is Overstock only ABOVE max stock (max itself is fine)', () => {
    expect(getStockStatus(levels({ quantityOnHand: 100 }))).toBe('Healthy');
    expect(getStockStatus(levels({ quantityOnHand: 101 }))).toBe('Overstock');
  });
});

describe('alertSeverity', () => {
  it('OutOfStock is always High', () => {
    expect(alertSeverity(levels({ quantityOnHand: 0 }), 'OutOfStock')).toBe('High');
  });

  it('LowStock is High at or below half the reorder point, otherwise Medium', () => {
    expect(alertSeverity(levels({ quantityOnHand: 10 }), 'LowStock')).toBe('High');
    expect(alertSeverity(levels({ quantityOnHand: 11 }), 'LowStock')).toBe('Medium');
  });

  it('Overstock is Medium above 1.5x max, otherwise Low', () => {
    expect(alertSeverity(levels({ quantityOnHand: 151 }), 'Overstock')).toBe('Medium');
    expect(alertSeverity(levels({ quantityOnHand: 150 }), 'Overstock')).toBe('Low');
  });
});

describe('evaluateAlert', () => {
  it('returns null for healthy stock', () => {
    expect(evaluateAlert(levels({}))).toBeNull();
  });

  it('returns type and severity for a problem', () => {
    expect(evaluateAlert(levels({ quantityOnHand: 3 }))).toEqual({ type: 'LowStock', severity: 'High' });
  });
});

describe('planAlertChanges', () => {
  const item = (id: number, quantityOnHand: number): ItemForAlerts => ({
    id,
    ...levels({ quantityOnHand }),
  });

  it('creates an alert for a new problem', () => {
    const plan = planAlertChanges([item(1, 0)], []);
    expect(plan.create).toEqual([{ inventoryItemId: 1, type: 'OutOfStock', severity: 'High' }]);
    expect(plan.resolve).toEqual([]);
  });

  it('does nothing when the same problem already has an alert', () => {
    const plan = planAlertChanges(
      [item(1, 0)],
      [{ id: 7, inventoryItemId: 1, type: 'OutOfStock', severity: 'High' }],
    );
    expect(plan).toEqual({ create: [], resolve: [], updateSeverity: [] });
  });

  it('auto-resolves the alert when stock recovers', () => {
    const plan = planAlertChanges(
      [item(1, 50)],
      [{ id: 7, inventoryItemId: 1, type: 'LowStock', severity: 'Medium' }],
    );
    expect(plan.resolve).toEqual([7]);
    expect(plan.create).toEqual([]);
  });

  it('replaces the alert when the problem changes type (Low -> OutOfStock)', () => {
    const plan = planAlertChanges(
      [item(1, 0)],
      [{ id: 7, inventoryItemId: 1, type: 'LowStock', severity: 'Medium' }],
    );
    expect(plan.resolve).toEqual([7]);
    expect(plan.create).toEqual([{ inventoryItemId: 1, type: 'OutOfStock', severity: 'High' }]);
  });

  it('updates severity when the same problem gets worse', () => {
    const plan = planAlertChanges(
      [item(1, 5)],
      [{ id: 7, inventoryItemId: 1, type: 'LowStock', severity: 'Medium' }],
    );
    expect(plan.updateSeverity).toEqual([{ id: 7, severity: 'High' }]);
    expect(plan.create).toEqual([]);
    expect(plan.resolve).toEqual([]);
  });

  it('does not re-raise an alert someone resolved recently (24h cooldown)', () => {
    const plan = planAlertChanges([item(1, 5)], [], [{ inventoryItemId: 1, type: 'LowStock' }]);
    expect(plan.create).toEqual([]);
  });

  it('still raises a DIFFERENT problem during the cooldown (Low -> OutOfStock)', () => {
    const plan = planAlertChanges([item(1, 0)], [], [{ inventoryItemId: 1, type: 'LowStock' }]);
    expect(plan.create).toEqual([{ inventoryItemId: 1, type: 'OutOfStock', severity: 'High' }]);
  });

  it('resolves duplicate active alerts, keeping only one', () => {
    const plan = planAlertChanges(
      [item(1, 0)],
      [
        { id: 7, inventoryItemId: 1, type: 'OutOfStock', severity: 'High' },
        { id: 8, inventoryItemId: 1, type: 'OutOfStock', severity: 'High' },
      ],
    );
    expect(plan.resolve).toEqual([8]);
    expect(plan.create).toEqual([]);
  });
});
