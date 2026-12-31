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

export const config = {
  api: {
    bodyParser: false,
  },
};

async function getRawBody(readable) {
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

  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  let event;

  try {
    const rawBody = await getRawBody(req);
    if (webhookSecret && sig) {
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } else {
      event = JSON.parse(rawBody.toString('utf8'));
    }
  } catch (err) {
    console.error('Webhook Signature Error:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    const session = event.data.object;

    if (session.payment_status === 'paid') {
      const uid = session.client_reference_id || session.metadata?.uid;
      const paidAmount = session.amount_total ? session.amount_total / 100 : null;
      const nowIso = new Date().toISOString();

      if (uid) {
        await db.collection('users').doc(uid).set(
          {
            isVIP: true,
            vipType: 'lifetime',
            vipPurchasedAt: nowIso,
            stripeSessionId: session.id,
            paidAmountTHB: paidAmount,
          },
          { merge: true }
        );

        // บันทึกประวัติการชำระเงิน (ใช้ session.id เป็น Document ID เพื่อไม่ให้ซ้ำ)
        await db.collection('payment_history').doc(session.id).set(
          {
            uid,
            email: session.customer_details?.email || session.customer_email || '',
            method: 'Stripe (PromptPay / Card)',
            amountTHB: paidAmount,
            planLabel: 'VIP ถาวร (ตลอดชีพ)',
            referenceId: session.id,
            status: 'paid',
            createdAtMs: Date.now(),
            createdAtIso: nowIso,
          },
          { merge: true }
        );
      }
    }
  }

  return res.status(200).json({ received: true });
}