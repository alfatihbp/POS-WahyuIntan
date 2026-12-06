import { computed, Injectable, signal } from '@angular/core';
import { Product } from '../models/product.model';
import { CartItem } from '../models/transaction.model';

export interface CartMutationResult {
  ok: boolean;
  reason?: 'out_of_stock' | 'exceeds_stock';
}

export interface HeldOrder {
  id: string;
  label: string;
  items: CartItem[];
  discount: number;
  tax: number;
  subtotal: number;
  grandTotal: number;
  totalItems: number;
  createdAt: string;
}

const HELD_ORDERS_STORAGE_KEY = 'pos_wahyuintan_held_orders';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private readonly memoryFallback = new Map<string, string>();
  private readonly _items = signal<CartItem[]>([]);
  private readonly _rawDiscount = signal<number>(0);
  private readonly _taxPercentage = signal<number>(0);
  private readonly _manualTax = signal<number | null>(null);
  private readonly _heldOrders = signal<HeldOrder[]>(this.loadHeldOrders());
  private readonly _heldDrawerOpen = signal<boolean>(false);

  readonly items = this._items.asReadonly();
  readonly taxPercentage = this._taxPercentage.asReadonly();
  readonly heldOrders = this._heldOrders.asReadonly();
  readonly heldOrdersCount = computed(() => this._heldOrders().length);
  readonly heldDrawerOpen = this._heldDrawerOpen.asReadonly();

  readonly totalItems = computed(() =>
    this._items().reduce((total, item) => total + item.quantity, 0),
  );

  readonly subtotal = computed(() =>
    this._items().reduce((total, item) => total + item.product.price * item.quantity, 0),
  );

  readonly discount = computed(() =>
    Math.min(Math.max(0, this._rawDiscount()), this.subtotal()),
  );

  readonly tax = computed(() => {
    const manual = this._manualTax();
    if (manual !== null) {
      return manual;
    }
    const pct = this._taxPercentage();
    if (pct <= 0) {
      return 0;
    }
    const taxableBase = Math.max(0, this.subtotal() - this.discount());
    return Math.round(taxableBase * (pct / 100));
  });

  readonly grandTotal = computed(() =>
    Math.max(0, this.subtotal() - this.discount() + this.tax()),
  );

  addItem(product: Product): CartMutationResult {
    if (!product.is_active || product.stock <= 0) {
      return { ok: false, reason: 'out_of_stock' };
    }

    const currentItems = this._items();
    const existing = currentItems.find((item) => item.product.id === product.id);

    if (existing) {
      if (existing.quantity + 1 > product.stock) {
        return { ok: false, reason: 'exceeds_stock' };
      }

      this._items.set(
        currentItems.map((item) =>
          item.product.id === product.id
            ? { product, quantity: item.quantity + 1 }
            : item,
        ),
      );
      return { ok: true };
    }

    this._items.set([...currentItems, { product, quantity: 1 }]);
    return { ok: true };
  }

  incrementItem(productId: number): CartMutationResult {
    const currentItems = this._items();
    const target = currentItems.find((item) => item.product.id === productId);
    if (!target) {
      return { ok: false };
    }

    if (target.quantity + 1 > target.product.stock) {
      return { ok: false, reason: 'exceeds_stock' };
    }

    this._items.set(
      currentItems.map((item) =>
        item.product.id === productId ? { ...item, quantity: item.quantity + 1 } : item,
      ),
    );
    return { ok: true };
  }

  decrementItem(productId: number): void {
    const currentItems = this._items();
    const target = currentItems.find((item) => item.product.id === productId);
    if (!target) {
      return;
    }

    if (target.quantity <= 1) {
      this.removeItem(productId);
      return;
    }

    this._items.set(
      currentItems.map((item) =>
        item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item,
      ),
    );
  }

  removeItem(productId: number): void {
    this._items.update((items) => items.filter((item) => item.product.id !== productId));
  }

  setDiscount(amount: number): void {
    const normalized = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
    this._rawDiscount.set(normalized);
  }

  setTaxPercentage(percentage: number): void {
    const normalized = Number.isFinite(percentage) ? Math.max(0, Math.min(100, percentage)) : 0;
    this._taxPercentage.set(normalized);
  }

  setTax(amount: number): void {
    const normalized = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
    this._manualTax.set(normalized);
  }

  getItemQuantity(productId: number): number {
    return this._items().find((item) => item.product.id === productId)?.quantity ?? 0;
  }

  holdCurrentOrder(label?: string): HeldOrder | null {
    const currentItems = this._items();
    if (currentItems.length === 0) {
      return null;
    }

    const orderNumber = this._heldOrders().length + 1;
    const trimmedLabel = label?.trim() ?? '';

    const heldOrder: HeldOrder = {
      id: `hold-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: trimmedLabel || `Pesanan #${orderNumber}`,
      items: currentItems.map((item) => ({ ...item })),
      discount: this.discount(),
      tax: this.tax(),
      subtotal: this.subtotal(),
      grandTotal: this.grandTotal(),
      totalItems: this.totalItems(),
      createdAt: new Date().toISOString(),
    };

    const updated = [heldOrder, ...this._heldOrders()];
    this._heldOrders.set(updated);
    this.saveHeldOrders(updated);
    this.clear();

    return heldOrder;
  }

  resumeHeldOrder(id: string, latestProducts?: Product[]): HeldOrder | null {
    const target = this._heldOrders().find((order) => order.id === id);
    if (!target) {
      return null;
    }

    const productMap = new Map((latestProducts ?? []).map((p) => [p.id, p]));
    const restoredItems: CartItem[] = [];

    for (const item of target.items) {
      const latest = productMap.get(item.product.id) ?? item.product;
      if (!latest.is_active || latest.stock <= 0) {
        continue;
      }
      restoredItems.push({
        product: latest,
        quantity: Math.min(item.quantity, latest.stock),
      });
    }

    this._items.set(restoredItems);
    this._rawDiscount.set(target.discount);
    if (this._taxPercentage() <= 0 && target.tax > 0) {
      this._manualTax.set(target.tax);
    } else {
      this._manualTax.set(null);
    }

    this.removeHeldOrder(id);
    return target;
  }

  removeHeldOrder(id: string): void {
    const updated = this._heldOrders().filter((order) => order.id !== id);
    this._heldOrders.set(updated);
    this.saveHeldOrders(updated);
  }

  clearHeldOrders(): void {
    this._heldOrders.set([]);
    this.saveHeldOrders([]);
  }

  openHeldDrawer(): void {
    this._heldDrawerOpen.set(true);
  }

  closeHeldDrawer(): void {
    this._heldDrawerOpen.set(false);
  }

  clear(): void {
    this._items.set([]);
    this._rawDiscount.set(0);
    this._manualTax.set(null);
  }

  private getStorage(): Storage | null {
    try {
      if (
        typeof globalThis.localStorage !== 'undefined' &&
        typeof globalThis.localStorage.getItem === 'function'
      ) {
        return globalThis.localStorage;
      }
    } catch {
      return null;
    }
    return null;
  }

  private loadHeldOrders(): HeldOrder[] {
    const storage = this.getStorage();
    const raw = storage
      ? storage.getItem(HELD_ORDERS_STORAGE_KEY)
      : (this.memoryFallback.get(HELD_ORDERS_STORAGE_KEY) ?? null);

    if (!raw) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as HeldOrder[]) : [];
    } catch {
      return [];
    }
  }

  private saveHeldOrders(orders: HeldOrder[]): void {
    const serialized = JSON.stringify(orders);
    const storage = this.getStorage();
    if (storage) {
      storage.setItem(HELD_ORDERS_STORAGE_KEY, serialized);
    } else {
      this.memoryFallback.set(HELD_ORDERS_STORAGE_KEY, serialized);
    }
  }
}
