import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { publishToX } from '../src/services/buffer.js';

const TWEET_URL = 'https://x.com/CNDevDaily/status/1';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const created = (post: object) => json({ data: { createPost: { post: { id: 'p1', ...post } } } });
const polled = (post: object) => json({ data: { post: { id: 'p1', error: null, ...post } } });

describe('publishToX', () => {
  const fetchMock = vi.fn();
  const requestBody = (call: number) => JSON.parse(fetchMock.mock.calls[call][1].body);

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('createPost 已是 sent 时直接返回推文链接', async () => {
    fetchMock.mockResolvedValueOnce(created({ status: 'sent', externalLink: TWEET_URL }));

    await expect(publishToX('hello', 'key', 'ch')).resolves.toBe(TWEET_URL);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.buffer.com');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer key',
    });
    expect(requestBody(0).query).toContain('mutation CreatePost');
    expect(requestBody(0).variables).toEqual({
      input: {
        channelId: 'ch',
        text: 'hello',
        schedulingType: 'automatic',
        mode: 'shareNow',
        needsApproval: false,
      },
    });
  });

  it('sending 时每 5 秒轮询，直到 sent 返回链接', async () => {
    fetchMock
      .mockResolvedValueOnce(created({ status: 'sending', externalLink: null }))
      .mockResolvedValueOnce(polled({ status: 'sent', externalLink: TWEET_URL }));

    const result = publishToX('hello', 'key', 'ch');
    await vi.advanceTimersByTimeAsync(4_999);
    expect(fetchMock).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);

    await expect(result).resolves.toBe(TWEET_URL);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestBody(1).query).toContain('query Post');
    expect(requestBody(1).variables).toEqual({ input: { id: 'p1' } });
  });

  it('mutation 返回错误片段时抛错并带上 message', async () => {
    fetchMock.mockResolvedValueOnce(json({ data: { createPost: { message: 'Limit reached' } } }));

    await expect(publishToX('hello', 'key', 'ch')).rejects.toThrow('Limit reached');
  });

  it('顶层 GraphQL errors 时抛错', async () => {
    fetchMock.mockResolvedValueOnce(json({ data: null, errors: [{ message: 'Bad field' }] }));

    await expect(publishToX('hello', 'key', 'ch')).rejects.toThrow('Bad field');
  });

  it('非 2xx 时抛错并带上状态码', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }));

    await expect(publishToX('hello', 'key', 'ch')).rejects.toThrow('401 - Unauthorized');
  });

  it('轮询到 error 时抛错并带上 message', async () => {
    fetchMock
      .mockResolvedValueOnce(created({ status: 'sending' }))
      .mockResolvedValueOnce(polled({ status: 'error', error: { message: 'Duplicate tweet' } }));

    const assertion = expect(publishToX('hello', 'key', 'ch')).rejects.toThrow('Duplicate tweet');
    await vi.advanceTimersByTimeAsync(5_000);
    await assertion;
  });

  it('120 秒仍未发出时抛错并带上 post id，且不重发 createPost', async () => {
    fetchMock
      .mockResolvedValueOnce(created({ status: 'sending' }))
      .mockImplementation(async () => polled({ status: 'sending' }));

    const assertion = expect(publishToX('hello', 'key', 'ch')).rejects.toThrow('p1');
    await vi.advanceTimersByTimeAsync(120_000);
    await assertion;

    const creates = fetchMock.mock.calls.filter(([, init]) => init.body.includes('CreatePost'));
    expect(creates).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(25);
  });
});
