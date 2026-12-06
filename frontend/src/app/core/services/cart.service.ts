import { computed, Injectable, signal } from '@angular/core';
import { Product } from '../models/product.model';
import { CartItem } from '../models/transaction.model';

export interface CartMutationResult {
  ok: boolean;
  reason?: 'out_of_stock' | 'exceeds_stock';
}

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private readonly _items = signal<CartItem[]>([]);
  private readonly _rawDiscount = signal<number>(0);
  private readonly _tax = signal<number>(0);

  readonly items = this._items.asReadonly();
  readonly tax = this._tax.asReadonly();

  readonly totalItems = computed(() =>
    this._items().reduce((total, item) => total + item.quantity, 0),
  );

  readonly subtotal = computed(() =>
    this._items().reduce((total, item) => total + item.product.price * item.quantity, 0),
  );

  readonly discount = computed(() =>
    Math.min(Math.max(0, this._rawDiscount()), this.subtotal()),
  );

  readonly grandTotal = computed(() =>
    Math.max(0, this.subtotal() - this.discount() + this._tax()),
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

  setTax(amount: number): void {
    const normalized = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
    this._tax.set(normalized);
  }

  getItemQuantity(productId: number): number {
    return this._items().find((item) => item.product.id === productId)?.quantity ?? 0;
  }

  clear(): void {
    this._items.set([]);
    this._rawDiscount.set(0);
    this._tax.set(0);
  }
}
