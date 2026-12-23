/**
 * Wave50 银行存款 + 图书馆借书（纯规则层，状态存 player.flags.bank / flags.library，
 * 无新表无迁移）。地点按钮门控（营业时段+柜员/馆员在场）在 scene-actions.ts，
 * 结算 action 调用本模块做金额/借期/罚款校验后落账。
 */

// ---------------------------------------------------------------------------
// 银行存款：存入/取出、余额、利息日结（简单利率）、流水
// ---------------------------------------------------------------------------

/** 活期年利率 2%，按日计息、跨天日结入账（小数部分结转，不丢零头） */
export const BANK_ANNUAL_RATE = 0.02;
const BANK_TXN_KEEP = 50;

export interface BankTxn {
  day: number;
  minute: number;
  kind: "deposit" | "withdraw" | "interest";
  /** 变动额（存入/利息为正，取出为负） */
  amount: number;
  balanceAfter: number;
  label: string;
}

export interface BankState {
  balance: number;
  txns: BankTxn[];
  /** 未满 1 元的利息零头结转 */
  interestCarry: number;
  /** 已结息到的最后一天（dayIndex，-1=从未结息） */
  lastInterestDay: number;
}

export function normalizeBankState(raw: unknown): BankState {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const balance = typeof o.balance === "number" && Number.isFinite(o.balance)
    ? Math.max(0, Math.floor(o.balance))
    : 0;
  const txns = Array.isArray(o.txns)
    ? o.txns.filter((t): t is BankTxn =>
        !!t && typeof t === "object"
        && typeof (t as BankTxn).amount === "number"
        && typeof (t as BankTxn).balanceAfter === "number")
    : [];
  return {
    balance,
    txns: txns.slice(-BANK_TXN_KEEP),
    interestCarry: typeof o.interestCarry === "number" && Number.isFinite(o.interestCarry)
      ? Math.max(0, o.interestCarry)
      : 0,
    lastInterestDay: typeof o.lastInterestDay === "number" ? Math.floor(o.lastInterestDay) : -1,
  };
}

function pushTxn(state: BankState, txn: BankTxn): void {
  state.txns = [...state.txns, txn].slice(-BANK_TXN_KEEP);
}

export interface BankMoveResult {
  state: BankState;
  /** 现金变动（存入为负、取出为正） */
  cashDelta: number;
  message: string;
}

/** 存入：金额须为正整数且不超过现金。 */
export function bankDeposit(
  stateIn: BankState, amount: number, cash: number, day: number, minute: number,
): BankMoveResult {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("存入金额须为正整数。");
  if (amount > cash) throw new Error(`现金不够：想存 ¥${amount}，你只有 ¥${cash}。`);
  const state: BankState = { ...stateIn, txns: [...stateIn.txns] };
  // 利息从存入当天起算，不追溯存入前的日子
  state.lastInterestDay = Math.max(state.lastInterestDay, day - 1);
  state.balance += amount;
  pushTxn(state, { day, minute, kind: "deposit", amount, balanceAfter: state.balance, label: "柜台存入" });
  return { state, cashDelta: -amount, message: `存入 ¥${amount}，存款余额 ¥${state.balance}。` };
}

/** 取出：金额须为正整数且不超过存款余额。 */
export function bankWithdraw(
  stateIn: BankState, amount: number, day: number, minute: number,
): BankMoveResult {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("取出金额须为正整数。");
  if (amount > stateIn.balance) {
    throw new Error(`存款余额不够：想取 ¥${amount}，余额只有 ¥${stateIn.balance}。`);
  }
  const state: BankState = { ...stateIn, txns: [...stateIn.txns] };
  state.balance -= amount;
  pushTxn(state, { day, minute, kind: "withdraw", amount: -amount, balanceAfter: state.balance, label: "柜台取出" });
  return { state, cashDelta: amount, message: `取出 ¥${amount}，存款余额 ¥${state.balance}。` };
}

/**
 * 利息日结：为 [fromDay, toDay] 每个已结束的日子计息（简单利率，
 * 日息 = 余额 × 年利率 / 365，小数结转，满 1 元入账并记流水）。
 * 以 lastInterestDay 幂等：重复结算同一天不重复入账。
 * 返回入账利息总额（0 = 无入账，状态可能仅更新结转/标记）。
 */
export function settleBankInterest(
  stateIn: BankState, throughDay: number,
): { state: BankState; interestPaid: number } {
  const state: BankState = { ...stateIn, txns: [...stateIn.txns] };
  let interestPaid = 0;
  for (let day = state.lastInterestDay + 1; day <= throughDay; day += 1) {
    if (state.balance > 0) {
      const accrued = state.interestCarry + (state.balance * BANK_ANNUAL_RATE) / 365;
      const paid = Math.floor(accrued);
      state.interestCarry = accrued - paid;
      if (paid > 0) {
        state.balance += paid;
        interestPaid += paid;
        pushTxn(state, {
          day, minute: day * 1440, kind: "interest", amount: paid,
          balanceAfter: state.balance, label: "活期利息日结",
        });
      }
    }
    state.lastInterestDay = day;
  }
  return { state, interestPaid };
}

// ---------------------------------------------------------------------------
// 图书馆借书：书目、借书/还书、借期、逾期罚款、借阅清单
// ---------------------------------------------------------------------------

export const LIBRARY_LOAN_DAYS = 14;
export const LIBRARY_MAX_ACTIVE = 3;
export const LIBRARY_FINE_PER_DAY = 1;
export const LIBRARY_FINE_CAP = 50;
const LIBRARY_HISTORY_KEEP = 50;

export interface BookDef {
  id: string;
  title: string;
  category: string;
  author: string;
}

/** 馆藏书目（全市图书馆共用一份目录；每种 1 册，借出后不可再借） */
export const LIBRARY_BOOKS: BookDef[] = [
  { id: "book_jiangbian", title: "临江旧事", category: "地方志", author: "临江市志办" },
  { id: "book_river", title: "大江东去", category: "小说", author: "沈从文" },
  { id: "book_sanguo", title: "三国演义", category: "古典小说", author: "罗贯中" },
  { id: "book_honglou", title: "红楼梦", category: "古典小说", author: "曹雪芹" },
  { id: "book_xiyou", title: "西游记", category: "古典小说", author: "吴承恩" },
  { id: "book_shuihu", title: "水浒传", category: "古典小说", author: "施耐庵" },
  { id: "book_lunyu", title: "论语译注", category: "国学", author: "杨伯峻" },
  { id: "book_shiji", title: "史记选", category: "历史", author: "司马迁" },
  { id: "book_modern_china", title: "中国近代史", category: "历史", author: "蒋廷黻" },
  { id: "book_economics", title: "经济学原理", category: "经济", author: "曼昆" },
  { id: "book_psychology", title: "心理学与生活", category: "心理", author: "格里格" },
  { id: "book_programming", title: "编程入门到实践", category: "计算机", author: "埃里克·马瑟斯" },
  { id: "book_garden", title: "阳台种菜手册", category: "生活", author: "王小明" },
  { id: "book_cooking", title: "家常菜谱大全", category: "生活", author: "李大厨" },
  { id: "book_health", title: "家庭健康指南", category: "健康", author: "张医生" },
  { id: "book_poetry", title: "唐诗三百首", category: "诗歌", author: "蘅塘退士" },
  { id: "book_scifi", title: "星际漫游指南", category: "科幻", author: "刘慈欣" },
  { id: "book_mystery", title: "雾桥谜案", category: "悬疑", author: "陈默" },
  { id: "book_biography", title: "苏东坡传", category: "传记", author: "林语堂" },
  { id: "book_geography", title: "中国国家地理精选", category: "地理", author: "地理编辑部" },
  { id: "book_calligraphy", title: "书法入门", category: "艺术", author: "欧阳询" },
  { id: "book_music", title: "音乐欣赏基础", category: "艺术", author: "周乐" },
  { id: "book_children", title: "小王子", category: "童话", author: "圣埃克苏佩里" },
  { id: "book_english", title: "英语口语九百句", category: "外语", author: "外研社" },
];

export function bookOf(bookId: string): BookDef | undefined {
  return LIBRARY_BOOKS.find((b) => b.id === bookId);
}

export interface LibraryLoan {
  id: string;
  bookId: string;
  title: string;
  category: string;
  borrowDay: number;
  dueDay: number;
  returnDay: number | null;
  fine: number;
  sceneId: string;
  sceneName: string;
  status: "active" | "returned";
}

export interface LibraryState {
  loans: LibraryLoan[];
  seq: number;
}

export function normalizeLibraryState(raw: unknown): LibraryState {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const loans = Array.isArray(o.loans)
    ? o.loans.filter((l): l is LibraryLoan =>
        !!l && typeof l === "object"
        && typeof (l as LibraryLoan).bookId === "string"
        && typeof (l as LibraryLoan).dueDay === "number")
    : [];
  return {
    loans: loans.slice(-LIBRARY_HISTORY_KEEP),
    seq: typeof o.seq === "number" ? Math.floor(o.seq) : loans.length,
  };
}

export function activeLoans(state: LibraryState): LibraryLoan[] {
  return state.loans.filter((l) => l.status === "active");
}

/** 逾期天数与罚款（还书日 - 到期日，≤0 无罚款；每天 ¥1，封顶 ¥50） */
export function overdueFine(dueDay: number, returnDay: number): { overdueDays: number; fine: number } {
  const overdueDays = Math.max(0, returnDay - dueDay);
  return { overdueDays, fine: Math.min(LIBRARY_FINE_CAP, overdueDays * LIBRARY_FINE_PER_DAY) };
}

export function borrowBookRule(
  stateIn: LibraryState, bookId: string, day: number, sceneId: string, sceneName: string,
): { state: LibraryState; loan: LibraryLoan; message: string } {
  const book = bookOf(bookId);
  if (!book) throw new Error("馆里没有这本书。");
  const active = activeLoans(stateIn);
  if (active.some((l) => l.bookId === bookId)) {
    throw new Error(`《${book.title}》已经借在你手里了。`);
  }
  if (active.length >= LIBRARY_MAX_ACTIVE) {
    throw new Error(`最多同时借 ${LIBRARY_MAX_ACTIVE} 本，先还一本再借。`);
  }
  const state: LibraryState = { loans: [...stateIn.loans], seq: stateIn.seq + 1 };
  const loan: LibraryLoan = {
    id: `loan_${state.seq}`,
    bookId: book.id,
    title: book.title,
    category: book.category,
    borrowDay: day,
    dueDay: day + LIBRARY_LOAN_DAYS,
    returnDay: null,
    fine: 0,
    sceneId,
    sceneName,
    status: "active",
  };
  state.loans = [...state.loans, loan].slice(-LIBRARY_HISTORY_KEEP);
  return {
    state,
    loan,
    message: `借出《${book.title}》，借期 ${LIBRARY_LOAN_DAYS} 天，到期日第 ${loan.dueDay + 1} 天，逾期每天罚款 ¥${LIBRARY_FINE_PER_DAY}。`,
  };
}

export function returnBookRule(
  stateIn: LibraryState, loanId: string, day: number,
): { state: LibraryState; loan: LibraryLoan; overdueDays: number; fine: number; message: string } {
  const idx = stateIn.loans.findIndex((l) => l.id === loanId && l.status === "active");
  if (idx < 0) throw new Error("借阅清单里没有这本未还的书。");
  const { overdueDays, fine } = overdueFine(stateIn.loans[idx]!.dueDay, day);
  const loan: LibraryLoan = {
    ...stateIn.loans[idx]!,
    status: "returned",
    returnDay: day,
    fine,
  };
  const loans = [...stateIn.loans];
  loans[idx] = loan;
  const message = overdueDays > 0
    ? `归还《${loan.title}》，逾期 ${overdueDays} 天，罚款 ¥${fine}。`
    : `归还《${loan.title}》，按期归还，无罚款。`;
  return { state: { loans, seq: stateIn.seq }, loan, overdueDays, fine, message };
}
