import { afterEach, expect, it, vi } from 'vitest';
import { createProject } from '../src/state/projects';

afterEach(() => vi.unstubAllGlobals());

it('surfaces plugin capability errors from project creation', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    error: { code: 'capabilities-required', message: 'Plugin example requires capabilities.', data: { pluginId: 'example', missing: ['network'] } },
  }), { status: 409 })));
  await expect(createProject({ name: 'Test', skillId: null, designSystemId: null, pluginId: 'example' }))
    .rejects.toThrow(/example.*network/);
});
