const Stripe = require('stripe');
const admin = require('firebase-admin');

// เริ่มต้นเชื่อมต่อ Firebase Admin ด้วยกุญแจลับจาก Vercel
if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// ปิดตัวแปลง body อัตโนมัติของ Vercel เพื่อให้ตรวจสอบลายเซ็น Stripe ได้ถูกต้อง
export const config = {
  api: {
    bodyParser: false,
  },
};

async function buffer(readable) {
  const chunks = [];
  for await (const chunk of readable) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method Not Allowed');
  }

  const buf = await buffer(req);
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(buf, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // เมื่อมีการชำระเงินสำเร็จ (checkout.session.completed)
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const uid = session.client_reference_id; // รหัสผู้ใช้ที่ส่งมาจากหน้าเว็บ

    if (uid) {
      await db.collection('users').doc(uid).set(
        {
          isVip: true,
          vipUnlockedAt: admin.firestore.FieldValue.serverTimestamp(),
          stripeSessionId: session.id
        },
        { merge: true }
      );
      console.log(`ปลดล็อก VIP ให้ผู้ใช้ ${uid} สำเร็จ!`);
    }
  }

  res.status(200).json({ received: true });
}