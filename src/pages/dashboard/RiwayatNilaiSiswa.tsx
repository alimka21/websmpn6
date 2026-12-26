import React, { useState, useEffect } from 'react';
import { Badge } from '../../components/ui/badge';
import { Pagination } from '../../components/ui/pagination';
import { formatDate } from '../../lib/format';
import api from '../../lib/api';
import { useNavigate } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { ErrorState } from '../../components/ui/ErrorState';
import { ChipNilai } from '../../components/Nilai';

const PAGE_SIZE = 20;

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function RiwayatNilaiSiswa() {
  const navigate = useNavigate();
  const [riwayat, setRiwayat] = useState<any[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchRiwayat(currentPage);
  }, [currentPage]);

  const fetchRiwayat = async (page: number) => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const res = await api.get(`/api/siswa/hasil?page=${page}&limit=${PAGE_SIZE}`);
      setRiwayat(res?.data ?? []);
      setPagination(res?.pagination ?? null);
    } catch (error: any) {
      setErrorMsg(error?.message || 'Gagal memuat riwayat nilai.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">Riwayat Nilai</h1>
        <p className="text-on-surface-variant">Histori nilai ujian CBT yang sudah Anda selesaikan.</p>
      </div>

      <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
        <div className="px-5 sm:px-6 py-5 border-b border-bone-200">
          <h2 className="font-display text-xl font-bold text-on-surface">Daftar Nilai</h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {pagination && pagination.total > 0
              ? `Menampilkan ${riwayat.length} dari ${pagination.total} hasil ujian`
              : 'Menampilkan ujian terbaru di urutan teratas'}
          </p>
        </div>
        {isLoading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
            <p className="text-sm text-on-surface-variant">Memuat riwayat...</p>
          </div>
        ) : errorMsg ? (
          <ErrorState message={errorMsg} onRetry={() => fetchRiwayat(currentPage)} />
        ) : riwayat.length === 0 ? (
          <div className="py-16 px-6 flex flex-col items-center gap-3 text-center">
            <ClipboardList className="w-12 h-12 text-outline-variant" />
            <p className="text-on-surface-variant">Belum ada ujian yang diselesaikan.</p>
            <Button variant="outline" onClick={() => navigate('/dashboard/siswa/ujian')}>Lihat Ujian Aktif</Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-bone-200 bg-bone-50">
                    <th className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Judul Ujian</th>
                    <th className="hidden md:table-cell px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Mata Pelajaran</th>
                    <th className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Selesai Pada</th>
                    <th className="hidden md:table-cell px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Status</th>
                    <th className="px-5 py-4 text-right text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Nilai Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bone-200">
                  {riwayat.map((item) => (
                    <tr key={item.id} className="hover:bg-navy-50 transition-colors">
                      <td className="px-5 py-4 text-sm font-semibold text-on-surface">
                        {item.ujian?.judul || '-'}
                        <span className="block md:hidden mt-0.5 text-xs font-normal text-on-surface-variant">
                          {item.ujian?.mataPelajaran || '-'}{item.status === 'AUTO_SUBMIT' && ' · Auto Submit'}
                        </span>
                      </td>
                      <td className="hidden md:table-cell px-5 py-4 text-sm text-on-surface-variant">{item.ujian?.mataPelajaran || '-'}</td>
                      <td className="px-5 py-4 text-sm text-on-surface-variant">{formatDate(item.selesaiAt)}</td>
                      <td className="hidden md:table-cell px-5 py-4">
                        <Badge variant="outline" className={item.status === 'SELESAI' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'}>
                          {item.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <ChipNilai nilai={item.nilaiAkhir} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination && pagination.total > PAGE_SIZE && (
              <Pagination
                currentPage={pagination.page}
                totalItems={pagination.total}
                itemsPerPage={pagination.limit}
                onPageChange={setCurrentPage}
                itemLabel="hasil ujian"
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
