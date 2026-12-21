import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { publishToTelegram } from '../src/services/telegram.js';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('publishToTelegram', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('频道有用户名时返回 t.me/<username>/<id> 链接', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ ok: true, result: { message_id: 123, chat: { id: -1001, username: 'CNDevDaily' } } })
    );

    await expect(publishToTelegram('hello', 'tok', '@CNDevDaily')).resolves.toBe(
      'https://t.me/CNDevDaily/123'
    );
    expect(fetchMock).toHaveBeenCalledWith('https://api.telegram.org/bottok/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: '@CNDevDaily', text: 'hello' }),
    });
  });

  it('无用户名且为 -100 数字 ID 时返回 t.me/c/ 链接', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ ok: true, result: { message_id: 7, chat: { id: -1001234567890 } } })
    );

    await expect(publishToTelegram('hello', 'tok', '-1001234567890')).resolves.toBe(
      'https://t.me/c/1234567890/7'
    );
  });

  it('ok: false 时抛错并带上 description', async () => {
    fetchMock.mockResolvedValueOnce(json({ ok: false, description: 'Bad Request: chat not found' }));

    await expect(publishToTelegram('hello', 'tok', '@x')).rejects.toThrow(
      'Failed to publish to Telegram: 200 - Bad Request: chat not found'
    );
  });

  it('非 2xx 时抛错并带上状态码', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ ok: false, error_code: 401, description: 'Unauthorized' }, 401)
    );

    await expect(publishToTelegram('hello', 'tok', '@x')).rejects.toThrow(
      'Failed to publish to Telegram: 401 - Unauthorized'
    );
  });
});
