import crypto from "crypto";

const globalStore = globalThis.__ffOrdersStore || (globalThis.__ffOrdersStore = new Map());

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const { packageText, price, uid, server_name, paymentInfo } = req.body || {};

    if (!uid || !server_name || !paymentInfo) {
      return res.status(400).json({ ok: false, error: "Лутфан ҳамаи майдонҳоро пур кунед." });
    }

    const BOT_TOKEN = process.env.BOT_TOKEN;
    const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;

    if (!BOT_TOKEN || !ADMIN_CHAT_ID) {
      return res.status(500).json({ ok: false, error: "Танзимоти бот дар сервер нопурра аст." });
    }

    const orderId = crypto.randomBytes(4).toString("hex");
    const safeUid = String(uid).trim();
    const safeServer = String(server_name).trim();
    const safePayment = String(paymentInfo).trim();
    const safePkg = String(packageText || "Баста").trim();
    const safePrice = String(price || "").trim();

    globalStore.set(orderId, {
      id: orderId,
      status: "pending",
      packageText: safePkg,
      price: safePrice,
      uid: safeUid,
      server_name: safeServer,
      paymentInfo: safePayment,
      createdAt: Date.now(),
      result: null
    });

    const text = [
      `🆕 <b>Фармоиши нав аз вебсайт!</b> (<code>#${orderId}</code>)`,
      ``,
      `📦 <b>Баста:</b> ${escapeHtml(safePkg)}${safePrice ? ` (${escapeHtml(safePrice)})` : ""}`,
      `🆔 <b>UID:</b> <code>${escapeHtml(safeUid)}</code>`,
      `🌍 <b>Сервер:</b> <code>${escapeHtml(safeServer)}</code>`,
      `🧾 <b>Пардохт/Чек:</b> ${escapeHtml(safePayment)}`,
      ``,
      `⏳ <i>Аввал чек ва пардохтро тафтиш кунед, сипас «Тасдиқ»-ро пахш намоед.</i>`
    ].join("\n");

    const tgResponse = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: ADMIN_CHAT_ID,
        text,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "✅ Тасдиқ", callback_data: `approve:${orderId}` },
              { text: "❌ Рад кардан", callback_data: `reject:${orderId}` }
            ]
          ]
        }
      })
    });

    const tgData = await tgResponse.json();
    if (!tgData.ok) {
      return res.status(500).json({ ok: false, error: "Хатогӣ ҳангоми фиристодан ба Telegram." });
    }

    return res.status(200).json({ ok: true, orderId });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Хатогии дохили сервер" });
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
