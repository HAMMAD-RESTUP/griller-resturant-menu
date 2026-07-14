export function formatPrice(value, currency = "GBP") {
  const amount = Number(value);
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function sortByOrderThenName(first, second) {
  const orderDifference = Number(first?.order || 0) - Number(second?.order || 0);
  if (orderDifference !== 0) return orderDifference;
  return String(first?.name || "").localeCompare(String(second?.name || ""));
}
