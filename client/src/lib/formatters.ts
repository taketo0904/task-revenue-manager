export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' }).format(amount);
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('ja-JP');
}

export function formatDateTime(date: string): string {
  return new Date(date).toLocaleString('ja-JP');
}
