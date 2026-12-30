import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { AuthAccount } from '../src/modules/auth';
import {
  AiCounsellingSessionModel,
  CounsellingBookingModel,
  SavedExpertModel
} from '../src/modules/counselling';

async function runCounsellingTests(): Promise<void> {
  console.log('--- [GeniusPie Counselling API Integration Tests] ---\n');
  let passedCount = 0;
  let failedCount = 0;

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passedCount++;
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err instanceof Error ? err.message : err}`);
      failedCount++;
    }
  }

  await connectDatabase();
  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  const ts = Date.now();
  const emailA = `counselling-a-${ts}@geniuspie.test`;
  const emailB = `counselling-b-${ts}@geniuspie.test`;
  const mobileA = `+9191${String(ts).slice(-8)}`;
  const mobileB = `+9192${String(ts).slice(-8)}`;
  const password = 'Password@2026!';
  let tokenA = '';
  let tokenB = '';
  let userIdA = '';
  let userIdB = '';
  let bookingIdA = '';

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const futureDate2 = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  try {
    // Setup 2 authenticated users
    for (const [label, email, mobile] of [
      ['A', emailA, mobileA],
      ['B', emailB, mobileB]
    ] as const) {
      const regRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: `Counselling User ${label}`,
          email,
          mobileNumber: mobile,
          password,
          acceptedTerms: true
        })
      });
      assert.strictEqual(regRes.status, 201);
      const regBody = (await regRes.json()) as {
        data: { token: string; user: { id: string } };
      };
      if (label === 'A') {
        tokenA = regBody.data.token;
        userIdA = regBody.data.user.id;
      } else {
        tokenB = regBody.data.token;
        userIdB = regBody.data.user.id;
      }
    }

    await test('1. GET /counselling/experts returns seeded 12 experts and handles 404 detail', async () => {
      const res = await fetch(`${baseUrl}/counselling/experts`);
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: { count: number; experts: Array<{ expertId: string }> };
      };
      assert.strictEqual(body.success, true);
      assert.ok(body.data.count >= 12, `Expected >= 12 experts, got ${body.data.count}`);

      const missingRes = await fetch(`${baseUrl}/counselling/experts/non-existent-id`);
      assert.strictEqual(missingRes.status, 404);
      const missingBody = (await missingRes.json()) as { error: { code: string } };
      assert.strictEqual(missingBody.error.code, 'EXPERT_NOT_FOUND');
    });

    await test('2. Unauthenticated access to protected counselling routes returns 401', async () => {
      const res = await fetch(`${baseUrl}/counselling/bookings`);
      assert.strictEqual(res.status, 401);
    });

    await test('3. .strict() rejects unknown keys and past slotDate with 400 VALIDATION_ERROR details', async () => {
      const resUnknown = await fetch(`${baseUrl}/counselling/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          expertId: 'exp-priya',
          slotDate: futureDate,
          slotTime: '4:30 PM',
          mode: 'VIDEO',
          originalFeeInr: 1,
          hackedField: true
        })
      });
      assert.strictEqual(resUnknown.status, 400);
      const bodyUnknown = (await resUnknown.json()) as {
        error: { code: string; details?: Array<{ field: string }> };
      };
      assert.strictEqual(bodyUnknown.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(bodyUnknown.error.details) && bodyUnknown.error.details.length > 0);

      const resPast = await fetch(`${baseUrl}/counselling/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          expertId: 'exp-priya',
          slotDate: '2020-01-01',
          slotTime: '4:30 PM',
          mode: 'VIDEO'
        })
      });
      assert.strictEqual(resPast.status, 400);
    });

    await test('4. Server-side promo validation computes discount accurately', async () => {
      const res = await fetch(`${baseUrl}/counselling/promos/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ code: 'GENIUS20', expertId: 'exp-priya' })
      });
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        data: { originalFeeInr: number; discountInr: number; finalFeeInr: number };
      };
      assert.strictEqual(body.data.originalFeeInr, 999);
      assert.strictEqual(body.data.discountInr, 200);
      assert.strictEqual(body.data.finalFeeInr, 799);

      const invalidRes = await fetch(`${baseUrl}/counselling/promos/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ code: 'FAKE99', expertId: 'exp-priya' })
      });
      assert.strictEqual(invalidRes.status, 400);
    });

    await test('5. POST /bookings creates booking with server-side fee & prevents double-booking (409)', async () => {
      const res = await fetch(`${baseUrl}/counselling/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          expertId: 'exp-priya',
          slotDate: futureDate,
          slotTime: '4:30 PM',
          mode: 'VIDEO',
          promoCode: 'FIRST100'
        })
      });
      assert.strictEqual(res.status, 201);
      const body = (await res.json()) as {
        data: {
          booking: {
            bookingId: string;
            userId: string;
            originalFeeInr: number;
            discountInr: number;
            finalFeeInr: number;
          };
        };
      };
      bookingIdA = body.data.booking.bookingId;
      assert.strictEqual(body.data.booking.userId, userIdA);
      assert.strictEqual(body.data.booking.originalFeeInr, 999);
      assert.strictEqual(body.data.booking.discountInr, 100);
      assert.strictEqual(body.data.booking.finalFeeInr, 899);

      // Duplicate slot by User B must return 409 SLOT_ALREADY_BOOKED
      const conflictRes = await fetch(`${baseUrl}/counselling/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenB}`
        },
        body: JSON.stringify({
          expertId: 'exp-priya',
          slotDate: futureDate,
          slotTime: '4:30 PM',
          mode: 'AUDIO'
        })
      });
      assert.strictEqual(conflictRes.status, 409);
      const conflictBody = (await conflictRes.json()) as { error: { code: string } };
      assert.strictEqual(conflictBody.error.code, 'SLOT_ALREADY_BOOKED');
    });

    await test('6. IDOR protection: User B cannot reschedule or cancel User A booking (404)', async () => {
      const resReschedule = await fetch(
        `${baseUrl}/counselling/bookings/${bookingIdA}/reschedule`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenB}`
          },
          body: JSON.stringify({ slotDate: futureDate2, slotTime: '5:15 PM' })
        }
      );
      assert.strictEqual(resReschedule.status, 404);

      const resCancel = await fetch(`${baseUrl}/counselling/bookings/${bookingIdA}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      assert.strictEqual(resCancel.status, 404);
    });

    await test('7. User A can reschedule and cancel booking; cancelled booking cannot reschedule', async () => {
      const reschRes = await fetch(
        `${baseUrl}/counselling/bookings/${bookingIdA}/reschedule`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
          },
          body: JSON.stringify({ slotDate: futureDate2, slotTime: '5:15 PM', mode: 'AUDIO' })
        }
      );
      assert.strictEqual(reschRes.status, 200);
      const reschBody = (await reschRes.json()) as {
        data: { booking: { status: string; mode: string } };
      };
      assert.strictEqual(reschBody.data.booking.status, 'RESCHEDULED');
      assert.strictEqual(reschBody.data.booking.mode, 'AUDIO');

      const cancelRes = await fetch(`${baseUrl}/counselling/bookings/${bookingIdA}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(cancelRes.status, 200);

      const reschAfterCancel = await fetch(
        `${baseUrl}/counselling/bookings/${bookingIdA}/reschedule`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
          },
          body: JSON.stringify({ slotDate: futureDate2, slotTime: '6:00 PM' })
        }
      );
      assert.strictEqual(reschAfterCancel.status, 400);
    });

    await test('8. Saved experts CRUD is idempotent and user-isolated', async () => {
      const save1 = await fetch(`${baseUrl}/counselling/saved-experts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ expertId: 'exp-priya' })
      });
      assert.strictEqual(save1.status, 201);

      // Duplicate save is idempotent
      const save2 = await fetch(`${baseUrl}/counselling/saved-experts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ expertId: 'exp-priya' })
      });
      assert.strictEqual(save2.status, 201);

      const listB = await fetch(`${baseUrl}/counselling/saved-experts`, {
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      const listBBody = (await listB.json()) as { data: { count: number } };
      assert.strictEqual(listBBody.data.count, 0);

      const delA = await fetch(`${baseUrl}/counselling/saved-experts/exp-priya`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(delA.status, 200);
    });

    await test('9. AI Counselling enforces auth (401), .strict() validation (400), handoff lookup, and IDOR (404)', async () => {
      // 401 without auth
      const unauthAi = await fetch(`${baseUrl}/counselling/ai/sessions`);
      assert.strictEqual(unauthAi.status, 401);

      // .strict() rejects unknown key
      const strictRes = await fetch(`${baseUrl}/counselling/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          message: 'Hello',
          unexpectedExtraField: true
        })
      });
      assert.strictEqual(strictRes.status, 400);
      const strictBody = (await strictRes.json()) as {
        error: { code: string; details?: Array<{ field: string }> };
      };
      assert.strictEqual(strictBody.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(strictBody.error.details) && strictBody.error.details.length > 0);

      // High-stakes message triggers handoff + suggestedExperts from MongoDB
      const chatRes = await fetch(`${baseUrl}/counselling/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          message: 'I am stressed about my visa rejection and need help with my final shortlist.',
          focusArea: 'ADMISSIONS'
        })
      });
      assert.strictEqual(chatRes.status, 200);
      const chatBody = (await chatRes.json()) as {
        data: {
          sessionId: string;
          reply: string;
          shouldHandoffToExpert: boolean;
          suggestedExperts: Array<{ expertId: string }>;
          summaryForBooking?: string;
        };
      };
      const sessionIdA = chatBody.data.sessionId;
      assert.ok(sessionIdA.length > 0);
      assert.strictEqual(chatBody.data.shouldHandoffToExpert, true);
      assert.ok(chatBody.data.suggestedExperts.length > 0);

      // IDOR: User B cannot read or post to User A session
      const idorGet = await fetch(`${baseUrl}/counselling/ai/sessions/${sessionIdA}`, {
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      assert.strictEqual(idorGet.status, 404);

      const idorPost = await fetch(`${baseUrl}/counselling/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenB}`
        },
        body: JSON.stringify({
          sessionId: sessionIdA,
          message: 'Trying to hijack session'
        })
      });
      assert.strictEqual(idorPost.status, 404);
    });
  } finally {
    await AiCounsellingSessionModel.deleteMany({ userId: { $in: [userIdA, userIdB] } }).catch(
      () => {}
    );
    await CounsellingBookingModel.deleteMany({ userId: { $in: [userIdA, userIdB] } }).catch(
      () => {}
    );
    await SavedExpertModel.deleteMany({ userId: { $in: [userIdA, userIdB] } }).catch(() => {});
    await AuthAccount.deleteMany({ email: { $in: [emailA, emailB] } }).catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runCounsellingTests().catch((err) => {
  console.error('[FATAL] Counselling integration tests failed:', err);
  process.exit(1);
});
