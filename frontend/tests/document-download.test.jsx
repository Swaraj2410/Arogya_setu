import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('../src/api/client', () => ({ default: { get: vi.fn() } }));
import api from '../src/api/client';
import { downloadFile } from '../src/api/admin';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:fixture'), revokeObjectURL: vi.fn() });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
it.each(['application/pdf', 'image/jpeg', 'image/png'])('previews %s using authenticated blob fetching and releases it on close', async type => {
  const preview = { opener: {}, document: {}, location: { replace: vi.fn() }, close: vi.fn(), closed: false };
  const open = vi.spyOn(window, 'open').mockReturnValue(preview);
  api.get.mockImplementation(async () => {
    expect(open).toHaveBeenCalled();
    return { data: new Blob(['fixture'], { type }) };
  });
  await downloadFile('/protected', 'certificate', true);
  expect(api.get).toHaveBeenCalledWith('/protected', { responseType: 'blob' });
  expect(preview.opener).toBeNull();
  expect(preview.location.replace).toHaveBeenCalledWith('blob:fixture');
  preview.closed = true;
  vi.advanceTimersByTime(1000);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fixture');
  expect(vi.getTimerCount()).toBe(0);
});
it('reports blocked popups without silently succeeding', async () => {
  vi.spyOn(window, 'open').mockReturnValue(null);
  await expect(downloadFile('/protected', 'file.pdf', true)).rejects.toThrow('blocked');
});
it('attaches a download link and keeps the original bytes and filename', async () => {
  const blob = new Blob(['original bytes'], { type: 'application/pdf' });
  api.get.mockResolvedValue({ data: blob });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    expect(this.isConnected).toBe(true);
    expect(this.download).toBe('certificate.pdf');
  });
  await downloadFile('/protected', 'certificate.pdf');
  expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
  vi.advanceTimersByTime(60000);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fixture');
});
it.each([[401, 'session expired'], [403, 'permission'], [404, 'unavailable']])('reports HTTP %s and closes the blank preview', async (status, message) => {
  const preview = { document: {}, close: vi.fn() };
  vi.spyOn(window, 'open').mockReturnValue(preview);
  api.get.mockRejectedValue({ response: { status } });
  await expect(downloadFile('/protected', 'file.pdf', true)).rejects.toMatchObject({ message: expect.stringContaining(message) });
  expect(preview.close).toHaveBeenCalled();
});
