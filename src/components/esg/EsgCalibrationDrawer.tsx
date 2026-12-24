import React, { useMemo, useState } from 'react';
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Scale,
  Package,
  Sparkles,
  Info,
} from 'lucide-react';
import {
  CONDITION_REPLACEMENT_RATES,
  ConditionGrade,
  MATERIAL_CODES,
  MATERIAL_FACTOR_LIST,
  MATERIAL_FACTORS,
  MaterialCode,
  PARCEL_LOGISTICS_SAVINGS,
  ParcelSizeType,
  STANDARD_ESG_CATEGORIES,
  StandardEsgCategory,
} from '../../constants/esgFactors';
import {
  calculateEsgMetrics,
  EsgAiEstimateRaw,
  EsgCalculatedRecord,
  EsgItemInput,
  MaterialBreakdownItem,
  normalizeMaterialBreakdown,
} from '../../utils/esgCalculator';

interface EsgCalibrationDrawerProps {
  item: EsgItemInput;
  record: EsgCalculatedRecord;
  onClose: () => void;
  onSave: (updatedRecord: EsgCalculatedRecord) => void;
}

export const EsgCalibrationDrawer: React.FC<EsgCalibrationDrawerProps> = ({
  item,
  record,
  onClose,
  onSave,
}) => {
  const [itemName, setItemName] = useState(record.estimate.identified_item_name);
  const [category, setCategory] = useState<StandardEsgCategory>(
    record.estimate.standard_category
  );
  const [weightKg, setWeightKg] = useState<number>(
    record.estimate.estimated_weight_kg
  );
  const [conditionGrade, setConditionGrade] = useState<ConditionGrade>(
    record.estimate.condition_grade
  );
  const [parcelSize, setParcelSize] = useState<ParcelSizeType>(
    record.estimate.parcel_size_type
  );
  const [reasoning, setReasoning] = useState(record.estimate.reasoning_summary);

  // Use 0~100 integer percentages for intuitive slider editing
  const buildInitialSliderMap = (
    breakdown: MaterialBreakdownItem[]
  ): Record<MaterialCode, number> => {
    const map = {} as Record<MaterialCode, number>;
    for (const code of MATERIAL_CODES) {
      map[code] = 0;
    }
    for (const entry of breakdown) {
      map[entry.material_code] = Math.round(entry.ratio * 100);
    }
    return map;
  };

  const [materialPercents, setMaterialPercents] = useState<
    Record<MaterialCode, number>
  >(() => buildInitialSliderMap(record.metrics.normalizedBreakdown));

  const rawPercentSum = useMemo(
    () =>
      MATERIAL_CODES.reduce(
        (sum, code) => sum + (Number(materialPercents[code]) || 0),
        0
      ),
    [materialPercents]
  );

  const draftEstimate = useMemo<EsgAiEstimateRaw>(() => {
    const rawList: MaterialBreakdownItem[] = MATERIAL_CODES.filter(
      (code) => (materialPercents[code] || 0) > 0
    ).map((code) => ({
      material_code: code,
      ratio: (materialPercents[code] || 0) / 100,
    }));

    return {
      identified_item_name: itemName.trim() || item.title,
      standard_category: category,
      condition_grade: conditionGrade,
      estimated_weight_kg: Math.max(0.01, Number(weightKg) || 0.01),
      parcel_size_type: parcelSize,
      confidence_level: record.estimate.confidence_level,
      material_breakdown: normalizeMaterialBreakdown(rawList),
      reasoning_summary: reasoning.trim() || record.estimate.reasoning_summary,
    };
  }, [
    itemName,
    item.title,
    category,
    conditionGrade,
    weightKg,
    parcelSize,
    materialPercents,
    reasoning,
    record.estimate.confidence_level,
    record.estimate.reasoning_summary,
  ]);

  const liveMetrics = useMemo(
    () => calculateEsgMetrics(draftEstimate),
    [draftEstimate]
  );

  const handleNormalizeSliders = () => {
    const normalized = liveMetrics.normalizedBreakdown;
    const next = buildInitialSliderMap(normalized);
    // Ensure integer percentages add cleanly to 100
    const activeCodes = normalized.map((n) => n.material_code);
    if (activeCodes.length > 0) {
      const sum = activeCodes.reduce((acc, c) => acc + next[c], 0);
      if (sum !== 100) {
        next[activeCodes[0]] = Math.max(0, next[activeCodes[0]] + (100 - sum));
      }
    }
    setMaterialPercents(next);
  };

  const handleResetToCurrent = () => {
    setItemName(record.estimate.identified_item_name);
    setCategory(record.estimate.standard_category);
    setWeightKg(record.estimate.estimated_weight_kg);
    setConditionGrade(record.estimate.condition_grade);
    setParcelSize(record.estimate.parcel_size_type);
    setReasoning(record.estimate.reasoning_summary);
    setMaterialPercents(buildInitialSliderMap(record.metrics.normalizedBreakdown));
  };

  const handleConfirmSave = () => {
    onSave({
      ...record,
      estimate: draftEstimate,
      metrics: liveMetrics,
      isManuallyAdjusted: true,
      calculatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-[2px] flex justify-end no-print">
      <div className="w-full max-w-2xl bg-paper-card h-full overflow-y-auto shadow-2xl border-l border-paper-border flex flex-col">
        {/* Drawer Header */}
        <div className="sticky top-0 z-10 px-5 py-4 bg-ink text-white flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-terracotta shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">
                人工微調校正（Human-in-the-Loop）
              </h3>
              <p className="text-[11px] text-stone-400 truncate">
                原商品：{item.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-stone-800 transition-colors"
            title="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="p-5 space-y-5 flex-1">
          {/* Source Item Preview + Live Metrics Card */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 p-4 rounded-xl bg-paper border border-paper-border">
            <div className="sm:col-span-4 flex items-center gap-3 sm:flex-col sm:items-start">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-20 h-20 sm:w-full sm:h-32 rounded-lg object-cover border border-paper-border shrink-0"
                />
              ) : (
                <div className="w-20 h-20 sm:w-full sm:h-32 rounded-lg bg-paper-muted border border-paper-border flex items-center justify-center text-xs text-ink-faint shrink-0">
                  無圖片（純文字推估）
                </div>
              )}
              <div className="text-[11px] text-ink-muted space-y-0.5 min-w-0">
                <p className="font-semibold text-ink truncate">{item.site}</p>
                <p className="font-mono text-ink-faint">
                  日期：{item.transactionDate}
                </p>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-csmu-light text-csmu font-bold text-[10px]">
                  <Sparkles className="w-3 h-3" />
                  {record.engineSource === 'openai_gpt4o_mini'
                    ? 'GPT-4o-mini 視覺分析'
                    : '本地規則試算'}
                </span>
              </div>
            </div>

            {/* Real-time Recalculated Output */}
            <div className="sm:col-span-8 flex flex-col justify-between space-y-3">
              <div className="flex items-baseline justify-between border-b border-paper-border pb-2">
                <span className="text-xs font-bold text-ink-muted">
                  即時試算單件總減碳量
                </span>
                <div className="text-right">
                  <span className="font-mono text-2xl font-bold text-csmu">
                    {liveMetrics.totalSavedCo2eKg.toFixed(2)}
                  </span>
                  <span className="text-xs font-mono text-ink-muted ml-1">
                    kg CO2e
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-paper-card border border-paper-border">
                  <p className="text-[10px] text-ink-faint">製造減碳</p>
                  <p className="font-mono text-xs font-bold text-ink mt-0.5">
                    {liveMetrics.manufacturingSavedCo2eKg.toFixed(2)} kg
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-paper-card border border-paper-border">
                  <p className="text-[10px] text-ink-faint">焚化減碳 (100%)</p>
                  <p className="font-mono text-xs font-bold text-terracotta mt-0.5">
                    {liveMetrics.disposalSavedCo2eKg.toFixed(2)} kg
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-paper-card border border-paper-border">
                  <p className="text-[10px] text-ink-faint">物流減碳</p>
                  <p className="font-mono text-xs font-bold text-csmu-accent mt-0.5">
                    {liveMetrics.logisticsSavedCo2eKg.toFixed(2)} kg
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted pt-1">
                <span>
                  節省虛擬水：
                  <strong className="font-mono text-ink ml-1">
                    {liveMetrics.savedWaterLiters.toLocaleString()} L
                  </strong>
                </span>
                <span>
                  省下包材：
                  <strong className="font-mono text-ink ml-1">
                    {liveMetrics.savedPackagingWasteKg.toFixed(2)} kg
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Basic Identification & Weight */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                標準化物品名稱
              </label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs text-ink focus:outline-none focus:border-csmu"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                標準品類
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as StandardEsgCategory)
                }
                className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs font-semibold text-ink focus:outline-none focus:border-csmu"
              >
                {STANDARD_ESG_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Net Weight Control */}
          <div className="p-4 rounded-xl bg-paper border border-paper-border space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-ink flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-csmu" />
                <span>預估物品淨重（kg）</span>
              </label>
              <div className="flex items-center gap-1">
                {[-0.5, -0.1, +0.1, +0.5, +1].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() =>
                      setWeightKg((prev) =>
                        Math.max(0.05, Math.round((prev + delta) * 100) / 100)
                      )
                    }
                    className="px-2 py-0.5 rounded border border-paper-border bg-paper-card hover:border-csmu text-[11px] font-mono text-ink-muted hover:text-csmu"
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={0.01}
                max={200}
                step={0.05}
                value={weightKg}
                onChange={(e) =>
                  setWeightKg(Math.max(0.01, parseFloat(e.target.value) || 0.01))
                }
                className="w-28 px-3 py-2 rounded-lg border border-paper-border bg-paper-card font-mono text-sm font-bold text-ink focus:outline-none focus:border-csmu"
              />
              <input
                type="range"
                min={0.05}
                max={Math.max(10, Math.ceil(weightKg * 1.5))}
                step={0.05}
                value={weightKg}
                onChange={(e) => setWeightKg(parseFloat(e.target.value))}
                className="flex-1 accent-csmu"
              />
            </div>
          </div>

          {/* Condition Grade (Replacement Rate) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-ink">
              成色分級與新品替代率（僅折算製造階段與水足跡，焚化 100% 計入）
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['A', 'B', 'C'] as ConditionGrade[]).map((grade) => {
                const cfg = CONDITION_REPLACEMENT_RATES[grade];
                const active = conditionGrade === grade;
                return (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => setConditionGrade(grade)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-csmu-light border-csmu text-csmu-dark'
                        : 'bg-paper border-paper-border text-ink-muted hover:border-ink-faint'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{cfg.label}</span>
                      <span className="font-mono text-xs font-bold">
                        {Math.round(cfg.rate * 100)}%
                      </span>
                    </div>
                    <p className="text-[11px] opacity-80 mt-1">
                      {cfg.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Parcel Size Type */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-terracotta" />
              <span>校內面交省下之網購包材與物流規模</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(['small', 'large'] as ParcelSizeType[]).map((size) => {
                const cfg = PARCEL_LOGISTICS_SAVINGS[size];
                const active = parcelSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setParcelSize(size)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-terracotta-light border-terracotta text-terracotta-dark'
                        : 'bg-paper border-paper-border text-ink-muted hover:border-ink-faint'
                    }`}
                  >
                    <p className="text-xs font-bold">{cfg.label}</p>
                    <p className="text-[11px] opacity-85 mt-1">
                      {cfg.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8-Material Breakdown Sliders */}
          <div className="p-4 rounded-xl bg-paper border border-paper-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-ink">
                  八大材質組成佔比滑桿
                </h4>
                <p className="text-[11px] text-ink-muted">
                  目前設定總和：
                  <span
                    className={`font-mono font-bold ml-1 ${
                      rawPercentSum === 100
                        ? 'text-csmu'
                        : 'text-terracotta'
                    }`}
                  >
                    {rawPercentSum}%
                  </span>
                  {rawPercentSum !== 100 && '（儲存與即時計算將自動正規化為 100%）'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNormalizeSliders}
                className="px-2.5 py-1 rounded border border-csmu text-csmu bg-csmu-light/70 hover:bg-csmu-light text-[11px] font-bold"
              >
                自動正規化至 100%
              </button>
            </div>

            <div className="space-y-2.5">
              {MATERIAL_FACTOR_LIST.map((mat) => {
                const val = materialPercents[mat.code] || 0;
                const detail = liveMetrics.materialDetails.find(
                  (d) => d.material_code === mat.code
                );
                return (
                  <div
                    key={mat.code}
                    className={`p-2.5 rounded-lg border transition-colors ${
                      val > 0
                        ? 'bg-paper-card border-paper-border'
                        : 'bg-paper-muted/40 border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: mat.color }}
                        />
                        <span className="font-semibold text-ink truncate">
                          {mat.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                        {detail && (
                          <span className="text-ink-muted">
                            {detail.weightKg.toFixed(2)} kg (
                            {(detail.ratio * 100).toFixed(0)}%)
                          </span>
                        )}
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) => {
                            const nextVal = Math.max(
                              0,
                              Math.min(100, parseInt(e.target.value, 10) || 0)
                            );
                            setMaterialPercents((prev) => ({
                              ...prev,
                              [mat.code]: nextVal,
                            }));
                          }}
                          className="w-14 px-1.5 py-0.5 rounded border border-paper-border bg-paper text-right font-bold text-ink"
                        />
                        <span className="text-ink-faint">%</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={val}
                      onChange={(e) =>
                        setMaterialPercents((prev) => ({
                          ...prev,
                          [mat.code]: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full h-1.5 accent-csmu cursor-pointer"
                    />
                    <p className="text-[10px] text-ink-faint mt-1">
                      係數：製造 {MATERIAL_FACTORS[mat.code].manufacturingFactor}{' '}
                      / 焚化 {MATERIAL_FACTORS[mat.code].disposalFactor} kg
                      CO2e/kg・水足跡{' '}
                      {MATERIAL_FACTORS[mat.code].waterFootprintFactor.toLocaleString()}{' '}
                      L/kg
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reasoning Summary */}
          <div>
            <label className="text-xs font-bold text-ink flex items-center gap-1.5 mb-1">
              <Info className="w-3.5 h-3.5 text-ink-muted" />
              <span>重量與材質拆解依據備註</span>
            </label>
            <textarea
              rows={2}
              value={reasoning}
              onChange={(e) => setReasoning(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs text-ink focus:outline-none focus:border-csmu"
            />
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="sticky bottom-0 px-5 py-3.5 bg-paper-card border-t border-paper-border flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetToCurrent}
            className="px-3 py-2 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-bold text-ink-muted flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>還原修改</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-paper-border bg-paper text-xs font-bold text-ink-muted hover:text-ink"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="px-4 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>套用校正並重算總報表</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

