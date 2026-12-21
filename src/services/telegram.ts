interface TelegramResponse {
  ok: boolean;
  description?: string;
  result?: {
    message_id: number;
    chat: { username?: string };
  };
}

export async function publishToTelegram(
  content: string,
  botToken: string,
  chatId: string
): Promise<string> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: content }),
  });

  const body = await response.text();
  let data: TelegramResponse | undefined;
  try {
    data = JSON.parse(body);
  } catch {
    data = undefined;
  }

  if (!response.ok || data?.ok !== true || !data.result) {
    throw new Error(
      `Failed to publish to Telegram: ${response.status} - ${data?.description ?? body}`
    );
  }

  const { message_id: messageId, chat } = data.result;
  if (chat.username) {
    return `https://t.me/${chat.username}/${messageId}`;
  }
  if (/^-100\d+$/.test(chatId)) {
    return `https://t.me/c/${chatId.slice(4)}/${messageId}`;
  }
  return `https://t.me/${chatId}/${messageId}`;
}
