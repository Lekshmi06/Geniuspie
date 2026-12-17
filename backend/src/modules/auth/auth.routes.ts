import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from './auth.middleware';
import {
  getAuthMeHandler,
  loginHandler,
  registerHandler,
  requestOtpHandler,
  saveOnboardingHandler,
  verifyOtpHandler
} from './auth.controller';

const router = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    data: null,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication requests. Please try again in a few minutes.'
    }
  }
});

router.use(authRateLimiter);

router.post('/register', registerHandler);
router.post('/login', loginHandler);
router.post('/otp/request', requestOtpHandler);
router.post('/otp/verify', verifyOtpHandler);
router.get('/me', requireAuth, getAuthMeHandler);
router.post('/onboarding', requireAuth, saveOnboardingHandler);

export const authRouter = router;
