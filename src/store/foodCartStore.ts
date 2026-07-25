import {create} from 'zustand';

/**
 * Food cart — module-level Zustand store. One cart at a time, scoped
 * to a single merchant; switching merchants prompts to clear before
 * adding a new item (UI-side guard, not enforced here).
 *
 * Shape kept deliberately flat — line items are stored as a list of
 * (itemId, qty, price, notes) so the checkout step can serialize the
 * whole cart into the `deliveryDetails.items` payload of POST /rides.
 *
 * Persistence is intentionally NOT plugged in. A cart that survives
 * an app kill can confuse users (stale prices, closed merchants); an
 * in-memory cart matches expectations of food-ordering apps and avoids
 * having to invalidate between sessions.
 */

export type CartLine = {
  itemId: string;
  name: string;
  price: number;        // unit price snapshot at add-time
  qty: number;
  notes?: string;
  imageUrl?: string;
};

export type FoodCartMerchant = {
  id: string;
  name: string;
  logo?: string | null;
  minOrderAmount?: number | null;
  avgPrepTimeMinutes?: number | null;
};

type FoodCartState = {
  merchant: FoodCartMerchant | null;
  lines: CartLine[];

  add: (merchant: FoodCartMerchant, line: Omit<CartLine, 'qty'> & {qty?: number}) => void;
  inc: (itemId: string) => void;
  dec: (itemId: string) => void;
  remove: (itemId: string) => void;
  clear: () => void;
  setNotes: (itemId: string, notes: string) => void;
  totals: () => {subtotal: number; itemCount: number};
};

export const useFoodCartStore = create<FoodCartState>((set, get) => ({
  merchant: null,
  lines: [],

  add: (merchant, line) =>
    set(state => {
      // If the cart was for a different merchant, replace it. The UI
      // confirms this with the user before calling add(); this branch
      // is the unconditional "yes, switch" outcome.
      if (state.merchant && state.merchant.id !== merchant.id) {
        return {merchant, lines: [{...line, qty: line.qty || 1}]};
      }
      const existing = state.lines.find(l => l.itemId === line.itemId);
      if (existing) {
        return {
          merchant,
          lines: state.lines.map(l =>
            l.itemId === line.itemId ? {...l, qty: l.qty + (line.qty || 1)} : l,
          ),
        };
      }
      return {merchant, lines: [...state.lines, {...line, qty: line.qty || 1}]};
    }),

  inc: (itemId) =>
    set(state => ({
      lines: state.lines.map(l => (l.itemId === itemId ? {...l, qty: l.qty + 1} : l)),
    })),

  dec: (itemId) =>
    set(state => ({
      lines: state.lines
        .map(l => (l.itemId === itemId ? {...l, qty: l.qty - 1} : l))
        .filter(l => l.qty > 0),
    })),

  remove: (itemId) =>
    set(state => ({lines: state.lines.filter(l => l.itemId !== itemId)})),

  clear: () => set({merchant: null, lines: []}),

  setNotes: (itemId, notes) =>
    set(state => ({
      lines: state.lines.map(l => (l.itemId === itemId ? {...l, notes} : l)),
    })),

  totals: () => {
    const lines = get().lines;
    let subtotal = 0;
    let itemCount = 0;
    for (const l of lines) {
      subtotal += l.price * l.qty;
      itemCount += l.qty;
    }
    return {subtotal, itemCount};
  },
}));
