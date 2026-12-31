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
    const { sessionId } = req.body;
    if (!sessionId) {
      return res.status(400).json({ error: 'Missing sessionId' });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid') {
      const uid = session.client_reference_id || session.metadata?.uid;
      if (!uid) {
        return res.status(400).json({ error: 'No UID found in session' });
      }

      const paidAmount = session.amount_total ? session.amount_total / 100 : null;
      const nowIso = new Date().toISOString();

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

      // บันทึกประวัติการชำระเงินลง Firestore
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

      return res.status(200).json({ verified: true, uid });
    }

    return res.status(200).json({ verified: false, status: session.payment_status });
  } catch (err) {
    console.error('Verify Payment Error:', err);
    return res.status(500).json({ error: err.message });
  }
}