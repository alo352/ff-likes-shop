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
  const FF_API_KEY = process.env.FF_API_KEY;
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

  const [action, uid, server_name] = data.split(":");

  if (action === "reject") {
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

  if (action === "approve" && uid && server_name) {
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

      apiStatusText = `\n\n✅ <b>Тасдиқ шуд ва ба API фиристода шуд!</b>\n👤 <b>Бозигар:</b> <code>${nickname}</code>\n👍 <b>Лайк:</b> <code>${likesBefore}</code> → <code>${likesAfter}</code> (<code>+${likesGiven}</code>)`;
    } catch (e) {
      apiStatusText = `\n\n⚠️ <b>Тасдиқ шуд, аммо дар дархости API хатогӣ баромад:</b> <code>${e.message}</code>`;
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
