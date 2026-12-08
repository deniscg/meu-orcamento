import Dexie, { type Table } from 'dexie';
import React, { createContext, useContext, useEffect, useState } from 'react';
import type { AppData, Category, Settings, StoreRule, Tx } from './types';
import { DEFAULT_CATEGORIES, KEYWORD_RULES } from './seed';
import { uid } from './util';

class DB extends Dexie {
  tx!: Table<Tx, string>;
  cats!: Table<Category, string>;
  kv!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super('orcamento');
    this.version(1).stores({
      tx: 'id, dateISO, categoryId, deleted, kind, updatedAt',
      cats: 'id, order, archived',
      kv: 'key',
    });
  }
}

export const db = new DB();

const DEFAULT_SETTINGS: Settings = {
  incomeCents: 600000,      // edite nas Configurações
  ceilingCents: 400000,     // teto R$ 4.000
  savingsMinCents: 30000,
  savingsMaxCents: 50000,
  theme: 'claro',
};

type Listener = () => void;

class Store {
  data: AppData = {
    settings: DEFAULT_SETTINGS,
    categories: DEFAULT_CATEGORIES,
    transactions: [],
    rules: [],
    checkpointSeen: {},
    rev: 0,
  };
  ready = false;
  private listeners = new Set<Listener>();

  subscribe(fn: Listener) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit() { this.data = { ...this.data }; this.listeners.forEach((l) => l()); }

  async load() {
    if (this.ready) return;
    const [settings, cats, rules, seen, rev, allTxs] = await Promise.all([
      db.kv.get('settings'),
      db.cats.toArray(),
      db.kv.get('rules'),
      db.kv.get('checkpointSeen'),
      db.kv.get('rev'),
      db.tx.toArray(),
    ]);
    const txs = allTxs.filter((t) => !t.deleted);
    this.data = {
      settings: (settings?.value as Settings) ?? DEFAULT_SETTINGS,
      categories: cats.length ? cats : DEFAULT_CATEGORIES,
      transactions: txs,
      rules: (rules?.value as StoreRule[]) ?? [],
      checkpointSeen: (seen?.value as Record<string, boolean>) ?? {},
      rev: (rev?.value as number) ?? 0,
    };
    if (!cats.length) await db.cats.bulkPut(DEFAULT_CATEGORIES);
    if (!settings) await db.kv.put({ key: 'settings', value: DEFAULT_SETTINGS });
    if (!(rules?.value)) await db.kv.put({ key: 'rules', value: KEYWORD_RULES.map((r) => ({ establishment: r.match.join('|'), categoryId: r.categoryId })) as never });
    this.ready = true;
    this.emit();
  }

  private async bump() { this.data.rev++; await db.kv.put({ key: 'rev', value: this.data.rev }); }

  async addTx(tx: Omit<Tx, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) {
    const t: Tx = {
      ...tx,
      id: tx.id ?? uid(),
      createdAt: Date.now(), updatedAt: Date.now(), synced: false,
    } as Tx;
    await db.tx.put(t);
    this.data.transactions = [...this.data.transactions, t];
    await this.bump();
    this.emit();
    return t;
  }

  async updateTx(t: Tx) {
    t.updatedAt = Date.now(); t.synced = false;
    await db.tx.put(t);
    this.data.transactions = this.data.transactions.map((x) => (x.id === t.id ? t : x));
    await this.bump();
    this.emit();
  }

  async deleteTx(id: string) {
    await db.tx.update(id, { deleted: true, updatedAt: Date.now() });
    this.data.transactions = this.data.transactions.filter((t) => t.id !== id);
    await this.bump();
    this.emit();
  }

  async saveSettings(s: Settings) {
    this.data.settings = s;
    await db.kv.put({ key: 'settings', value: s });
    await this.bump();
    this.emit();
  }

  async saveCategories(cats: Category[]) {
    this.data.categories = cats;
    await db.cats.clear();
    await db.cats.bulkPut(cats);
    await this.bump();
    this.emit();
  }

  async learnRule(establishment: string, categoryId: string) {
    const key = establishment.toLowerCase().trim();
    if (!key) return;
    this.data.rules = [{ establishment: key, categoryId }, ...this.data.rules.filter((r) => r.establishment !== key)].slice(0, 300);
    await db.kv.put({ key: 'rules', value: this.data.rules });
    await this.bump();
    this.emit();
  }

  async removeRule(establishment: string) {
    this.data.rules = this.data.rules.filter((r) => r.establishment !== establishment);
    await db.kv.put({ key: 'rules', value: this.data.rules });
    this.emit();
  }

  async markCheckpoint(key: string) {
    this.data.checkpointSeen = { ...this.data.checkpointSeen, [key]: true };
    await db.kv.put({ key: 'checkpointSeen', value: this.data.checkpointSeen });
    this.emit();
  }

  // Backup integral (export/import JSON). Fotos incluídas como base64.
  async export(): Promise<string> {
    const photoToB64 = async (t: Tx) => ({ ...t, photo: undefined, photoB64: t.photo ? await blobToB64(t.photo) : undefined });
    const txs = await Promise.all(this.data.transactions.map(photoToB64));
    return JSON.stringify({ ...this.data, transactions: txs, exportedAt: new Date().toISOString() }, null, 1);
  }

  async import(json: string) {
    const parsed = JSON.parse(json) as AppData & { transactions: (Tx & { photoB64?: string })[]; exportedAt?: string };
    const txs: Tx[] = [];
    for (const t of parsed.transactions ?? []) {
      const { photoB64, ...rest } = t;
      if (photoB64) (rest as Tx).photo = b64ToBlob(photoB64);
      txs.push(rest as Tx);
    }
    await db.cats.clear(); await db.cats.bulkPut(parsed.categories ?? DEFAULT_CATEGORIES);
    await db.tx.clear(); if (txs.length) await db.tx.bulkPut(txs);
    await db.kv.bulkPut([
      { key: 'settings', value: parsed.settings ?? DEFAULT_SETTINGS },
      { key: 'rules', value: parsed.rules ?? [] },
      { key: 'checkpointSeen', value: parsed.checkpointSeen ?? {} },
      { key: 'rev', value: (parsed.rev ?? 0) + 1 },
    ]);
    this.data = { ...this.data, settings: parsed.settings, categories: parsed.categories, transactions: txs, rules: parsed.rules ?? [], checkpointSeen: parsed.checkpointSeen ?? {}, rev: parsed.rev ?? 0 };
    this.ready = true;
    this.emit();
  }
}

async function blobToB64(b: Blob): Promise<string> {
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(b); });
}
function b64ToBlob(b64: string): Blob {
  const [meta, data] = b64.split(',');
  const mime = /:(.*?);/.exec(meta)?.[1] ?? 'image/jpeg';
  const bin = atob(data);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export const store = new Store();

// ——— Hook reativo ———
export function useStore() {
  const [, force] = useState(0);
  useEffect(() => {
    let alive = true;
    store.load();
    const un = store.subscribe(() => alive && force((n) => n + 1));
    return () => { alive = false; un(); };
  }, []);
  return store;
}

export const StoreCtx = createContext(store);
export const useStoreCtx = () => useContext(StoreCtx);
