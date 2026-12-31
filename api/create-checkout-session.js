import Stripe from 'stripe';
import admin from 'firebase-admin';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { uid, email, returnUrl } = req.body;
    if (!uid) {
      return res.status(400).json({ error: 'Missing user uid' });
    }

    // ดึงราคา VIP ล่าสุดที่แอดมินตั้งไว้ใน Firestore (ป้องกันการปลอมแปลงราคาหน้าบ้าน)
    let finalPriceTHB = 49; // ค่าเริ่มต้นหากยังไม่ได้ตั้งค่า
    let productTitle = 'MunMun Gacha VIP (ปลดล็อกฟีเจอร์ทั้งหมดตลอดชีพ)';

    const pricingSnap = await db.collection('settings').doc('vip_pricing').get();
    if (pricingSnap.exists) {
      const data = pricingSnap.data();
      const parsed = Number(data.salePrice);
      if (!Number.isNaN(parsed) && parsed >= 20) {
        finalPriceTHB = Math.round(parsed);
      }
      if (data.isPromo && data.promoBadge) {
        productTitle = `MunMun Gacha VIP (${data.promoBadge})`;
      }
    }

    const origin = returnUrl || req.headers.origin || 'https://munmun-gacha.vercel.app';

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['promptpay', 'card'],
      mode: 'payment',
      customer_email: email || undefined,
      client_reference_id: uid,
      metadata: {
        uid: uid,
        paidAmountTHB: String(finalPriceTHB),
      },
      line_items: [
        {
          price_data: {
            currency: 'thb',
            product_data: {
              name: productTitle,
              description: 'ปลดล็อกธีมพิเศษ 3 สไตล์, โหมดจอใหญ่, QR การ์ดรางวัล, กระดานคะแนน และไม่มีโฆษณา',
            },
            unit_amount: finalPriceTHB * 100, // แปลงเป็นหน่วยสตางค์อัตโนมัติ
          },
          quantity: 1,
        },
      ],
      success_url: `${origin}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}?payment=cancel`,
    });

    return res.status(200).json({ url: session.url, amount: finalPriceTHB });
  } catch (err) {
    console.error('Stripe Checkout Error:', err);
    return res.status(500).json({ error: err.message });
  }
}