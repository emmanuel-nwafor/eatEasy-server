import { Router } from 'express';
import {
  walletController,
  topUpSchema,
  withdrawSchema,
  payOrderSchema,
} from '../controllers/wallet.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { walletLimiter } from '../middlewares/rate-limit.middleware';

const router = Router();

router.use(authenticate);

router.get('/balance', walletController.getBalance);
router.post('/topup', walletLimiter, validate(topUpSchema), walletController.topUp);
router.post('/pay', walletLimiter, validate(payOrderSchema), walletController.payOrder);
router.post('/withdraw', walletLimiter, validate(withdrawSchema), walletController.withdraw);
router.get('/transactions', walletController.getTransactions);

export default router;
