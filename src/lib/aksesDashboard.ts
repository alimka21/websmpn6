// Token kode akses dashboard publik. Berlaku selama tab browser terbuka, paling lama 8 jam.
const KUNCI = 'akses_dashboard';
export const AKSES_DASHBOARD_HABIS = 'akses-dashboard-habis';

export const ambilTokenDashboard = () => sessionStorage.getItem(KUNCI);
export const simpanTokenDashboard = (token: string) => sessionStorage.setItem(KUNCI, token);

const untukDashboard = (url: string) => url.startsWith('/api/dashboard/');

/** Header tambahan, hanya untuk endpoint dashboard publik. */
export function headerDashboard(url: string): Record<string, string> {
  const token = untukDashboard(url) ? ambilTokenDashboard() : null;
  return token ? { 'X-Akses-Dashboard': token } : {};
}

/** Dipanggil api.ts saat permintaan gagal: 401 dari dashboard berarti kode harus diisi ulang. */
export function periksaAksesDashboard(url: string, status: number, pesan: string) {
  if (status !== 401 || !untukDashboard(url)) return;
  sessionStorage.removeItem(KUNCI);
  window.dispatchEvent(new CustomEvent(AKSES_DASHBOARD_HABIS, { detail: pesan }));
}
