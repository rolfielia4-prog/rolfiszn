/**
 * Shared Telegram sender for the personal finance agent seeders
 * (price alerts, portfolio P&L, urgent news, opportunity radar).
 *
 * Honors AGENT_DRY_RUN=1: prints the message instead of sending.
 * Splits messages over Telegram's 4096-char limit on paragraph
 * boundaries.
 */

const DRY_RUN = process.env.AGENT_DRY_RUN === '1';
const TG_LIMIT = 4096;

export function escapeTelegramHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function splitMessage(text) {
  if (text.length <= TG_LIMIT) return [text];
  const parts = [];
  let rest = text;
  while (rest.length > TG_LIMIT) {
    let cut = rest.lastIndexOf('\n\n', TG_LIMIT);
    if (cut < TG_LIMIT / 2) cut = rest.lastIndexOf('\n', TG_LIMIT);
    if (cut < TG_LIMIT / 2) cut = TG_LIMIT;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

/**
 * Send an HTML-formatted message to the configured chat.
 *
 * @param {{ telegram?: { chatId?: string|number } }} cfg  agent config
 * @param {string} html  message body (already HTML-escaped where needed)
 * @param {{ label?: string }} [opts]  label used in log lines
 * @returns {Promise<boolean>} true when every chunk was delivered (or dry-run)
 */
export async function sendTelegram(cfg, html, opts = {}) {
  const label = opts.label ?? 'telegram';
  if (DRY_RUN) {
    console.log(`[DRY RUN] ${label} message:\n${html}`);
    return true;
  }
  const token = process.env.TELEGRAM_BOT_TOKEN ?? '';
  const chatId = cfg?.telegram?.chatId;
  if (!token || !chatId) {
    console.error(`[${label}] TELEGRAM_BOT_TOKEN or telegram.chatId missing — cannot send`);
    return false;
  }
  for (const chunk of splitMessage(html)) {
    try {
      const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: chunk,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!resp.ok) {
        console.error(`[${label}] Telegram ${resp.status}: ${await resp.text()}`);
        return false;
      }
    } catch (err) {
      console.error(`[${label}] Telegram send failed: ${err.message}`);
      return false;
    }
  }
  return true;
}
