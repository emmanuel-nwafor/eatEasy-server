import { Router } from 'express';
import {
  callController,
  initiateCallSchema,
  callTokenSchema,
  respondCallSchema,
} from '../controllers/call.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';

const router = Router();

router.use(authenticate);

router.post('/initiate', validate(initiateCallSchema), callController.initiateCall);
router.post('/token', validate(callTokenSchema), callController.getZegoToken);
router.post('/:callId/respond', validate(respondCallSchema), callController.respondToCall);
router.post('/:callId/end', callController.endCall);
router.get('/history', callController.getCallHistory);

export default router;
