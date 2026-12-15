/**
 * pages/inventory/inventoryParams.test.ts
 * URL <-> filter state for the Inventory explorer: valid values round-trip, invalid ones fall
 * back to defaults, and defaults are kept out of the URL.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_INVENTORY_STATE, hasActiveFilters, parseInventoryParams, toInventoryParams } from './inventoryParams';

describe('inventory URL params', () => {
  it('parses valid values', () => {
    const state = parseInventoryParams(
      new URLSearchParams('search=rice&category=Grocery&status=Low&sort=available&order=desc&page=3&pageSize=50'),
    );
    expect(state).toEqual({
      search: 'rice',
      category: 'Grocery',
      status: 'Low',
      region: '',
      sort: 'available',
      order: 'desc',
      page: 3,
      pageSize: 50,
    });
  });

  it('falls back to defaults for invalid values', () => {
    const state = parseInventoryParams(
      new URLSearchParams('status=Banana&region=Mars&sort=password&page=-2&pageSize=7&order=up'),
    );
    expect(state).toEqual(DEFAULT_INVENTORY_STATE);
  });

  it('keeps defaults out of the URL', () => {
    expect(toInventoryParams(DEFAULT_INVENTORY_STATE).toString()).toBe('');
    expect(toInventoryParams({ ...DEFAULT_INVENTORY_STATE, status: 'OutOfStock', page: 2 }).toString()).toBe(
      'status=OutOfStock&page=2',
    );
  });

  it('reads and writes a valid region', () => {
    expect(parseInventoryParams(new URLSearchParams('region=South')).region).toBe('South');
    expect(toInventoryParams({ ...DEFAULT_INVENTORY_STATE, region: 'East' }).toString()).toBe('region=East');
  });

  it('round-trips', () => {
    const state = { ...DEFAULT_INVENTORY_STATE, search: 'dal', sort: 'daysOfCover' as const, order: 'desc' as const };
    expect(parseInventoryParams(toInventoryParams(state))).toEqual(state);
  });

  it('detects active filters (not sorting or paging)', () => {
    expect(hasActiveFilters(DEFAULT_INVENTORY_STATE)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_INVENTORY_STATE, page: 4 })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_INVENTORY_STATE, category: 'Apparel' })).toBe(true);
  });
});
