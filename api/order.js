export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  const { uid, server_name, pkg, paymentInfo } = req.body || {};
  if (!uid || !server_name || !paymentInfo) {
    return res.status(400).json({ success: false, message: "Маълумот нопурра аст" });
  }

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;

  if (!BOT_TOKEN || !ADMIN_CHAT_ID) {
    return res.status(500).json({ success: false, message: "Танзимоти бот дар сервер пурра нест" });
  }

  const text =
    `🆕 <b>Фармоиши нав аз вебсайт!</b>\n\n` +
    `📦 <b>Баста:</b> ${pkg}\n` +
    `🆔 <b>UID:</b> <code>${uid}</code>\n` +
    `🌍 <b>Сервер:</b> ${server_name}\n` +
    `💳 <b>Пардохт/Чек:</b> ${paymentInfo}`;

  const inlineKeyboard = {
    inline_keyboard: [
      [
        { text: "✅ Тасдиқ ва фиристодан", callback_data: `approve:${uid}:${server_name}` },
        { text: "❌ Рад кардан", callback_data: `reject:${uid}` }
      ]
    ]
  };

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: ADMIN_CHAT_ID,
        text,
        parse_mode: "HTML",
        reply_markup: inlineKeyboard
      })
    });

    const tgData = await tgRes.json();
    if (!tgData.ok) {
      return res.status(500).json({ success: false, message: "Хатогӣ дар фиристодан ба Telegram" });
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
