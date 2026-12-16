import { expect, it, vi } from 'vitest';

vi.mock('../src/plugins/index.js', () => ({
  FIRST_PARTY_ATOMS: [], buildConnectorProbe: vi.fn(), getInstalledPlugin: vi.fn(),
  listInstalledPlugins: vi.fn(), resolvePluginSnapshot: vi.fn(() => ({
    ok: false, status: 409, body: { error: { code: 'capabilities-required' } },
  })),
}));
vi.mock('../src/skills.js', () => ({ listSkills: vi.fn(async () => []) }));
vi.mock('../src/design-systems.js', () => ({ listDesignSystems: vi.fn(async () => []) }));

import { registerProjectRoutes } from '../src/project-routes.js';

it('does not leave a project when plugin capabilities are required', async () => {
  const projects = new Set<string>();
  let handler: any;
  const app = new Proxy({}, { get: (_target, method) => (path: string, ...handlers: any[]) => {
    if (method === 'post' && path === '/api/projects') handler = handlers[0];
  } });
  const noop = {};
  const ctx = {
    db: {}, design: noop, http: {}, paths: {},
    projectStore: {
      insertProject: (_db: unknown, project: { id: string }) => { projects.add(project.id); return project; },
      dbDeleteProject: (_db: unknown, id: string) => projects.delete(id),
    },
    projectFiles: noop, conversations: { insertConversation: vi.fn() }, templates: noop,
    status: noop, events: noop, ids: { randomId: () => 'conversation' }, telemetry: noop,
    validation: { validateProjectDesignSystemId: async () => ({ ok: true, id: null }) },
  };
  registerProjectRoutes(app as any, ctx as any);
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  await handler({ body: { id: 'project', name: 'Test', pluginId: 'example' } }, res);
  expect(res.status).toHaveBeenCalledWith(409);
  expect(projects.has('project')).toBe(false);
});
