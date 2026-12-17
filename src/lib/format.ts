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
  return new Intl.NumberFormat("en-US", {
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
