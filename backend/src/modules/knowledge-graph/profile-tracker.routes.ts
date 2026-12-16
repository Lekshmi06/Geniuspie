import { Router } from 'express';
import {
  getMyProfileHandler,
  putMyProfileHandler,
  listTrackerHandler,
  createTrackerHandler,
  updateTrackerStatusHandler
} from './profile-tracker.controller';

export const profileRouter = Router();
profileRouter.get('/me', getMyProfileHandler);
profileRouter.put('/me', putMyProfileHandler);

export const trackerRouter = Router();
trackerRouter.get('/', listTrackerHandler);
trackerRouter.post('/', createTrackerHandler);
trackerRouter.patch('/:trackerId/status', updateTrackerStatusHandler);
