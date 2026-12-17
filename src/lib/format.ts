// A fixed locale and time zone keep server and browser output identical.
const LOCALE = "en-GB";
const TIME_ZONE = "Asia/Kuala_Lumpur";

// Money arrives from PostgreSQL as an exact decimal string. Intl formats such
// strings directly, without converting them to a floating-point number.
type Decimal = Intl.StringNumericLiteral;

export function formatMoney(
  value: string,
  currency: string,
  { signed = false } = {},
) {
  // The Malaysian locale writes "RM"; others would show "MYR".
  return new Intl.NumberFormat(currency === "MYR" ? "en-MY" : "en-US", {
    style: "currency",
    currency,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(value as Decimal);
}

export function formatAxisMoney(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(
    value,
  );
}

// MT4 prices have up to 5 decimals; stored trailing zeros are dropped.
export function formatPrice(value: string) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 5,
  }).format(value as Decimal);
}

export function formatPercent(value: string) {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value as Decimal)}%`;
}

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

export function formatDateTime(value: Date | number) {
  return dateTime.format(value);
}

const day = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  timeZone: TIME_ZONE,
});

export function formatDay(value: number) {
  return day.format(value);
}

// Crypto and gold quantities, without padding zeros.
export function formatQuantity(value: string) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 10,
  }).format(value as Decimal);
}

// For number inputs: "12.5000000000" becomes "12.5".
export function trimZeros(value: string) {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}

// A price for one unit. Some coins cost a small fraction of a sen.
export function formatUnitPrice(value: string) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    maximumFractionDigits: 10,
  }).format(value as Decimal);
}

// Calendar dates are stored as YYYY-MM-DD, with no time or zone.
const calendarDate = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(value: string) {
  return calendarDate.format(new Date(`${value}T00:00:00Z`));
}

// Today's date in Malaysia as YYYY-MM-DD. The server itself runs in UTC.
export function todayInMalaysia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format();
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}
