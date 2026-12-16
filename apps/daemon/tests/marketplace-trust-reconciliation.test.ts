import { beforeEach, afterEach, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migratePlugins } from '../src/plugins/persistence.js';
import { ensureMarketplaceManifest, getMarketplace, setMarketplaceTrust } from '../src/plugins/marketplaces.js';
import { upsertInstalledPlugin } from '../src/plugins/registry.js';

let db: Database.Database;
beforeEach(() => {
  db = new Database(':memory:');
  db.exec('CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT); CREATE TABLE conversations (id TEXT PRIMARY KEY, project_id TEXT, title TEXT)');
  migratePlugins(db);
  for (const id of ['target', 'other']) {
    const result = ensureMarketplaceManifest(db, {
      id, url: `https://example.com/${id}/marketplace.json`, trust: 'restricted', now: 100,
      manifestText: JSON.stringify({ specVersion: '1.0.0', name: id, version: '1.0.0', plugins: [] }),
    });
    if (!result.ok) throw new Error('marketplace setup failed');
    upsertInstalledPlugin(db, {
      id, title: id, version: '1.0.0', sourceKind: 'marketplace', source: 'github:example/plugin',
      sourceMarketplaceId: id, marketplaceTrust: 'restricted', trust: 'restricted',
      capabilitiesGranted: ['fs:read'], manifest: {} as never, fsPath: `/plugins/${id}`,
      installedAt: 100, updatedAt: 100,
    });
  }
});
afterEach(() => db.close());

it('reconciles only the promoted marketplace and preserves grants and all other columns', () => {
  const row = (id: string) => db.prepare('SELECT * FROM installed_plugins WHERE id = ?').get(id) as Record<string, unknown>;
  const target = row('target');
  const other = row('other');
  expect(setMarketplaceTrust(db, 'target', 'trusted')?.trust).toBe('trusted');
  expect(row('target')).toEqual({ ...target, marketplace_trust: 'trusted', trust: 'trusted' });
  expect(row('other')).toEqual(other);
  setMarketplaceTrust(db, 'target', 'restricted');
  expect(row('target')).toEqual({ ...target, marketplace_trust: 'trusted', trust: 'trusted' });
  setMarketplaceTrust(db, 'target', 'official');
  expect(row('target')).toEqual({ ...target, marketplace_trust: 'official', trust: 'trusted' });
});

it('rolls back marketplace promotion if reconciliation fails', () => {
  db.exec(`CREATE TRIGGER abort_trust BEFORE UPDATE OF marketplace_trust ON installed_plugins BEGIN SELECT RAISE(ABORT, 'forced'); END`);
  expect(() => setMarketplaceTrust(db, 'target', 'trusted')).toThrow('forced');
  expect(getMarketplace(db, 'target')?.trust).toBe('restricted');
});
