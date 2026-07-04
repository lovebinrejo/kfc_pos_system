import { Router } from 'express';
import { issueGiftCardSchema, reloadGiftCardSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listGiftCardsHandler,
  getGiftCardByCodeHandler,
  issueGiftCardHandler,
  reloadGiftCardHandler,
} from './gift-cards.controller';

export const giftCardsRouter = Router();

giftCardsRouter.use(requireStaffAuth);

giftCardsRouter.get('/', requirePermission(Permission.DISCOUNT_MANAGE), listGiftCardsHandler);
giftCardsRouter.get('/by-code/:code', getGiftCardByCodeHandler);
giftCardsRouter.post('/', requirePermission(Permission.DISCOUNT_MANAGE), validate(issueGiftCardSchema), issueGiftCardHandler);
giftCardsRouter.post('/:id/reload', requirePermission(Permission.DISCOUNT_MANAGE), validate(reloadGiftCardSchema), reloadGiftCardHandler);
