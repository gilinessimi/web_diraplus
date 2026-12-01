/**
 * @file Realistic Hebrew demo data for DiraPlus.
 *
 * All dates are generated relative to "now", so the calendar always shows
 * upcoming events and the statistics dashboard always covers the last 6 months.
 * Randomised data (views) uses a seeded PRNG so every seed run is reproducible.
 *
 * Demo story: "דירת הגפן" in Karmiel is managed by the demo lead (נועה). The demo
 * roommate (איתי) lives there, is moving to the centre and is applying for rooms -
 * so his own room is listed as a replacement-roommate listing.
 */
import { hashPassword } from '../utils/password.js';

/** Password shared by every demo user. */
export const DEMO_PASSWORD = '1234';

/** Demo accounts shown in the login page "Demo users" box. */
export const DEMO_USERS = Object.freeze([
  { username: 'lead', password: DEMO_PASSWORD, role: 'lead' },
  { username: 'roommate', password: DEMO_PASSWORD, role: 'roommate' },
  { username: 'alon', password: DEMO_PASSWORD, role: 'roommate' },
]);

/**
 * Small deterministic PRNG (mulberry32).
 * @param {number} seed
 * @returns {() => number} Function returning floats in [0, 1).
 */
function createRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds the complete demo dataset.
 * @param {Date} [now=new Date()] - Reference point for all relative dates.
 * @returns {{
 *   apartments: object[], users: object[], listings: object[], expenses: object[],
 *   events: object[], applications: object[], cancellations: object[], views: object[]
 * }}
 */
export function buildSeedData(now = new Date()) {
  const random = createRandom(61776);
  const nowMs = now.getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  /** ISO timestamp `offsetDays` from today at a local time. */
  const atDay = (offsetDays, hour = 12, minute = 0) => {
    const date = new Date(today);
    date.setDate(date.getDate() + offsetDays);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  /** ISO timestamp in a past month (never later than now). */
  const monthsAgo = (months, day = 10, hour = 12) => {
    const date = new Date(now.getFullYear(), now.getMonth() - months, Math.min(day, 28), hour);
    return new Date(Math.min(date.getTime(), nowMs - 60 * 60 * 1000)).toISOString();
  };

  /** Local calendar date (YYYY-MM-DD) `offsetDays` from today. */
  const dateOnly = (offsetDays) => {
    const date = new Date(today);
    date.setDate(date.getDate() + offsetDays);
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };

  /* ------------------------------------------------------------ apartments */
  const apartments = [
    { id: 1, name: 'דירת הגפן', city: 'כרמיאל', address: 'רחוב הגפן 12, דירה 7', totalRent: 4800, maxRoommates: 4, inviteCode: 'KRM-4821', createdAt: monthsAgo(9, 3) },
    { id: 2, name: 'הבית בהוד', city: 'הוד השרון', address: 'רחוב סוקולוב 45', totalRent: 6900, maxRoommates: 4, inviteCode: 'HOD-7310', createdAt: monthsAgo(8, 15) },
    { id: 3, name: 'לופט פלורנטין', city: 'תל אביב', address: 'רחוב פלורנטין 18, קומה 3', totalRent: 9600, maxRoommates: 4, inviteCode: 'TLV-2594', createdAt: monthsAgo(8, 1) },
    { id: 4, name: 'דירת הכרמל', city: 'חיפה', address: 'שדרות מוריה 77', totalRent: 5400, maxRoommates: 3, inviteCode: 'HFA-6187', createdAt: monthsAgo(7, 20) },
  ];

  /* ----------------------------------------------------------------- users */
  const userRows = [
    [2, 'נועה לוי', 'lead', 'lead', 1, '052-3456789'],
    [3, 'איתי כהן', 'roommate', 'roommate', 1, '054-2345678'],
    [4, 'מאיה פרץ', 'maya', 'roommate', 1, '053-8765432'],
    [5, 'יונתן אברהם', 'yonatan', 'lead', 2, '050-9876543'],
    [6, 'שירה מזרחי', 'shira', 'roommate', 2, '052-1112233'],
    [7, 'דניאל ביטון', 'daniel', 'roommate', 2, '054-4455667'],
    [8, 'רוני שפירא', 'roni', 'lead', 3, '058-7778899'],
    [9, 'עומר גולן', 'omer', 'roommate', 3, '050-3344556'],
    [10, 'תמר אזולאי', 'tamar', 'roommate', 3, '052-6677889'],
    [11, 'אורי דהן', 'uri', 'lead', 4, '054-9988776'],
    [12, 'ליה חדד', 'lia', 'roommate', 4, '053-1231234'],
    [13, 'אלון רוזן', 'alon', 'roommate', null, '050-5556667'],
    [14, 'מיכל ברק', 'michal', 'roommate', null, '052-4443332'],
    [15, 'גיא נחום', 'guy', 'roommate', null, '058-2221110'],
  ];
  const users = userRows.map(([id, name, username, role, apartmentId, phone], index) => ({
    id,
    name,
    username,
    password: hashPassword(DEMO_PASSWORD),
    role,
    apartmentId,
    phone,
    createdAt: monthsAgo(8 - Math.floor(index / 3), 5 + index),
  }));

  /* -------------------------------------------------------------- listings */
  const listings = [
    {
      id: 1, apartmentId: 1, publisherId: 2, title: 'חדר מואר עם מרפסת בכרמיאל', city: 'כרמיאל', neighborhood: 'רמת רבין',
      monthlyRent: 1600, moveInDate: dateOnly(25), roomType: 'חדר פרטי', amenities: ['מרפסת', 'מזגן', 'מרוהט', 'WiFi'],
      description: 'חדר גדול ומואר עם יציאה למרפסת שמשקיפה לנוף הגליל. דירה שקטה עם שותפים סטודנטים ועובדים, 5 דקות מהמכללה.',
      status: 'open', contactPhone: '052-3456789', createdAt: monthsAgo(2, 4),
    },
    {
      id: 2, apartmentId: 1, publisherId: 2, title: 'יחידת הורים בדירת הגפן', city: 'כרמיאל', neighborhood: 'רמת רבין',
      monthlyRent: 1900, moveInDate: monthsAgo(5, 1).slice(0, 10), roomType: 'יחידת הורים', amenities: ['מזגן', 'ממ"ד', 'מכונת כביסה'],
      description: 'יחידת הורים עם מקלחת ושירותים צמודים וארון קיר גדול.',
      status: 'filled', contactPhone: '052-3456789', createdAt: monthsAgo(6, 8),
    },
    {
      id: 3, apartmentId: 1, publisherId: 2, title: 'מחפשים מחליף/ה לחדר של איתי', city: 'כרמיאל', neighborhood: 'רמת רבין',
      monthlyRent: 1450, moveInDate: dateOnly(40), roomType: 'חדר פרטי', amenities: ['מזגן', 'WiFi', 'מכונת כביסה'],
      description: 'השותף שלנו עובר למרכז ואנחנו מחפשים מישהו/י נחמד/ה ומסודר/ת להצטרף. החדר כולל מיטה זוגית ושולחן עבודה.',
      status: 'open', contactPhone: '052-3456789', createdAt: atDay(-10, 9),
    },
    {
      id: 4, apartmentId: 2, publisherId: 5, title: 'חדר שקט קרוב לרכבת', city: 'הוד השרון', neighborhood: 'גיורא',
      monthlyRent: 2300, moveInDate: dateOnly(14), roomType: 'חדר פרטי', amenities: ['חניה', 'מזגן', 'מכונת כביסה', 'ממ"ד'],
      description: 'חדר שקט בבית פרטי מחולק, 7 דקות הליכה מתחנת הרכבת. חניה פרטית בחצר.',
      status: 'open', contactPhone: '050-9876543', createdAt: monthsAgo(3, 12),
    },
    {
      id: 5, apartmentId: 2, publisherId: 5, title: 'חדר עם שירותים צמודים', city: 'הוד השרון', neighborhood: 'גיורא',
      monthlyRent: 2600, moveInDate: dateOnly(45), roomType: 'חדר עם שירותים צמודים', amenities: ['מזגן', 'מרוהט', 'חניה', 'WiFi'],
      description: 'חדר מרווח עם חדר רחצה פרטי. הבית כולל גינה משותפת ומטבח מאובזר.',
      status: 'open', contactPhone: '050-9876543', createdAt: monthsAgo(2, 18),
    },
    {
      id: 6, apartmentId: 3, publisherId: 8, title: 'חדר בלופט בפלורנטין', city: 'תל אביב', neighborhood: 'פלורנטין',
      monthlyRent: 3400, moveInDate: dateOnly(30), roomType: 'חדר פרטי', amenities: ['מרפסת', 'מזגן', 'WiFi', 'חיות מחמד'],
      description: 'לופט בסגנון תעשייתי עם תקרות גבוהות. אנחנו שלושה שותפים בשנות העשרים, יש לנו חתולה חמודה בשם פיתה.',
      status: 'open', contactPhone: '058-7778899', createdAt: monthsAgo(3, 2),
    },
    {
      id: 7, apartmentId: 3, publisherId: 8, title: 'יחידת הורים עם מרפסת שמש', city: 'תל אביב', neighborhood: 'פלורנטין',
      monthlyRent: 4100, moveInDate: monthsAgo(4, 1).slice(0, 10), roomType: 'יחידת הורים', amenities: ['מרפסת', 'מזגן', 'מעלית', 'ממ"ד'],
      description: 'יחידת הורים מפנקת עם מרפסת שמש פרטית.',
      status: 'filled', contactPhone: '058-7778899', createdAt: monthsAgo(5, 10),
    },
    {
      id: 8, apartmentId: 3, publisherId: 8, title: 'חדר משותף לסטודנטים', city: 'תל אביב', neighborhood: 'פלורנטין',
      monthlyRent: 1900, moveInDate: dateOnly(20), roomType: 'חדר משותף', amenities: ['מזגן', 'WiFi', 'מכונת כביסה'],
      description: 'מקום במיטה בחדר משותף גדול - אופציה משתלמת במיוחד במרכז תל אביב.',
      status: 'open', contactPhone: '058-7778899', createdAt: monthsAgo(3, 20),
    },
    {
      id: 9, apartmentId: 4, publisherId: 11, title: 'חדר עם נוף לים בכרמל', city: 'חיפה', neighborhood: 'כרמל מרכזי',
      monthlyRent: 1950, moveInDate: dateOnly(10), roomType: 'חדר פרטי', amenities: ['מרפסת', 'מעלית', 'מרוהט', 'מזגן'],
      description: 'חדר עם חלון גדול ונוף מרהיב למפרץ. קרוב לתחבורה ציבורית לטכניון ולאוניברסיטה.',
      status: 'open', contactPhone: '054-9988776', createdAt: monthsAgo(4, 6),
    },
    {
      id: 10, apartmentId: 4, publisherId: 11, title: 'חדר מרוהט ליד מרכז הכרמל', city: 'חיפה', neighborhood: 'כרמל מרכזי',
      monthlyRent: 1700, moveInDate: dateOnly(60), roomType: 'חדר פרטי', amenities: ['מרוהט', 'WiFi', 'ממ"ד'],
      description: 'חדר מרוהט במלואו, דקה הליכה ממרכז הכרמל ומהכרמלית.',
      status: 'open', contactPhone: '054-9988776', createdAt: monthsAgo(1, 9),
    },
  ];

  /* -------------------------------------------------------------- expenses */
  const expenseRows = [
    // apartment 1 - כרמיאל (members 2, 3, 4)
    [1, 1, 2, 'חשבון חשמל', 620, 'חשבונות', [2, 3, 4], monthsAgo(5, 6)],
    [1, 1, 3, 'קניות לבית - סופר', 340, 'קניות', [2, 3, 4], monthsAgo(5, 14)],
    [1, 1, 2, 'ועד בית - רבעון', 300, 'ועד בית', [2, 3, 4], monthsAgo(4, 2)],
    [1, 1, 4, 'תיקון דוד שמש', 450, 'תחזוקה', [2, 3, 4], monthsAgo(4, 19)],
    [1, 1, 3, 'אינטרנט - סיבים', 120, 'חשבונות', [2, 3, 4], monthsAgo(3, 5)],
    [1, 1, 4, 'חשבון מים', 280, 'חשבונות', [2, 3, 4], monthsAgo(3, 22)],
    [1, 1, 2, 'מוצרי ניקיון', 165.5, 'קניות', [2, 3, 4], monthsAgo(2, 8)],
    [1, 1, 2, 'ארנונה דו-חודשית', 890, 'חשבונות', [2, 3, 4], monthsAgo(2, 15)],
    [1, 1, 3, 'ערב פיצה שותפים', 210, 'אחר', [2, 3, 4], monthsAgo(1, 11)],
    [1, 1, 4, 'חשבון חשמל', 540, 'חשבונות', [2, 3, 4], monthsAgo(1, 24)],
    [1, 1, 3, 'קניות סופר שבועיות', 410, 'קניות', [2, 3, 4], monthsAgo(0, 2)],
    [1, 1, 2, 'החלפת מנעול ונורות', 180, 'תחזוקה', [2, 3], monthsAgo(0, 1)],
    // apartment 2 - הוד השרון (members 5, 6, 7)
    [2, 2, 5, 'חשבון חשמל', 710, 'חשבונות', [5, 6, 7], monthsAgo(3, 9)],
    [2, 2, 6, 'קניות לבית', 280, 'קניות', [5, 6, 7], monthsAgo(1, 16)],
    [2, 2, 7, 'ועד בית', 350, 'ועד בית', [5, 6, 7], monthsAgo(0, 1)],
    // apartment 3 - תל אביב (members 8, 9, 10)
    [3, 3, 8, 'אינטרנט', 150, 'חשבונות', [8, 9, 10], monthsAgo(2, 3)],
    [3, 3, 9, 'שואב אבק רובוטי', 1200, 'אחר', [8, 9, 10], monthsAgo(1, 7)],
    [3, 3, 10, 'חשבון מים', 330, 'חשבונות', [8, 9, 10], monthsAgo(0, 2)],
    // apartment 4 - חיפה (members 11, 12)
    [4, 4, 11, 'ארנונה', 760, 'חשבונות', [11, 12], monthsAgo(1, 4)],
    [4, 4, 12, 'קניות סופר', 190, 'קניות', [11, 12], monthsAgo(0, 1)],
  ];
  const expenses = expenseRows.map(([, apartmentId, paidByUserId, title, amount, category, split, date], index) => ({
    id: index + 1,
    apartmentId,
    paidByUserId,
    title,
    amount,
    category,
    splitBetweenUserIds: split,
    date,
    createdAt: date,
  }));

  /* ---------------------------------------------------------------- events */
  // [apartmentId, listingId, title, type, assignedUserId, dayOffset, startHour, startMin, durationMin]
  const eventRows = [
    [1, null, 'תורנות ניקיון - סלון ומטבח', 'תורנות ניקיון', 3, -12, 10, 0, 60],
    [1, null, 'תורנות ניקיון - שירותים ומקלחת', 'תורנות ניקיון', 4, -5, 10, 0, 60],
    [1, null, 'תשלום חשבון חשמל', 'תשלום חשבון', 2, -2, 9, 0, 30],
    [1, 1, 'ביקור שוכר - חדר עם מרפסת', 'ביקור שוכר', 2, 1, 18, 0, 45],
    [1, null, 'תורנות ניקיון - סלון ומטבח', 'תורנות ניקיון', 2, 2, 10, 0, 60],
    [1, null, 'ערב סרט ופיצה', 'אירוח', 3, 4, 20, 0, 180],
    [1, 3, 'ביקור שוכר - החדר של איתי', 'ביקור שוכר', 3, 6, 17, 30, 45],
    [1, null, 'תורנות ניקיון - מרפסת ופחים', 'תורנות ניקיון', 3, 9, 10, 0, 60],
    [1, null, 'תשלום ועד בית', 'תשלום חשבון', 4, 12, 19, 0, 30],
    [1, null, 'תורנות ניקיון - שירותים ומקלחת', 'תורנות ניקיון', 4, 16, 10, 0, 60],
    [1, null, 'ארוחת שישי משותפת', 'אירוח', 2, 20, 19, 0, 180],
    [2, 4, 'ביקור שוכר - חדר קרוב לרכבת', 'ביקור שוכר', 5, 3, 18, 0, 45],
    [2, null, 'תורנות ניקיון שבועית', 'תורנות ניקיון', 6, 5, 11, 0, 90],
    [3, 6, 'ביקור שוכר - לופט', 'ביקור שוכר', 8, 2, 19, 0, 45],
    [3, null, 'תשלום אינטרנט', 'תשלום חשבון', 9, 7, 9, 0, 30],
    [4, 9, 'ביקור שוכר - חדר עם נוף לים', 'ביקור שוכר', 11, 8, 17, 0, 45],
  ];
  const events = eventRows.map(
    ([apartmentId, listingId, title, type, assignedUserId, day, hour, minute, duration], index) => {
      const startsAt = atDay(day, hour, minute);
      return {
        id: index + 1,
        apartmentId,
        listingId,
        title,
        type,
        assignedUserId,
        startsAt,
        endTime: new Date(Date.parse(startsAt) + duration * 60 * 1000).toISOString(),
        createdAt: atDay(Math.min(day, 0) - 7, 9),
      };
    },
  );

  /* ---------------------------------------------------------- applications */
  const applicationRows = [
    [1, 13, 'היי! אני סטודנט להנדסה במכללה, מחפש דירה שקטה ונעימה.', 'registered', atDay(-6, 14)],
    [1, 14, 'אשמח לתאם ביקור בשבוע הבא.', 'registered', atDay(-4, 20)],
    [4, 3, 'שלום, אני עובר לאזור המרכז בגלל עבודה חדשה ומחפש חדר שקט.', 'registered', atDay(-9, 11)],
    [6, 3, 'הלופט נראה מדהים, אשמח לפרטים נוספים.', 'registered', atDay(-3, 16)],
    [6, 15, 'אני מפתח תוכנה, עובד מהבית חלק מהשבוע ומסודר מאוד.', 'registered', monthsAgo(2, 14)],
    [2, 4, 'אשמח להצטרף לדירה!', 'approved', monthsAgo(5, 20)],
    [7, 10, 'מחפשת יחידת הורים לטווח ארוך.', 'approved', monthsAgo(4, 5)],
    [9, 13, 'מתחיל תואר שני בטכניון בסמסטר הקרוב.', 'registered', monthsAgo(3, 9)],
    [5, 15, 'מתעניין בחדר עם השירותים הצמודים.', 'registered', atDay(-11, 10)],
    [8, 14, 'סטודנטית לאמנות, מחפשת אופציה משתלמת.', 'registered', monthsAgo(2, 22)],
    [10, 15, 'האם אפשר להיכנס מוקדם יותר?', 'registered', atDay(-2, 13)],
    [3, 14, 'נשמע מושלם! מתי אפשר לבוא לראות?', 'registered', atDay(-1, 18)],
    [9, 6, 'שוקלת מעבר לחיפה, אשמח לשמוע עוד.', 'registered', monthsAgo(1, 12)],
    [4, 13, 'אם החדר עדיין פנוי, אשמח להירשם.', 'registered', monthsAgo(1, 3)],
  ];
  const applications = applicationRows.map(([listingId, userId, message, status, createdAt], index) => ({
    id: index + 1,
    listingId,
    userId,
    message,
    status,
    createdAt,
  }));

  /* --------------------------------------------------------- cancellations */
  const cancellationRows = [
    [2, 13, 'מצאתי דירה אחרת', monthsAgo(5, 25)],
    [7, 14, 'המחיר גבוה מדי עבורי', monthsAgo(4, 12)],
    [1, 15, 'שינוי בתוכניות', monthsAgo(3, 7)],
    [5, 14, 'תאריך הכניסה לא מתאים', monthsAgo(2, 9)],
    [6, 13, 'מצאתי דירה קרובה יותר לעבודה', monthsAgo(1, 15)],
    [9, 3, 'החלטתי לחפש באזור המרכז', monthsAgo(1, 20)],
    [4, 15, 'הדירה רחוקה מדי מהלימודים', monthsAgo(0, 1, 15)],
    [8, 15, 'מצאתי שותפים אחרים', monthsAgo(0, 2, 18)],
  ];
  const cancellations = cancellationRows.map(([listingId, userId, reason, cancelledAt], index) => ({
    id: index + 1,
    listingId,
    userId,
    reason,
    cancelledAt,
  }));

  /* ----------------------------------------------------------------- views */
  const viewerPool = [null, null, null, 3, 6, 9, 12, 13, 14, 15];
  const views = [];
  for (let i = 0; i < 240; i += 1) {
    const listing = listings[Math.floor(random() * listings.length)];
    const from = Date.parse(listing.createdAt);
    const viewedAt = new Date(from + random() * (nowMs - from)).toISOString();
    views.push({ listingId: listing.id, userId: viewerPool[Math.floor(random() * viewerPool.length)], viewedAt });
  }
  views.sort((a, b) => a.viewedAt.localeCompare(b.viewedAt));

  return { apartments, users, listings, expenses, events, applications, cancellations, views };
}
