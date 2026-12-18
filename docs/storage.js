// No account or network storage. Never put a raw credential in localStorage.
// A non-exportable key protects against copying the ciphertext alone.
// As with any browser storage, scripts on this origin must be trusted.
async function access(mode, operation) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('minbar-key', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('secrets');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('secrets', mode);
      const request = operation(tx.objectStore('secrets'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function remember(value) {
  if (!value) return access('readwrite', store => store.delete('speech'));
  const key = await crypto.subtle.generateKey({name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({name:'AES-GCM',iv}, key, new TextEncoder().encode(value));
  await access('readwrite', store => store.put({key,iv,bytes}, 'speech'));
}

export async function restore() {
  const item = await access('readonly', store => store.get('speech'));
  if (!item) return '';
  const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:item.iv}, item.key, item.bytes);
  return new TextDecoder().decode(plain);
}
