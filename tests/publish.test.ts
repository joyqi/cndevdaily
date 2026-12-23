import { describe, it, expect, vi, beforeEach } from 'vitest';
import { publishToX } from '../src/services/buffer.js';
import { publishToMastodon } from '../src/services/mastodon.js';
import { publishToTelegram } from '../src/services/telegram.js';
import { addToHistory } from '../src/utils/history.js';
import { publishNode } from '../src/graph/nodes/publish.js';
import type { GraphStateType } from '../src/graph/state.js';

vi.mock('../src/services/buffer.js', () => ({ publishToX: vi.fn() }));
vi.mock('../src/services/mastodon.js', () => ({ publishToMastodon: vi.fn() }));
vi.mock('../src/services/telegram.js', () => ({ publishToTelegram: vi.fn() }));
vi.mock('../src/utils/history.js', () => ({ addToHistory: vi.fn() }));

const state = {
  winner: { id: 'hn-1', title: 'T', url: 'https://example.com/a', source: 'hackernews', content: '' },
  finalSummary: '推荐语。',
} as unknown as GraphStateType;

const CONTENT = '推荐语。\n\nhttps://example.com/a';
const MASTODON_URL = 'https://m/1';
const TELEGRAM_URL = 'https://t.me/CNDevDaily/1';
const X_URL = 'https://x.com/CNDevDaily/status/1';

describe('publishNode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('DRY_RUN', '');
    vi.stubEnv('MASTODON_INSTANCE', 'https://m.example');
    vi.stubEnv('MASTODON_ACCESS_TOKEN', 'tok');
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'bot');
    vi.stubEnv('TELEGRAM_CHANNEL_ID', '@CNDevDaily');
    vi.stubEnv('BUFFER_API_KEY', 'key');
    vi.stubEnv('BUFFER_CHANNEL_ID', 'ch');
    vi.mocked(publishToMastodon).mockResolvedValue({ id: '1', url: MASTODON_URL, content: '' });
    vi.mocked(publishToTelegram).mockResolvedValue(TELEGRAM_URL);
    vi.mocked(publishToX).mockResolvedValue(X_URL);
  });

  it('三个渠道都发布并写入历史', async () => {
    const result = await publishNode(state);

    expect(result).toEqual({
      publishedUrl: MASTODON_URL,
      publishedTelegramUrl: TELEGRAM_URL,
      publishedXUrl: X_URL,
    });
    expect(publishToMastodon).toHaveBeenCalledWith(CONTENT, 'https://m.example', 'tok');
    expect(publishToTelegram).toHaveBeenCalledWith(CONTENT, 'bot', '@CNDevDaily');
    expect(publishToX).toHaveBeenCalledWith(CONTENT, 'key', 'ch');
    expect(addToHistory).toHaveBeenCalledOnce();
  });

  it.each([
    ['Mastodon', publishToMastodon, 'publishedUrl'],
    ['Telegram', publishToTelegram, 'publishedTelegramUrl'],
    ['X', publishToX, 'publishedXUrl'],
  ])('%s 失败不影响其他渠道，仍写入历史', async (_name, publish, field) => {
    vi.mocked<(...args: never[]) => Promise<unknown>>(publish).mockRejectedValue(new Error('down'));

    const result = await publishNode(state);

    expect(result).toEqual({
      publishedUrl: MASTODON_URL,
      publishedTelegramUrl: TELEGRAM_URL,
      publishedXUrl: X_URL,
      [field]: '',
    });
    expect(addToHistory).toHaveBeenCalledOnce();
  });

  it('只有 X 成功也写入历史', async () => {
    vi.mocked(publishToMastodon).mockRejectedValue(new Error('down'));
    vi.mocked(publishToTelegram).mockRejectedValue(new Error('down'));

    const result = await publishNode(state);

    expect(result).toEqual({ publishedUrl: '', publishedTelegramUrl: '', publishedXUrl: X_URL });
    expect(addToHistory).toHaveBeenCalledOnce();
  });

  it('全部失败不写历史', async () => {
    vi.mocked(publishToMastodon).mockRejectedValue(new Error('down'));
    vi.mocked(publishToTelegram).mockRejectedValue(new Error('down'));
    vi.mocked(publishToX).mockRejectedValue(new Error('down'));

    const result = await publishNode(state);

    expect(result).toEqual({ publishedUrl: '', publishedTelegramUrl: '', publishedXUrl: '' });
    expect(addToHistory).not.toHaveBeenCalled();
  });

  it('未配置 Telegram 时跳过 Telegram', async () => {
    vi.stubEnv('TELEGRAM_CHANNEL_ID', '');

    const result = await publishNode(state);

    expect(publishToTelegram).not.toHaveBeenCalled();
    expect(result.publishedTelegramUrl).toBe('');
    expect(addToHistory).toHaveBeenCalledOnce();
  });

  it.each(['BUFFER_API_KEY', 'BUFFER_CHANNEL_ID'])('未配置 %s 时跳过 X', async (name) => {
    vi.stubEnv(name, '');

    const result = await publishNode(state);

    expect(publishToX).not.toHaveBeenCalled();
    expect(result.publishedXUrl).toBe('');
    expect(addToHistory).toHaveBeenCalledOnce();
  });

  it('DRY_RUN 三个渠道都不发', async () => {
    vi.stubEnv('DRY_RUN', 'true');

    const result = await publishNode(state);

    expect(result).toEqual({ publishedUrl: '', publishedTelegramUrl: '', publishedXUrl: '' });
    expect(publishToMastodon).not.toHaveBeenCalled();
    expect(publishToTelegram).not.toHaveBeenCalled();
    expect(publishToX).not.toHaveBeenCalled();
    expect(addToHistory).not.toHaveBeenCalled();
  });
});
