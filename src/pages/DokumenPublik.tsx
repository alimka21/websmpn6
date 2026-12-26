import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileText } from 'lucide-react';
import PublicLayout, { Kosong, Memuat, PageHeader } from '../components/PublicLayout';
import { ErrorState } from '../components/ui/ErrorState';
import api from '../lib/api';

interface Dokumen { id: string; judul: string; linkDrive: string }

export default function DokumenPublik() {
  const [dokumen, setDokumen]     = useState<Dokumen[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg]   = useState<string | null>(null);

  const muat = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const r = await api.get('/api/dokumen');
      setDokumen(Array.isArray(r) ? r : []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal memuat dokumen');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { muat(); }, [muat]);

  return (
    <PublicLayout>
      <PageHeader
        title="Dokumen Sekolah"
        desc="Dokumen dan formulir sekolah yang dapat dibuka oleh umum."
        jejak={[{ label: 'Dokumen' }]}
      />

      <div className="relative z-10 mx-auto -mt-12 max-w-7xl px-6 pb-24">
        <div className="rounded-3xl bg-white p-4 shadow-xl shadow-ink/10 ring-1 ring-bone-200 sm:p-6">
          {isLoading ? (
            <Memuat teks="Memuat dokumen..." />
          ) : errorMsg ? (
            <ErrorState message={errorMsg} onRetry={muat} />
          ) : dokumen.length === 0 ? (
            <Kosong icon={FileText} judul="Belum ada dokumen" teks="Belum ada dokumen yang dipublikasikan.">
              <Link to="/" className="inline-flex rounded-full bg-navy-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-900">
                Kembali ke Beranda
              </Link>
            </Kosong>
          ) : (
            <>
              <p className="px-2 pb-4 text-sm text-ink/60">{dokumen.length} dokumen tersedia</p>
              <ul className="grid gap-3 md:grid-cols-2">
                {dokumen.map(doc => (
                  <li key={doc.id}>
                    <a
                      href={doc.linkDrive}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex h-full items-center gap-4 rounded-2xl p-4 ring-1 ring-bone-200 transition hover:bg-bone-100"
                    >
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-navy-50 text-navy-700 transition group-hover:bg-navy-700 group-hover:text-white">
                        <FileText className="h-6 w-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display font-bold leading-snug text-ink">{doc.judul}</span>
                        <span className="mt-0.5 block text-xs text-ink/60">Google Drive</span>
                      </span>
                      <ExternalLink className="h-5 w-5 shrink-0 text-ink/40 transition group-hover:text-navy-700" />
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
