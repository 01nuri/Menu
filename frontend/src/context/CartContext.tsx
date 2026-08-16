'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  img: string;
  unit?: string;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: CartItem | Omit<CartItem, 'qty'>) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, qty: number) => void;
  clearCart: () => void;
  totalAmount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);

  // Load from local storage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('midyevim_cart');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored) setItems(JSON.parse(stored));
    } catch {
      console.error('Failed to parse cart from storage');
    }
    setIsInitialized(true);
  }, []);

  // Save to local storage on change
  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem('midyevim_cart', JSON.stringify(items));
    }
  }, [items, isInitialized]);

  const addToCart = (product: CartItem | Omit<CartItem, 'qty'>) => {
    // Default to 1.0 KG if not specified
    const qtyToAdd = 'qty' in product ? product.qty : 1.0;

    setItems(prev => {
      const existing = prev.find(item => item.productId === product.productId);
      if (existing) {
        return prev.map(item => item.productId === product.productId ? { ...item, qty: item.qty + qtyToAdd } : item);
      }
      return [...prev, { ...product, qty: qtyToAdd }];
    });
  };

  const removeFromCart = (productId: string) => {
    setItems(prev => prev.filter(item => item.productId !== productId));
  };

  const updateQuantity = (productId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(productId);
      return;
    }
    setItems(prev => prev.map(item => item.productId === productId ? { ...item, qty } : item));
  };

  const clearCart = () => setItems([]);

  // Fiyat KG başınadır. qty de KG cinsindendir.
  const totalAmount = items.reduce((sum, item) => sum + (item.price * item.qty), 0);

  return (
    <CartContext.Provider value={{ items, addToCart, removeFromCart, updateQuantity, clearCart, totalAmount }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
};
