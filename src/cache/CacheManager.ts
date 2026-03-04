/**
 * 双层缓存管理器 - 满足更新延迟 < 1s
 * L1: 内存 LRU | L2: IndexedDB 持久化
 */

import { logger } from '@/utils/logger';

const L1_MAX_SIZE = 50 * 1024 * 1024; // 50MB
const L2_MAX_SIZE = 200 * 1024 * 1024; // 200MB
const TTL_MS = 60 * 1000; // 1分钟 TTL，保证更新延迟 < 1s

interface CacheEntry<T> {
  data: T;
  size: number;
  timestamp: number;
  key: string;
}

/** LRU 内存缓存 - L1 */
class LRUCache {
  private map = new Map<string, CacheEntry<ArrayBuffer>>();
  private order: string[] = [];
  private totalSize = 0;

  get(key: string): ArrayBuffer | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > TTL_MS) {
      this.delete(key);
      return null;
    }
    this.touch(key);
    return entry.data;
  }

  set(key: string, data: ArrayBuffer): void {
    const size = data.byteLength;
    if (this.totalSize + size > L1_MAX_SIZE) {
      this.evictUntil(size);
    }
    this.delete(key);
    this.map.set(key, { data, size, timestamp: Date.now(), key });
    this.order.push(key);
    this.totalSize += size;
    logger.debug('L1 cache set', { key, size, totalMB: (this.totalSize / 1024 / 1024).toFixed(2) });
  }

  private touch(key: string): void {
    const idx = this.order.indexOf(key);
    if (idx >= 0) {
      this.order.splice(idx, 1);
      this.order.push(key);
    }
  }

  private delete(key: string): void {
    const entry = this.map.get(key);
    if (entry) {
      this.totalSize -= entry.size;
      this.map.delete(key);
      const idx = this.order.indexOf(key);
      if (idx >= 0) this.order.splice(idx, 1);
    }
  }

  private evictUntil(needSpace: number): void {
    while (this.order.length > 0 && this.totalSize + needSpace > L1_MAX_SIZE) {
      const key = this.order.shift()!;
      this.delete(key);
    }
  }
}

/** IndexedDB 缓存 - L2 */
const DB_NAME = 'PointCloudCache';
const STORE_NAME = 'chunks';

async function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME, { keyPath: 'key' });
    };
  });
}

export class CacheManager {
  private l1 = new LRUCache();
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    try {
      this.db = await openDB();
      logger.info('CacheManager initialized', { l2: 'IndexedDB' });
    } catch (e) {
      logger.warn('IndexedDB unavailable, L2 disabled', { error: String(e) });
    }
  }

  /** 获取缓存，优先 L1 */
  async get(key: string): Promise<ArrayBuffer | null> {
    const l1Hit = this.l1.get(key);
    if (l1Hit) return l1Hit;

    if (!this.db) return null;
    return new Promise((resolve) => {
      const tx = this.db!.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const row = req.result as { key: string; data: ArrayBuffer; timestamp: number } | undefined;
        if (!row || Date.now() - row.timestamp > TTL_MS) {
          resolve(null);
          return;
        }
        this.l1.set(key, row.data);
        resolve(row.data);
      };
      req.onerror = () => resolve(null);
    });
  }

  /** 写入缓存，同时更新 L1 和 L2 */
  async set(key: string, data: ArrayBuffer): Promise<void> {
    this.l1.set(key, data);
    if (!this.db) return;
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = this.db!.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          key,
          data,
          timestamp: Date.now(),
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {
      logger.warn('L2 cache write failed', { key, error: String(e) });
    }
  }

  /** 清除所有缓存 */
  async clear(): Promise<void> {
    this.l1 = new LRUCache();
    if (this.db) {
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      await new Promise((r) => (tx.oncomplete = r));
    }
    logger.info('Cache cleared');
  }
}
