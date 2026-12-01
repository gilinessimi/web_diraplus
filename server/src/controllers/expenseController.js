/**
 * @file Shared expenses controller (incl. the debt simplification endpoint).
 */
import * as expenseService from '../services/expenseService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';
import { parseId, parseOptionalId } from '../utils/AppError.js';

/**
 * GET /api/expenses?apartmentId=&from=&to=&category= (auth)
 */
export const list = asyncHandler(async (req, res) => {
  const { from, to, category } = req.query;
  const apartmentId = parseOptionalId(req.query.apartmentId, 'מזהה דירה');
  sendData(res, await expenseService.listExpenses(req.user, { apartmentId, from, to, category }));
});

/**
 * GET /api/expenses/balances?apartmentId= (auth) - who owes whom
 */
export const balances = asyncHandler(async (req, res) => {
  sendData(res, await expenseService.getDebtBalances(req.user, parseOptionalId(req.query.apartmentId, 'מזהה דירה')));
});

/**
 * POST /api/expenses (auth)
 */
export const create = asyncHandler(async (req, res) => {
  sendData(res, await expenseService.createExpense(req.user, req.body), 201);
});

/**
 * POST /api/expenses/settle - body: { toUserId, amount, fromUserId? } (auth) - record a repayment
 */
export const settle = asyncHandler(async (req, res) => {
  sendData(res, await expenseService.settleDebt(req.user, req.body ?? {}), 201);
});

/**
 * PUT /api/expenses/:id (payer, lead)
 */
export const update = asyncHandler(async (req, res) => {
  sendData(res, await expenseService.updateExpense(req.user, parseId(req.params.id), req.body));
});

/**
 * DELETE /api/expenses/:id (payer, lead)
 */
export const remove = asyncHandler(async (req, res) => {
  sendData(res, await expenseService.deleteExpense(req.user, parseId(req.params.id)));
});
