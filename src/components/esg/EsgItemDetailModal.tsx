import React from 'react';
import {
  X,
  ArrowLeft,
  Leaf,
  PackageCheck,
  Droplets,
  Trees,
  Milk,
  TrainFront,
  Sparkles,
  CheckCircle2,
  Printer,
  Scale,
  Box,
  Calculator,
} from 'lucide-react';
import {
  CONDITION_REPLACEMENT_RATES,
  EQUIVALENCY_BENCHMARKS,
  MATERIAL_FACTORS,
  PARCEL_LOGISTICS_SAVINGS,
  UNIT_PRODUCT_LCA_BENCHMARKS,
} from '../../constants/esgFactors';
import { EsgCalculatedRecord, EsgItemInput } from '../../utils/esgCalculator';

interface EsgItemDetailModalProps {
  item: EsgItemInput;
  record: EsgCalculatedRecord;
  onClose: () => void;
}

export const EsgItemDetailModal: React.FC<EsgItemDetailModalProps> = ({
  item,
  record,
  onClose,
}) => {
  const { estimate, metrics } = record;
  const totalCo2e = metrics.totalSavedCo2eKg;
  const mfgPct = totalCo2e > 0 ? Math.round((metrics.manufacturingSavedCo2eKg / totalCo2e) * 100) : 0;
  const dispPct = totalCo2e > 0 ? Math.round((metrics.disposalSavedCo2eKg / totalCo2e) * 100) : 0;
  const logPct = totalCo2e > 0 ? Math.max(0, 100 - mfgPct - dispPct) : 0;

  const eqTrees = totalCo2e / EQUIVALENCY_BENCHMARKS.TREE_ANNUAL_CO2E_KG;
  const eqBottles = Math.round(totalCo2e / EQUIVALENCY_BENCHMARKS.PET_BOTTLE_CO2E_KG);
  const eqThsr = totalCo2e / EQUIVALENCY_BENCHMARKS.THSR_TPE_KHH_CO2E_KG;

  const conditionInfo = CONDITION_REPLACEMENT_RATES[estimate.condition_grade];
  const parcelInfo = PARCEL_LOGISTICS_SAVINGS[estimate.parcel_size_type];

  const confidenceLabel =
    estimate.confidence_level === 'high'
      ? '高信心度 (±12%)'
      : estimate.confidence_level === 'medium'
      ? '中信心度 (±18%)'
      : '低信心度 (±25%，建議人工微調)';

  const uncertaintyPct = Math.round((metrics.uncertaintyMargin ?? 0.18) * 100);
  const rangeLow = metrics.co2eRangeLowKg ?? totalCo2e * (1 - (metrics.uncertaintyMargin ?? 0.18));
  const rangeHigh = metrics.co2eRangeHighKg ?? totalCo2e * (1 + (metrics.uncertaintyMargin ?? 0.18));
  const isUnitLca = metrics.methodologyMode === 'unit_product_lca';
  const unitBenchmark =
    estimate.matched_product_lca_code &&
    estimate.matched_product_lca_code !== 'none' &&
    estimate.matched_product_lca_code in UNIT_PRODUCT_LCA_BENCHMARKS
      ? UNIT_PRODUCT_LCA_BENCHMARKS[estimate.matched_product_lca_code]
      : undefined;

  // Step-by-step live formula strings with actual numbers plugged in
  const mfgTermsText = metrics.materialDetails
    .map((m) => {
      const f = MATERIAL_FACTORS[m.material_code];
      return `(${m.weightKg.toFixed(3)} × ${f.manufacturingFactor.toFixed(2)})`;
    })
    .join(' + ');

  const dispTermsText = metrics.materialDetails
    .map((m) => {
      const f = MATERIAL_FACTORS[m.material_code];
      return `(${m.weightKg.toFixed(3)} × ${f.disposalFactor.toFixed(2)})`;
    })
    .join(' + ');

  const waterTermsText = metrics.materialDetails
    .map((m) => {
      const f = MATERIAL_FACTORS[m.material_code];
      return `(${m.weightKg.toFixed(3)} × ${f.waterFootprintFactor.toLocaleString()})`;
    })
    .join(' + ');

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/65 backdrop-blur-[2px] flex items-center justify-center sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white text-ink w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:rounded-2xl border border-paper-border shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Sticky Bar */}
        <div className="no-print px-4 sm:px-6 py-3.5 bg-paper border-b border-paper-border flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-ink-muted hover:text-csmu flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回 ESG 總報告</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>列印單件分析頁</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉視窗"
              className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Full-Page Single-Item Analysis Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
          {/* Header & Product Overview */}
          <div className="flex flex-col sm:flex-row gap-5 pb-6 border-b border-paper-border">
            <div className="w-full sm:w-44 h-44 rounded-xl overflow-hidden bg-paper-muted border border-paper-border shrink-0">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-ink-faint">
                  無商品圖片
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="px-2.5 py-0.5 rounded bg-csmu text-white font-bold">
                  單項物品減廢分析報告
                </span>
                <span className="px-2 py-0.5 rounded bg-paper border border-paper-border font-semibold text-ink">
                  {estimate.standard_category}
                </span>
                <span className="px-2 py-0.5 rounded bg-csmu-light text-csmu font-semibold flex items-center gap-1">
                  {record.engineSource === 'openai_gpt4o_mini' ? (
                    <>
                      <Sparkles className="w-3 h-3" />
                      <span>GPT-4o-mini 高解析視覺鑑定</span>
                    </>
                  ) : (
                    <span>本地規則試算</span>
                  )}
                </span>
                <span className="px-2 py-0.5 rounded bg-paper border border-paper-border font-semibold text-csmu-dark">
                  {isUnitLca ? '產品級官方 LCA 基準' : '材質重量拆解 LCA'}
                </span>
                {record.isManuallyAdjusted && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>已人工校正</span>
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-ink leading-snug">
                  {estimate.identified_item_name}
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  原刊登標題：{item.title}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted font-mono">
                <span>站點：{item.site}</span>
                <span>成交日期：{item.transactionDate}</span>
                <span>評估信心：{confidenceLabel}</span>
              </div>

              {/* Visual Forensics Evidence (High-Res Image Clues) */}
              {estimate.visual_clues && (
                <div className="p-3 rounded-lg bg-csmu-light/40 border border-csmu/25 text-xs text-ink leading-relaxed">
                  <span className="font-bold text-csmu-dark mr-1.5">高解析圖片視覺觀察證據：</span>
                  {estimate.visual_clues}
                </div>
              )}

              {/* Reasoning Summary Callout */}
              <div className="p-3 rounded-lg bg-paper border border-paper-border text-xs text-ink leading-relaxed">
                <span className="font-bold text-csmu-dark mr-1.5">材質重量與 LCA 研判依據：</span>
                {estimate.reasoning_summary}
                {isUnitLca && metrics.unitBenchmarkSource && (
                  <p className="text-[11px] text-ink-muted mt-1">
                    採用基準：{metrics.unitBenchmarkLabel}（來源：{metrics.unitBenchmarkSource}）
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 4 Core KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {/* Total CO2e Hero Card */}
            <div className="md:col-span-6 p-4 sm:p-5 rounded-xl bg-csmu text-white flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-100 flex items-center gap-1.5">
                  <Leaf className="w-4 h-4" />
                  單件總減少碳排放量（Total CO2e Saved）
                </span>
                <span className="px-2 py-0.5 rounded bg-white/15 text-[11px] font-mono">
                  成色 {estimate.condition_grade} 級 ({Math.round(metrics.replacementRate * 100)}%)
                </span>
              </div>

              <div>
                <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight">
                  {totalCo2e.toFixed(2)}
                </span>
                <span className="text-sm text-emerald-100 ml-1.5 font-mono">
                  kg CO2e
                </span>
                <p className="text-[11px] text-emerald-100/90 font-mono mt-1">
                  保守估算區間（±{uncertaintyPct}%）：{rangeLow.toFixed(2)} ～ {rangeHigh.toFixed(2)} kg CO2e
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="w-full h-2.5 rounded-full bg-white/20 overflow-hidden flex">
                  <div
                    style={{ width: `${mfgPct}%` }}
                    className="bg-emerald-300 h-full"
                    title={`避免新品製造 ${mfgPct}%`}
                  />
                  <div
                    style={{ width: `${dispPct}%` }}
                    className="bg-amber-300 h-full"
                    title={`免除末端焚化 ${dispPct}%`}
                  />
                  <div
                    style={{ width: `${logPct}%` }}
                    className="bg-sky-200 h-full"
                    title={`省下網購物流 ${logPct}%`}
                  />
                </div>
                <div className="grid grid-cols-3 gap-1 text-[11px] text-emerald-50 font-mono">
                  <span>
                    製造 {metrics.manufacturingSavedCo2eKg.toFixed(2)}kg ({mfgPct}%)
                  </span>
                  <span>
                    焚化 {metrics.disposalSavedCo2eKg.toFixed(2)}kg ({dispPct}%)
                  </span>
                  <span>
                    物流 {metrics.logisticsSavedCo2eKg.toFixed(2)}kg ({logPct}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Secondary Metrics */}
            <div className="md:col-span-6 grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-paper border border-paper-border flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-ink-muted flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-terracotta" />
                  減廢淨重
                </span>
                <div className="py-2">
                  <span className="font-mono text-2xl font-bold text-terracotta">
                    {estimate.estimated_weight_kg.toFixed(2)}
                  </span>
                  <span className="text-xs text-ink-muted ml-1">kg</span>
                </div>
                <span className="text-[10px] text-ink-faint">免於棄置焚化</span>
              </div>

              <div className="p-3.5 rounded-xl bg-paper border border-paper-border flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-ink-muted flex items-center gap-1">
                  <PackageCheck className="w-3.5 h-3.5 text-csmu" />
                  省下包材
                </span>
                <div className="py-2">
                  <span className="font-mono text-2xl font-bold text-ink">
                    {metrics.savedPackagingWasteKg.toFixed(2)}
                  </span>
                  <span className="text-xs text-ink-muted ml-1">kg</span>
                </div>
                <span className="text-[10px] text-ink-faint">
                  {estimate.parcel_size_type === 'large' ? '大型宅配紙箱' : '超商小型包裹'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-paper border border-paper-border flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-ink-muted flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-sky-700" />
                  節省虛擬水
                </span>
                <div className="py-2">
                  <span className="font-mono text-2xl font-bold text-csmu">
                    {Math.round(metrics.savedWaterLiters).toLocaleString()}
                  </span>
                  <span className="text-xs text-ink-muted ml-1">L</span>
                </div>
                <span className="text-[10px] text-ink-faint">製造階段耗水</span>
              </div>
            </div>
          </div>

          {/* Daily Equivalencies for this Single Item */}
          <div className="p-4 rounded-xl bg-paper border border-paper-border space-y-2.5">
            <h3 className="text-xs font-bold text-ink">
              此單件物品的日常環境等效換算
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-white border border-paper-border flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-csmu-light text-csmu flex items-center justify-center shrink-0">
                  <Trees className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-csmu">
                    {eqTrees.toFixed(2)} 棵
                  </p>
                  <p className="text-[11px] text-ink-muted">台灣本土樹木一年吸碳量</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-white border border-paper-border flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-terracotta-light text-terracotta flex items-center justify-center shrink-0">
                  <Milk className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-terracotta">
                    {eqBottles.toLocaleString()} 個
                  </p>
                  <p className="text-[11px] text-ink-muted">600ml 寶特瓶製造碳排</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-white border border-paper-border flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-paper-muted text-ink flex items-center justify-center shrink-0">
                  <TrainFront className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-mono text-base font-bold text-ink">
                    {eqThsr.toFixed(2)} 趟
                  </p>
                  <p className="text-[11px] text-ink-muted">台北－高雄高鐵單程人均碳排</p>
                </div>
              </div>
            </div>
          </div>

          {/* Material Breakdown Visual Bar + Detailed Formula Table */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <Box className="w-4 h-4 text-csmu" />
                <span>材質拆解與生命週期減碳明細</span>
              </h3>
              <span className="text-[11px] text-ink-faint">
                成色分級：{conditionInfo.label}（製造減碳替代率 {Math.round(metrics.replacementRate * 100)}%）
              </span>
            </div>

            {/* Stacked Material Ratio Bar */}
            <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-paper-muted border border-paper-border">
              {metrics.materialDetails.map((m) => (
                <div
                  key={m.material_code}
                  style={{
                    width: `${Math.round(m.ratio * 1000) / 10}%`,
                    backgroundColor: MATERIAL_FACTORS[m.material_code].color,
                  }}
                  title={`${m.name} ${(m.ratio * 100).toFixed(0)}%`}
                  className="h-full"
                />
              ))}
            </div>

            {/* Full Per-Material Table */}
            <div className="overflow-x-auto border border-paper-border rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-paper border-b border-paper-border text-[11px] text-ink-muted">
                    <th className="py-2.5 px-3 font-bold">材質類別</th>
                    <th className="py-2.5 px-2 font-bold text-right">佔比</th>
                    <th className="py-2.5 px-2 font-bold text-right">估算淨重 (kg)</th>
                    <th className="py-2.5 px-2 font-bold text-right">製造減碳 (kg CO2e)</th>
                    <th className="py-2.5 px-2 font-bold text-right">焚化減碳 (kg CO2e)</th>
                    <th className="py-2.5 px-3 font-bold">係數引用來源</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-border/70">
                  {metrics.materialDetails.map((m) => {
                    const factor = MATERIAL_FACTORS[m.material_code];
                    return (
                      <tr key={m.material_code} className="hover:bg-paper/40">
                        <td className="py-2.5 px-3 font-semibold text-ink">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: factor.color }}
                            />
                            <span>{factor.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-ink-muted">
                          {(m.ratio * 100).toFixed(0)}%
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-ink">
                          {m.weightKg.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-csmu">
                          {m.manufacturingCo2eKg.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-terracotta">
                          {m.disposalCo2eKg.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-ink-faint">
                          {factor.source}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Campus Meetup Logistics Row */}
                  <tr className="bg-paper/60">
                    <td className="py-2.5 px-3 font-semibold text-ink" colSpan={3}>
                      校內面交省下網購物流與包材（{parcelInfo.label}）
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold text-sky-800" colSpan={2}>
                      +{metrics.logisticsSavedCo2eKg.toFixed(3)} kg CO2e
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-ink-faint">
                      省下一次性包材 {metrics.savedPackagingWasteKg.toFixed(2)} kg
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Full Step-by-Step Calculation Formula Audit Trail */}
          <div className="p-4 sm:p-5 rounded-xl bg-paper border border-paper-border space-y-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-paper-border">
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-csmu" />
                <span>完整計算公式與代入驗算（Calculation Audit Trail）</span>
              </h3>
              <span className="text-[11px] font-mono text-ink-faint">
                確定性靜態係數公式・可逐項手算複核
              </span>
            </div>

            <div className="space-y-2.5 text-[11px] sm:text-xs leading-relaxed">
              {/* Step 1: Material Weight */}
              <div className="p-3 rounded-lg bg-white border border-paper-border space-y-1">
                <p className="font-bold text-ink">
                  1. 各材質淨重拆解公式：
                  <span className="font-mono font-normal text-ink-muted ml-1">
                    單項材質淨重 = 總淨重 ({estimate.estimated_weight_kg.toFixed(2)} kg) × 材質佔比
                  </span>
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-ink-muted">
                  {metrics.materialDetails.map((m) => (
                    <span key={m.material_code}>
                      {MATERIAL_FACTORS[m.material_code].shortName}：{estimate.estimated_weight_kg.toFixed(2)} × {(m.ratio * 100).toFixed(0)}% = <strong className="text-ink">{m.weightKg.toFixed(3)} kg</strong>
                    </span>
                  ))}
                </div>
              </div>

              {/* Step 2: Manufacturing CO2e */}
              <div className="p-3 rounded-lg bg-white border border-paper-border space-y-1">
                <p className="font-bold text-csmu-dark">
                  2. 避免新品製造碳排公式：
                  <span className="font-mono font-normal text-ink-muted ml-1">
                    {isUnitLca
                      ? '新品製造減碳 = 官方單機製造基準 × 成色替代率'
                      : '新品製造減碳 = Σ(材質淨重 × 製造係數) × 成色替代率'}
                  </span>
                </p>
                <p className="font-mono text-[11px] text-ink break-words">
                  {isUnitLca && unitBenchmark ? (
                    <>
                      = {unitBenchmark.manufacturingCo2eKg.toFixed(2)} kg CO2e × {metrics.replacementRate.toFixed(2)}（{estimate.condition_grade} 級替代率）= <strong className="text-csmu">{metrics.manufacturingSavedCo2eKg.toFixed(3)} kg CO2e</strong>
                    </>
                  ) : (
                    <>
                      = [{mfgTermsText}] × {metrics.replacementRate.toFixed(2)}（{estimate.condition_grade} 級替代率）= <strong className="text-csmu">{metrics.manufacturingSavedCo2eKg.toFixed(3)} kg CO2e</strong>
                    </>
                  )}
                </p>
              </div>

              {/* Step 3: Disposal CO2e */}
              <div className="p-3 rounded-lg bg-white border border-paper-border space-y-1">
                <p className="font-bold text-terracotta">
                  3. 免除末端焚化碳排公式（100% 實際省下，不打折）：
                  <span className="font-mono font-normal text-ink-muted ml-1">
                    末端焚化減碳 = Σ(材質淨重 × 焚化處置係數)
                  </span>
                </p>
                <p className="font-mono text-[11px] text-ink break-words">
                  = {dispTermsText} = <strong className="text-terracotta">{metrics.disposalSavedCo2eKg.toFixed(3)} kg CO2e</strong>
                </p>
              </div>

              {/* Step 4: Campus Meetup Logistics & Packaging */}
              <div className="p-3 rounded-lg bg-white border border-paper-border space-y-1">
                <p className="font-bold text-ink">
                  4. 校內面交省下網購物流與一次性包材：
                  <span className="font-mono font-normal text-ink-muted ml-1">
                    依包裹規模（{parcelInfo.shortLabel}）套用靜態常數
                  </span>
                </p>
                <p className="font-mono text-[11px] text-ink">
                  物流減碳 = <strong className="text-sky-800">{metrics.logisticsSavedCo2eKg.toFixed(2)} kg CO2e</strong>｜省下一次性包材 = <strong>{metrics.savedPackagingWasteKg.toFixed(2)} kg</strong>
                </p>
              </div>

              {/* Step 5: Total CO2e & Uncertainty Interval */}
              <div className="p-3 rounded-lg bg-csmu-light/50 border border-csmu/30 space-y-1">
                <p className="font-bold text-csmu-dark">
                  5. 單件總減碳量與保守估算區間：
                  <span className="font-mono font-normal text-ink-muted ml-1">
                    總減碳量 = 製造減碳 + 焚化減碳 + 物流減碳
                  </span>
                </p>
                <p className="font-mono text-[11px] text-ink">
                  = {metrics.manufacturingSavedCo2eKg.toFixed(3)} + {metrics.disposalSavedCo2eKg.toFixed(3)} + {metrics.logisticsSavedCo2eKg.toFixed(3)} = <strong className="text-csmu text-xs">{totalCo2e.toFixed(2)} kg CO2e</strong>
                </p>
                <p className="font-mono text-[11px] text-ink-muted">
                  保守誤差區間 = {totalCo2e.toFixed(2)} × (1 ± {uncertaintyPct}%) = <strong className="text-ink">{rangeLow.toFixed(2)} ～ {rangeHigh.toFixed(2)} kg CO2e</strong>
                </p>
              </div>

              {/* Step 6: Virtual Water & Equivalencies */}
              <div className="p-3 rounded-lg bg-white border border-paper-border space-y-1">
                <p className="font-bold text-ink">
                  6. 虛擬水與日常等效換算公式：
                </p>
                <p className="font-mono text-[11px] text-ink break-words">
                  虛擬水節省 ={' '}
                  {isUnitLca && unitBenchmark
                    ? `${unitBenchmark.waterFootprintLiters.toLocaleString()} L × ${metrics.replacementRate.toFixed(2)} = ${Math.round(metrics.savedWaterLiters).toLocaleString()} L`
                    : `[${waterTermsText}] × ${metrics.replacementRate.toFixed(2)} = ${Math.round(metrics.savedWaterLiters).toLocaleString()} L`}
                </p>
                <p className="font-mono text-[11px] text-ink-muted">
                  樹木年吸碳：{totalCo2e.toFixed(2)} ÷ {EQUIVALENCY_BENCHMARKS.TREE_ANNUAL_CO2E_KG} = {eqTrees.toFixed(2)} 棵｜寶特瓶：{totalCo2e.toFixed(2)} ÷ {EQUIVALENCY_BENCHMARKS.PET_BOTTLE_CO2E_KG} = {eqBottles.toLocaleString()} 個｜北高高鐵：{totalCo2e.toFixed(2)} ÷ {EQUIVALENCY_BENCHMARKS.THSR_TPE_KHH_CO2E_KG} = {eqThsr.toFixed(2)} 趟
                </p>
              </div>
            </div>

            <p className="text-[10px] text-ink-faint pt-1 border-t border-paper-border">
              計算時間：{record.calculatedAt}｜以上所有數字均由確定性程式碼依靜態 LCA 係數表運算產出，不含 AI 自由猜測之碳排數值。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
