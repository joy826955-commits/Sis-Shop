# SIS SHOP — Multi-user Vercel deployment

Preserves the uploaded storefront and adds server-side admin PIN authentication and secure checkout.

## Firebase setup
1. Open Firebase project `sis-shop-ab7eb`.
2. Enable Authentication providers: Anonymous and Email/Password.
3. Create Cloud Firestore.
4. Publish the included `firestore.rules` in Firestore > Rules.
5. Firebase Console > Project settings > Service accounts > Generate new private key. Keep this JSON private.

## Vercel environment variables
In Vercel project Settings > Environment Variables add:
- `ADMIN_PIN` = `2307`
- `FIREBASE_SERVICE_ACCOUNT` = complete service-account JSON contents.
Apply to Production and Preview, then redeploy.

## Deploy
Use this folder as the Vercel project root. Vercel detects the `api/` functions automatically. No local Node installation is required when deploying from GitHub.

## Important
- Admin PIN is verified server-side and is not embedded in `index.html`.
- Never put the service-account JSON in HTML, GitHub, or chat.
- Checkout verifies stock and writes order + stock changes atomically.
- Customers can read only their own orders; admin can read all orders and update statuses.
- Products are shared; only admin can create/update/delete them.
- Customer carts and wishlists remain local to each device.
- Not live until Firebase and Vercel configuration is completed and tested.
