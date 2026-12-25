import {
  CONDITION_REPLACEMENT_RATES,
  CONFIDENCE_UNCERTAINTY_RATES,
  ConditionGrade,
  EQUIVALENCY_BENCHMARKS,
  MATERIAL_CODES,
  MATERIAL_FACTORS,
  MaterialCode,
  PARCEL_LOGISTICS_SAVINGS,
  ParcelSizeType,
  StandardEsgCategory,
  ConfidenceLevel,
  UNIT_PRODUCT_LCA_BENCHMARKS,
  UnitProductLcaCode,
} from '../constants/esgFactors';

export interface MaterialBreakdownItem {
  material_code: MaterialCode;
  ratio: number; // 0 ~ 1, normalized sum = 1.0
}

export interface EsgAiEstimateRaw {
  identified_item_name: string;
  standard_category: StandardEsgCategory;
  condition_grade: ConditionGrade;
  estimated_weight_kg: number;
  parcel_size_type: ParcelSizeType;
  confidence_level: ConfidenceLevel;
  material_breakdown: MaterialBreakdownItem[];
  reasoning_summary: string;
  visual_clues?: string;
  matched_product_lca_code?: UnitProductLcaCode | 'none';
}

export interface EsgMaterialComputed {
  material_code: MaterialCode;
  name: string;
  ratio: number;
  weightKg: number;
  manufacturingCo2eKg: number;
  disposalCo2eKg: number;
  waterLiters: number;
}

export interface EsgMetricsResult {
  methodologyMode: 'unit_product_lca' | 'material_mass_lca';
  unitBenchmarkLabel?: string;
  unitBenchmarkSource?: string;
  normalizedBreakdown: MaterialBreakdownItem[];
  materialDetails: EsgMaterialComputed[];
  replacementRate: number;
  manufacturingSavedCo2eKg: number;
  disposalSavedCo2eKg: number;
  logisticsSavedCo2eKg: number;
  totalSavedCo2eKg: number;
  uncertaintyMargin: number;
  co2eRangeLowKg: number;
  co2eRangeHighKg: number;
  savedWaterLiters: number;
  savedPackagingWasteKg: number;
}

export interface EsgItemInput {
  id: string;
  source: 'platform_sold' | 'platform_active' | 'manual';
  title: string;
  description: string;
  imageUrl?: string;
  extraImageUrls?: string[];
  site: string;
  transactionDate: string; // YYYY-MM-DD
  originalCondition?: string;
  originalCategory?: string;
}

export interface EsgCalculatedRecord {
  itemId: string;
  estimate: EsgAiEstimateRaw;
  metrics: EsgMetricsResult;
  engineSource: 'openai_gpt4o_mini' | 'local_heuristic';
  isManuallyAdjusted: boolean;
  calculatedAt: string;
}

export interface EsgAggregateSummary {
  totalItems: number;
  totalWeightKg: number;
  manufacturingSavedCo2eKg: number;
  disposalSavedCo2eKg: number;
  logisticsSavedCo2eKg: number;
  totalSavedCo2eKg: number;
  co2eRangeLowKg: number;
  co2eRangeHighKg: number;
  savedWaterLiters: number;
  savedPackagingWasteKg: number;
  equivalentTrees: number;
  equivalentPetBottles: number;
  equivalentThsrTrips: number;
  byMaterial: Array<{
    material_code: MaterialCode;
    name: string;
    shortName: string;
    weightKg: number;
    percent: number;
    co2eKg: number;
    color: string;
  }>;
  byCategory: Array<{
    category: StandardEsgCategory;
    count: number;
    weightKg: number;
    co2eKg: number;
    percent: number;
  }>;
}

function round(value: number, decimals = 4): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * 將材質拆解比例正規化，確保加總為 1.0 且僅保留有效 material_code
 */
export function normalizeMaterialBreakdown(
  breakdown: MaterialBreakdownItem[]
): MaterialBreakdownItem[] {
  const merged = new Map<MaterialCode, number>();

  for (const item of breakdown) {
    if (!MATERIAL_CODES.includes(item.material_code)) continue;
    const safeRatio = Number.isFinite(item.ratio) && item.ratio > 0 ? item.ratio : 0;
    if (safeRatio <= 0) continue;
    merged.set(item.material_code, (merged.get(item.material_code) || 0) + safeRatio);
  }

  if (merged.size === 0) {
    return [{ material_code: 'plastic_abs_pp', ratio: 1.0 }];
  }

  const total = Array.from(merged.values()).reduce((sum, v) => sum + v, 0);
  const entries = Array.from(merged.entries()).map(([material_code, val]) => ({
    material_code,
    ratio: round(val / total, 4),
  }));

  // 修正浮點數四捨五入誤差，讓總和嚴格等於 1.0
  const sumExcludingLast = entries
    .slice(0, -1)
    .reduce((sum, item) => sum + item.ratio, 0);
  entries[entries.length - 1].ratio = round(
    Math.max(0.0001, 1 - sumExcludingLast),
    4
  );

  return entries.sort((a, b) => b.ratio - a.ratio);
}

/**
 * 模組二確定性數學計算引擎（所有碳排、水足跡與包材數值一律由程式碼依靜態係數計算）
 */
export function calculateEsgMetrics(estimate: EsgAiEstimateRaw): EsgMetricsResult {
  const weightKg = Math.max(0.01, Number(estimate.estimated_weight_kg) || 0.01);
  const normalizedBreakdown = normalizeMaterialBreakdown(
    estimate.material_breakdown
  );
  const replacementRate =
    CONDITION_REPLACEMENT_RATES[estimate.condition_grade]?.rate ?? 0.8;
  const logistics =
    PARCEL_LOGISTICS_SAVINGS[estimate.parcel_size_type] ??
    PARCEL_LOGISTICS_SAVINGS.small;

  const matchedCode = estimate.matched_product_lca_code;
  const unitBenchmark =
    matchedCode && matchedCode !== 'none' && matchedCode in UNIT_PRODUCT_LCA_BENCHMARKS
      ? UNIT_PRODUCT_LCA_BENCHMARKS[matchedCode]
      : undefined;

  let massManufacturingCo2eKg = 0;
  let disposalSavedCo2eKg = 0;
  let massWaterLiters = 0;

  const materialDetails: EsgMaterialComputed[] = normalizedBreakdown.map(
    (entry) => {
      const factor = MATERIAL_FACTORS[entry.material_code];
      const matWeight = weightKg * entry.ratio;
      const mfgCo2e = matWeight * factor.manufacturingFactor * replacementRate;
      const dispCo2e = matWeight * factor.disposalFactor; // 末端焚化 100% 實際省下，不打折
      const water = matWeight * factor.waterFootprintFactor * replacementRate;

      massManufacturingCo2eKg += mfgCo2e;
      disposalSavedCo2eKg += dispCo2e;
      massWaterLiters += water;

      return {
        material_code: entry.material_code,
        name: factor.name,
        ratio: entry.ratio,
        weightKg: round(matWeight, 4),
        manufacturingCo2eKg: round(mfgCo2e, 4),
        disposalCo2eKg: round(dispCo2e, 4),
        waterLiters: round(water, 2),
      };
    }
  );

  // 混合式 LCA：命中官方單機產品基準時，製造階段碳排與水足跡改採產品級基準 × 成色替代率
  const manufacturingSavedCo2eKg = unitBenchmark
    ? unitBenchmark.manufacturingCo2eKg * replacementRate
    : massManufacturingCo2eKg;
  const savedWaterLiters = unitBenchmark
    ? unitBenchmark.waterFootprintLiters * replacementRate
    : massWaterLiters;

  const logisticsSavedCo2eKg = logistics.logisticsCo2eKg;
  const savedPackagingWasteKg = logistics.packagingWasteKg;
  const totalSavedCo2eKg =
    manufacturingSavedCo2eKg + disposalSavedCo2eKg + logisticsSavedCo2eKg;

  const uncertaintyMargin =
    CONFIDENCE_UNCERTAINTY_RATES[estimate.confidence_level] ?? 0.18;
  const co2eRangeLowKg = totalSavedCo2eKg * (1 - uncertaintyMargin);
  const co2eRangeHighKg = totalSavedCo2eKg * (1 + uncertaintyMargin);

  return {
    methodologyMode: unitBenchmark ? 'unit_product_lca' : 'material_mass_lca',
    unitBenchmarkLabel: unitBenchmark?.label,
    unitBenchmarkSource: unitBenchmark?.source,
    normalizedBreakdown,
    materialDetails,
    replacementRate,
    manufacturingSavedCo2eKg: round(manufacturingSavedCo2eKg, 3),
    disposalSavedCo2eKg: round(disposalSavedCo2eKg, 3),
    logisticsSavedCo2eKg: round(logisticsSavedCo2eKg, 3),
    totalSavedCo2eKg: round(totalSavedCo2eKg, 3),
    uncertaintyMargin,
    co2eRangeLowKg: round(co2eRangeLowKg, 2),
    co2eRangeHighKg: round(co2eRangeHighKg, 2),
    savedWaterLiters: round(savedWaterLiters, 1),
    savedPackagingWasteKg: round(savedPackagingWasteKg, 3),
  };
}

/**
 * 彙整多筆已計算紀錄成總指標、圓餅圖材質分佈、品類長條圖與日常等效換算
 */
export function aggregateEsgSummary(
  records: EsgCalculatedRecord[]
): EsgAggregateSummary {
  let totalWeightKg = 0;
  let manufacturingSavedCo2eKg = 0;
  let disposalSavedCo2eKg = 0;
  let logisticsSavedCo2eKg = 0;
  let totalSavedCo2eKg = 0;
  let co2eRangeLowKg = 0;
  let co2eRangeHighKg = 0;
  let savedWaterLiters = 0;
  let savedPackagingWasteKg = 0;

  const matWeightMap = new Map<MaterialCode, number>();
  const matCo2eMap = new Map<MaterialCode, number>();
  const catMap = new Map<
    StandardEsgCategory,
    { count: number; weightKg: number; co2eKg: number }
  >();

  for (const rec of records) {
    const w = Math.max(0, Number(rec.estimate.estimated_weight_kg) || 0);
    totalWeightKg += w;
    manufacturingSavedCo2eKg += rec.metrics.manufacturingSavedCo2eKg;
    disposalSavedCo2eKg += rec.metrics.disposalSavedCo2eKg;
    logisticsSavedCo2eKg += rec.metrics.logisticsSavedCo2eKg;
    totalSavedCo2eKg += rec.metrics.totalSavedCo2eKg;
    const itemMargin =
      rec.metrics.uncertaintyMargin ??
      CONFIDENCE_UNCERTAINTY_RATES[rec.estimate.confidence_level] ??
      0.18;
    co2eRangeLowKg +=
      rec.metrics.co2eRangeLowKg ?? rec.metrics.totalSavedCo2eKg * (1 - itemMargin);
    co2eRangeHighKg +=
      rec.metrics.co2eRangeHighKg ?? rec.metrics.totalSavedCo2eKg * (1 + itemMargin);
    savedWaterLiters += rec.metrics.savedWaterLiters;
    savedPackagingWasteKg += rec.metrics.savedPackagingWasteKg;

    for (const md of rec.metrics.materialDetails) {
      matWeightMap.set(
        md.material_code,
        (matWeightMap.get(md.material_code) || 0) + md.weightKg
      );
      matCo2eMap.set(
        md.material_code,
        (matCo2eMap.get(md.material_code) || 0) +
          md.manufacturingCo2eKg +
          md.disposalCo2eKg
      );
    }

    const cat = rec.estimate.standard_category;
    const prevCat = catMap.get(cat) || { count: 0, weightKg: 0, co2eKg: 0 };
    catMap.set(cat, {
      count: prevCat.count + 1,
      weightKg: prevCat.weightKg + w,
      co2eKg: prevCat.co2eKg + rec.metrics.totalSavedCo2eKg,
    });
  }

  const byMaterial = MATERIAL_CODES.map((code) => {
    const factor = MATERIAL_FACTORS[code];
    const weightKg = round(matWeightMap.get(code) || 0, 3);
    const co2eKg = round(matCo2eMap.get(code) || 0, 3);
    return {
      material_code: code,
      name: factor.name,
      shortName: factor.shortName,
      weightKg,
      percent: totalWeightKg > 0 ? round((weightKg / totalWeightKg) * 100, 1) : 0,
      co2eKg,
      color: factor.color,
    };
  })
    .filter((m) => m.weightKg > 0)
    .sort((a, b) => b.weightKg - a.weightKg);

  const totalItems = records.length;
  const byCategory = (
    ['3C家電', '服飾織品', '書籍文具', '生活家具', '運動戶外', '其他'] as StandardEsgCategory[]
  )
    .map((category) => {
      const entry = catMap.get(category) || { count: 0, weightKg: 0, co2eKg: 0 };
      return {
        category,
        count: entry.count,
        weightKg: round(entry.weightKg, 2),
        co2eKg: round(entry.co2eKg, 2),
        percent: totalItems > 0 ? round((entry.count / totalItems) * 100, 1) : 0,
      };
    })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.co2eKg - a.co2eKg);

  return {
    totalItems,
    totalWeightKg: round(totalWeightKg, 2),
    manufacturingSavedCo2eKg: round(manufacturingSavedCo2eKg, 2),
    disposalSavedCo2eKg: round(disposalSavedCo2eKg, 2),
    logisticsSavedCo2eKg: round(logisticsSavedCo2eKg, 2),
    totalSavedCo2eKg: round(totalSavedCo2eKg, 2),
    co2eRangeLowKg: round(co2eRangeLowKg, 2),
    co2eRangeHighKg: round(co2eRangeHighKg, 2),
    savedWaterLiters: round(savedWaterLiters, 0),
    savedPackagingWasteKg: round(savedPackagingWasteKg, 2),
    equivalentTrees: round(
      totalSavedCo2eKg / EQUIVALENCY_BENCHMARKS.TREE_ANNUAL_CO2E_KG,
      1
    ),
    equivalentPetBottles: Math.round(
      totalSavedCo2eKg / EQUIVALENCY_BENCHMARKS.PET_BOTTLE_CO2E_KG
    ),
    equivalentThsrTrips: round(
      totalSavedCo2eKg / EQUIVALENCY_BENCHMARKS.THSR_TPE_KHH_CO2E_KG,
      1
    ),
    byMaterial,
    byCategory,
  };
}

/**
 * 本地規則推估引擎（作為尚未設定 OPENAI_API_KEY 時的無縫備援）
 */
export function buildLocalHeuristicEstimate(input: {
  title: string;
  description: string;
  originalCondition?: string;
}): EsgAiEstimateRaw {
  const text = `${input.title} ${input.description}`.toLowerCase();

  // 推估成色分級
  let condition_grade: ConditionGrade = 'B';
  if (
    input.originalCondition === '全新未拆' ||
    input.originalCondition === '九成新' ||
    /全新|未拆|九成新|9成新|9\.5成|近全新/.test(text)
  ) {
    condition_grade = 'A';
  } else if (
    input.originalCondition === '有使用痕跡/畫記' ||
    /六成新|五成新|畫記|破損|刮痕|泛黃|舊/.test(text)
  ) {
    condition_grade = 'C';
  }

  // 1. 小冰箱 / 大型家電（採產品級冰箱 LCA 基準，控制板僅佔 4%）
  if (/冰箱|冷藏/.test(text)) {
    return {
      identified_item_name: '宿舍雙門/單門小冰箱',
      standard_category: '3C家電',
      condition_grade,
      estimated_weight_kg: 22.0,
      parcel_size_type: 'large',
      confidence_level: 'medium',
      matched_product_lca_code: 'mini_fridge_appliance',
      material_breakdown: [
        { material_code: 'metal_steel_iron', ratio: 0.56 },
        { material_code: 'plastic_abs_pp', ratio: 0.32 },
        { material_code: 'metal_aluminum', ratio: 0.08 },
        { material_code: 'electronic_pcba', ratio: 0.04 },
      ],
      reasoning_summary:
        '依台灣市售宿舍 80~100L 小冰箱規格推估淨重 22 kg，製造減碳採 EU JRC / Ecoinvent 冰箱單機 LCA 基準，控制電路板嚴格限制於 4%。',
    };
  }

  // 2. 電風扇 / 循環扇
  if (/風扇|循環扇/.test(text)) {
    return {
      identified_item_name: '桌上型／立式電風扇',
      standard_category: '3C家電',
      condition_grade,
      estimated_weight_kg: 2.8,
      parcel_size_type: 'large',
      confidence_level: 'medium',
      matched_product_lca_code: 'none',
      material_breakdown: [
        { material_code: 'plastic_abs_pp', ratio: 0.62 },
        { material_code: 'metal_steel_iron', ratio: 0.33 },
        { material_code: 'electronic_pcba', ratio: 0.05 },
      ],
      reasoning_summary:
        '參考 12~14 吋家用電風扇推估淨重 2.8 kg，由 ABS 外殼、金屬馬達鐵網與 5% 控制電路構成。',
    };
  }

  // 3. 快煮鍋 / 電鍋 / 吹風機 / 檯燈（物理上限：控制電路板 4%~6%）
  if (/快煮鍋|電鍋|美食鍋|檯燈|台燈|吹風機|除濕機|微波爐/.test(text)) {
    const isLamp = /檯燈|台燈/.test(text);
    const isPot = /快煮鍋|電鍋|美食鍋/.test(text);
    return {
      identified_item_name: isLamp
        ? 'LED 護眼書桌檯燈'
        : isPot
        ? '宿舍多功能電熱快煮鍋'
        : '生活小型家電',
      standard_category: '3C家電',
      condition_grade,
      estimated_weight_kg: isLamp ? 1.3 : isPot ? 1.2 : 1.5,
      parcel_size_type: 'large',
      confidence_level: 'medium',
      matched_product_lca_code: 'none',
      material_breakdown: isPot
        ? [
            { material_code: 'metal_steel_iron', ratio: 0.45 },
            { material_code: 'plastic_abs_pp', ratio: 0.35 },
            { material_code: 'glass_ceramic', ratio: 0.15 },
            { material_code: 'electronic_pcba', ratio: 0.05 },
          ]
        : [
            { material_code: 'plastic_abs_pp', ratio: 0.55 },
            { material_code: 'metal_aluminum', ratio: 0.39 },
            { material_code: 'electronic_pcba', ratio: 0.06 },
          ],
      reasoning_summary:
        '依市售宿舍小家電平均淨重與真實物理拆解結構推估，控制電源板比例嚴格約束於 5%~6%。',
    };
  }

  // 4. 筆電 / 平板 / 耳機 / 觸控筆 / 計算機 / 3C配件（混合式產品級 LCA）
  if (/ipad|筆電|平板|apple pencil|觸控筆|耳機|airpods|鍵盤|滑鼠|螢幕|行動電源|計算機|類紙膜/.test(text)) {
    const isPaperlike = /類紙膜/.test(text) && !/apple pencil|觸控筆/.test(text);
    const matchedLca: UnitProductLcaCode | 'none' = isPaperlike
      ? 'none'
      : /筆電|macbook/.test(text)
      ? 'laptop_ultrabook'
      : /觸控筆|apple pencil/.test(text)
      ? 'stylus_smart_accessory'
      : /airpods|真無線/.test(text)
      ? 'tws_earbuds'
      : /耳機|wh-1000/.test(text)
      ? 'anc_headphones'
      : /計算機/.test(text)
      ? 'scientific_calculator'
      : /螢幕/.test(text)
      ? 'monitor_display'
      : /鍵盤|滑鼠|行動電源/.test(text)
      ? 'smart_keyboard_mouse'
      : /ipad|平板/.test(text)
      ? 'tablet_ipad'
      : 'none';

    const isAccessory = /類紙膜|保護殼|觸控筆|pencil|耳機|滑鼠|計算機/.test(text);
    return {
      identified_item_name: isPaperlike
        ? 'iPad 類紙膜與平板配件組'
        : /觸控筆|pencil/.test(text)
        ? '觸控筆／Apple Pencil'
        : /耳機|airpods/.test(text)
        ? '主動降噪無線藍牙耳機'
        : /計算機/.test(text)
        ? 'CASIO 工程型計算機'
        : '3C 數位裝置與周邊',
      standard_category: '3C家電',
      condition_grade,
      estimated_weight_kg: isAccessory ? 0.25 : 0.95,
      parcel_size_type: 'small',
      confidence_level: 'medium',
      matched_product_lca_code: matchedLca,
      material_breakdown: isPaperlike
        ? [
            { material_code: 'plastic_abs_pp', ratio: 0.7 },
            { material_code: 'wood_paper', ratio: 0.3 },
          ]
        : [
            { material_code: 'plastic_abs_pp', ratio: 0.45 },
            { material_code: 'metal_aluminum', ratio: 0.28 },
            { material_code: 'electronic_pcba', ratio: 0.22 },
            { material_code: 'glass_ceramic', ratio: 0.05 },
          ],
      reasoning_summary:
        matchedLca !== 'none'
          ? '高精密 3C 產品採原廠公開環境報告與 Ecoinvent 產品級 LCA 基準核算製造碳排，避免僅依重量估算而低估晶片與電池碳足跡。'
          : '依台灣市售平板配件淨重基準推估塑膠與紙材組成。',
    };
  }

  // 5. 聽診器 / 醫療器材
  if (/聽診器|littmann|血壓計|扣診槌/.test(text)) {
    return {
      identified_item_name: '臨床醫學聽診器（Littmann 等級）',
      standard_category: '其他',
      condition_grade,
      estimated_weight_kg: 0.22,
      parcel_size_type: 'small',
      confidence_level: 'high',
      material_breakdown: [
        { material_code: 'metal_steel_iron', ratio: 0.55 },
        { material_code: 'plastic_abs_pp', ratio: 0.45 },
      ],
      reasoning_summary:
        '依 Littmann Classic III 等臨床聽診器標準重量約 220g 推估，主要由不鏽鋼聽頭耳管與醫療級彈性軟管組成。',
    };
  }

  // 6. 實驗衣 / 白袍 / 刷手服 / 服飾
  if (/實驗衣|白袍|刷手服|外套|衣服|帽t|棉t|毛巾|床包|被套|枕頭/.test(text)) {
    const isBedding = /床包|被套|枕頭|棉被/.test(text);
    return {
      identified_item_name: /實驗衣|白袍/.test(text)
        ? '醫學院標準白色實驗衣／白袍'
        : isBedding
        ? '宿舍寢具織品組'
        : '校園二手服飾織品',
      standard_category: '服飾織品',
      condition_grade,
      estimated_weight_kg: isBedding ? 1.3 : 0.45,
      parcel_size_type: isBedding ? 'large' : 'small',
      confidence_level: 'high',
      material_breakdown: [
        { material_code: 'textile_cotton', ratio: 0.65 },
        { material_code: 'textile_synthetic', ratio: 0.35 },
      ],
      reasoning_summary:
        '依醫學院常用 65/35 棉聚酯混紡實驗衣及寢具標準克重推估淨重與棉化纖配比。',
    };
  }

  // 7. 教科書 / 原文書 / 參考書 / 小說 / 漂書 / 講義
  if (/圖譜|解剖|生物|化學|藥理|病理|國考|原文書|課本|教科書|書籍|小說|多益|檢定|筆記|講義|漂書/.test(text)) {
    const isHeavyAtlas = /圖譜|netter|原文書|campbell|解剖|病理|內科學/.test(text);
    return {
      identified_item_name: isHeavyAtlas
        ? '精裝醫學原文教科書／圖譜'
        : '大專教科書／課外二手書',
      standard_category: '書籍文具',
      condition_grade,
      estimated_weight_kg: isHeavyAtlas ? 1.85 : 0.65,
      parcel_size_type: 'small',
      confidence_level: 'high',
      material_breakdown: [
        { material_code: 'wood_paper', ratio: 0.96 },
        { material_code: 'plastic_abs_pp', ratio: 0.04 },
      ],
      reasoning_summary:
        '依大專精裝原文書（約 1.5~2.2 kg）或一般平裝書（約 0.65 kg）推估，紙張佔 96%、封面護膜佔 4%。',
    };
  }

  // 8. 宿舍家具 / 床墊 / 收納盒 / 衣架 / 層架
  if (/床墊|收納|衣架|層架|鞋架|書架|椅子|桌子|懶骨頭/.test(text)) {
    const isMattress = /床墊/.test(text);
    return {
      identified_item_name: isMattress
        ? '宿舍單人記憶床墊'
        : '宿舍生活收納家具用品',
      standard_category: '生活家具',
      condition_grade,
      estimated_weight_kg: isMattress ? 4.5 : 1.35,
      parcel_size_type: 'large',
      confidence_level: 'medium',
      material_breakdown: isMattress
        ? [
            { material_code: 'textile_synthetic', ratio: 0.6 },
            { material_code: 'plastic_abs_pp', ratio: 0.25 },
            { material_code: 'textile_cotton', ratio: 0.15 },
          ]
        : [
            { material_code: 'plastic_abs_pp', ratio: 0.7 },
            { material_code: 'metal_steel_iron', ratio: 0.2 },
            { material_code: 'wood_paper', ratio: 0.1 },
          ],
      reasoning_summary:
        '依宿舍常見單人床墊或大型塑膠／金屬收納架規格推估淨重與主要結構材質比例。',
    };
  }

  // 9. 保溫杯 / 餐具 / 玻璃瓶 / 保養品 / 彩妝
  if (/保溫杯|水壺|馬克杯|玻璃|陶瓷|碗|保養|化妝|精華|防曬|乳液/.test(text)) {
    const isGlass = /玻璃|陶瓷|馬克杯|精華/.test(text);
    return {
      identified_item_name: isGlass ? '玻璃／陶瓷日常器皿' : '隨行杯／日常保養用品',
      standard_category: '其他',
      condition_grade,
      estimated_weight_kg: 0.35,
      parcel_size_type: 'small',
      confidence_level: 'medium',
      material_breakdown: isGlass
        ? [
            { material_code: 'glass_ceramic', ratio: 0.85 },
            { material_code: 'plastic_abs_pp', ratio: 0.15 },
          ]
        : [
            { material_code: 'metal_steel_iron', ratio: 0.55 },
            { material_code: 'plastic_abs_pp', ratio: 0.45 },
          ],
      reasoning_summary:
        '依常見 350~500ml 器皿與瓶罐淨重推估約 0.35 kg，主要為玻璃陶瓷或不鏽鋼與塑膠瓶蓋。',
    };
  }

  // 10. 運動戶外
  if (/球拍|瑜珈|瑜伽|啞鈴|腳踏車|單車|滑板|露營|運動/.test(text)) {
    return {
      identified_item_name: '校園運動戶外器材',
      standard_category: '運動戶外',
      condition_grade,
      estimated_weight_kg: 1.5,
      parcel_size_type: 'large',
      confidence_level: 'medium',
      material_breakdown: [
        { material_code: 'metal_aluminum', ratio: 0.4 },
        { material_code: 'plastic_abs_pp', ratio: 0.35 },
        { material_code: 'textile_synthetic', ratio: 0.25 },
      ],
      reasoning_summary:
        '依常見運動器材平均重量推估 1.5 kg，由輕合金骨架、高強度塑膠與化纖握把／配件組成。',
    };
  }

  // 預設一般生活二手物品
  return {
    identified_item_name: input.title.slice(0, 24) || '校園二手生活物品',
    standard_category: '其他',
    condition_grade,
    estimated_weight_kg: 0.6,
    parcel_size_type: 'small',
    confidence_level: 'low',
    material_breakdown: [
      { material_code: 'plastic_abs_pp', ratio: 0.6 },
      { material_code: 'wood_paper', ratio: 0.25 },
      { material_code: 'metal_steel_iron', ratio: 0.15 },
    ],
    reasoning_summary:
      '依商品文字描述保守推估淨重 0.6 kg 及複合生活材質佔比，建議管理者於微調抽屜檢視校正。',
  };
}

