const BUFFER_API_URL = 'https://api.buffer.com';
const POLL_INTERVAL_MS = 5_000;
const POLL_TIMEOUT_MS = 120_000;

const CREATE_POST_MUTATION = `
mutation CreatePost($input: CreatePostInput!) {
  createPost(input: $input) {
    ... on PostActionSuccess { post { id status sentAt externalLink } }
    ... on InvalidInputError { message }
    ... on LimitReachedError { message }
    ... on UnexpectedError { message }
    ... on UnauthorizedError { message }
    ... on RestProxyError { message }
    ... on NotFoundError { message }
  }
}`;

const POST_QUERY = `
query Post($input: PostInput!) {
  post(input: $input) { id status sentAt externalLink error { message } }
}`;

interface BufferPost {
  id: string;
  status: string;
  externalLink?: string | null;
  error?: { message: string } | null;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

async function requestBuffer<T>(query: string, input: object, apiKey: string): Promise<T> {
  const response = await fetch(BUFFER_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ query, variables: { input } }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Buffer request failed: ${response.status} - ${error}`);
  }

  const { data, errors } = (await response.json()) as GraphQLResponse<T>;
  if (errors?.length || !data) {
    throw new Error(
      `Buffer GraphQL error: ${errors?.map((e) => e.message).join('; ') || 'empty response'}`
    );
  }
  return data;
}

export async function publishToX(
  content: string,
  apiKey: string,
  channelId: string
): Promise<string> {
  const { createPost } = await requestBuffer<{
    createPost: { post?: BufferPost; message?: string };
  }>(
    CREATE_POST_MUTATION,
    {
      channelId,
      text: content,
      schedulingType: 'automatic',
      mode: 'shareNow',
      needsApproval: false,
    },
    apiKey
  );

  if (!createPost.post) {
    throw new Error(`Failed to publish to X via Buffer: ${createPost.message ?? 'unknown error'}`);
  }

  // 之后只轮询状态，绝不重发 createPost：它没有幂等键，重试可能重复发推
  let post = createPost.post;
  const { id } = post;
  const deadline = Date.now() + POLL_TIMEOUT_MS;

  while (post.status !== 'sent' || !post.externalLink) {
    if (Date.now() >= deadline) {
      throw new Error(
        `Timed out waiting for Buffer post ${id} to be sent (last status: ${post.status})`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));

    ({ post } = await requestBuffer<{ post: BufferPost }>(POST_QUERY, { id }, apiKey));
    if (post.status === 'error' || post.error) {
      throw new Error(`Buffer post ${id} failed: ${post.error?.message ?? 'unknown error'}`);
    }
  }

  return post.externalLink;
}
