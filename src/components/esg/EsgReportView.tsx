import React, { useState } from 'react';
import { EsgItemDetailModal } from './EsgItemDetailModal';
import {
  Printer,
  ArrowLeft,
  Leaf,
  Recycle,
  Droplets,
  PackageCheck,
  Trees,
  TrainFront,
  Milk,
  FileCheck2,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  CATEGORY_CHART_COLORS,
  CONDITION_REPLACEMENT_RATES,
  EQUIVALENCY_BENCHMARKS,
  MATERIAL_FACTOR_LIST,
  MATERIAL_FACTORS,
  PARCEL_LOGISTICS_SAVINGS,
  UNIT_PRODUCT_LCA_LIST,
} from '../../constants/esgFactors';
import {
  EsgAggregateSummary,
  EsgCalculatedRecord,
  EsgItemInput,
} from '../../utils/esgCalculator';

export interface EsgReportMeta {
  projectName: string;
  partnerName: string;
  periodLabel?: string;
  issuerName: string;
}

interface EsgReportViewProps {
  meta: EsgReportMeta;
  onChangeMeta: (next: EsgReportMeta) => void;
  startDate: string;
  endDate: string;
  onChangeStartDate: (date: string) => void;
  onChangeEndDate: (date: string) => void;
  totalCalculatedCount: number;
  summary: EsgAggregateSummary;
  rows: Array<{ item: EsgItemInput; record: EsgCalculatedRecord }>;
  onBackToWorkbench: () => void;
}

export const EsgReportView: React.FC<EsgReportViewProps> = ({
  meta,
  onChangeMeta,
  startDate,
  endDate,
  onChangeStartDate,
  onChangeEndDate,
  totalCalculatedCount,
  summary,
  rows,
  onBackToWorkbench,
}) => {
  const [inspectedRow, setInspectedRow] = useState<{
    item: EsgItemInput;
    record: EsgCalculatedRecord;
  } | null>(null);

  const mfgPct =
    summary.totalSavedCo2eKg > 0
      ? Math.round(
          (summary.manufacturingSavedCo2eKg / summary.totalSavedCo2eKg) * 100
        )
      : 0;
  const dispPct =
    summary.totalSavedCo2eKg > 0
      ? Math.round(
          (summary.disposalSavedCo2eKg / summary.totalSavedCo2eKg) * 100
        )
      : 0;
  const logPct =
    summary.totalSavedCo2eKg > 0
      ? Math.max(0, 100 - mfgPct - dispPct)
      : 0;

  // Top representative high-impact items (sorted by CO2e saved descending)
  const topImpactRows = [...rows]
    .sort(
      (a, b) =>
        b.record.metrics.totalSavedCo2eKg - a.record.metrics.totalSavedCo2eKg
    )
    .slice(0, 10);

  const generatedDate = new Date().toISOString().slice(0, 10);

  const printablePeriodText = (() => {
    if (startDate && endDate) return `${startDate} 至 ${endDate}`;
    if (startDate) return `${startDate} 起至 ${generatedDate}`;
    if (endDate) return `截至 ${endDate}`;
    if (rows.length > 0) {
      const dates = rows.map((r) => r.item.transactionDate).filter(Boolean).sort();
      if (dates.length > 0) {
        return dates[0] === dates[dates.length - 1]
          ? `${dates[0]}（全部已估算資料）`
          : `${dates[0]} 至 ${dates[dates.length - 1]}（全部已估算資料）`;
      }
    }
    return '全部統計期間';
  })();

  return (
    <div className="space-y-4">
      {/* Top Action Bar (hidden when printing) */}
      <div className="no-print p-4 rounded-xl bg-paper-card border border-paper-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToWorkbench}
            className="px-3 py-1.5 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-bold text-ink flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回操作工作台</span>
          </button>
          <p className="text-xs text-ink-muted">
            下方文字欄位可直接編輯，列印時將自動隱藏介面按鈕並排版為 A4 專業報告（建議於列印視窗勾選「背景圖形」）。
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>一鍵匯出 / 列印 A4 PDF</span>
        </button>
      </div>

      {/* Printable A4 Report Sheet */}
      <article
        id="esg-print-report"
        className="bg-white text-ink border border-paper-border rounded-xl shadow-card p-6 sm:p-10 max-w-[1000px] mx-auto space-y-7 print:shadow-none print:border-0 print:rounded-none print:p-0 print:max-w-none"
      >
        {/* === 1. 報告抬頭與合作單位設定區 === */}
        <header className="border-b-2 border-csmu pb-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-csmu text-white text-[10px] font-mono font-bold tracking-wider">
                  ESG IMPACT CLOSING REPORT
                </span>
                <span className="text-[11px] font-mono text-ink-faint">
                  產出日期：{generatedDate}
                </span>
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">
                校園循環經濟與減廢減碳成效結案報告
              </h1>
            </div>

            <div className="text-right shrink-0 border-l-2 border-paper-border pl-4 hidden sm:block">
              <p className="text-[10px] font-mono uppercase tracking-widest text-ink-faint">
                VERIFIED METHODOLOGY
              </p>
              <p className="text-xs font-bold text-csmu mt-0.5">
                靜態 LCA 排放係數核算
              </p>
              <p className="text-[11px] text-ink-muted">
                環境部 / IPCC / Ecoinvent 3.8
              </p>
            </div>
          </div>

          {/* Editable Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 bg-paper/70 p-4 rounded-lg border border-paper-border print:bg-stone-50">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-0.5">
                專案／活動名稱
              </label>
              <input
                type="text"
                value={meta.projectName}
                onChange={(e) =>
                  onChangeMeta({ ...meta, projectName: e.target.value })
                }
                className="w-full bg-white/80 print:bg-transparent border border-paper-border print:border-0 rounded px-2.5 py-1 print:p-0 text-xs sm:text-sm font-bold text-ink focus:outline-none focus:border-csmu"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-0.5">
                合作學校／企業贊助單位名稱
              </label>
              <input
                type="text"
                value={meta.partnerName}
                onChange={(e) =>
                  onChangeMeta({ ...meta, partnerName: e.target.value })
                }
                className="w-full bg-white/80 print:bg-transparent border border-paper-border print:border-0 rounded px-2.5 py-1 print:p-0 text-xs sm:text-sm font-bold text-ink focus:outline-none focus:border-csmu"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  統計期間（即時篩選加總該區間內已估算物品）
                </label>
                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeStartDate('');
                      onChangeEndDate('');
                    }}
                    className="no-print text-[10px] font-bold text-terracotta hover:underline"
                  >
                    清除區間（看全部）
                  </button>
                )}
              </div>

              {/* Screen mode: real From-To date pickers */}
              <div className="no-print flex items-center gap-1.5">
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => onChangeStartDate(e.target.value)}
                  className="flex-1 min-w-0 bg-white/90 border border-paper-border rounded px-2 py-1 text-xs font-mono font-semibold text-ink focus:outline-none focus:border-csmu"
                  aria-label="統計開始日期"
                />
                <span className="text-xs text-ink-muted shrink-0">至</span>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => onChangeEndDate(e.target.value)}
                  className="flex-1 min-w-0 bg-white/90 border border-paper-border rounded px-2 py-1 text-xs font-mono font-semibold text-ink focus:outline-none focus:border-csmu"
                  aria-label="統計結束日期"
                />
              </div>
              <p className="no-print text-[10px] text-ink-muted mt-1 font-mono">
                目前納入加總：{rows.length} / {totalCalculatedCount} 件已估算物品
              </p>

              {/* Print mode: clean static formatted range */}
              <p className="hidden print:block text-xs font-mono font-semibold text-ink">
                {printablePeriodText}
              </p>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-0.5">
                報告核發單位
              </label>
              <input
                type="text"
                value={meta.issuerName}
                onChange={(e) =>
                  onChangeMeta({ ...meta, issuerName: e.target.value })
                }
                className="w-full bg-white/80 print:bg-transparent border border-paper-border print:border-0 rounded px-2.5 py-1 print:p-0 text-xs font-bold text-csmu focus:outline-none focus:border-csmu"
              />
            </div>
          </div>
        </header>

        {/* Empty state notice if 0 items calculated */}
        {summary.totalItems === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-paper-border bg-paper text-center space-y-2">
            <p className="text-sm font-bold text-ink">
              {totalCalculatedCount > 0 && (startDate || endDate)
                ? `所選日期區間（${printablePeriodText}）內無已估算完成的商品`
                : '目前尚無已估算完成的商品資料可供產製報告'}
            </p>
            <p className="text-xs text-ink-muted">
              {totalCalculatedCount > 0 && (startDate || endDate)
                ? `系統目前共有 ${totalCalculatedCount} 筆已估算資料，請調整上方「統計期間」的起訖日期或點擊「清除區間（看全部）」。`
                : '請先返回「操作工作台」，勾選商品並點擊「一鍵 AI 估算」後，本報告將即時自動更新所有 KPI、圖表與明細表。'}
            </p>
          </div>
        ) : (
          <>
            {/* === 2. 核心指標 KPI 卡片與日常等效換算 === */}
            <section className="space-y-4 break-inside-avoid">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-base sm:text-lg font-bold text-ink flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-csmu inline-block" />
                  <span>一、核心減廢與減碳成效總覽</span>
                </h2>
                <span className="text-[11px] font-mono text-ink-faint">
                  納入核算樣本：{summary.totalItems} 件
                </span>
              </div>

              {/* Main KPI Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-csmu text-white space-y-1 col-span-2 lg:col-span-2">
                  <div className="flex items-center justify-between text-xs text-emerald-100">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Leaf className="w-4 h-4" />
                      總減少碳排放量（Total Avoided Emissions）
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 pt-1">
                    <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight">
                      {summary.totalSavedCo2eKg.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <span className="text-xs font-mono text-emerald-100">
                      kg CO2e
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-emerald-100/90">
                    保守估算區間：{summary.co2eRangeLowKg.toFixed(1)} ～ {summary.co2eRangeHighKg.toFixed(1)} kg CO2e
                  </p>

                  {/* 3-part breakdown bar */}
                  <div className="pt-2 space-y-1.5">
                    <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden flex">
                      <div
                        style={{ width: `${mfgPct}%` }}
                        className="bg-emerald-300 h-full"
                        title={`製造減碳 ${mfgPct}%`}
                      />
                      <div
                        style={{ width: `${dispPct}%` }}
                        className="bg-amber-300 h-full"
                        title={`焚化減碳 ${dispPct}%`}
                      />
                      <div
                        style={{ width: `${logPct}%` }}
                        className="bg-sky-200 h-full"
                        title={`物流減碳 ${logPct}%`}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[10px] sm:text-[11px] text-emerald-50 font-mono">
                      <span>
                        製造：{summary.manufacturingSavedCo2eKg.toFixed(1)}kg ({mfgPct}%)
                      </span>
                      <span>
                        焚化：{summary.disposalSavedCo2eKg.toFixed(1)}kg ({dispPct}%)
                      </span>
                      <span>
                        物流：{summary.logisticsSavedCo2eKg.toFixed(1)}kg ({logPct}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-paper border border-paper-border flex flex-col justify-between">
                  <span className="text-xs font-semibold text-ink-muted flex items-center gap-1.5">
                    <Recycle className="w-4 h-4 text-csmu" />
                    總循環二手物件數
                  </span>
                  <div className="pt-2">
                    <span className="font-mono text-3xl font-bold text-ink">
                      {summary.totalItems}
                    </span>
                    <span className="text-xs text-ink-muted ml-1.5">件</span>
                  </div>
                  <p className="text-[11px] text-ink-faint pt-1">
                    延長物品生命週期
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-paper border border-paper-border flex flex-col justify-between">
                  <span className="text-xs font-semibold text-ink-muted flex items-center gap-1.5">
                    <PackageCheck className="w-4 h-4 text-terracotta" />
                    總減少廢棄物重量
                  </span>
                  <div className="pt-2">
                    <span className="font-mono text-3xl font-bold text-terracotta">
                      {summary.totalWeightKg.toFixed(2)}
                    </span>
                    <span className="text-xs text-ink-muted ml-1.5">kg</span>
                  </div>
                  <p className="text-[11px] text-ink-faint pt-1">
                    免於焚化掩埋之淨重
                  </p>
                </div>
              </div>

              {/* Secondary KPIs: Water + Packaging */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-paper border border-paper-border flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-csmu-light text-csmu flex items-center justify-center shrink-0">
                      <Droplets className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-ink">
                        節省虛擬水資源（Water Footprint Saved）
                      </p>
                      <p className="text-[11px] text-ink-faint">
                        依成色替代率折算減少之製造耗水
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-xl font-bold text-csmu">
                      {summary.savedWaterLiters.toLocaleString()}
                    </span>
                    <span className="text-xs text-ink-muted ml-1">公升</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-paper border border-paper-border flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-terracotta-light text-terracotta flex items-center justify-center shrink-0">
                      <PackageCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-ink">
                        省下一次性網購包材（Packaging Avoided）
                      </p>
                      <p className="text-[11px] text-ink-faint">
                        校內面交取代超商破壞袋與宅配紙箱
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-xl font-bold text-terracotta">
                      {summary.savedPackagingWasteKg.toFixed(2)}
                    </span>
                    <span className="text-xs text-ink-muted ml-1">kg</span>
                  </div>
                </div>
              </div>

              {/* Daily Equivalency Strip */}
              <div className="p-4 rounded-xl bg-csmu-light/60 border border-csmu/20 space-y-2.5">
                <p className="text-xs font-bold text-csmu-dark">
                  日常環境效益等效換算
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-white border border-csmu/15 flex items-center gap-3">
                    <Trees className="w-6 h-6 text-csmu shrink-0" />
                    <div>
                      <p className="text-[11px] text-ink-muted">
                        相當於種植台灣本土樹木一年吸碳量
                      </p>
                      <p className="font-mono text-lg font-bold text-csmu">
                        {summary.equivalentTrees.toFixed(1)}{' '}
                        <span className="text-xs font-sans font-normal text-ink-muted">
                          棵樹／年
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-white border border-csmu/15 flex items-center gap-3">
                    <Milk className="w-6 h-6 text-terracotta shrink-0" />
                    <div>
                      <p className="text-[11px] text-ink-muted">
                        相當於減少 600ml 寶特瓶製造碳排
                      </p>
                      <p className="font-mono text-lg font-bold text-terracotta">
                        {summary.equivalentPetBottles.toLocaleString()}{' '}
                        <span className="text-xs font-sans font-normal text-ink-muted">
                          個寶特瓶
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-white border border-csmu/15 flex items-center gap-3">
                    <TrainFront className="w-6 h-6 text-ink shrink-0" />
                    <div>
                      <p className="text-[11px] text-ink-muted">
                        相當於省下台北－高雄高鐵單程碳排
                      </p>
                      <p className="font-mono text-lg font-bold text-ink">
                        {summary.equivalentThsrTrips.toFixed(1)}{' '}
                        <span className="text-xs font-sans font-normal text-ink-muted">
                          趟次
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* === 3. 多維度統計圖表與明細表 === */}
            <section className="space-y-5">
              <h2 className="font-serif text-base sm:text-lg font-bold text-ink flex items-center gap-2">
                <span className="w-1.5 h-5 rounded-full bg-csmu inline-block" />
                <span>二、多維度減廢材質與品類統計分析</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 break-inside-avoid">
                {/* Pie Chart: Material Waste Reduction Distribution */}
                <div className="p-4 rounded-xl border border-paper-border bg-paper/40 space-y-3">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-ink">
                      廢棄物材質減量分佈圓餅圖（依重量 kg）
                    </h3>
                    <p className="text-[11px] text-ink-faint">
                      依 8 大標準材質拆解統計之總減廢重量佔比
                    </p>
                  </div>

                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={summary.byMaterial}
                          dataKey="weightKg"
                          nameKey="shortName"
                          cx="50%"
                          cy="50%"
                          innerRadius={44}
                          outerRadius={78}
                          paddingAngle={2}
                          isAnimationActive={false}
                        >
                          {summary.byMaterial.map((entry) => (
                            <Cell key={entry.material_code} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => [`${Number(value).toFixed(2)} kg`, '減廢重量']}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                    {summary.byMaterial.map((m) => (
                      <div
                        key={m.material_code}
                        className="flex items-center justify-between py-1 border-b border-paper-border/60 last:border-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: m.color }}
                          />
                          <span className="text-ink truncate">{m.name}</span>
                        </div>
                        <span className="font-mono text-ink-muted shrink-0 ml-2">
                          <strong className="text-ink">
                            {m.weightKg.toFixed(2)} kg
                          </strong>{' '}
                          ({m.percent}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bar Chart: Standard Category Distribution */}
                <div className="p-4 rounded-xl border border-paper-border bg-paper/40 space-y-3">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-ink">
                      商品品類循環佔比與減碳貢獻長條圖
                    </h3>
                    <p className="text-[11px] text-ink-faint">
                      各品類累積減碳量（kg CO2e）與物件佔比
                    </p>
                  </div>

                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={summary.byCategory}
                        margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#DFDBD2" />
                        <XAxis
                          dataKey="category"
                          tick={{ fontSize: 11, fill: '#5A5D58' }}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#5A5D58' }}
                          unit="kg"
                        />
                        <Tooltip
                          formatter={(value) => [
                            `${Number(value).toFixed(2)} kg CO2e`,
                            '減碳貢獻',
                          ]}
                        />
                        <Bar
                          dataKey="co2eKg"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        >
                          {summary.byCategory.map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={CATEGORY_CHART_COLORS[entry.category]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                    {summary.byCategory.map((c) => (
                      <div
                        key={c.category}
                        className="flex items-center justify-between py-1 border-b border-paper-border/60 last:border-0"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{
                              backgroundColor: CATEGORY_CHART_COLORS[c.category],
                            }}
                          />
                          <span className="font-semibold text-ink">
                            {c.category}
                          </span>
                          <span className="text-ink-faint font-mono">
                            {c.count} 件 ({c.percent}%)
                          </span>
                        </div>
                        <span className="font-mono font-bold text-csmu">
                          {c.co2eKg.toFixed(2)} kg CO2e
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Representative High-Impact Items Table */}
              <div className="space-y-2.5 break-inside-avoid">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-bold text-ink">
                    重點循環物品明細表（依單件減碳貢獻度排序，前 {topImpactRows.length} 筆）
                  </h3>
                  <span className="text-[11px] text-csmu font-semibold">
                    點擊任一物品可展開整頁單項減廢分析 →
                  </span>
                </div>

                <div className="overflow-x-auto border border-paper-border rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-paper border-b border-paper-border text-[11px] text-ink-muted">
                        <th className="py-2.5 px-3 font-bold">物品資訊</th>
                        <th className="py-2.5 px-2 font-bold">品類</th>
                        <th className="py-2.5 px-2 font-bold text-right">
                          淨重 (kg)
                        </th>
                        <th className="py-2.5 px-2 font-bold text-center">
                          成色
                        </th>
                        <th className="py-2.5 px-2 font-bold">主要材質拆解</th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          總減碳量 (kg CO2e)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-paper-border/70">
                      {topImpactRows.map(({ item, record }) => (
                        <tr
                          key={item.id}
                          onClick={() => setInspectedRow({ item, record })}
                          title="點擊查看此物品的整頁減廢分析報告"
                          className="cursor-pointer hover:bg-csmu-light/35 transition-colors"
                        >
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2.5">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  className="w-9 h-9 rounded object-cover border border-paper-border shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded bg-paper-muted border border-paper-border flex items-center justify-center text-[10px] text-ink-faint shrink-0">
                                  無圖
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-bold text-ink truncate max-w-[200px]">
                                  {record.estimate.identified_item_name}
                                </p>
                                <p className="text-[10px] text-ink-faint truncate max-w-[200px]">
                                  <span className="font-mono mr-1.5">
                                    {item.transactionDate}
                                  </span>
                                  {item.title}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-ink-muted whitespace-nowrap">
                            {record.estimate.standard_category}
                          </td>
                          <td className="py-2 px-2 font-mono text-right text-ink">
                            {record.estimate.estimated_weight_kg.toFixed(2)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-1.5 py-0.5 rounded bg-paper-muted font-mono font-bold text-[11px] text-ink">
                              {record.estimate.condition_grade}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-[11px] text-ink-muted">
                            {record.metrics.normalizedBreakdown
                              .slice(0, 2)
                              .map(
                                (m) =>
                                  `${MATERIAL_FACTORS[m.material_code].shortName} ${Math.round(
                                    m.ratio * 100
                                  )}%`
                              )
                              .join('、')}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-right text-csmu whitespace-nowrap">
                            {record.metrics.totalSavedCo2eKg.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </>
        )}

        {/* === 4. 方法論與排放係數引用附錄（ESG 合規背書） === */}
        <section className="pt-4 border-t-2 border-paper-border space-y-4 print-page-break">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base sm:text-lg font-bold text-ink flex items-center gap-2">
              <span className="w-1.5 h-5 rounded-full bg-terracotta inline-block" />
              <span>三、方法論與排放係數引用附錄（ESG 查證合規說明）</span>
            </h2>
            <span className="text-[11px] text-ink-faint flex items-center gap-1">
              <FileCheck2 className="w-3.5 h-3.5 text-csmu" />
              <span>保守原則・防漂綠核算</span>
            </span>
          </div>

          {/* Calculation Formulas & Anti-Greenwashing Logic */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] leading-relaxed">
            <div className="p-3.5 rounded-lg bg-paper border border-paper-border space-y-1.5">
              <h4 className="font-bold text-ink flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-csmu" />
                <span>核心生命週期減碳計算公式</span>
              </h4>
              <ul className="space-y-1 text-ink-muted list-disc pl-4">
                <li>
                  <strong className="text-ink">單項材質重量</strong> = 物品淨重
                  (kg) × 正規化材質佔比
                </li>
                <li>
                  <strong className="text-ink">避免新品製造碳排</strong> = Σ(材質重量
                  × 製造係數) × 成色替代率
                </li>
                <li>
                  <strong className="text-ink">避免末端焚化碳排</strong> = Σ(材質重量
                  × 焚化處置係數)（100% 實際免除，不打折）
                </li>
                <li>
                  <strong className="text-ink">省下網購物流碳排</strong> =
                  校內面交免除超商小包（{PARCEL_LOGISTICS_SAVINGS.small.logisticsCo2eKg}{' '}
                  kg CO2e）或宅配大箱（{PARCEL_LOGISTICS_SAVINGS.large.logisticsCo2eKg}{' '}
                  kg CO2e）配送碳排
                </li>
                <li>
                  <strong className="text-ink">單件總減碳量</strong> =
                  製造減碳 ＋ 焚化減碳 ＋ 物流減碳
                </li>
                <li>
                  <strong className="text-ink">節省虛擬水資源</strong> = Σ(材質重量
                  × 虛擬水足跡係數) × 成色替代率
                </li>
              </ul>
            </div>

            <div className="p-3.5 rounded-lg bg-paper border border-paper-border space-y-1.5">
              <h4 className="font-bold text-ink">
                防漂綠保守折算原則（成色新舊替代率）
              </h4>
              <p className="text-ink-muted">
                為避免將二手流通 100% 等同於「完全取代新品生產」造成漂綠灌水，本模型採用循環經濟
                LCA 慣例，針對「新品製造碳排」與「虛擬水足跡」導入成色替代率折扣；末端焚化則因物品確實免於當次丟棄而以
                100% 計入：
              </p>
              <div className="grid grid-cols-3 gap-1.5 pt-1 font-mono text-[10px]">
                {(['A', 'B', 'C'] as const).map((g) => (
                  <div
                    key={g}
                    className="p-2 rounded bg-white border border-paper-border"
                  >
                    <p className="font-bold text-csmu">
                      {g} 級：{Math.round(CONDITION_REPLACEMENT_RATES[g].rate * 100)}%
                    </p>
                    <p className="text-ink-faint font-sans mt-0.5">
                      {CONDITION_REPLACEMENT_RATES[g].label.replace(`${g} 級`, '')}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-ink-faint pt-1">
                等效基準：台灣本土樹木年吸碳量 {EQUIVALENCY_BENCHMARKS.TREE_ANNUAL_CO2E_KG}{' '}
                kg CO2e/棵/年；600ml 寶特瓶 {EQUIVALENCY_BENCHMARKS.PET_BOTTLE_CO2E_KG}{' '}
                kg CO2e/個；台北－高雄高鐵單程 {EQUIVALENCY_BENCHMARKS.THSR_TPE_KHH_CO2E_KG}{' '}
                kg CO2e/趟。
              </p>
            </div>
          </div>

          {/* 8-Material Static Reference Table */}
          <div className="overflow-x-auto border border-paper-border rounded-lg">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-paper border-b border-paper-border text-ink-muted">
                  <th className="py-2 px-2.5 font-bold">材質代碼</th>
                  <th className="py-2 px-2.5 font-bold">材質類別名稱</th>
                  <th className="py-2 px-2 font-bold text-right">
                    製造係數
                    <span className="block text-[9px] font-normal">
                      (kg CO2e/kg)
                    </span>
                  </th>
                  <th className="py-2 px-2 font-bold text-right">
                    焚化係數
                    <span className="block text-[9px] font-normal">
                      (kg CO2e/kg)
                    </span>
                  </th>
                  <th className="py-2 px-2 font-bold text-right">
                    水足跡係數
                    <span className="block text-[9px] font-normal">
                      (公升/kg)
                    </span>
                  </th>
                  <th className="py-2 px-2.5 font-bold">權威資料庫引用來源</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-border/70">
                {MATERIAL_FACTOR_LIST.map((f) => (
                  <tr key={f.code}>
                    <td className="py-1.5 px-2.5 font-mono text-[10px] text-ink-muted">
                      {f.code}
                    </td>
                    <td className="py-1.5 px-2.5 font-semibold text-ink">
                      {f.name}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-right text-ink">
                      {f.manufacturingFactor.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-right text-ink">
                      {f.disposalFactor.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-right text-ink">
                      {f.waterFootprintFactor.toLocaleString()}
                    </td>
                    <td className="py-1.5 px-2.5 text-ink-muted">{f.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Hybrid LCA Unit-Based 3C Reference Table */}
          <div className="space-y-1.5 pt-2">
            <p className="text-[11px] font-bold text-ink">
              混合式 LCA（Hybrid LCA）高精密 3C 與壓縮機家電產品級基準表（解決輕量晶片產品純重量低估誤差）：
            </p>
            <div className="overflow-x-auto border border-paper-border rounded-lg">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-paper border-b border-paper-border text-[10px] text-ink-muted">
                    <th className="py-1.5 px-2.5 font-bold">品項分類</th>
                    <th className="py-1.5 px-2 font-bold text-right">新品製造基準 (kg CO2e/件)</th>
                    <th className="py-1.5 px-2 font-bold text-right">製造水足跡 (L/件)</th>
                    <th className="py-1.5 px-2.5 font-bold">引用文獻 / 公開報告</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-border/60">
                  {UNIT_PRODUCT_LCA_LIST.map((u) => (
                    <tr key={u.code}>
                      <td className="py-1.5 px-2.5 font-semibold text-ink">{u.label}</td>
                      <td className="py-1.5 px-2 font-mono text-right text-ink">
                        {u.manufacturingCo2eKg.toFixed(1)}
                      </td>
                      <td className="py-1.5 px-2 font-mono text-right text-ink">
                        {u.waterFootprintLiters.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-2.5 text-ink-muted">{u.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <footer className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-ink-faint border-t border-paper-border">
            <span>
              本報告由 {meta.issuerName} 依據靜態 LCA 排放係數與系統交易資料彙編產出，可供合作單位納入年度 ESG／USR 永續報告書佐證引用。
            </span>
            <span className="font-mono">
              CSMU RE-THINK ESG MODULE v1.0
            </span>
          </footer>
        </section>
      </article>

      {inspectedRow && (
        <EsgItemDetailModal
          item={inspectedRow.item}
          record={inspectedRow.record}
          onClose={() => setInspectedRow(null)}
        />
      )}
    </div>
  );
};
