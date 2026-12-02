const admin = require("firebase-admin");
function getAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT environment variable");
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
  }
  return admin;
}
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const pin = String((req.body || {}).pin || "");
  if (!process.env.ADMIN_PIN) return res.status(500).json({ error: "Admin PIN is not configured" });
  if (pin !== process.env.ADMIN_PIN) return res.status(401).json({ error: "Incorrect PIN" });
  try {
    const fb = getAdmin(), uid = "sis-shop-admin";
    try { await fb.auth().getUser(uid); } catch (_) { await fb.auth().createUser({ uid, displayName: "SIS SHOP Admin" }); }
    const token = await fb.auth().createCustomToken(uid, { admin: true });
    return res.status(200).json({ token });
  } catch (e) {
    console.error("admin-login:", e);
    return res.status(500).json({ error: "Admin login service is not configured correctly" });
  }
};
