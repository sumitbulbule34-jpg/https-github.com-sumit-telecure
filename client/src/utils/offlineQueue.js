const QUEUE_KEY = 'telecure_offline_queue';

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function enqueueOfflineSos(payload) {
  const queue = getOfflineQueue();
  const entry = {
    localId: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    queuedAt: new Date().toISOString(),
    payload
  };
  queue.push(entry);
  saveOfflineQueue(queue);
  return queue;
}

export function removeOfflineSos(localId) {
  const next = getOfflineQueue().filter((item) => item.localId !== localId);
  saveOfflineQueue(next);
  return next;
}

export function isNetworkError(err) {
  if (!navigator.onLine) return true;
  if (!err) return false;
  return !err.response || err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED';
}
