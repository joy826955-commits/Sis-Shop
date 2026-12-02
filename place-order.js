const admin = require("firebase-admin");
const crypto = require("crypto");
function getAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT environment variable");
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
  }
  return admin;
}
const money = n => Math.round(n * 100) / 100;
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const fb = getAdmin(), header = req.headers.authorization || "", match = header.match(/^Bearer (.+)$/);
    if (!match) return res.status(401).json({ error: "Please sign in and try again" });
    const decoded = await fb.auth().verifyIdToken(match[1]), body = req.body || {}, c = body.customer || {};
    if (typeof c.name !== "string" || c.name.trim().length < 2 || !/^[6-9]\d{9}$/.test(String(c.phone || "")) ||
        typeof c.addr !== "string" || c.addr.trim().length < 8 || !String(c.area || "").trim() ||
        !String(c.city || "").trim() || !/^\d{6}$/.test(String(c.pin || "")))
      return res.status(400).json({ error: "Please enter valid delivery details" });
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 40)
      return res.status(400).json({ error: "Your cart is empty or too large" });
    const quantities = new Map();
    for (const item of body.items) {
      const id = String(item.id || ""), qty = Number(item.qty);
      if (!/^P\d+$/.test(id) || !Number.isInteger(qty) || qty < 1 || qty > 99)
        return res.status(400).json({ error: "Invalid cart item" });
      quantities.set(id, (quantities.get(id) || 0) + qty);
    }
    const db = fb.firestore(), orderId = "SIS" + Date.now().toString(36).toUpperCase().slice(-5) + crypto.randomBytes(2).toString("hex").toUpperCase();
    const orderRef = db.collection("orders").doc(orderId), refs = [...quantities.keys()].map(id => db.collection("products").doc(id));
    const order = await db.runTransaction(async tx => {
      const snaps = [];
      for (const ref of refs) snaps.push(await tx.get(ref));
      const items = []; let subtotal = 0, savings = 0;
      snaps.forEach((snap, i) => {
        if (!snap.exists) throw new Error("A product in your cart is no longer available");
        const p = snap.data(), qty = quantities.get(refs[i].id);
        if (p.active !== true || !Number.isFinite(p.price) || p.stock < qty) throw new Error((p.name || "A product") + " does not have enough stock");
        subtotal += p.price * qty; savings += Math.max(0, (Number(p.orig) || p.price) - p.price) * qty;
        items.push({ id: p.id, name: p.name, emoji: p.emoji || "", price: p.price, qty });
      });
      subtotal = money(subtotal); savings = money(savings);
      const disc = subtotal >= 999 ? Math.round(subtotal * .05) : 0, del = subtotal >= 499 ? 0 : 40, total = money(subtotal - disc + del);
      snaps.forEach((snap, i) => tx.update(refs[i], { stock: snap.data().stock - quantities.get(refs[i].id) }));
      const saved = { id: orderId, ...Object.fromEntries(["name","phone","addr","area","city","pin","note"].map(k => [k, String(c[k] || "").trim()])),
        uid: decoded.uid, items, sub: subtotal, disc, save: savings, del, total, pay: "Cash on Delivery", status: "Placed", date: new Date().toISOString() };
      tx.create(orderRef, saved); return saved;
    });
    return res.status(200).json({ order });
  } catch (e) {
    console.error("place-order:", e);
    return res.status(400).json({ error: e.message || "Order could not be placed" });
  }
};
