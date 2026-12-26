/**
 * Vercel Serverless Function: 高解析度視覺鑑定 + 混合式 LCA (Hybrid LCA) 減廢減碳計算引擎
 * 注意：此檔為完全獨立零外部相對匯入（Self-contained），避免 Vercel ESM Runtime 發生 ERR_MODULE_NOT_FOUND。
 */

type MaterialCode =
  | 'plastic_abs_pp'
  | 'textile_cotton'
  | 'textile_synthetic'
  | 'metal_steel_iron'
  | 'metal_aluminum'
  | 'wood_paper'
  | 'electronic_pcba'
  | 'glass_ceramic';

type StandardEsgCategory =
  | '3C家電'
  | '服飾織品'
  | '書籍文具'
  | '生活家具'
  | '運動戶外'
  | '其他';

type ConditionGrade = 'A' | 'B' | 'C';
type ParcelSizeType = 'small' | 'large';
type ConfidenceLevel = 'high' | 'medium' | 'low';

type UnitProductLcaCode =
  | 'laptop_ultrabook'
  | 'tablet_ipad'
  | 'smartphone'
  | 'monitor_display'
  | 'anc_headphones'
  | 'tws_earbuds'
  | 'stylus_smart_accessory'
  | 'smart_keyboard_mouse'
  | 'scientific_calculator'
  | 'mini_fridge_appliance';

const MATERIAL_CODES: MaterialCode[] = [
  'plastic_abs_pp',
  'textile_cotton',
  'textile_synthetic',
  'metal_steel_iron',
  'metal_aluminum',
  'wood_paper',
  'electronic_pcba',
  'glass_ceramic',
];

const STANDARD_ESG_CATEGORIES: StandardEsgCategory[] = [
  '3C家電',
  '服飾織品',
  '書籍文具',
  '生活家具',
  '運動戶外',
  '其他',
];

const UNIT_PRODUCT_LCA_ENUM: Array<UnitProductLcaCode | 'none'> = [
  'none',
  'laptop_ultrabook',
  'tablet_ipad',
  'smartphone',
  'monitor_display',
  'anc_headphones',
  'tws_earbuds',
  'stylus_smart_accessory',
  'smart_keyboard_mouse',
  'scientific_calculator',
  'mini_fridge_appliance',
];

const MATERIAL_FACTORS: Record<
  MaterialCode,
  {
    name: string;
    manufacturingFactor: number;
    disposalFactor: number;
    waterFootprintFactor: number;
  }
> = {
  plastic_abs_pp: {
    name: '一般塑膠 ABS/PP/PE',
    manufacturingFactor: 3.1,
    disposalFactor: 2.75,
    waterFootprintFactor: 180,
  },
  textile_cotton: {
    name: '天然棉質紡織品',
    manufacturingFactor: 8.5,
    disposalFactor: 1.45,
    waterFootprintFactor: 10000,
  },
  textile_synthetic: {
    name: '化纖聚酯紡織品',
    manufacturingFactor: 6.4,
    disposalFactor: 2.4,
    waterFootprintFactor: 60,
  },
  metal_steel_iron: {
    name: '鋼鐵與合金金屬',
    manufacturingFactor: 2.1,
    disposalFactor: 0.02,
    waterFootprintFactor: 40,
  },
  metal_aluminum: {
    name: '鋁製品與輕合金',
    manufacturingFactor: 9.2,
    disposalFactor: 0.02,
    waterFootprintFactor: 120,
  },
  wood_paper: {
    name: '木竹製品與紙類書籍',
    manufacturingFactor: 1.15,
    disposalFactor: 0.05,
    waterFootprintFactor: 320,
  },
  electronic_pcba: {
    name: '電子元件與電路板 3C/小家電',
    manufacturingFactor: 28.5,
    disposalFactor: 1.8,
    waterFootprintFactor: 650,
  },
  glass_ceramic: {
    name: '玻璃與陶瓷器皿',
    manufacturingFactor: 0.95,
    disposalFactor: 0.01,
    waterFootprintFactor: 25,
  },
};

const UNIT_PRODUCT_LCA_BENCHMARKS: Record<
  UnitProductLcaCode,
  {
    label: string;
    manufacturingCo2eKg: number;
    waterFootprintLiters: number;
    source: string;
  }
> = {
  laptop_ultrabook: {
    label: '筆記型電腦（Laptop / MacBook）',
    manufacturingCo2eKg: 185.0,
    waterFootprintLiters: 12000,
    source: 'Apple MacBook Air / Dell Latitude Product Environmental Report 2024',
  },
  tablet_ipad: {
    label: '平板電腦（iPad / Tablet）',
    manufacturingCo2eKg: 75.0,
    waterFootprintLiters: 5200,
    source: 'Apple iPad Product Environmental Report 2024',
  },
  smartphone: {
    label: '智慧型手機（Smartphone）',
    manufacturingCo2eKg: 62.0,
    waterFootprintLiters: 4500,
    source: 'Apple iPhone / Fairphone LCA Report 2024',
  },
  monitor_display: {
    label: '電腦顯示器 / 螢幕（24–27 吋）',
    manufacturingCo2eKg: 210.0,
    waterFootprintLiters: 9500,
    source: 'Dell UltraSharp / Ecoinvent 3.8 LCD Display LCA',
  },
  anc_headphones: {
    label: '頭戴式主動降噪藍牙耳機',
    manufacturingCo2eKg: 22.0,
    waterFootprintLiters: 1100,
    source: 'Sony / Apple Over-Ear Audio LCA & Ecoinvent 3.8',
  },
  tws_earbuds: {
    label: '真無線藍牙耳機（TWS / AirPods）',
    manufacturingCo2eKg: 11.5,
    waterFootprintLiters: 650,
    source: 'Apple AirPods / Fraunhofer Audio Electronics LCA',
  },
  stylus_smart_accessory: {
    label: '觸控筆 / 智慧穿戴配件（Apple Pencil / 手錶）',
    manufacturingCo2eKg: 14.0,
    waterFootprintLiters: 700,
    source: 'Apple Pencil / Watch Environmental Report',
  },
  smart_keyboard_mouse: {
    label: '無線鍵盤 / 滑鼠 / 行動電源',
    manufacturingCo2eKg: 16.5,
    waterFootprintLiters: 850,
    source: 'Logitech Carbon Clarity / Ecoinvent 3.8',
  },
  scientific_calculator: {
    label: '工程型計算機 / 電子辭典',
    manufacturingCo2eKg: 9.5,
    waterFootprintLiters: 420,
    source: 'Ecoinvent 3.8 Small Consumer Electronics LCA',
  },
  mini_fridge_appliance: {
    label: '宿舍單門 / 雙門小冰箱（80–120L）',
    manufacturingCo2eKg: 145.0,
    waterFootprintLiters: 4800,
    source: 'EU JRC / Ecoinvent 3.8 Domestic Refrigerator LCA（含壓縮機與隔熱層）',
  },
};

const CONDITION_RATES: Record<ConditionGrade, number> = {
  A: 1.0,
  B: 0.8,
  C: 0.55,
};

const CONFIDENCE_UNCERTAINTY: Record<ConfidenceLevel, number> = {
  high: 0.12,
  medium: 0.18,
  low: 0.25,
};

const PARCEL_SAVINGS: Record<
  ParcelSizeType,
  { logisticsCo2eKg: number; packagingWasteKg: number }
> = {
  small: { logisticsCo2eKg: 0.45, packagingWasteKg: 0.12 },
  large: { logisticsCo2eKg: 1.35, packagingWasteKg: 0.48 },
};

export const ESG_JSON_SCHEMA = {
  name: 'esg_item_analysis_v2',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'identified_item_name',
      'standard_category',
      'condition_grade',
      'estimated_weight_kg',
      'parcel_size_type',
      'confidence_level',
      'matched_product_lca_code',
      'material_breakdown',
      'visual_clues',
      'reasoning_summary',
    ],
    properties: {
      identified_item_name: {
        type: 'string',
        description: '標準化繁體中文物品名稱（盡量包含從圖片辨識出的品牌、型號或尺寸規格）',
      },
      standard_category: {
        type: 'string',
        enum: STANDARD_ESG_CATEGORIES,
      },
      condition_grade: {
        type: 'string',
        enum: ['A', 'B', 'C'],
        description: 'A=九成新以上或全新未拆、B=七至八成新、C=六成新以下或有明顯磨損畫記',
      },
      estimated_weight_kg: {
        type: 'number',
        description: '結合圖片比例參照物與台灣市售真實淨重推估（單位：公斤，正數）',
      },
      parcel_size_type: {
        type: 'string',
        enum: ['small', 'large'],
        description: 'small=超商取貨小型包裹，large=需宅配大型紙箱與防撞包材',
      },
      confidence_level: {
        type: 'string',
        enum: ['high', 'medium', 'low'],
      },
      matched_product_lca_code: {
        type: 'string',
        enum: UNIT_PRODUCT_LCA_ENUM,
        description:
          '若商品明確屬於高精密 3C 或壓縮機冰箱品類則填入對應官方單機 LCA 代碼，否則一律填 none',
      },
      material_breakdown: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['material_code', 'ratio'],
          properties: {
            material_code: {
              type: 'string',
              enum: MATERIAL_CODES,
            },
            ratio: {
              type: 'number',
              description: '0~1 之間佔比，加總必須等於 1.0',
            },
          },
        },
      },
      visual_clues: {
        type: 'string',
        description:
          '詳細繁體中文描述從高解析圖片中實際觀察到的視覺證據：品牌/型號字樣、背景比例參照物、外觀新舊磨損/刮痕狀態、外殼與結構材質光澤紋理（若無圖片則說明依文字規格判讀）',
      },
      reasoning_summary: {
        type: 'string',
        description: '精簡專業的一至兩句繁體中文總結淨重、材質拆解與 LCA 基準選用依據',
      },
    },
  },
} as const;

const SYSTEM_PROMPT = `你是台灣校園循環經濟平台「拾物所」的首席 LCA（生命週期評估）視覺鑑定與材質工程專家。
請仔細檢視高解析度二手商品圖片（若有）與名稱描述，進行高度寫實、保守且符合真實物理結構的評估，嚴禁灌水高估。

【一、仔細檢視圖片的視覺鑑定步驟（寫入 visual_clues）】
1. 品牌與型號辨識：仔細閱讀圖片中的品牌標誌、機身型號、書封書名／版次、包裝文字。
2. 比例與體積參照：觀察背景參照物（磁磚、書桌、手掌、A4 紙、電源線、衣架、書脊厚度）推斷實體尺寸與精準淨重（kg）。
3. 表面材質紋理：辨識金屬拉絲／烤漆、霧面或亮面 ABS 塑膠、棉質或聚酯布料、玻璃陶瓷、厚紙精裝書等真實材質。
4. 成色磨損檢查：檢視是否有包裝膜、邊角折痕、刮傷、氧化發黃、書頁畫記等外觀跡象，客觀判斷 A / B / C 級。

【二、嚴格物理材質比例約束（極重要，防止系統性誤差）】
material_breakdown 僅能使用以下 8 個代碼，且所有 ratio 加總必須為 1.0：
- plastic_abs_pp（一般塑膠 ABS/PP/PE）
- textile_cotton（天然棉質紡織品）
- textile_synthetic（化纖聚酯紡織品）
- metal_steel_iron（鋼鐵與合金金屬）
- metal_aluminum（鋁製品與輕合金）
- wood_paper（木竹製品與紙類書籍）
- electronic_pcba（電子元件與電路板）
- glass_ceramic（玻璃與陶瓷器皿）

⚠️ 物理常識上限規則：
- 大家電與一般小家電（冰箱、電風扇、檯燈、快煮鍋、吹風機、熱水壺）：真正電路板（electronic_pcba）僅佔總重量 **2%～8%**（0.02～0.08），絕不可填 20%～35%！其餘應如實分配給鋼鐵外殼／馬達（metal_steel_iron）、塑膠外殼（plastic_abs_pp）、鋁散熱片（metal_aluminum）或玻璃層板（glass_ceramic）。
- 書籍／教科書：紙張木竹（wood_paper）佔 **92%～98%**，書封護膜塑膠僅 2%～8%；精裝醫學大書約 1.2～2.4 kg，一般平裝書約 0.35～0.7 kg。
- 實驗衣／服飾／寢具：依布料垂墜與成分說明合理區分棉（textile_cotton）與化纖（textile_synthetic）。
- 精密 3C（耳機、手機、平板、筆電、觸控筆、計算機）：依實際拆機重量配置外殼（鋁/塑膠）、玻璃螢幕與內部主機板/電池模組（electronic_pcba 約 15%～35%）。

【三、混合式 LCA：產品級基準配對規則（matched_product_lca_code）】
以下 10 類高精密 3C 或壓縮機家電因晶片／電池／冷媒製造碳排遠非純重量可反映，若商品明確屬於其中之一，請務必精準填入對應代碼，其他一般商品一律填 "none"：
- laptop_ultrabook：筆記型電腦、MacBook
- tablet_ipad：iPad、平板電腦
- smartphone：智慧型手機
- monitor_display：24～27 吋電腦螢幕
- anc_headphones：頭戴式藍牙降噪耳機（如 Sony WH-1000XM 系列、Bose、AirPods Max）
- tws_earbuds：真無線藍牙耳機（AirPods、耳道式藍牙耳機）
- stylus_smart_accessory：Apple Pencil、觸控筆、智慧手錶／手環
- smart_keyboard_mouse：機械鍵盤、藍牙鍵盤滑鼠、行動電源
- scientific_calculator：工程計算機（如 CASIO fx-991）、電子辭典
- mini_fridge_appliance：宿舍單門／雙門小冰箱（約 80～120L）
- none：非屬上述 10 類的所有商品（書籍、衣物、檯燈、電風扇、家具、快煮鍋、聽診器、清潔日用品、運動用品、票券公仔等）`;

function round(value: number, decimals = 4): number {
  const f = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * f) / f;
}

function isValidImageUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
}

function normalizeBreakdown(
  raw: Array<{ material_code: MaterialCode; ratio: number }>
): Array<{ material_code: MaterialCode; ratio: number }> {
  const merged = new Map<MaterialCode, number>();
  for (const item of raw) {
    if (!MATERIAL_CODES.includes(item.material_code)) continue;
    const r = Number.isFinite(item.ratio) && item.ratio > 0 ? item.ratio : 0;
    if (r <= 0) continue;
    merged.set(item.material_code, (merged.get(item.material_code) || 0) + r);
  }
  if (merged.size === 0) {
    return [{ material_code: 'plastic_abs_pp', ratio: 1.0 }];
  }
  const total = Array.from(merged.values()).reduce((s, v) => s + v, 0);
  const entries = Array.from(merged.entries()).map(([material_code, val]) => ({
    material_code,
    ratio: round(val / total, 4),
  }));
  const sumExcl = entries.slice(0, -1).reduce((s, i) => s + i.ratio, 0);
  entries[entries.length - 1].ratio = round(Math.max(0.0001, 1 - sumExcl), 4);
  return entries.sort((a, b) => b.ratio - a.ratio);
}

function computeHybridMetrics(estimate: {
  condition_grade: ConditionGrade;
  estimated_weight_kg: number;
  parcel_size_type: ParcelSizeType;
  confidence_level: ConfidenceLevel;
  matched_product_lca_code: UnitProductLcaCode | 'none';
  material_breakdown: Array<{ material_code: MaterialCode; ratio: number }>;
}) {
  const weightKg = Math.max(0.01, Number(estimate.estimated_weight_kg) || 0.01);
  const normalizedBreakdown = normalizeBreakdown(estimate.material_breakdown);
  const replacementRate = CONDITION_RATES[estimate.condition_grade] ?? 0.8;
  const logistics = PARCEL_SAVINGS[estimate.parcel_size_type] ?? PARCEL_SAVINGS.small;

  const matched = estimate.matched_product_lca_code;
  const unitBenchmark =
    matched !== 'none' && matched in UNIT_PRODUCT_LCA_BENCHMARKS
      ? UNIT_PRODUCT_LCA_BENCHMARKS[matched]
      : undefined;

  let massMfg = 0;
  let disposal = 0;
  let massWater = 0;

  const materialDetails = normalizedBreakdown.map((entry) => {
    const factor = MATERIAL_FACTORS[entry.material_code];
    const matWeight = weightKg * entry.ratio;
    const mfgCo2e = matWeight * factor.manufacturingFactor * replacementRate;
    const dispCo2e = matWeight * factor.disposalFactor;
    const water = matWeight * factor.waterFootprintFactor * replacementRate;
    massMfg += mfgCo2e;
    disposal += dispCo2e;
    massWater += water;

    return {
      material_code: entry.material_code,
      name: factor.name,
      ratio: entry.ratio,
      weightKg: round(matWeight, 4),
      manufacturingCo2eKg: round(mfgCo2e, 4),
      disposalCo2eKg: round(dispCo2e, 4),
      waterLiters: round(water, 2),
    };
  });

  const manufacturingSavedCo2eKg = unitBenchmark
    ? unitBenchmark.manufacturingCo2eKg * replacementRate
    : massMfg;
  const savedWaterLiters = unitBenchmark
    ? unitBenchmark.waterFootprintLiters * replacementRate
    : massWater;
  const logisticsSavedCo2eKg = logistics.logisticsCo2eKg;
  const savedPackagingWasteKg = logistics.packagingWasteKg;
  const totalSavedCo2eKg = manufacturingSavedCo2eKg + disposal + logisticsSavedCo2eKg;
  const uncertaintyMargin = CONFIDENCE_UNCERTAINTY[estimate.confidence_level] ?? 0.18;

  return {
    methodologyMode: unitBenchmark ? ('unit_product_lca' as const) : ('material_mass_lca' as const),
    unitBenchmarkLabel: unitBenchmark?.label,
    unitBenchmarkSource: unitBenchmark?.source,
    normalizedBreakdown,
    materialDetails,
    replacementRate,
    manufacturingSavedCo2eKg: round(manufacturingSavedCo2eKg, 3),
    disposalSavedCo2eKg: round(disposal, 3),
    logisticsSavedCo2eKg: round(logisticsSavedCo2eKg, 3),
    totalSavedCo2eKg: round(totalSavedCo2eKg, 3),
    uncertaintyMargin,
    co2eRangeLowKg: round(totalSavedCo2eKg * (1 - uncertaintyMargin), 2),
    co2eRangeHighKg: round(totalSavedCo2eKg * (1 + uncertaintyMargin), 2),
    savedWaterLiters: round(savedWaterLiters, 1),
    savedPackagingWasteKg: round(savedPackagingWasteKg, 3),
  };
}

export async function runOpenAiEsgEstimation(payload: {
  imageUrl?: string;
  extraImageUrls?: string[];
  title: string;
  description: string;
  apiKey?: string;
}) {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  const apiKey = payload.apiKey || env?.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      ok: true as const,
      fallback: true as const,
      reason: 'OPENAI_API_KEY 未設定，已切換本地規則試算',
    };
  }

  const modelName = env?.OPENAI_ESG_MODEL || 'gpt-4o-mini';

  const userContent: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: `商品名稱：${payload.title}\n商品描述：${payload.description || '（無額外描述）'}\n\n請仔細檢視商品圖片的細節（品牌型號、尺寸參照、新舊磨損與材質紋理），完成嚴謹的物理重量推估、8 大材質拆解與產品級 LCA 配對。`,
    },
  ];

  const allUrls = [payload.imageUrl, ...(payload.extraImageUrls || [])]
    .filter((u): u is string => isValidImageUrl(u))
    .slice(0, 2);

  for (const url of allUrls) {
    userContent.push({
      type: 'image_url',
      image_url: {
        url: url.trim(),
        detail: 'high',
      },
    });
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName,
      temperature: 0.1,
      response_format: {
        type: 'json_schema',
        json_schema: ESG_JSON_SCHEMA,
      },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`OpenAI API error (${response.status}): ${errText.slice(0, 240)}`);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenAI API returned empty content');
  }

  const parsed = JSON.parse(content) as Record<string, unknown>;

  const rawCode = String(parsed.matched_product_lca_code || 'none');
  const matchedCode: UnitProductLcaCode | 'none' = UNIT_PRODUCT_LCA_ENUM.includes(
    rawCode as UnitProductLcaCode | 'none'
  )
    ? (rawCode as UnitProductLcaCode | 'none')
    : 'none';

  const rawCat = String(parsed.standard_category || '其他');
  const standardCategory: StandardEsgCategory = STANDARD_ESG_CATEGORIES.includes(
    rawCat as StandardEsgCategory
  )
    ? (rawCat as StandardEsgCategory)
    : '其他';

  const rawCond = String(parsed.condition_grade || 'B');
  const conditionGrade: ConditionGrade =
    rawCond === 'A' || rawCond === 'B' || rawCond === 'C' ? rawCond : 'B';

  const rawParcel = String(parsed.parcel_size_type || 'small');
  const parcelSize: ParcelSizeType = rawParcel === 'large' ? 'large' : 'small';

  const rawConf = String(parsed.confidence_level || 'medium');
  const confidenceLevel: ConfidenceLevel =
    rawConf === 'high' || rawConf === 'medium' || rawConf === 'low' ? rawConf : 'medium';

  const sanitizedEstimate = {
    identified_item_name:
      String(parsed.identified_item_name || payload.title).trim() || payload.title,
    standard_category: standardCategory,
    condition_grade: conditionGrade,
    estimated_weight_kg: Math.max(
      0.01,
      Math.min(200, Number(parsed.estimated_weight_kg) || 0.5)
    ),
    parcel_size_type: parcelSize,
    confidence_level: confidenceLevel,
    matched_product_lca_code: matchedCode,
    material_breakdown: normalizeBreakdown(
      Array.isArray(parsed.material_breakdown)
        ? (parsed.material_breakdown as Array<{ material_code: MaterialCode; ratio: number }>)
        : []
    ),
    visual_clues: String(
      parsed.visual_clues || '已依商品圖片與描述完成外觀與結構判讀。'
    ).trim(),
    reasoning_summary: String(
      parsed.reasoning_summary || '依高解析度視覺鑑定與靜態 LCA 係數完成核算。'
    ).trim(),
  };

  const metrics = computeHybridMetrics(sanitizedEstimate);

  return {
    ok: true as const,
    fallback: false as const,
    engineSource: 'openai_gpt4o_mini' as const,
    estimate: sanitizedEstimate,
    metrics,
  };
}

function isAllowedOrigin(headers?: Record<string, string | string[] | undefined>): boolean {
  if (!headers) return false;
  const fetchSite = headers['sec-fetch-site'];
  if (fetchSite === 'same-origin') return true;
  const originRaw = headers.origin || headers.referer || '';
  const source = Array.isArray(originRaw) ? originRaw[0] : originRaw;
  if (!source) return false;
  try {
    const host = new URL(source).hostname.toLowerCase();
    return (
      host === 'pickertw.com' ||
      host.endsWith('.pickertw.com') ||
      host.endsWith('.vercel.app') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export default async function handler(
  req: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string | string[] | undefined>;
  },
  res: {
    status: (code: number) => { json: (data: unknown) => void };
    setHeader?: (name: string, value: string) => void;
  }
) {
  if (req.method === 'OPTIONS') {
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }
  if (!isAllowedOrigin(req.headers)) {
    return res.status(403).json({ ok: false, error: 'Forbidden origin' });
  }

  try {
    const body =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as Record<string, unknown>)
        : ((req.body || {}) as Record<string, unknown>);

    const title = String(body.title || '').trim().slice(0, 200);
    const description = String(body.description || '').trim().slice(0, 2000);
    const imageUrl =
      typeof body.imageUrl === 'string' ? body.imageUrl.trim() : undefined;
    const extraImageUrls = Array.isArray(body.extraImageUrls)
      ? body.extraImageUrls.filter((u): u is string => typeof u === 'string')
      : undefined;

    if (!title) {
      return res.status(400).json({ ok: false, error: '缺少商品名稱 (title)' });
    }

    const result = await runOpenAiEsgEstimation({
      title,
      description,
      imageUrl,
      extraImageUrls,
    });

    return res.status(200).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return res.status(200).json({
      ok: true,
      fallback: true,
      reason: message,
    });
  }
}
