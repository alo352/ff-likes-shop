export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("OK");
  }

  const update = req.body || {};
  const callback = update.callback_query;

  if (!callback) {
    return res.status(200).json({ ok: true });
  }

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const ADMIN_CHAT_ID = String(process.env.ADMIN_CHAT_ID || "");
  const FF_API_KEY = process.env.FF_API_KEY || "FSB955196CE5F51F80";
  const fromId = String(callback.from?.id || "");
  const data = String(callback.data || "");

  if (ADMIN_CHAT_ID && fromId !== ADMIN_CHAT_ID) {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: callback.id,
        text: "Танҳо админ ҳуқуқи тасдиқ дорад!",
        show_alert: true
      })
    });
    return res.status(200).json({ ok: true });
  }

  const parts = data.split(":");
  const action = parts[0];
  const orderId = parts[1];

  const redis = getRedisConfig();
  let order = orderId && redis.url && redis.token ? await redisGetJson(redis, `order:${orderId}`) : null;

  if (action === "reject") {
    if (order) {
      order.status = "rejected";
      await redisSetJson(redis, `order:${orderId}`, order, 86400);
    }

    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: callback.id, text: "Фармоиш рад шуд" })
    });

    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: callback.message.chat.id,
        message_id: callback.message.message_id,
        text: `${callback.message.text}\n\n❌ <b>Рад карда шуд</b>`,
        parse_mode: "HTML"
      })
    });

    return res.status(200).json({ ok: true });
  }

  if (action === "approve") {
    const uid = order?.uid || parts[1];
    const server_name = order?.server_name || parts[2];

    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: callback.id, text: "Дар ҳоли фиристодан ба API..." })
    });

    let apiStatusText = "";
    try {
      const apiUrl = `https://firstsmmpanel.shop/ffapi/like?uid=${encodeURIComponent(uid)}&server_name=${encodeURIComponent(server_name)}&key=${encodeURIComponent(FF_API_KEY)}`;
      const ffRes = await fetch(apiUrl);
      const ffJson = await ffRes.json().catch(() => ({}));

      const likesBefore = ffJson.LikesbeforeCommand ?? ffJson.likes_before ?? "?";
      const likesAfter = ffJson.LikesafterCommand ?? ffJson.likes_after ?? "?";
      const likesGiven = ffJson.LikesGivenByAPI ?? ffJson.likes_given ?? "?";
      const nickname = ffJson.PlayerNickname ?? ffJson.nickname ?? "-";

      if (order && redis.url && redis.token) {
        order.status = "approved";
        order.result = {
          nickname,
          likesBefore,
          likesAfter,
          likesGiven,
          raw: ffJson
        };
        await redisSetJson(redis, `order:${orderId}`, order, 86400);
      }

      apiStatusText = `\n\n✅ <b>Тасдиқ шуд ва ба API фиристода шуд!</b>\n👤 <b>Бозигар:</b> <code>${escapeHtml(nickname)}</code>\n👍 <b>Лайк:</b> <code>${escapeHtml(likesBefore)}</code> → <code>${escapeHtml(likesAfter)}</code> (<code>+${escapeHtml(likesGiven)}</code>)`;
    } catch (e) {
      if (order && redis.url && redis.token) {
        order.status = "failed";
        order.result = { message: e.message || "Хатогӣ ҳангоми муроҷиат ба API" };
        await redisSetJson(redis, `order:${orderId}`, order, 86400);
      }
      apiStatusText = `\n\n⚠️ <b>Тасдиқ шуд, аммо дар дархости API хатогӣ баромад:</b> <code>${escapeHtml(e.message)}</code>`;
    }

    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: callback.message.chat.id,
        message_id: callback.message.message_id,
        text: `${callback.message.text}${apiStatusText}`,
        parse_mode: "HTML"
      })
    });
  }

  return res.status(200).json({ ok: true });
}

function getRedisConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";
  return { url: url.replace(/\/+$/, ""), token };
}

async function redisGetJson(redis, key) {
  const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${redis.token}` }
  });
  const data = await res.json();
  if (!data || !data.result) return null;
  try {
    return JSON.parse(data.result);
  } catch {
    return data.result;
  }
}

async function redisSetJson(redis, key, value, exSeconds = 86400) {
  await fetch(`${redis.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(JSON.stringify(value))}?EX=${exSeconds}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${redis.token}` }
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
