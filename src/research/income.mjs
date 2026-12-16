export function project(
  { capital, price, cash, growth, move, years, tax, deposit, goal, reinvest },
  cut = 0
) {
  if (
    ![capital, price, cash, growth, move, years, tax, deposit, goal, cut].every(Number.isFinite) ||
    capital <= 0 ||
    price <= 0 ||
    cash <= 0 ||
    goal < 0 ||
    !Number.isInteger(years) ||
    years < 1 ||
    years > 40 ||
    tax < 0 ||
    tax >= 100 ||
    cut < 0 ||
    cut > 1 ||
    [growth, move, deposit].some((v) => v <= -100 || v > 100)
  )
    return null;
  const initial = Math.floor(capital / price);
  if (!initial) return null;
  let shares = initial,
    balance = capital - initial * price;
  const payments = [];
  for (let i = 0; i < years; i++) {
    const perShare = cash * (1 - cut) * (1 + growth / 100) ** i * (1 - tax / 100);
    const income = shares * perShare;
    const quote = price * (1 + move / 100) ** (i + 1);
    balance += income;
    if (reinvest) {
      const bought = Math.floor(balance / quote);
      shares += bought;
      balance -= bought * quote;
    }
    const value = balance + shares * quote;
    if (!Number.isFinite(value) || !Number.isSafeInteger(shares)) return null;
    payments.push({
      shares,
      value,
      income,
      yoc: (100 * perShare) / price,
      goal: perShare > 0 ? Math.ceil((goal * 12) / perShare) * price : null,
      deposit: capital * (1 + deposit / 100) ** (i + 1),
      total: 100 * (value / capital - 1)
    });
  }
  return { initial, payments };
}
export function yearly(events, year) {
  const cash = events.filter((e) => e.type === 'DIVIDEND' && e.date.startsWith(year + '-'));
  return cash.length && cash.every((e) => e.amount > 0) ? cash.reduce((s, e) => s + e.amount, 0) : null;
}
