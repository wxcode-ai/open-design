// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HomeView } from '../../src/components/HomeView';
import { createProject } from '../../src/state/projects';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('shows the plugin capability error when creation fails', async () => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cb(0); return 0; });
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/projects') return new Response(JSON.stringify({ error: {
      code: 'capabilities-required', message: 'Plugin example requires capabilities not yet granted.',
      data: { pluginId: 'example', missing: ['network'], remediation: ['od plugin trust example --capabilities network'] },
    } }), { status: 409 });
    return new Response(JSON.stringify({ plugins: [], servers: [], templates: [] }), { status: 200 });
  }));
  render(<HomeView projects={[]} onSubmit={() => createProject({ name: 'Test', skillId: null, designSystemId: null, pluginId: 'example' }).then(() => true)} onOpenProject={() => {}} onViewAllProjects={() => {}} />);
  fireEvent.change(await screen.findByTestId('home-hero-input'), { target: { value: 'Create a prototype' } });
  fireEvent.click(screen.getByTestId('home-hero-submit'));
  expect(await screen.findByText(/Plugin example.*network.*od plugin trust/)).toBeTruthy();
});
