import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CloudRain,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  DraftEventInput,
  HistoricalRow,
  TrainedModel,
} from '../types/catering';
import {BusinessMode} from '../types/ui';
import {
  formatDateId,
  formatNumber,
  formatRupiah,
  getDayGroup,
  getIndonesianWeekday,
  getTodayIsoDate,
} from '../utils/formatters';
import {getAverageBuyersByWeekday} from '../utils/model';

interface EventBaruPageProps {
  businessMode: BusinessMode;
  historicalRows: HistoricalRow[];
  model: TrainedModel | null;
  needsRetrain: boolean;
  initialDraft: DraftEventInput | null;
  onGenerateRecommendation: (input: DraftEventInput) => void;
  onGoToDataHistoris: () => void;
}

export const EventBaruPage: React.FC<EventBaruPageProps> = ({
  businessMode,
  historicalRows,
  model,
  needsRetrain,
  initialDraft,
  onGenerateRecommendation,
  onGoToDataHistoris,
}) => {
  const isDaily = businessMode === 'daily';

  const avgBuyersByWeekday = useMemo(
    () => (isDaily ? getAverageBuyersByWeekday(historicalRows) : {}),
    [isDaily, historicalRows]
  );

  const [tanggal, setTanggal] = useState<string>(
    initialDraft?.tanggal ?? getTodayIsoDate()
  );
  const derivedHari = useMemo(() => getIndonesianWeekday(tanggal), [tanggal]);
  const derivedDayGroup = useMemo(
    () => getDayGroup(derivedHari),
    [derivedHari]
  );

  const [namaEvent, setNamaEvent] = useState(
    initialDraft?.nama_event ?? ''
  );
  const [jenisEvent, setJenisEvent] = useState(
    initialDraft?.jenis_event ?? ''
  );
  const [guestInputMode, setGuestInputMode] = useState<'tamu' | 'undangan'>(
    initialDraft?.jumlah_undangan ? 'undangan' : 'tamu'
  );
  const [jumlahTamu, setJumlahTamu] = useState<string>(
    initialDraft
      ? String(initialDraft.jumlah_tamu)
      : isDaily
      ? String(avgBuyersByWeekday[getIndonesianWeekday(getTodayIsoDate())] ?? 90)
      : '350'
  );
  const [jumlahUndangan, setJumlahUndangan] = useState<string>(
    initialDraft?.jumlah_undangan
      ? String(initialDraft.jumlah_undangan)
      : '400'
  );
  const [buyersManuallyEdited, setBuyersManuallyEdited] = useState<boolean>(
    Boolean(initialDraft)
  );
  const [durasiJam, setDurasiJam] = useState<string>(
    initialDraft ? String(initialDraft.durasi_jam) : isDaily ? '10' : '4'
  );
  const [jamBuka, setJamBuka] = useState<string>(
    initialDraft?.jam_buka ?? '08:00'
  );
  const [waktuAcara, setWaktuAcara] = useState<'' | 'Siang' | 'Malam'>(
    initialDraft?.waktu_acara ?? ''
  );
  const [hariAcara, setHariAcara] = useState<'' | 'Hari Kerja' | 'Akhir Pekan'>(
    initialDraft?.hari_acara ?? ''
  );
  const [isLibur, setIsLibur] = useState<boolean>(
    Boolean(initialDraft?.libur)
  );
  const [isHujan, setIsHujan] = useState<boolean>(
    Boolean(initialDraft?.hujan)
  );
  const [selectedMenus, setSelectedMenus] = useState<string[]>(
    initialDraft?.selectedMenus ?? []
  );
  const [customCosts, setCustomCosts] = useState<Record<string, number>>(
    initialDraft?.customCosts ?? {}
  );
  const [formError, setFormError] = useState<string | null>(null);

  const ratioInfo = useMemo(() => {
    if (!model?.attendanceRatios) return null;
    const exact = model.attendanceRatios[jenisEvent];
    if (exact) {
      return {
        ratio: exact.ratio,
        sampleEvents: exact.sampleEvents,
        source: 'per_type' as const,
      };
    }
    const pooled = model.attendanceRatios.__all__;
    if (pooled) {
      return {
        ratio: pooled.ratio,
        sampleEvents: pooled.sampleEvents,
        source: 'all' as const,
      };
    }
    return null;
  }, [model, jenisEvent]);

  const activeAttendanceRatio = ratioInfo?.ratio ?? 0.85;

  useEffect(() => {
    if (!initialDraft) return;
    setNamaEvent(initialDraft.nama_event);
    setJenisEvent(initialDraft.jenis_event);
    setJumlahTamu(String(initialDraft.jumlah_tamu));
    if (initialDraft.jumlah_undangan) {
      setGuestInputMode('undangan');
      setJumlahUndangan(String(initialDraft.jumlah_undangan));
    } else {
      setGuestInputMode('tamu');
    }
    setDurasiJam(String(initialDraft.durasi_jam));
    if (initialDraft.tanggal) setTanggal(initialDraft.tanggal);
    if (initialDraft.jam_buka) setJamBuka(initialDraft.jam_buka);
    setWaktuAcara(initialDraft.waktu_acara ?? '');
    setHariAcara(initialDraft.hari_acara ?? '');
    setIsLibur(Boolean(initialDraft.libur));
    setIsHujan(Boolean(initialDraft.hujan));
    setSelectedMenus(initialDraft.selectedMenus);
    if (initialDraft.customCosts) {
      setCustomCosts(initialDraft.customCosts);
    }
    setBuyersManuallyEdited(true);
    setFormError(null);
  }, [initialDraft]);

  useEffect(() => {
    if (!model) return;
    if (!isDaily && model.eventTypes.length > 0 && !jenisEvent) {
      setJenisEvent(model.eventTypes[0]);
    }
    if (
      model.menus.length > 0 &&
      selectedMenus.length === 0 &&
      !initialDraft
    ) {
      setSelectedMenus(model.menus);
    }
    setCustomCosts((prev) => {
      const next = {...prev};
      let changed = false;
      model.menus.forEach((m) => {
        if (typeof next[m] !== 'number') {
          next[m] = model.menuSummaries[m]?.avgBiayaPerPorsi ?? 10000;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [model, isDaily, jenisEvent, selectedMenus.length, initialDraft]);

  // Suggest expected buyers from historical weekday average when date changes in Daily mode
  useEffect(() => {
    if (!isDaily || buyersManuallyEdited) return;
    const suggested = avgBuyersByWeekday[derivedHari];
    if (typeof suggested === 'number' && suggested > 0) {
      setJumlahTamu(String(suggested));
    }
  }, [isDaily, derivedHari, avgBuyersByWeekday, buyersManuallyEdited]);

  if (!model || needsRetrain) {
    return (
      <div className="rounded-2xl card-surface p-10 text-center space-y-4 max-w-2xl mx-auto my-8">
        <h1 className="type-h1 text-primary-ink">
          {needsRetrain
            ? 'Data historis telah diperbarui, silakan latih model terlebih dahulu'
            : 'Model belum dilatih'}
        </h1>
        <p className="text-sm text-ink-muted">
          {isDaily
            ? 'Untuk menyusun rencana masak harian, muat data historis harian dan jalankan pelatihan model di halaman Data Historis.'
            : 'Untuk membuat rencana porsi event baru, muat data historis dan jalankan proses pelatihan model di halaman Data Historis.'}
        </p>
        <button
          type="button"
          onClick={onGoToDataHistoris}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
        >
          <span>Ke Halaman Data Historis</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const toggleMenu = (menu: string) => {
    setFormError(null);
    setSelectedMenus((prev) =>
      prev.includes(menu) ? prev.filter((m) => m !== menu) : [...prev, menu]
    );
  };

  const handleSelectAll = () => {
    setFormError(null);
    if (selectedMenus.length === model.menus.length) {
      setSelectedMenus([]);
    } else {
      setSelectedMenus([...model.menus]);
    }
  };

  const handleCostChange = (menu: string, rawVal: string) => {
    setFormError(null);
    const val = Math.max(0, Math.round(Number(rawVal) || 0));
    setCustomCosts((prev) => ({...prev, [menu]: val}));
  };

  const triggerSubmit = () => {
    setFormError(null);

    const guests = Number(jumlahTamu);
    const hours = Number(durasiJam);

    if (isDaily) {
      if (!tanggal) {
        setFormError('Tanggal operasional wajib dipilih.');
        return;
      }
      if (!Number.isFinite(guests) || guests < 5 || guests > 50000) {
        setFormError(
          'Perkiraan jumlah pembeli harus berupa angka antara 5 hingga 50.000.'
        );
        return;
      }
      if (!Number.isFinite(hours) || hours < 1 || hours > 24) {
        setFormError('Jam operasional harus antara 1 hingga 24 jam.');
        return;
      }
      if (selectedMenus.length === 0) {
        setFormError('Pilih minimal 1 menu untuk mendapatkan rekomendasi.');
        return;
      }

      const activeCosts: Record<string, number> = {};
      for (const m of selectedMenus) {
        const c =
          customCosts[m] ?? model.menuSummaries[m]?.avgBiayaPerPorsi ?? 5000;
        if (!Number.isFinite(c) || c < 0) {
          setFormError(`Biaya per porsi untuk ${m} tidak valid.`);
          return;
        }
        activeCosts[m] = Math.round(c);
      }

      const labelName =
        namaEvent.trim() ||
        `Operasional ${derivedHari}, ${formatDateId(tanggal)}`;

      onGenerateRecommendation({
        nama_event: labelName,
        jenis_event: derivedHari,
        jumlah_tamu: Math.round(guests),
        durasi_jam: hours,
        selectedMenus,
        customCosts: activeCosts,
        tanggal,
        jam_buka: jamBuka || '08:00',
        libur: isLibur,
        hujan: isHujan,
      });
      return;
    }

    const trimmedName = namaEvent.trim();
    if (!trimmedName) {
      setFormError('Nama event wajib diisi.');
      return;
    }
    if (!jenisEvent) {
      setFormError('Pilih jenis event terlebih dahulu.');
      return;
    }
    const invitations = Number(jumlahUndangan);
    const effectiveGuests =
      guestInputMode === 'undangan'
        ? Math.round(invitations * activeAttendanceRatio)
        : guests;

    if (guestInputMode === 'undangan') {
      if (!Number.isFinite(invitations) || invitations < 10 || invitations > 50000) {
        setFormError(
          'Jumlah undangan harus berupa angka antara 10 hingga 50.000.'
        );
        return;
      }
      if (effectiveGuests < 10) {
        setFormError(
          'Perkiraan tamu hadir hasil konversi harus minimal 10 orang.'
        );
        return;
      }
    } else if (!Number.isFinite(guests) || guests < 10 || guests > 50000) {
      setFormError('Jumlah tamu harus berupa angka antara 10 hingga 50.000.');
      return;
    }
    if (!Number.isFinite(hours) || hours < 0.5 || hours > 24) {
      setFormError('Durasi event harus antara 0,5 hingga 24 jam.');
      return;
    }
    if (selectedMenus.length === 0) {
      setFormError('Pilih minimal 1 menu untuk mendapatkan rekomendasi.');
      return;
    }

    const activeCosts: Record<string, number> = {};
    for (const m of selectedMenus) {
      const c =
        customCosts[m] ?? model.menuSummaries[m]?.avgBiayaPerPorsi ?? 10000;
      if (!Number.isFinite(c) || c < 0) {
        setFormError(`Biaya per porsi untuk ${m} tidak valid.`);
        return;
      }
      activeCosts[m] = Math.round(c);
    }

    onGenerateRecommendation({
      nama_event: trimmedName,
      jenis_event: jenisEvent,
      jumlah_tamu: Math.round(effectiveGuests),
      durasi_jam: hours,
      selectedMenus,
      customCosts: activeCosts,
      ...(waktuAcara ? {waktu_acara: waktuAcara} : {}),
      ...(hariAcara ? {hari_acara: hariAcara} : {}),
      ...(guestInputMode === 'undangan'
        ? {jumlah_undangan: Math.round(invitations)}
        : {}),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerSubmit();
  };

  const suggestedForSelectedDay = avgBuyersByWeekday[derivedHari];
  const dayHistoryCount = isDaily
    ? new Set(
        historicalRows
          .filter((r) => r.jenis_event === derivedHari)
          .map((r) => r.tanggal)
      ).size
    : 0;

  return (
    <div className="space-y-8">
      {/* Consistent Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <h1 className="type-h1 text-primary-ink">
            {isDaily ? 'Rencana Hari Ini' : 'Rencanakan Event Baru'}
          </h1>
          <p className="text-sm text-ink-muted">
            {isDaily ? (
              <>
                Pilih tanggal, perkiraan jumlah pembeli, dan kondisi cuaca/libur berdasarkan{' '}
                <span className="font-semibold text-primary-ink tabular-nums">
                  {formatNumber(model.totalEvents)} hari historis
                </span>
                .
              </>
            ) : (
              <>
                Masukkan detail acara, pilih menu sajian, dan sesuaikan biaya bahan per porsi berdasarkan{' '}
                <span className="font-semibold text-primary-ink tabular-nums">
                  {formatNumber(model.totalEvents)} event historis
                </span>
                .
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={triggerSubmit}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-extrabold hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>Dapatkan Rekomendasi</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-6">
        <div className="rounded-2xl card-surface p-6 sm:p-8 space-y-6">
          {isDaily ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Date Picker + Auto-detected Hari */}
              <div className="space-y-2">
                <label
                  htmlFor="tanggal-rencana"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Tanggal Operasional
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="tanggal-rencana"
                    type="date"
                    value={tanggal}
                    onChange={(e) => {
                      setTanggal(e.target.value);
                      setFormError(null);
                    }}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-elevated border border-border text-xs font-bold text-primary-ink whitespace-nowrap">
                    <Calendar className="w-3.5 h-3.5 text-accent-ink" />
                    <span>{derivedHari}</span>
                  </span>
                </div>
                <p className="text-xs text-ink-muted tabular-nums">
                  Kelompok hari: {derivedDayGroup}
                  {dayHistoryCount < 5
                    ? ` (${dayHistoryCount} data ${derivedHari} — memakai cadangan pola ${derivedDayGroup})`
                    : ` (${dayHistoryCount} hari tercatat)`}
                </p>
              </div>

              {/* Optional Name / Outlet Note */}
              <div className="space-y-2">
                <label
                  htmlFor="nama-event"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Nama / Catatan Outlet (Opsional)
                </label>
                <input
                  id="nama-event"
                  type="text"
                  value={namaEvent}
                  onChange={(e) => setNamaEvent(e.target.value)}
                  placeholder={`Contoh: Operasional ${derivedHari} · Outlet Utama`}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>

              {/* Expected Buyers */}
              <div className="space-y-2">
                <label
                  htmlFor="jumlah-tamu"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Perkiraan Jumlah Pembeli
                </label>
                <input
                  id="jumlah-tamu"
                  type="number"
                  min={5}
                  max={50000}
                  value={jumlahTamu}
                  onChange={(e) => {
                    setBuyersManuallyEdited(true);
                    setJumlahTamu(e.target.value);
                  }}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                />
                {typeof suggestedForSelectedDay === 'number' && (
                  <p className="text-xs text-ink-muted tabular-nums">
                    Rata-rata historis hari {derivedHari}:{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setBuyersManuallyEdited(false);
                        setJumlahTamu(String(suggestedForSelectedDay));
                      }}
                      className="font-semibold text-primary-ink hover:underline"
                    >
                      {formatNumber(suggestedForSelectedDay)} pembeli
                    </button>
                  </p>
                )}
              </div>

              {/* Opening Time + Operating Hours */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label
                    htmlFor="jam-buka"
                    className="block text-sm font-semibold text-primary-ink"
                  >
                    Jam Buka
                  </label>
                  <input
                    id="jam-buka"
                    type="time"
                    value={jamBuka}
                    onChange={(e) => setJamBuka(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="durasi-jam"
                    className="block text-sm font-semibold text-primary-ink"
                  >
                    Jam Operasional
                  </label>
                  <input
                    id="durasi-jam"
                    type="number"
                    min={1}
                    max={24}
                    step={0.5}
                    value={durasiJam}
                    onChange={(e) => setDurasiJam(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                </div>
              </div>

              {/* Optional Toggles: Libur & Hujan */}
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isLibur}
                  onClick={() => setIsLibur((prev) => !prev)}
                  className={`rounded-xl p-3.5 border text-left flex items-center justify-between gap-3 transition-colors ${
                    isLibur
                      ? 'bg-surface-elevated border-primary ring-1 ring-primary'
                      : 'bg-surface border-border hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-primary-ink">
                      <Sun className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-primary-ink">
                        Hari Libur / Tanggal Merah
                      </p>
                      <p className="text-xs text-ink-muted">
                        Opsional — sesuaikan pola permintaan saat libur
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                      isLibur
                        ? 'bg-accent text-accent-foreground'
                        : 'bg-surface-elevated text-ink-muted'
                    }`}
                  >
                    {isLibur ? 'Ya' : 'Tidak'}
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isHujan}
                  onClick={() => setIsHujan((prev) => !prev)}
                  className={`rounded-xl p-3.5 border text-left flex items-center justify-between gap-3 transition-colors ${
                    isHujan
                      ? 'bg-surface-elevated border-primary ring-1 ring-primary'
                      : 'bg-surface border-border hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-primary-ink">
                      <CloudRain className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-primary-ink">
                        Perkiraan Hari Hujan
                      </p>
                      <p className="text-xs text-ink-muted">
                        Opsional — antisipasi penurunan pembeli saat hujan
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                      isHujan
                        ? 'bg-accent text-accent-foreground'
                        : 'bg-surface-elevated text-ink-muted'
                    }`}
                  >
                    {isHujan ? 'Ya' : 'Tidak'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="sm:col-span-2 space-y-2">
                <label
                  htmlFor="nama-event"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Nama Event
                </label>
                <input
                  id="nama-event"
                  type="text"
                  value={namaEvent}
                  onChange={(e) => setNamaEvent(e.target.value)}
                  placeholder="Contoh: Resepsi Pernikahan Bpk. Hendra & Ibu Sari"
                  className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="jenis-event"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Jenis Event
                </label>
                <select
                  id="jenis-event"
                  value={jenisEvent}
                  onChange={(e) => setJenisEvent(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                >
                  {model.eventTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="durasi-jam"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Durasi (Jam)
                </label>
                <input
                  id="durasi-jam"
                  type="number"
                  min={0.5}
                  max={24}
                  step={0.5}
                  value={durasiJam}
                  onChange={(e) => setDurasiJam(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>

              {/* Guest count or Invitation count */}
              <div className="sm:col-span-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={
                      guestInputMode === 'undangan'
                        ? 'jumlah-undangan'
                        : 'jumlah-tamu'
                    }
                    className="block text-sm font-semibold text-primary-ink"
                  >
                    {guestInputMode === 'undangan'
                      ? 'Jumlah Undangan'
                      : 'Perkiraan Jumlah Tamu Hadir'}
                  </label>

                  <div
                    role="group"
                    aria-label="Mode input jumlah tamu atau undangan"
                    className="inline-flex rounded-xl border border-border bg-surface-elevated p-0.5 text-xs font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (guestInputMode === 'undangan') {
                          const converted = Math.max(
                            10,
                            Math.round(
                              (Number(jumlahUndangan) || 0) * activeAttendanceRatio
                            )
                          );
                          setJumlahTamu(String(converted));
                          setGuestInputMode('tamu');
                        }
                      }}
                      className={`px-3 py-1 rounded-lg transition-colors ${
                        guestInputMode === 'tamu'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Jumlah Tamu
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (guestInputMode === 'tamu') {
                          const estInv = Math.max(
                            10,
                            Math.round(
                              (Number(jumlahTamu) || 0) /
                                Math.max(0.1, activeAttendanceRatio)
                            )
                          );
                          setJumlahUndangan(String(estInv));
                          setGuestInputMode('undangan');
                        }
                      }}
                      className={`px-3 py-1 rounded-lg transition-colors ${
                        guestInputMode === 'undangan'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Jumlah Undangan
                    </button>
                  </div>
                </div>

                {guestInputMode === 'tamu' ? (
                  <input
                    id="jumlah-tamu"
                    type="number"
                    min={10}
                    max={50000}
                    value={jumlahTamu}
                    onChange={(e) => setJumlahTamu(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                ) : (
                  <div className="space-y-1.5">
                    <input
                      id="jumlah-undangan"
                      type="number"
                      min={10}
                      max={50000}
                      value={jumlahUndangan}
                      onChange={(e) => setJumlahUndangan(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                    <p className="text-xs text-ink-muted tabular-nums">
                      {ratioInfo ? (
                        <>
                          Asumsi kehadiran{' '}
                          <span className="font-semibold text-primary-ink">
                            {Math.round(activeAttendanceRatio * 100)}%
                          </span>{' '}
                          (
                          {ratioInfo.source === 'per_type'
                            ? `rasio historis ${jenisEvent}`
                            : 'rasio historis semua event'}{' '}
                          dari {formatNumber(ratioInfo.sampleEvents)} event) → perkiraan{' '}
                          <span className="font-bold text-accent-ink">
                            {formatNumber(
                              Math.max(
                                0,
                                Math.round(
                                  (Number(jumlahUndangan) || 0) *
                                    activeAttendanceRatio
                                )
                              )
                            )}{' '}
                            tamu hadir
                          </span>
                          .
                        </>
                      ) : (
                        <>
                          Asumsi standar kehadiran{' '}
                          <span className="font-semibold text-primary-ink">
                            85%
                          </span>{' '}
                          (belum ada data kolom jumlah_undangan pada data latih) → perkiraan{' '}
                          <span className="font-bold text-accent-ink">
                            {formatNumber(
                              Math.max(
                                0,
                                Math.round((Number(jumlahUndangan) || 0) * 0.85)
                              )
                            )}{' '}
                            tamu hadir
                          </span>
                          .
                        </>
                      )}
                    </p>
                  </div>
                )}
              </div>

              {/* Optional Waktu Acara & Hari Acara */}
              <div className="space-y-2">
                <label
                  htmlFor="waktu-acara"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Waktu Acara (Opsional)
                </label>
                <select
                  id="waktu-acara"
                  value={waktuAcara}
                  onChange={(e) =>
                    setWaktuAcara(e.target.value as '' | 'Siang' | 'Malam')
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                >
                  <option value="">Tidak ditentukan (netral)</option>
                  <option value="Siang">Siang</option>
                  <option value="Malam">Malam</option>
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="hari-acara"
                  className="block text-sm font-semibold text-primary-ink"
                >
                  Hari Acara (Opsional)
                </label>
                <select
                  id="hari-acara"
                  value={hariAcara}
                  onChange={(e) =>
                    setHariAcara(
                      e.target.value as '' | 'Hari Kerja' | 'Akhir Pekan'
                    )
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-border-strong bg-surface text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                >
                  <option value="">Tidak ditentukan (netral)</option>
                  <option value="Hari Kerja">Hari Kerja</option>
                  <option value="Akhir Pekan">Akhir Pekan</option>
                </select>
              </div>
            </div>
          )}

          {/* Menu Multiselect */}
          <div className="space-y-3 pt-4 border-t border-border">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="block text-sm font-semibold text-primary-ink">
                  {isDaily
                    ? 'Pilih Menu Masakan Hari Ini'
                    : 'Pilih Menu Prasmanan'}
                </span>
                <span className="text-xs text-ink-muted tabular-nums">
                  {selectedMenus.length} dari {model.menus.length} menu dipilih
                </span>
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-semibold text-primary-ink hover:underline"
              >
                {selectedMenus.length === model.menus.length
                  ? 'Kosongkan Pilihan'
                  : 'Pilih Semua Menu'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {model.menus.map((menu) => {
                const info = model.menuSummaries[menu];
                const isSelected = selectedMenus.includes(menu);
                return (
                  <button
                    key={menu}
                    type="button"
                    onClick={() => toggleMenu(menu)}
                    className={`text-left rounded-xl p-4 border transition-colors flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'bg-surface-elevated border-primary ring-1 ring-primary'
                        : 'bg-surface border-border hover:border-border-strong'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-bold text-primary-ink truncate">
                        {info.menu}
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {isDaily ? '' : `${info.stall} · `}Default{' '}
                        {formatRupiah(info.avgBiayaPerPorsi)}
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {formatNumber(info.dataPoints)} data historis
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                        isSelected
                          ? 'bg-accent border-accent-ink/40 text-accent-foreground'
                          : 'border-border-strong bg-surface-elevated'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Cost per Selected Menu */}
          {selectedMenus.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-sm font-semibold text-primary-ink">
                  Biaya per Porsi untuk Menu Terpilih (Rp)
                </span>
                <span className="text-xs text-ink-muted">
                  biaya bahan per porsi, bukan harga jual
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedMenus.map((menu) => {
                  const info = model.menuSummaries[menu];
                  const val =
                    customCosts[menu] ?? info?.avgBiayaPerPorsi ?? 10000;
                  return (
                    <div
                      key={menu}
                      className="rounded-xl card-surface-elevated p-3.5 flex items-center justify-between gap-3"
                    >
                      <label
                        htmlFor={`cost-${menu}`}
                        className="text-xs font-bold text-primary-ink truncate"
                      >
                        {menu}
                      </label>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs text-ink-muted">Rp</span>
                        <input
                          id={`cost-${menu}`}
                          type="number"
                          min={0}
                          step={500}
                          value={val}
                          onChange={(e) =>
                            handleCostChange(menu, e.target.value)
                          }
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface text-right font-mono font-bold text-xs text-primary-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
          >
            <Sparkles className="w-4 h-4 text-accent" />
            <span>Dapatkan Rekomendasi</span>
          </button>
        </div>
      </form>
    </div>
  );
};
