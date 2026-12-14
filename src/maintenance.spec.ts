import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startUnlessMaintenance } from './maintenance';

describe('Maintenance switch', () => {
  const request = vi.fn();
  const bootstrap = vi.fn(async () => {});
  const redirect = vi.fn();
  const config = (enabled: unknown) => ({ ok: true, json: async () => ({ enabled }) });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', request);
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    request.mockResolvedValue(config(true));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  it('redirects before bootstrap and bypasses cached configuration', async () => {
    await startUnlessMaintenance(bootstrap, redirect);
    expect(bootstrap).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith(new URL('maintenance.json', document.baseURI),
      expect.objectContaining({ cache: 'no-store', headers: { 'ngsw-bypass': 'true' } }));
  });

  it.each([config(false), config('true'), { ok: false }, { ok: true, json: async () => JSON.parse('invalid') }])(
    'starts normally unless explicitly enabled and notices a later change (%#)', async response => {
      request.mockResolvedValueOnce(response);
      await startUnlessMaintenance(bootstrap, redirect);
      expect(bootstrap).toHaveBeenCalledOnce();
      expect(redirect).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(redirect).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('recovers from a network failure and checks again on tab return', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    await startUnlessMaintenance(bootstrap, redirect);
    expect(bootstrap).toHaveBeenCalledOnce();
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(redirect).toHaveBeenCalledOnce();
  });
});
