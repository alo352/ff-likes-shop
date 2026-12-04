const globalStore = globalThis.__ffOrdersStore || (globalThis.__ffOrdersStore = new Map());

export default function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const id = String(req.query?.id || "").trim();
  if (!id) {
    return res.status(400).json({ ok: false, error: "ID-и фармоиш нодуруст аст." });
  }

  const order = globalStore.get(id);
  if (!order) {
    return res.status(404).json({ ok: false, error: "Фармоиш ёфт нашуд ё мӯҳлаташ гузашт." });
  }

  return res.status(200).json({
    ok: true,
    order: {
      id: order.id,
      status: order.status,
      packageText: order.packageText,
      price: order.price,
      uid: order.uid,
      server_name: order.server_name,
      result: order.result
    }
  });
}
