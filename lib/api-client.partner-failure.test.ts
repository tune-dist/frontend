/**
 * The 401 interceptor refreshes the session and REPLAYS the original request.
 * When the backend passed a partner sign-in failure through as 401, one click
 * on "Submit" sent POST /releases twice. The backend now answers partner
 * failures with 502/503; these tests pin that such answers are never
 * retried, and show the 401 replay that caused the duplicate.
 */
import axios, { AxiosAdapter, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('js-cookie', () => ({
  default: {
    get: (key: string) => (key === 'refresh_token' ? 'refresh-1' : 'access-1'),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock('./auth-cookies', () => ({
  clearAuthCookies: vi.fn(),
  setAuthTokens: vi.fn(),
  setAuthUserCookie: vi.fn(),
}));

type Reply = { status: number; data: unknown };
const calls: string[] = [];
let releaseReplies: Reply[] = [];

const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  const key = `${config.method?.toUpperCase()} ${config.url}`;
  calls.push(key);
  let reply: Reply;
  if (config.url === '/auth/refresh') {
    reply = { status: 200, data: { access_token: 'access-2', refresh_token: 'refresh-2' } };
  } else {
    reply = releaseReplies.shift() ?? { status: 201, data: { _id: 'r1' } };
  }
  const response = { data: reply.data, status: reply.status, statusText: '', headers: {}, config };
  if (reply.status >= 400) {
    throw new AxiosError(`HTTP ${reply.status}`, undefined, config, undefined, response as never);
  }
  return response;
};

let apiClient: typeof import('./api-client').default;

beforeAll(async () => {
  // Both axios instances in api-client copy the defaults when created.
  axios.defaults.adapter = adapter;
  apiClient = (await import('./api-client')).default;
});

beforeEach(() => {
  calls.length = 0;
  releaseReplies = [];
});

const partnerFailure = (status: 502 | 503, code: string): Reply => ({
  status,
  data: {
    statusCode: status,
    code,
    message: "We couldn't save your release right now. Your files are safe. Please try again in a few minutes.",
  },
});

describe('POST /releases when the distribution partner fails', () => {
  it.each([
    [503, 'DISTRIBUTION_UNAVAILABLE'],
    [502, 'DISTRIBUTION_REJECTED'],
  ] as const)('a %s (%s) is sent once and does not refresh the session', async (status, code) => {
    releaseReplies = [partnerFailure(status, code)];

    const error = await apiClient.post('/releases', { title: 'Song' }).catch((e: unknown) => e);

    expect((error as AxiosError).response?.status).toBe(status);
    expect(calls).toEqual(['POST /releases']);
    expect(calls).not.toContain('POST /auth/refresh');
  });

  it('control: a 401 refreshes and replays POST /releases (the cause of the duplicate)', async () => {
    releaseReplies = [{ status: 401, data: { message: 'signin failed' } }];

    await apiClient.post('/releases', { title: 'Song' });

    expect(calls).toEqual(['POST /releases', 'POST /auth/refresh', 'POST /releases']);
  });
});
