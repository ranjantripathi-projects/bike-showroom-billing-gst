/* All data lives in this browser (localStorage). Backup/restore moves it as a JSON file.
   Every write is all-or-nothing: if the browser refuses to save, the in-memory data is rolled
   back to the last saved copy and the caller gets `false`, so no screen can claim "Saved". */
(function () {
  const KEY = 'showroom-desk-v1';
  const COLLECTIONS = ['models', 'suppliers', 'purchases', 'bikes', 'supplierPayments', 'accItems', 'accPurchases', 'sales', 'expenses'];

  // A fresh install has no business details: they are entered in Settings.
  const blankSettings = () => ({
    bizName: '', tagline: '', address: '', gstin: '', stateCode: '09', stateName: 'Uttar Pradesh',
    phone: '', email: '', invPrefix: 'INV', bank: '',
    terms: 'Goods once sold will not be taken back.\nRTO registration, insurance and hypothecation charges are collected and paid on behalf of the customer at actual cost.',
    signatory: 'Authorised Signatory', lastBackup: null, theme: null
  });
  const blank = () => {
    const d = { version: 1, settings: blankSettings() };
    COLLECTIONS.forEach((k) => { d[k] = []; });
    return d;
  };
  const normalise = (obj) => {
    const b = blank();
    const d = Object.assign(b, obj || {});
    d.settings = Object.assign(blankSettings(), (obj && obj.settings) || {});
    COLLECTIONS.forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
    return d;
  };

  const S = {
    data: null,
    persisted: null,        // JSON string of the last copy that was written successfully
    loadError: null,        // set when stored data could not be read (kept under a recovery key)
    blankSettings,

    load() {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { this.loadError = 'Browser storage is blocked: ' + e.message; }
      if (raw) {
        try { this.data = normalise(JSON.parse(raw)); }
        catch (e) {
          // Never overwrite data we could not read: park it under a recovery key first.
          const rkey = `${KEY}-unreadable-${Date.now()}`;
          try { localStorage.setItem(rkey, raw); } catch (e2) { /* storage full: raw stays under KEY until we save */ }
          this.loadError = `Saved data could not be read (${e.message}). A copy was kept under "${rkey}". Restore your latest backup from Settings.`;
          this.unreadableRaw = raw;
          this.data = blank();
          this.readOnlyUntilRestore = true;
        }
      } else this.data = blank();
      this.persisted = JSON.stringify(this.data);
      return this.data;
    },

    // Write the current in-memory data. On failure, roll back and return false.
    save() {
      if (this.readOnlyUntilRestore) {
        alert('Saving is paused because the stored data could not be read. Download the unreadable copy or restore a backup in Settings first.');
        this.data = JSON.parse(this.persisted);
        return false;
      }
      const json = JSON.stringify(this.data);
      try {
        localStorage.setItem(KEY, json);
        this.persisted = json;
        return true;
      } catch (e) {
        this.data = JSON.parse(this.persisted);
        alert('Could not save: the browser storage is full or blocked. Nothing was changed. Download a backup from Settings and contact support.');
        return false;
      }
    },
    // Run several changes as one save. Returns true only if everything was written.
    commit(fn) {
      try { fn(this.data); }
      catch (e) { this.data = JSON.parse(this.persisted); alert('Something went wrong; nothing was saved. ' + e.message); return false; }
      return this.save();
    },

    isEmpty() { const d = this.data; return !d.sales.length && !d.purchases.length && !d.models.length; },
    replace(obj) {
      const prev = this.persisted;
      this.readOnlyUntilRestore = false;
      this.data = normalise(obj);
      if (this.save()) { this.loadError = null; this.unreadableRaw = null; return true; }
      this.data = JSON.parse(prev); return false;
    },
    reset() {
      this.readOnlyUntilRestore = false;
      this.data = blank();
      if (this.save()) { this.loadError = null; this.unreadableRaw = null; return true; }
      return false;
    },

    byId(coll, id) { return this.data[coll].find((x) => x.id === id); },
    upsert(coll, obj) {
      return this.commit((d) => {
        const i = d[coll].findIndex((x) => x.id === obj.id);
        if (i >= 0) d[coll][i] = obj; else d[coll].push(obj);
      });
    },
    remove(coll, id) { return this.commit((d) => { d[coll] = d[coll].filter((x) => x.id !== id); }); },

    // Returns false (and downloads nothing) when the stored data couldn't be read: a "backup"
    // of the empty stand-in data could be mistaken for a real one and overwrite a good file.
    backup() {
      if (this.readOnlyUntilRestore) { alert('Your saved data could not be opened, so there is nothing to back up. Use "Download the unreadable copy" instead.'); return false; }
      const stamp = U.today();
      const json = JSON.stringify(this.data, null, 1);
      U.download(`showroom-desk-backup-${stamp}.json`, new Blob([json], { type: 'application/json' }));
      this.commit((d) => { d.settings.lastBackup = stamp; });
      return true;
    },
    downloadUnreadable() {
      if (!this.unreadableRaw) return;
      U.download(`showroom-desk-unreadable-${U.today()}.txt`, new Blob([this.unreadableRaw], { type: 'text/plain' }));
    }
  };
  window.S = S;
})();
