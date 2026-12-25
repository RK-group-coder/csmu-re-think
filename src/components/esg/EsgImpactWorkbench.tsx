import React, { useEffect, useMemo, useState } from 'react';
import {
  Leaf,
  Sparkles,
  Plus,
  SlidersHorizontal,
  FileText,
  RefreshCw,
  Trash2,
  CheckSquare,
  Square,
  Calendar,
  Building2,
  Upload,
  X,
  Info,
  AlertCircle,
} from 'lucide-react';
import { Product } from '../../types';
import {
  DEFAULT_CAMPUS_SITE,
  MATERIAL_FACTORS,
  PARCEL_LOGISTICS_SAVINGS,
} from '../../constants/esgFactors';
import {
  aggregateEsgSummary,
  EsgCalculatedRecord,
  EsgItemInput,
} from '../../utils/esgCalculator';
import { estimateItemEsg } from '../../lib/esgApi';
import { EsgCalibrationDrawer } from './EsgCalibrationDrawer';
import { EsgReportMeta, EsgReportView } from './EsgReportView';

const STORAGE_KEYS = {
  MANUAL_ITEMS: 'csmu_esg_v1_manual_items',
  RECORDS: 'csmu_esg_v1_records',
  REPORT_META: 'csmu_esg_v1_report_meta',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface EsgImpactWorkbenchProps {
  products: Product[];
}

export const EsgImpactWorkbench: React.FC<EsgImpactWorkbenchProps> = ({
  products,
}) => {
  const soldPlatformCount = useMemo(
    () => products.filter((p) => p.status === '已售出').length,
    [products]
  );

  // Sub-view: Workbench vs A4 Report Preview
  const [subView, setSubView] = useState<'workbench' | 'report'>('workbench');

  // Local-only persisted states (strictly zero DB schema changes)
  const [manualItems, setManualItems] = useState<EsgItemInput[]>(() =>
    readStorage<EsgItemInput[]>(STORAGE_KEYS.MANUAL_ITEMS, [])
  );
  const [recordsMap, setRecordsMap] = useState<
    Record<string, EsgCalculatedRecord>
  >(() => readStorage<Record<string, EsgCalculatedRecord>>(STORAGE_KEYS.RECORDS, {}));
  const [reportMeta, setReportMeta] = useState<EsgReportMeta>(() => {
    const stored = readStorage<EsgReportMeta>(STORAGE_KEYS.REPORT_META, {
      projectName: '115學年度校園二手循環減廢行動',
      partnerName: '中山醫學大學（大慶拾物所站點）',
      periodLabel: `2026-10-01 至 ${new Date().toISOString().slice(0, 10)}`,
      issuerName: '拾物者',
    });
    const next = { ...stored };
    if (next.issuerName && next.issuerName.includes('健人建智')) {
      next.issuerName = '拾物者';
    }
    if (next.projectName && next.projectName.includes('與漂書')) {
      next.projectName = next.projectName.replace('與漂書', '');
    }
    return next;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.MANUAL_ITEMS,
        JSON.stringify(manualItems)
      );
    } catch {
      // ignore quota error
    }
  }, [manualItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(recordsMap));
    } catch {
      // ignore quota error
    }
  }, [recordsMap]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.REPORT_META, JSON.stringify(reportMeta));
    } catch {
      // ignore quota error
    }
  }, [reportMeta]);

  // Filters
  const [sourceScope, setSourceScope] = useState<
    'sold_only' | 'include_active' | 'manual_only'
  >(() => (soldPlatformCount > 0 ? 'sold_only' : 'include_active'));
  const [siteFilter, setSiteFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Selection & Batch progress
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchProgress, setBatchProgress] = useState<{
    active: boolean;
    current: number;
    total: number;
    currentTitle: string;
  } | null>(null);
  const [engineNotice, setEngineNotice] = useState<string | null>(null);

  // Modals / Drawers
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Manual test item form states
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newSite, setNewSite] = useState(DEFAULT_CAMPUS_SITE);
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));

  // Normalize existing platform products + manual items into unified EsgItemInput list
  const allItems = useMemo<EsgItemInput[]>(() => {
    const fromPlatform: EsgItemInput[] = products
      .filter((p) => {
        if (sourceScope === 'manual_only') return false;
        if (sourceScope === 'sold_only') return p.status === '已售出';
        return p.status !== '已下架';
      })
      .map((p) => ({
        id: p.id,
        source: p.status === '已售出' ? 'platform_sold' : 'platform_active',
        title: p.title,
        description: p.description,
        imageUrl: p.images[0],
        extraImageUrls: p.images.slice(1, 2),
        site: DEFAULT_CAMPUS_SITE,
        transactionDate: p.createdAt.slice(0, 10),
        originalCondition: p.condition,
        originalCategory: p.category,
      }));

    return [...manualItems, ...fromPlatform];
  }, [products, manualItems, sourceScope]);

  const availableSites = useMemo(() => {
    const set = new Set<string>([DEFAULT_CAMPUS_SITE]);
    for (const item of allItems) {
      if (item.site) set.add(item.site);
    }
    return Array.from(set);
  }, [allItems]);

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      if (siteFilter !== 'ALL' && item.site !== siteFilter) return false;
      if (startDate && item.transactionDate < startDate) return false;
      if (endDate && item.transactionDate > endDate) return false;
      return true;
    });
  }, [allItems, siteFilter, startDate, endDate]);

  const totalCalculatedInSiteCount = useMemo(() => {
    return allItems.filter((item) => {
      if (siteFilter !== 'ALL' && item.site !== siteFilter) return false;
      return Boolean(recordsMap[item.id]);
    }).length;
  }, [allItems, siteFilter, recordsMap]);

  // Calculated rows among currently filtered items
  const calculatedRows = useMemo(() => {
    const list: Array<{ item: EsgItemInput; record: EsgCalculatedRecord }> = [];
    for (const item of filteredItems) {
      const rec = recordsMap[item.id];
      if (rec) list.push({ item, record: rec });
    }
    return list;
  }, [filteredItems, recordsMap]);

  const summary = useMemo(
    () => aggregateEsgSummary(calculatedRows.map((r) => r.record)),
    [calculatedRows]
  );

  // Selection helpers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (
      filteredItems.length > 0 &&
      filteredItems.every((i) => selectedIds.has(i.id))
    ) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map((i) => i.id)));
    }
  };

  const selectUncalculated = () => {
    const uncalc = filteredItems
      .filter((i) => !recordsMap[i.id])
      .map((i) => i.id);
    setSelectedIds(new Set(uncalc));
  };

  // Batch AI estimation runner
  const runBatchEstimate = async (targetItems: EsgItemInput[]) => {
    if (targetItems.length === 0 || batchProgress?.active) return;

    setEngineNotice(null);
    setBatchProgress({
      active: true,
      current: 0,
      total: targetItems.length,
      currentTitle: targetItems[0].title,
    });

    let lastFallbackMsg: string | undefined;

    for (let idx = 0; idx < targetItems.length; idx++) {
      const target = targetItems[idx];
      setBatchProgress({
        active: true,
        current: idx + 1,
        total: targetItems.length,
        currentTitle: target.title,
      });

      const { record, fallbackReason } = await estimateItemEsg(target);
      if (fallbackReason) lastFallbackMsg = fallbackReason;

      setRecordsMap((prev) => ({
        ...prev,
        [target.id]: record,
      }));
    }

    if (lastFallbackMsg) {
      setEngineNotice(lastFallbackMsg);
    }
    setBatchProgress(null);
  };

  const handleBatchSelectedClick = () => {
    const targets = filteredItems.filter((item) => selectedIds.has(item.id));
    if (targets.length === 0) return;
    runBatchEstimate(targets);
  };

  const handleManualImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddManualItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const id = `esg-manual-${Date.now()}`;
    const item: EsgItemInput = {
      id,
      source: 'manual',
      title: newTitle.trim(),
      description: newDesc.trim() || '管理者手動新增之二手循環測試物品',
      imageUrl: newImageUrl.trim() || undefined,
      site: newSite.trim() || DEFAULT_CAMPUS_SITE,
      transactionDate: newDate || new Date().toISOString().slice(0, 10),
    };
    setManualItems((prev) => [item, ...prev]);
    setSelectedIds((prev) => new Set(prev).add(id));
    setNewTitle('');
    setNewDesc('');
    setNewImageUrl('');
    setShowAddModal(false);
  };

  const handleDeleteManualItem = (id: string) => {
    setManualItems((prev) => prev.filter((item) => item.id !== id));
    setRecordsMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const editingTarget = useMemo(() => {
    if (!editingItemId) return null;
    const item = allItems.find((i) => i.id === editingItemId);
    const record = recordsMap[editingItemId];
    if (!item || !record) return null;
    return { item, record };
  }, [editingItemId, allItems, recordsMap]);

  const selectedCountInFiltered = filteredItems.filter((i) =>
    selectedIds.has(i.id)
  ).length;

  return (
    <div className="space-y-5">
      {/* Sub-navigation Bar (hidden on print) */}
      <div className="no-print p-4 rounded-xl bg-paper-card border border-paper-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-serif text-lg font-bold text-ink flex items-center gap-2">
              <Leaf className="w-5 h-5 text-csmu" />
              <span>ESG 減廢減碳成效計算與報告</span>
            </h3>
            <span className="px-2 py-0.5 rounded bg-csmu-light text-csmu text-[11px] font-mono font-bold">
              純前端暫存・不更動資料庫
            </span>
          </div>
          <p className="text-xs text-ink-muted">
            透過 GPT-4o-mini 視覺拆解材質淨重，結合環境部 / IPCC / Ecoinvent 靜態排放係數精算減碳、虛擬水與包材節省成效。
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSubView('workbench')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              subView === 'workbench'
                ? 'bg-ink text-white'
                : 'bg-paper border border-paper-border text-ink-muted hover:text-ink'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>估算工作台 ({calculatedRows.length}/{filteredItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('report')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              subView === 'report'
                ? 'bg-csmu text-white shadow-sm'
                : 'bg-csmu-light border border-csmu/30 text-csmu hover:bg-csmu hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>成效報告預覽 ＆ 匯出 A4 PDF</span>
          </button>
        </div>
      </div>

      {/* === SUB-VIEW A: REPORT PREVIEW & A4 PDF === */}
      {subView === 'report' ? (
        <EsgReportView
          meta={reportMeta}
          onChangeMeta={setReportMeta}
          startDate={startDate}
          endDate={endDate}
          onChangeStartDate={setStartDate}
          onChangeEndDate={setEndDate}
          totalCalculatedCount={totalCalculatedInSiteCount}
          summary={summary}
          rows={calculatedRows}
          onBackToWorkbench={() => setSubView('workbench')}
        />
      ) : (
        /* === SUB-VIEW B: OPERATIONS WORKBENCH === */
        <div className="space-y-4">
          {/* Live Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-csmu text-white">
              <p className="text-[11px] text-emerald-100">已估算累積減碳量</p>
              <p className="font-mono text-xl font-bold mt-1">
                {summary.totalSavedCo2eKg.toFixed(2)}{' '}
                <span className="text-xs font-normal">kg CO2e</span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-paper-card border border-paper-border">
              <p className="text-[11px] text-ink-muted">總減廢重量</p>
              <p className="font-mono text-xl font-bold text-terracotta mt-1">
                {summary.totalWeightKg.toFixed(2)}{' '}
                <span className="text-xs font-normal text-ink-faint">kg</span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-paper-card border border-paper-border">
              <p className="text-[11px] text-ink-muted">節省虛擬水資源</p>
              <p className="font-mono text-xl font-bold text-ink mt-1">
                {summary.savedWaterLiters.toLocaleString()}{' '}
                <span className="text-xs font-normal text-ink-faint">公升</span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-paper-card border border-paper-border">
              <p className="text-[11px] text-ink-muted">省下一次性包材</p>
              <p className="font-mono text-xl font-bold text-ink mt-1">
                {summary.savedPackagingWasteKg.toFixed(2)}{' '}
                <span className="text-xs font-normal text-ink-faint">kg</span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-paper-card border border-paper-border col-span-2 lg:col-span-1">
              <p className="text-[11px] text-ink-muted">等效種樹吸碳量</p>
              <p className="font-mono text-xl font-bold text-csmu mt-1">
                {summary.equivalentTrees.toFixed(1)}{' '}
                <span className="text-xs font-normal text-ink-faint">棵／年</span>
              </p>
            </div>
          </div>

          {/* Data Source & Filter Toolbar */}
          <div className="p-4 rounded-xl bg-paper-card border border-paper-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Source Scope Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSourceScope('sold_only')}
                  className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                    sourceScope === 'sold_only'
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink-muted border-paper-border hover:border-ink'
                  }`}
                >
                  僅已成交商品 ({soldPlatformCount})
                </button>
                <button
                  type="button"
                  onClick={() => setSourceScope('include_active')}
                  className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                    sourceScope === 'include_active'
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink-muted border-paper-border hover:border-ink'
                  }`}
                >
                  含站內全部商品試算 ({products.filter((p) => p.status !== '已下架').length})
                </button>
                <button
                  type="button"
                  onClick={() => setSourceScope('manual_only')}
                  className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                    sourceScope === 'manual_only'
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink-muted border-paper-border hover:border-ink'
                  }`}
                >
                  僅手動測試資料 ({manualItems.length})
                </button>
              </div>

              {/* Add Manual Test Item Button */}
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="px-3.5 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>手動新增模擬商品</span>
              </button>
            </div>

            {/* Site & Date Range Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-paper-border">
              <div className="sm:col-span-5">
                <label className="text-[11px] font-bold text-ink-muted flex items-center gap-1 mb-1">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>所屬學校／站點篩選</span>
                </label>
                <select
                  value={siteFilter}
                  onChange={(e) => setSiteFilter(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-paper-border bg-paper text-xs font-semibold text-ink"
                >
                  <option value="ALL">全部站點</option>
                  {availableSites.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="text-[11px] font-bold text-ink-muted flex items-center gap-1 mb-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>開始日期</span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-paper-border bg-paper text-xs font-mono text-ink"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-[11px] font-bold text-ink-muted flex items-center gap-1 mb-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>結束日期</span>
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-paper-border bg-paper text-xs font-mono text-ink"
                />
              </div>

              <div className="sm:col-span-1 flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setSiteFilter('ALL');
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="w-full py-1.5 px-2 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-semibold text-ink-muted"
                >
                  重設
                </button>
              </div>
            </div>

            {soldPlatformCount === 0 && sourceScope === 'include_active' && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  目前站內尚未有賣家標記「已售出」的成交商品，已自動載入站內現有商品供您直接試算與測試報告；待前台有商品標記「已售出」後，可切回「僅已成交商品」進行正式核算。
                </span>
              </div>
            )}
          </div>

          {/* Batch Action & Real-Time Progress Bar */}
          <div className="p-4 rounded-xl bg-paper-card border border-paper-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="px-3 py-1.5 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted font-bold text-ink flex items-center gap-1.5"
                >
                  {filteredItems.length > 0 &&
                  filteredItems.every((i) => selectedIds.has(i.id)) ? (
                    <CheckSquare className="w-3.5 h-3.5 text-csmu" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-ink-muted" />
                  )}
                  <span>全選目前清單 ({filteredItems.length})</span>
                </button>

                <button
                  type="button"
                  onClick={selectUncalculated}
                  className="px-3 py-1.5 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted font-semibold text-ink-muted"
                >
                  僅勾選尚未估算 (
                  {filteredItems.filter((i) => !recordsMap[i.id]).length})
                </button>
              </div>

              <button
                type="button"
                disabled={
                  selectedCountInFiltered === 0 || Boolean(batchProgress?.active)
                }
                onClick={handleBatchSelectedClick}
                className="px-4 py-2 rounded-lg bg-csmu hover:bg-csmu-dark disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-2 shadow-sm"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  勾選商品一鍵 AI 估算 ({selectedCountInFiltered} 件)
                </span>
              </button>
            </div>

            {/* Real-time progress bar */}
            {batchProgress?.active && (
              <div className="p-3 rounded-lg bg-csmu-light/70 border border-csmu/20 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-csmu-dark">
                  <span className="truncate">
                    正在分析 {batchProgress.current} / {batchProgress.total}{' '}
                    件物品：{batchProgress.currentTitle}
                  </span>
                  <span className="font-mono shrink-0 ml-2">
                    {Math.round(
                      (batchProgress.current / batchProgress.total) * 100
                    )}
                    %
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full bg-csmu transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        (batchProgress.current / batchProgress.total) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {engineNotice && (
              <div className="p-2.5 rounded-lg bg-paper border border-paper-border text-[11px] text-ink-muted flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-terracotta shrink-0" />
                  <span>{engineNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEngineNotice(null)}
                  className="text-ink-faint hover:text-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Item Table */}
          <div className="bg-paper-card border border-paper-border rounded-xl overflow-hidden">
            {filteredItems.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-bold text-ink">
                  目前篩選條件下尚無商品
                </p>
                <p className="text-xs text-ink-muted">
                  可切換上方資料範圍、清除日期篩選，或點擊「手動新增模擬商品」建立測試案例。
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-paper border-b border-paper-border text-[11px] text-ink-muted">
                      <th className="py-3 px-3 w-10">選取</th>
                      <th className="py-3 px-3">商品資訊與站點</th>
                      <th className="py-3 px-2">估算狀態與品類</th>
                      <th className="py-3 px-2 text-right">淨重 / 成色</th>
                      <th className="py-3 px-2">材質組成</th>
                      <th className="py-3 px-3 text-right">減碳量 (CO2e)</th>
                      <th className="py-3 px-3 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-border">
                    {filteredItems.map((item) => {
                      const rec = recordsMap[item.id];
                      const checked = selectedIds.has(item.id);
                      return (
                        <tr
                          key={item.id}
                          className={`transition-colors ${
                            checked ? 'bg-csmu-light/30' : 'hover:bg-paper/60'
                          }`}
                        >
                          <td className="py-3 px-3 align-top">
                            <button
                              type="button"
                              onClick={() => toggleSelect(item.id)}
                              className="mt-1 text-ink-muted hover:text-csmu"
                            >
                              {checked ? (
                                <CheckSquare className="w-4 h-4 text-csmu" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          </td>

                          <td className="py-3 px-3 align-top">
                            <div className="flex items-start gap-3">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  className="w-12 h-12 rounded-lg object-cover border border-paper-border shrink-0"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-lg bg-paper-muted border border-paper-border flex items-center justify-center text-[10px] text-ink-faint shrink-0">
                                  無圖
                                </div>
                              )}
                              <div className="min-w-0 max-w-[240px]">
                                <p className="font-bold text-ink line-clamp-1">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-ink-muted line-clamp-1 mt-0.5">
                                  {item.description}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-bold ${
                                      item.source === 'platform_sold'
                                        ? 'bg-csmu-light text-csmu'
                                        : item.source === 'manual'
                                        ? 'bg-terracotta-light text-terracotta-dark'
                                        : 'bg-paper-muted text-ink-muted'
                                    }`}
                                  >
                                    {item.source === 'platform_sold'
                                      ? '已成交'
                                      : item.source === 'manual'
                                      ? '手動測試'
                                      : '站內試算'}
                                  </span>
                                  <span className="font-mono text-ink-faint">
                                    {item.transactionDate}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-2 align-top">
                            {rec ? (
                              <div className="space-y-1">
                                <p className="font-bold text-ink">
                                  {rec.estimate.identified_item_name}
                                </p>
                                <div className="flex flex-wrap items-center gap-1 text-[10px]">
                                  <span className="px-1.5 py-0.5 rounded bg-paper border border-paper-border font-semibold text-ink-muted">
                                    {rec.estimate.standard_category}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-paper border border-paper-border text-ink-faint">
                                    {
                                      PARCEL_LOGISTICS_SAVINGS[
                                        rec.estimate.parcel_size_type
                                      ].shortLabel
                                    }
                                  </span>
                                  {rec.isManuallyAdjusted && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                                      已人工校正
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded bg-paper-muted text-ink-faint text-[11px]">
                                尚未估算
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-2 align-top text-right whitespace-nowrap">
                            {rec ? (
                              <div>
                                <p className="font-mono font-bold text-ink">
                                  {rec.estimate.estimated_weight_kg.toFixed(2)}{' '}
                                  kg
                                </p>
                                <p className="text-[11px] font-mono text-ink-muted">
                                  {rec.estimate.condition_grade} 級 (
                                  {Math.round(rec.metrics.replacementRate * 100)}
                                  %)
                                </p>
                              </div>
                            ) : (
                              <span className="text-ink-faint">—</span>
                            )}
                          </td>

                          <td className="py-3 px-2 align-top max-w-[200px]">
                            {rec ? (
                              <div className="space-y-1">
                                <div className="flex flex-wrap gap-1">
                                  {rec.metrics.normalizedBreakdown.map((m) => (
                                    <span
                                      key={m.material_code}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-paper border border-paper-border text-[10px] text-ink"
                                    >
                                      <span
                                        className="w-2 h-2 rounded-full"
                                        style={{
                                          backgroundColor:
                                            MATERIAL_FACTORS[m.material_code]
                                              .color,
                                        }}
                                      />
                                      {
                                        MATERIAL_FACTORS[m.material_code]
                                          .shortName
                                      }{' '}
                                      {Math.round(m.ratio * 100)}%
                                    </span>
                                  ))}
                                </div>
                                <p className="text-[10px] text-ink-faint line-clamp-2">
                                  {rec.estimate.reasoning_summary}
                                </p>
                              </div>
                            ) : (
                              <span className="text-ink-faint">—</span>
                            )}
                          </td>

                          <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                            {rec ? (
                              <div>
                                <p className="font-mono text-sm font-bold text-csmu">
                                  {rec.metrics.totalSavedCo2eKg.toFixed(2)} kg
                                </p>
                                <p className="text-[10px] font-mono text-ink-faint">
                                  水 {rec.metrics.savedWaterLiters.toLocaleString()} L
                                </p>
                              </div>
                            ) : (
                              <span className="text-ink-faint">—</span>
                            )}
                          </td>

                          <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={Boolean(batchProgress?.active)}
                                onClick={() => runBatchEstimate([item])}
                                className="px-2.5 py-1.5 rounded-lg border border-paper-border bg-paper hover:border-csmu hover:text-csmu text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
                                title={rec ? '重新 AI 估算' : '執行 AI 估算'}
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>{rec ? '重算' : '估算'}</span>
                              </button>

                              {rec && (
                                <button
                                  type="button"
                                  onClick={() => setEditingItemId(item.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-ink hover:bg-stone-800 text-white text-[11px] font-bold flex items-center gap-1"
                                >
                                  <SlidersHorizontal className="w-3 h-3" />
                                  <span>微調</span>
                                </button>
                              )}

                              {item.source === 'manual' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteManualItem(item.id)
                                  }
                                  className="p-1.5 rounded-lg text-ink-faint hover:text-terracotta hover:bg-terracotta-light/40"
                                  title="刪除此筆模擬商品"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Human-in-the-loop Calibration Drawer */}
      {editingTarget && (
        <EsgCalibrationDrawer
          item={editingTarget.item}
          record={editingTarget.record}
          onClose={() => setEditingItemId(null)}
          onSave={(updated) => {
            setRecordsMap((prev) => ({
              ...prev,
              [updated.itemId]: updated,
            }));
            setEditingItemId(null);
          }}
        />
      )}

      {/* Manual Test Item Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-ink/55 backdrop-blur-[2px] flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleAddManualItem}
            className="bg-paper-card border border-paper-border rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-paper-border pb-3">
              <h3 className="text-base font-bold text-ink">
                手動新增單筆模擬二手商品（僅存於本機測試）
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  商品名稱 *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：14吋桌上型DC直流電風扇（九成新）"
                  className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  商品描述（含新舊程度、規格、材質提示）
                </label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="例如：大慶街退宿帶不走，使用一學期功能正常，ABS外殼配金屬護網，原箱已丟僅校內面交。"
                  className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs text-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">
                    所屬學校／站點
                  </label>
                  <input
                    type="text"
                    value={newSite}
                    onChange={(e) => setNewSite(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">
                    成交日期
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs font-mono text-ink"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-ink">
                  商品圖片連結（或上傳本地預覽照）
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="貼上 https://... 圖片網址（選填）"
                    className="flex-1 px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs text-ink"
                  />
                  <label className="px-3 py-2 rounded-lg border border-paper-border bg-paper hover:border-csmu text-xs font-bold text-ink-muted hover:text-csmu cursor-pointer flex items-center gap-1 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>上傳</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleManualImageFile}
                      className="hidden"
                    />
                  </label>
                </div>
                {newImageUrl && (
                  <img
                    src={newImageUrl}
                    alt="預覽"
                    className="w-24 h-24 rounded-lg object-cover border border-paper-border"
                  />
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-paper-border">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg border border-paper-border bg-paper text-xs font-bold text-ink-muted"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold"
              >
                加入清單並勾選
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

