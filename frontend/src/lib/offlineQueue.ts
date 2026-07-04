import axios from 'axios';
import { api } from './apiClient';

const STORAGE_KEY = 'kfc-pos-offline-queue';

interface QueuedRequest {
  id: string;
  url: string;
  data: unknown;
  createdAt: string;
}

type Listener = (size: number) => void;
const listeners = new Set<Listener>();

function readQueue(): QueuedRequest[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedRequest[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  listeners.forEach((l) => l(queue.length));
}

export function subscribeQueueSize(listener: Listener): () => void {
  listeners.add(listener);
  listener(readQueue().length);
  return () => listeners.delete(listener);
}

export function getQueueSize(): number {
  return readQueue().length;
}

/**
 * POSTs a request. If the network itself is unreachable (no response from the server —
 * distinct from a 4xx/5xx business error), the request is queued in localStorage and
 * retried automatically once connectivity returns. Relies on the request body already
 * carrying an idempotencyKey (Order/Payment always do) so a replay after a dropped
 * response never double-submits.
 */
export async function postResilient<T = unknown>(url: string, data: unknown): Promise<{ queued: true } | { queued: false; data: T }> {
  try {
    const res = await api.post<T>(url, data);
    return { queued: false, data: res.data };
  } catch (err) {
    if (axios.isAxiosError(err) && !err.response) {
      const queue = readQueue();
      queue.push({ id: crypto.randomUUID(), url, data, createdAt: new Date().toISOString() });
      writeQueue(queue);
      return { queued: true };
    }
    throw err;
  }
}

export async function flushQueue(): Promise<void> {
  const queue = readQueue();
  if (queue.length === 0) return;

  const remaining: QueuedRequest[] = [];
  for (const request of queue) {
    try {
      await api.post(request.url, request.data);
    } catch (err) {
      if (axios.isAxiosError(err) && !err.response) {
        remaining.push(request);
      }
      // a 4xx/5xx on replay means the server rejected it outright - drop it rather than retry forever
    }
  }
  writeQueue(remaining);
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flushQueue());
}
