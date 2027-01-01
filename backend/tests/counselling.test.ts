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
  CareerQuizResultModel,
  CounsellingBookingModel,
  SavedExpertModel
} from '../src/modules/counselling';
import { AssessmentResult, TestAttempt } from '../src/modules/results';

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

    await test('10. Career Quiz enforces auth, .strict() validation, dynamic scoring (all-25, all-95, mixed), and user isolation', async () => {
      // Public questions endpoint
      const qRes = await fetch(`${baseUrl}/counselling/career-quiz/questions`);
      assert.strictEqual(qRes.status, 200);
      const qBody = (await qRes.json()) as {
        data: {
          count: number;
          questions: Array<{ id: string; trait: string }>;
        };
      };
      assert.strictEqual(qBody.data.count, 6);

      // 401 without auth
      const unauthSubmit = await fetch(`${baseUrl}/counselling/career-quiz/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: [] })
      });
      assert.strictEqual(unauthSubmit.status, 401);

      // .strict() rejects extra field with details
      const strictRes = await fetch(`${baseUrl}/counselling/career-quiz/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          answers: qBody.data.questions.map((q) => ({
            questionId: q.id,
            value: 75
          })),
          hackedField: true
        })
      });
      assert.strictEqual(strictRes.status, 400);
      const strictBody = (await strictRes.json()) as {
        error: { code: string; details?: Array<{ field: string }> };
      };
      assert.strictEqual(strictBody.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(strictBody.error.details) && strictBody.error.details.length > 0);

      // Profile 1: all 25
      const all25Res = await fetch(`${baseUrl}/counselling/career-quiz/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          answers: qBody.data.questions.map((q) => ({
            questionId: q.id,
            value: 25
          }))
        })
      });
      assert.strictEqual(all25Res.status, 201);
      const all25Body = (await all25Res.json()) as {
        data: {
          report: {
            topPaths: Array<{ fitScore: number; skillGapScore: number }>;
            uniformProfileNote?: string;
          };
        };
      };
      assert.strictEqual(all25Body.data.report.topPaths[0]?.fitScore, 25);
      assert.strictEqual(all25Body.data.report.topPaths[0]?.skillGapScore, 75);
      assert.ok(all25Body.data.report.uniformProfileNote);

      // Profile 2: all 95
      const all95Res = await fetch(`${baseUrl}/counselling/career-quiz/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          answers: qBody.data.questions.map((q) => ({
            questionId: q.id,
            value: 95
          }))
        })
      });
      assert.strictEqual(all95Res.status, 201);
      const all95Body = (await all95Res.json()) as {
        data: {
          report: {
            topPaths: Array<{ fitScore: number; skillGapScore: number }>;
            uniformProfileNote?: string;
          };
        };
      };
      assert.strictEqual(all95Body.data.report.topPaths[0]?.fitScore, 95);
      assert.strictEqual(all95Body.data.report.topPaths[0]?.skillGapScore, 5);
      assert.ok(all95Body.data.report.uniformProfileNote);

      // Profile 3: mixed (Analytical 95, Leadership 85, others 35)
      const mixedRes = await fetch(`${baseUrl}/counselling/career-quiz/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          answers: qBody.data.questions.map((q) => ({
            questionId: q.id,
            value: q.trait === 'Analytical' ? 95 : q.trait === 'Technical' ? 85 : 35
          }))
        })
      });
      assert.strictEqual(mixedRes.status, 201);
      const mixedBody = (await mixedRes.json()) as {
        data: {
          report: {
            topPaths: Array<{ title: string; fitScore: number; skillGapScore: number }>;
            uniformProfileNote?: string;
          };
        };
      };
      assert.strictEqual(
        mixedBody.data.report.topPaths[0]?.title,
        'AI & Data Science Engineer'
      );
      assert.strictEqual(mixedBody.data.report.topPaths[0]?.fitScore, 92);
      assert.strictEqual(mixedBody.data.report.uniformProfileNote, null);

      // Latest persisted check + user isolation
      const latestA = await fetch(`${baseUrl}/counselling/career-quiz/latest`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(latestA.status, 200);
      const latestABody = (await latestA.json()) as { data: { report: { topPaths: unknown[] } | null } };
      assert.ok(latestABody.data.report);

      const latestB = await fetch(`${baseUrl}/counselling/career-quiz/latest`, {
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      assert.strictEqual(latestB.status, 200);
      const latestBBody = (await latestB.json()) as { data: { report: unknown } };
      assert.strictEqual(latestBBody.data.report, null);

      // Career quiz printable HTML/SVG report endpoint
      const unauthHtml = await fetch(`${baseUrl}/counselling/career-quiz/report/download`);
      assert.strictEqual(unauthHtml.status, 401);

      const missingHtml = await fetch(`${baseUrl}/counselling/career-quiz/report/download`, {
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      assert.strictEqual(missingHtml.status, 404);

      const reportHtmlRes = await fetch(
        `${baseUrl}/counselling/career-quiz/report/download?preview=true`,
        {
          headers: { Authorization: `Bearer ${tokenA}` }
        }
      );
      assert.strictEqual(reportHtmlRes.status, 200);
      const htmlText = await reportHtmlRes.text();
      assert.ok(htmlText.includes('<svg') && htmlText.includes('Cognitive Profile Radar Chart'));
    });

    await test('11. Assessment attempts & results enforce ownership (IDOR returns 404)', async () => {
      const attemptId = `attempt-idor-${Date.now()}`;
      await TestAttempt.create({
        attemptId,
        candidateId: userIdA,
        assessmentId: 'genius-test-v1',
        ageGroup: '13-plus',
        themeVariant: 'standard',
        status: 'in_progress',
        questionIds: [],
        answers: [],
        startedAt: new Date()
      });

      const idorPatch = await fetch(`${baseUrl}/attempts/${attemptId}/answers`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenB}`
        },
        body: JSON.stringify({
          answers: [{ questionId: 'q-1', selectedOptionId: 'a' }]
        })
      });
      assert.strictEqual(idorPatch.status, 404);

      const idorGetResult = await fetch(`${baseUrl}/results/${attemptId}`, {
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      assert.strictEqual(idorGetResult.status, 404);
    });

    await test('12. AI Counselling chat succeeds both without and with saved AssessmentResult & CareerQuizResult', async () => {
      // Without saved test results (userB)
      const noScoresRes = await fetch(`${baseUrl}/counselling/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenB}`
        },
        body: JSON.stringify({
          message: 'Analyze my Genius Test scores and career matches.',
          focusArea: 'CAREER'
        })
      });
      assert.strictEqual(noScoresRes.status, 200);
      const noScoresBody = (await noScoresRes.json()) as { data: { reply: string } };
      assert.ok(noScoresBody.data.reply.length > 0);

      // Seed a submitted TestAttempt + AssessmentResult for userA (userA already has CareerQuizResult from test 10)
      const aiAttemptId = `attempt-ai-${Date.now()}`;
      await TestAttempt.create({
        attemptId: aiAttemptId,
        candidateId: userIdA,
        assessmentId: 'genius-test-v1',
        ageGroup: '13-plus',
        themeVariant: 'standard',
        status: 'submitted',
        questionIds: [],
        answers: [],
        startedAt: new Date(),
        submittedAt: new Date()
      });
      await AssessmentResult.create({
        resultId: `res-ai-${Date.now()}`,
        attemptId: aiAttemptId,
        ageGroup: '13-plus',
        overallPercentage: 84,
        overallTier: 'Advanced',
        totalQuestions: 10,
        attemptedCount: 10,
        correctCount: 8,
        incorrectCount: 2,
        unansweredCount: 0,
        dimensionBreakdown: [],
        topStrengths: ['Logical Deduction', 'Quantitative Reasoning'],
        growthAreas: ['Visual Spatial'],
        recommendedFocus: ['Practice 3D rotation puzzles'],
        isIllustrative: false,
        generatedAt: new Date()
      });

      const withScoresRes = await fetch(`${baseUrl}/counselling/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          message: 'Analyze my Genius Test scores and career matches.',
          focusArea: 'CAREER'
        })
      });
      assert.strictEqual(withScoresRes.status, 200);
      const withScoresBody = (await withScoresRes.json()) as { data: { reply: string } };
      assert.ok(
        withScoresBody.data.reply.includes('84%') &&
          withScoresBody.data.reply.includes('AI & Data Science Engineer')
      );
    });

    await test('13. History endpoints (/results/history & /career-quiz/history) enforce 401 and user isolation', async () => {
      const unauthResultsHist = await fetch(`${baseUrl}/results/history`);
      assert.strictEqual(unauthResultsHist.status, 401);

      const unauthQuizHist = await fetch(`${baseUrl}/counselling/career-quiz/history`);
      assert.strictEqual(unauthQuizHist.status, 401);

      // User A has both Genius Test + Career Quiz history; User B has 0 for both
      const [resHistA, resHistB, quizHistA, quizHistB] = await Promise.all([
        fetch(`${baseUrl}/results/history`, {
          headers: { Authorization: `Bearer ${tokenA}` }
        }),
        fetch(`${baseUrl}/results/history`, {
          headers: { Authorization: `Bearer ${tokenB}` }
        }),
        fetch(`${baseUrl}/counselling/career-quiz/history`, {
          headers: { Authorization: `Bearer ${tokenA}` }
        }),
        fetch(`${baseUrl}/counselling/career-quiz/history`, {
          headers: { Authorization: `Bearer ${tokenB}` }
        })
      ]);

      assert.strictEqual(resHistA.status, 200);
      assert.strictEqual(resHistB.status, 200);
      assert.strictEqual(quizHistA.status, 200);
      assert.strictEqual(quizHistB.status, 200);

      const rABody = (await resHistA.json()) as { data: { count: number } };
      const rBBody = (await resHistB.json()) as { data: { count: number } };
      const qABody = (await quizHistA.json()) as { data: { count: number } };
      const qBBody = (await quizHistB.json()) as { data: { count: number } };

      assert.ok(rABody.data.count >= 1);
      assert.strictEqual(rBBody.data.count, 0);
      assert.ok(qABody.data.count >= 1);
      assert.strictEqual(qBBody.data.count, 0);
    });
  } finally {
    await TestAttempt.deleteMany({ candidateId: { $in: [userIdA, userIdB] } }).catch(
      () => {}
    );
    await AssessmentResult.deleteMany({ attemptId: /^attempt-ai-/ }).catch(() => {});
    await CareerQuizResultModel.deleteMany({ userId: { $in: [userIdA, userIdB] } }).catch(
      () => {}
    );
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
