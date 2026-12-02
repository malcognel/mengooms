const Sync = {
  TABLES: DB.STORES,
  SYNC_KEY: 'pottery_pal_last_synced_at',
  TILE_BACKFILL_KEY: 'pottery_pal_test_tiles_backfilled',
  INITIAL_KEY: 'pottery_pal_initial_sync_done',
  syncing: false,
  pendingSync: false,

  get lastSyncedAt() {
    try { return localStorage.getItem(this.SYNC_KEY) || null; }
    catch { return null; }
  },

  set lastSyncedAt(val) {
    try { localStorage.setItem(this.SYNC_KEY, val); }
    catch { /* ignored */ }
  },

  get hasPerformedInitialSync() {
    try { return localStorage.getItem(this.INITIAL_KEY) === 'true'; }
    catch { return false; }
  },

  set hasPerformedInitialSync(val) {
    try { localStorage.setItem(this.INITIAL_KEY, String(val)); }
    catch { /* ignored */ }
  },

  async sync() {
    if (!App.cloud()) return;
    if (!navigator.onLine) return;
    const userId = Auth.userId();
    if (!userId) return;

    if (this.syncing) {
      this.pendingSync = true;
      return;
    }

    this.syncing = true;
    try {
      if (!this.hasPerformedInitialSync) {
        await this.initialUpload(userId);
        this.hasPerformedInitialSync = true;
      }

      await this.push(userId);
      await this.pull(userId);
      await Images.uploadLocalOnly();

      this.lastSyncedAt = new Date().toISOString();
    } catch (err) {
      console.error('Sync error:', err);
    } finally {
      this.syncing = false;
      if (this.pendingSync) {
        this.pendingSync = false;
        this.sync();
      }
    }
  },

  async push(userId) {
    const since = this.lastSyncedAt || '1970-01-01T00:00:00.000Z';

    for (const table of this.TABLES) {
      const all = await DB.getAll(table);
      const changed = all.filter(
        (r) => r.updated_at && r.updated_at > since
      );
      if (changed.length === 0) continue;

      const rows = changed.map((r) => this.wireRow(table, r, userId));

      const { error } = await sb
        .from('ud_' + table)
        .upsert(rows, { onConflict: 'id' });

      if (error) console.error(`Push error (${table}):`, error);
    }
  },

  // Row as sent to Supabase. Newer tables send only their contract columns (SYNC_CONTRACT §1 rule 6);
  // older tables keep pushing their IndexedDB rows verbatim, as before.
  wireRow(table, r, userId) {
    if (table === 'test_tiles') {
      const row = { user_id: userId };
      for (const k of Records.TEST_TILE_COLUMNS) if (k in r) row[k] = r[k];
      return row;
    }
    return { ...r, user_id: userId };
  },

  async pull(userId) {
    const since = this.lastSyncedAt || '1970-01-01T00:00:00.000Z';

    // Test tiles (SYNC_CONTRACT §18): pull every tile once, ignoring the cursor, until a pull succeeds.
    // Tiles made on another device before this version, or before the migration ran, are older than the cursor.
    const tilesBackfilled = localStorage.getItem(this.TILE_BACKFILL_KEY) === '1';

    for (const table of this.TABLES) {
      const tableSince = table === 'test_tiles' && !tilesBackfilled ? '1970-01-01T00:00:00.000Z' : since;
      const { data, error } = await sb
        .from('ud_' + table)
        .select('*')
        .eq('user_id', userId)
        .gt('updated_at', tableSince);

      if (error) {
        console.error(`Pull error (${table}):`, error);
        continue;
      }
      if (table === 'test_tiles') localStorage.setItem(this.TILE_BACKFILL_KEY, '1');
      if (!data || data.length === 0) continue;

      for (const row of data) {
        const local = await DB.get(table, row.id);
        if (table === 'test_tiles') row.is_favorite = row.is_favorite === true;

        if (row.deleted_at) {
          if (local) await DB.delete(table, row.id);
          continue;
        }

        if (!local) {
          await DB.put(table, row);
        } else {
          const localUpdated = local.updated_at || '1970-01-01T00:00:00.000Z';
          if (row.updated_at > localUpdated) {
            await DB.put(table, row);
          }
        }
      }
    }
  },

  async initialUpload(userId) {
    for (const table of this.TABLES) {
      const all = await DB.getAll(table);
      if (all.length === 0) continue;

      const rows = all.map((r) => this.wireRow(table, r, userId));

      const { error } = await sb
        .from('ud_' + table)
        .upsert(rows, { onConflict: 'id' });

      if (error) console.error(`Initial upload error (${table}):`, error);
    }
  },

  initOfflineHandling() {
    window.addEventListener('online', () => {
      if (App.cloud()) this.sync();
    });
  },
};

window.Sync = Sync;
