/**
 * @file Shared-expense business logic, including the **Debt Simplification Algorithm**.
 *
 * Algorithm (all arithmetic in agorot - integer cents - to avoid floating-point drift):
 *  1. For every expense, each participant's share = amount / participants. The
 *     indivisible remainder (e.g. 100 / 3) is spread one agora at a time over the
 *     participants in a deterministic order, so the shares always sum exactly to the amount.
 *  2. net(user) = totalPaid(user) - totalShare(user).  Σ net = 0.
 *  3. Greedy settlement: repeatedly match the largest debtor with the largest
 *     creditor and transfer min(|debt|, credit). Each step zeroes at least one
 *     person, so the result has at most (n - 1) transactions.
 */
import * as expenseRepository from '../repositories/expenseRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import { assertValidEntity, EXPENSE_CATEGORIES, pickEntityFields } from '../models/entities.js';
import { AppError } from '../utils/AppError.js';
import { assertApartmentMember, isLead, resolveApartmentScope } from './accessService.js';

/** Debt repayments are saved as expenses with this title. The statistics do not count them as spending. */
export const DEBT_REPAYMENT_TITLE = 'החזר חוב';

/**
 * Converts shekels to whole agorot.
 * @param {number} amount
 * @returns {number}
 */
const toCents = (amount) => Math.round(Number(amount) * 100);

/**
 * Converts agorot back to shekels.
 * @param {number} cents
 * @returns {number}
 */
const fromCents = (cents) => Math.round(cents) / 100;

/**
 * Splits an amount (in agorot) between participants, distributing the remainder.
 * @param {number} amountCents
 * @param {number[]} participantIds
 * @returns {Map<number, number>} userId -> share in agorot.
 */
export function splitAmount(amountCents, participantIds) {
  const ordered = [...participantIds].sort((a, b) => a - b);
  const base = Math.floor(amountCents / ordered.length);
  let remainder = amountCents - base * ordered.length;
  const shares = new Map();
  for (const id of ordered) {
    shares.set(id, base + (remainder > 0 ? 1 : 0));
    if (remainder > 0) remainder -= 1;
  }
  return shares;
}

/**
 * Computes each user's paid / share / net totals (in agorot).
 * @param {{ paidByUserId: number, amount: number, splitBetweenUserIds: number[] }[]} expenses
 * @param {number[]} [memberIds=[]] - Members to include even with no expenses.
 * @returns {Map<number, { paid: number, share: number, net: number }>}
 */
export function calculateNetBalances(expenses, memberIds = []) {
  const balances = new Map(memberIds.map((id) => [id, { paid: 0, share: 0, net: 0 }]));
  const ensure = (id) => {
    if (!balances.has(id)) balances.set(id, { paid: 0, share: 0, net: 0 });
    return balances.get(id);
  };
  for (const expense of expenses) {
    const cents = toCents(expense.amount);
    ensure(expense.paidByUserId).paid += cents;
    for (const [userId, share] of splitAmount(cents, expense.splitBetweenUserIds)) ensure(userId).share += share;
  }
  for (const balance of balances.values()) balance.net = balance.paid - balance.share;
  return balances;
}

/**
 * Greedy minimal-cash-flow settlement.
 * @param {Map<number, { net: number }>} balances - Output of {@link calculateNetBalances} (agorot).
 * @returns {{ fromUserId: number, toUserId: number, amountCents: number }[]}
 */
export function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];
  for (const [userId, { net }] of balances) {
    if (net > 0) creditors.push({ userId, amount: net });
    else if (net < 0) debtors.push({ userId, amount: -net });
  }
  const byAmountDesc = (a, b) => b.amount - a.amount || a.userId - b.userId;

  const transactions = [];
  while (creditors.length && debtors.length) {
    creditors.sort(byAmountDesc);
    debtors.sort(byAmountDesc);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);
    transactions.push({ fromUserId: debtor.userId, toUserId: creditor.userId, amountCents: amount });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
  }
  return transactions;
}

/**
 * Loads the current members of an apartment as a Map.
 * @param {number} apartmentId
 * @returns {Promise<Map<number, object>>}
 */
async function loadMembers(apartmentId) {
  const members = await userRepository.findByApartmentId(apartmentId);
  return new Map(members.map((member) => [member.id, member]));
}

/**
 * Full "who owes whom" report for an apartment.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} [requestedApartmentId] - Must be the actor's own apartment when given.
 * @returns {Promise<{
 *   apartmentId: number, totalExpenses: number, expenseCount: number,
 *   balances: { userId: number, name: string, paid: number, share: number, net: number }[],
 *   settlements: { fromUserId: number, fromUser: string, toUserId: number, toUser: string, amount: number }[]
 * }>}
 */
export async function getDebtBalances(actor, requestedApartmentId) {
  const apartmentId = resolveApartmentScope(actor, requestedApartmentId);
  const [expenses, members] = await Promise.all([
    expenseRepository.findByApartmentId(apartmentId),
    loadMembers(apartmentId),
  ]);
  const balances = calculateNetBalances(expenses, [...members.keys()]);

  // Former members that still appear in expenses need names too.
  const missingIds = [...balances.keys()].filter((id) => !members.has(id));
  if (missingIds.length) {
    const formerMembers = await userRepository.findByIds(missingIds);
    for (const user of formerMembers) members.set(user.id, user);
  }
  const nameOf = (id) => members.get(id)?.name ?? `משתמש #${id}`;

  return {
    apartmentId,
    totalExpenses: fromCents(expenses.reduce((sum, e) => sum + toCents(e.amount), 0)),
    expenseCount: expenses.length,
    balances: [...balances.entries()]
      .map(([userId, b]) => ({ userId, name: nameOf(userId), paid: fromCents(b.paid), share: fromCents(b.share), net: fromCents(b.net) }))
      .sort((a, b) => b.net - a.net),
    settlements: simplifyDebts(balances).map(({ fromUserId, toUserId, amountCents }) => ({
      fromUserId,
      fromUser: nameOf(fromUserId),
      toUserId,
      toUser: nameOf(toUserId),
      amount: fromCents(amountCents),
    })),
  };
}

/**
 * Lists apartment expenses enriched with payer / participant names.
 * @param {import('./accessService.js').Actor} actor
 * @param {{ apartmentId?: number, from?: string, to?: string, category?: string }} [filter]
 * @returns {Promise<object[]>}
 */
export async function listExpenses(actor, { apartmentId: requested, from, to, category } = {}) {
  if (category && !EXPENSE_CATEGORIES.includes(category)) throw AppError.badRequest('קטגוריה לא חוקית');
  const apartmentId = resolveApartmentScope(actor, requested);
  const expenses = await expenseRepository.findByApartmentId(apartmentId, { from, to, category });
  const userIds = [...new Set(expenses.flatMap((e) => [e.paidByUserId, ...e.splitBetweenUserIds]))];
  const users = new Map((await userRepository.findByIds(userIds)).map((u) => [u.id, u]));
  return expenses.map((expense) => ({
    ...expense,
    paidByName: users.get(expense.paidByUserId)?.name ?? '',
    sharePerPerson: fromCents(Math.floor(toCents(expense.amount) / expense.splitBetweenUserIds.length)),
    canEdit: canEditExpense(actor, expense),
  }));
}

/**
 * Edit rule: the apartment lead, or the member who paid.
 * @param {import('./accessService.js').Actor} actor
 * @param {object} expense
 * @returns {boolean}
 */
function canEditExpense(actor, expense) {
  if (actor.apartmentId !== expense.apartmentId) return false;
  return isLead(actor) || expense.paidByUserId === actor.id;
}

/**
 * Checks that the payer and the participants are allowed users (normally the apartment members).
 * @param {object} data
 * @param {Map<number, object>|Set<number>} allowedUsers - Anything with `.has(userId)`.
 */
function assertParticipantsAreMembers(data, allowedUsers) {
  if (data.paidByUserId !== undefined && !allowedUsers.has(data.paidByUserId)) {
    throw AppError.badRequest('המשלם/ת חייב/ת להיות שותף/ה בדירה');
  }
  if (data.splitBetweenUserIds) {
    const outsiders = data.splitBetweenUserIds.filter((id) => !allowedUsers.has(id));
    if (outsiders.length) throw AppError.badRequest('ניתן לחלק הוצאה רק בין שותפי הדירה');
  }
}

/**
 * Checks and saves a new expense (shared by createExpense and settleDebt).
 * Only the lead may record an expense that another user paid.
 * @param {import('./accessService.js').Actor} actor
 * @param {object} data - The full expense, defaults already filled in.
 * @param {Map<number, object>|Set<number>} allowedUsers - Users that may pay or share it.
 * @returns {Promise<object>}
 */
async function saveNewExpense(actor, data, allowedUsers) {
  if (typeof data.amount === 'string') data.amount = Number(data.amount);
  if (data.paidByUserId !== actor.id && !isLead(actor)) {
    throw AppError.forbidden('רק אחראי/ת הדירה רשאי/ת לרשום הוצאה בשם שותף אחר');
  }
  assertValidEntity('expense', data);
  assertParticipantsAreMembers(data, allowedUsers);
  data.amount = fromCents(toCents(data.amount));
  data.date = new Date(data.date).toISOString();
  return expenseRepository.create(data);
}

/**
 * Adds an expense. Defaults: payer = the actor, split = all current members,
 * date = now, category = 'אחר'.
 * @param {import('./accessService.js').Actor} actor
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function createExpense(actor, input = {}) {
  const apartmentId = resolveApartmentScope(actor, input.apartmentId ? Number(input.apartmentId) : undefined);
  const members = await loadMembers(apartmentId);
  const data = {
    date: new Date().toISOString(),
    category: 'אחר',
    ...pickEntityFields('expense', input, { omit: ['apartmentId'] }),
    apartmentId,
  };
  if (data.paidByUserId === undefined) data.paidByUserId = actor.id;
  if (!data.splitBetweenUserIds || !data.splitBetweenUserIds.length) data.splitBetweenUserIds = [...members.keys()];
  return saveNewExpense(actor, data, members);
}

/**
 * Users who may take part in a debt repayment: the current members, plus former
 * members who still have an open (non-zero) balance in this apartment.
 * @param {number} apartmentId
 * @returns {Promise<Set<number>>}
 */
async function loadSettlementParties(apartmentId) {
  const [expenses, members] = await Promise.all([
    expenseRepository.findByApartmentId(apartmentId),
    loadMembers(apartmentId),
  ]);
  const parties = new Set(members.keys());
  for (const [userId, balance] of calculateNetBalances(expenses)) {
    if (balance.net !== 0) parties.add(userId);
  }
  return parties;
}

/**
 * Records a debt repayment as a special expense: the debtor "pays" the amount
 * and the creditor is the only participant. The normal balance algorithm then
 * lowers the debt by exactly `amount`.
 * The actor must be a member of the apartment; the other side may also be a
 * former member who still has an open balance (shown in the settlements list).
 * @param {import('./accessService.js').Actor} actor
 * @param {{ toUserId: number, amount: number, fromUserId?: number }} input
 * @returns {Promise<object>} The repayment expense.
 */
export async function settleDebt(actor, { toUserId, amount, fromUserId } = {}) {
  const payerId = fromUserId ? Number(fromUserId) : actor.id;
  const receiverId = Number(toUserId);
  if (payerId === receiverId) throw AppError.badRequest('לא ניתן להחזיר חוב לעצמך');
  const apartmentId = resolveApartmentScope(actor);
  const data = {
    date: new Date().toISOString(),
    category: 'אחר',
    paidByUserId: payerId,
    title: DEBT_REPAYMENT_TITLE,
    amount: Number(amount),
    splitBetweenUserIds: [receiverId],
    apartmentId,
  };
  return saveNewExpense(actor, data, await loadSettlementParties(apartmentId));
}

/**
 * Loads an expense and checks edit permission.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @returns {Promise<object>}
 */
async function getEditableExpense(actor, id) {
  const expense = await expenseRepository.findById(id);
  if (!expense) throw AppError.notFound('ההוצאה לא נמצאה');
  assertApartmentMember(actor, expense.apartmentId);
  if (!canEditExpense(actor, expense)) throw AppError.forbidden('רק מי ששילם/ה או אחראי/ת הדירה רשאים לערוך הוצאה זו');
  return expense;
}

/**
 * Updates an expense (its payer or the apartment lead).
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function updateExpense(actor, id, input = {}) {
  const expense = await getEditableExpense(actor, id);
  const changes = pickEntityFields('expense', input, { omit: ['apartmentId'] });
  if (typeof changes.amount === 'string') changes.amount = Number(changes.amount);
  if (changes.paidByUserId !== undefined && changes.paidByUserId !== expense.paidByUserId && !isLead(actor)) {
    throw AppError.forbidden('רק אחראי/ת הדירה רשאי/ת לשנות את המשלם');
  }
  assertValidEntity('expense', { ...expense, ...changes });
  assertParticipantsAreMembers(changes, await loadMembers(expense.apartmentId));
  if (changes.amount !== undefined) changes.amount = fromCents(toCents(changes.amount));
  if (changes.date !== undefined) changes.date = new Date(changes.date).toISOString();
  return expenseRepository.update(id, changes);
}

/**
 * Deletes an expense (its payer or the apartment lead).
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @returns {Promise<{ id: number }>}
 */
export async function deleteExpense(actor, id) {
  await getEditableExpense(actor, id);
  await expenseRepository.remove(id);
  return { id };
}
