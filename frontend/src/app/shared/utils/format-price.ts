const euroFormatter = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
});

export function formatPrice(price: number): string {
  return euroFormatter.format(price);
}
