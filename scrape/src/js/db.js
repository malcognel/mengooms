const DB = {
  db: null,
  DB_NAME: 'pottery_pal',
  // v3 adds the test_tiles store (onupgradeneeded only creates missing stores; existing data is untouched).
  DB_VERSION: 3,
  // Browser-only image blobs for free-tier users; never synced.
  BLOB_STORE: 'local_blobs',
  // Order matters for sync: parents before children (test tiles before their photos, §18.1).
  STORES: [
    'projects', 'collections', 'glazes', 'studios', 'clays',
    'stage_entries', 'test_tiles', 'photos', 'defect_observations',
    'glaze_applications', 'collection_items',
    'glaze_recipe_components', 'glaze_component_materials',
    'material_costs', 'persisted_glaze_combos', 'stage_configurations'
  ],

  async open() {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.DB_NAME, this.DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        for (const name of this.STORES) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
        if (!db.objectStoreNames.contains(this.BLOB_STORE)) {
          db.createObjectStore(this.BLOB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => {
        this.db = e.target.result;
        resolve(this.db);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async getAll(store) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result.filter(r => !r.deleted_at));
      req.onerror = () => reject(req.error);
    });
  },

  async get(store, id) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async put(store, record) {
    const db = await this.open();
    record.updated_at = new Date().toISOString();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const req = tx.objectStore(store).put(record);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async delete(store, id) {
    const existing = await this.get(store, id);
    if (existing) {
      existing.deleted_at = new Date().toISOString();
      existing.updated_at = new Date().toISOString();
      return this.put(store, existing);
    }
  },

  async putBlob(key, blob) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.BLOB_STORE, 'readwrite');
      const req = tx.objectStore(this.BLOB_STORE).put({ id: key, blob });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async getBlob(key) {
    const db = await this.open();
    return new Promise((resolve) => {
      const tx = db.transaction(this.BLOB_STORE, 'readonly');
      const req = tx.objectStore(this.BLOB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.blob : null);
      req.onerror = () => resolve(null);
    });
  },

  async clearAll() {
    for (const name of [...this.STORES, this.BLOB_STORE]) await this.clear(name);
  },

  async clear(store) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const req = tx.objectStore(store).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
};

window.DB = DB;
