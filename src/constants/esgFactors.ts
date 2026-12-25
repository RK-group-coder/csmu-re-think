export type MaterialCode =
  | 'plastic_abs_pp'
  | 'textile_cotton'
  | 'textile_synthetic'
  | 'metal_steel_iron'
  | 'metal_aluminum'
  | 'wood_paper'
  | 'electronic_pcba'
  | 'glass_ceramic';

export type StandardEsgCategory =
  | '3C家電'
  | '服飾織品'
  | '書籍文具'
  | '生活家具'
  | '運動戶外'
  | '其他';

export type ConditionGrade = 'A' | 'B' | 'C';
export type ParcelSizeType = 'small' | 'large';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface MaterialFactor {
  code: MaterialCode;
  name: string;
  shortName: string;
  manufacturingFactor: number; // kg CO2e / kg
  disposalFactor: number; // kg CO2e / kg (incineration)
  waterFootprintFactor: number; // liters / kg
  source: string;
  color: string;
}

export const MATERIAL_CODES: MaterialCode[] = [
  'plastic_abs_pp',
  'textile_cotton',
  'textile_synthetic',
  'metal_steel_iron',
  'metal_aluminum',
  'wood_paper',
  'electronic_pcba',
  'glass_ceramic',
];

export const STANDARD_ESG_CATEGORIES: StandardEsgCategory[] = [
  '3C家電',
  '服飾織品',
  '書籍文具',
  '生活家具',
  '運動戶外',
  '其他',
];

/**
 * 模組一：內建靜態碳足跡與水足跡係數常數表
 * 所有減碳與水足跡運算皆以此靜態係數為確定性依據，不交由 AI 憑空推估排放數字。
 */
export const MATERIAL_FACTORS: Record<MaterialCode, MaterialFactor> = {
  plastic_abs_pp: {
    code: 'plastic_abs_pp',
    name: '一般塑膠 ABS/PP/PE',
    shortName: '一般塑膠',
    manufacturingFactor: 3.1,
    disposalFactor: 2.75,
    waterFootprintFactor: 180,
    source: '台灣環境部產品碳足跡資料庫 / IPCC',
    color: '#C85A28',
  },
  textile_cotton: {
    code: 'textile_cotton',
    name: '天然棉質紡織品',
    shortName: '天然棉織品',
    manufacturingFactor: 8.5,
    disposalFactor: 1.45,
    waterFootprintFactor: 10000,
    source: 'Water Footprint Network / 環境部紡織品LCA',
    color: '#2C7A62',
  },
  textile_synthetic: {
    code: 'textile_synthetic',
    name: '化纖聚酯紡織品',
    shortName: '化纖織品',
    manufacturingFactor: 6.4,
    disposalFactor: 2.4,
    waterFootprintFactor: 60,
    source: 'WRAP Textiles LCA / IPCC',
    color: '#6E8B74',
  },
  metal_steel_iron: {
    code: 'metal_steel_iron',
    name: '鋼鐵與合金金屬',
    shortName: '鋼鐵金屬',
    manufacturingFactor: 2.1,
    disposalFactor: 0.02,
    waterFootprintFactor: 40,
    source: 'World Steel Association / 環境部金屬係數',
    color: '#4A5568',
  },
  metal_aluminum: {
    code: 'metal_aluminum',
    name: '鋁製品與輕合金',
    shortName: '鋁與輕合金',
    manufacturingFactor: 9.2,
    disposalFactor: 0.02,
    waterFootprintFactor: 120,
    source: 'IAI 國際鋁業協會',
    color: '#7A8C99',
  },
  wood_paper: {
    code: 'wood_paper',
    name: '木竹製品與紙類書籍',
    shortName: '木竹與紙書',
    manufacturingFactor: 1.15,
    disposalFactor: 0.05,
    waterFootprintFactor: 320,
    source: '環境部紙製品與木竹加工碳足跡係數',
    color: '#A67C52',
  },
  electronic_pcba: {
    code: 'electronic_pcba',
    name: '電子元件與電路板 3C/小家電',
    shortName: '電子與電路板',
    manufacturingFactor: 28.5,
    disposalFactor: 1.8,
    waterFootprintFactor: 650,
    source: 'Ecoinvent 3.8 電子廢棄物與半導體LCA',
    color: '#1B5E4A',
  },
  glass_ceramic: {
    code: 'glass_ceramic',
    name: '玻璃與陶瓷器皿',
    shortName: '玻璃陶瓷',
    manufacturingFactor: 0.95,
    disposalFactor: 0.01,
    waterFootprintFactor: 25,
    source: '環境部容器類碳足跡資料庫',
    color: '#B59E5F',
  },
};

export const MATERIAL_FACTOR_LIST: MaterialFactor[] = MATERIAL_CODES.map(
  (code) => MATERIAL_FACTORS[code]
);

/** 成色新舊替代率（Replacement Rate） */
export const CONDITION_REPLACEMENT_RATES: Record<
  ConditionGrade,
  {
    grade: ConditionGrade;
    rate: number;
    label: string;
    description: string;
  }
> = {
  A: {
    grade: 'A',
    rate: 1.0,
    label: 'A 級（九成新以上）',
    description: '完全替代購買新品（替代率 100%）',
  },
  B: {
    grade: 'B',
    rate: 0.8,
    label: 'B 級（七至八成新）',
    description: '部分替代新品需求（替代率 80%）',
  },
  C: {
    grade: 'C',
    rate: 0.55,
    label: 'C 級（六成新以下）',
    description: '延長物品使用壽命（替代率 55%）',
  },
};

/** 校內面交 vs 網購宅配物流與包材節省常數 */
export const PARCEL_LOGISTICS_SAVINGS: Record<
  ParcelSizeType,
  {
    type: ParcelSizeType;
    label: string;
    shortLabel: string;
    description: string;
    logisticsCo2eKg: number; // kg CO2e
    packagingWasteKg: number; // kg
  }
> = {
  small: {
    type: 'small',
    label: '小型包裹（超商取貨 / 破壞袋 / 小紙盒）',
    shortLabel: '超商小包',
    description: '省下物流碳排 0.45 kg CO2e、一次性包材 0.12 kg',
    logisticsCo2eKg: 0.45,
    packagingWasteKg: 0.12,
  },
  large: {
    type: 'large',
    label: '大型包裹（宅配紙箱 / 防撞氣泡膜）',
    shortLabel: '宅配大箱',
    description: '省下物流碳排 1.35 kg CO2e、一次性包材 0.48 kg',
    logisticsCo2eKg: 1.35,
    packagingWasteKg: 0.48,
  },
};

/** 日常等效換算基準 */
export const EQUIVALENCY_BENCHMARKS = {
  /** 每棵台灣本土樹木年吸碳量 (kg CO2e / 棵 / 年) */
  TREE_ANNUAL_CO2E_KG: 12.0,
  /** 單個 600ml 寶特瓶製造碳排 (kg CO2e / 個) */
  PET_BOTTLE_CO2E_KG: 0.085,
  /** 台北至高雄高鐵單程人均碳排 (kg CO2e / 趟) */
  THSR_TPE_KHH_CO2E_KG: 11.2,
} as const;

export const CATEGORY_CHART_COLORS: Record<StandardEsgCategory, string> = {
  '3C家電': '#1B5E4A',
  服飾織品: '#2C7A62',
  書籍文具: '#A67C52',
  生活家具: '#C85A28',
  運動戶外: '#4A5568',
  其他: '#8C8F89',
};

export const DEFAULT_CAMPUS_SITE = '大慶拾物所 - 中山醫生活圈';

/**
 * 混合式 LCA（Hybrid LCA）：高精密 3C 與壓縮機家電「產品級官方碳足跡基準表」
 * 針對半導體晶圓、鋰電池或冷媒壓縮機主導碳排之品項，單純以重量 × 材質係數會嚴重低估或失真，
 * 因此改以原廠環境報告（Product Environmental Report）與 Ecoinvent / EU JRC 單機 LCA 作為製造階段基準。
 */
export type UnitProductLcaCode =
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

export interface UnitProductLcaBenchmark {
  code: UnitProductLcaCode;
  label: string;
  manufacturingCo2eKg: number; // kg CO2e / unit (cradle-to-gate manufacturing)
  waterFootprintLiters: number; // liters / unit
  source: string;
}

export const UNIT_PRODUCT_LCA_CODES: UnitProductLcaCode[] = [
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

export const UNIT_PRODUCT_LCA_BENCHMARKS: Record<
  UnitProductLcaCode,
  UnitProductLcaBenchmark
> = {
  laptop_ultrabook: {
    code: 'laptop_ultrabook',
    label: '筆記型電腦（Laptop / MacBook）',
    manufacturingCo2eKg: 185.0,
    waterFootprintLiters: 12000,
    source: 'Apple MacBook Air / Dell Latitude Product Environmental Report 2024',
  },
  tablet_ipad: {
    code: 'tablet_ipad',
    label: '平板電腦（iPad / Tablet）',
    manufacturingCo2eKg: 75.0,
    waterFootprintLiters: 5200,
    source: 'Apple iPad Product Environmental Report 2024',
  },
  smartphone: {
    code: 'smartphone',
    label: '智慧型手機（Smartphone）',
    manufacturingCo2eKg: 62.0,
    waterFootprintLiters: 4500,
    source: 'Apple iPhone / Fairphone LCA Report 2024',
  },
  monitor_display: {
    code: 'monitor_display',
    label: '電腦顯示器 / 螢幕（24–27 吋）',
    manufacturingCo2eKg: 210.0,
    waterFootprintLiters: 9500,
    source: 'Dell UltraSharp / Ecoinvent 3.8 LCD Display LCA',
  },
  anc_headphones: {
    code: 'anc_headphones',
    label: '頭戴式主動降噪藍牙耳機',
    manufacturingCo2eKg: 22.0,
    waterFootprintLiters: 1100,
    source: 'Sony / Apple Over-Ear Audio LCA & Ecoinvent 3.8',
  },
  tws_earbuds: {
    code: 'tws_earbuds',
    label: '真無線藍牙耳機（TWS / AirPods）',
    manufacturingCo2eKg: 11.5,
    waterFootprintLiters: 650,
    source: 'Apple AirPods / Fraunhofer Audio Electronics LCA',
  },
  stylus_smart_accessory: {
    code: 'stylus_smart_accessory',
    label: '觸控筆 / 智慧穿戴配件（Apple Pencil / 手錶）',
    manufacturingCo2eKg: 14.0,
    waterFootprintLiters: 700,
    source: 'Apple Pencil / Watch Environmental Report',
  },
  smart_keyboard_mouse: {
    code: 'smart_keyboard_mouse',
    label: '無線鍵盤 / 滑鼠 / 行動電源',
    manufacturingCo2eKg: 16.5,
    waterFootprintLiters: 850,
    source: 'Logitech Carbon Clarity / Ecoinvent 3.8',
  },
  scientific_calculator: {
    code: 'scientific_calculator',
    label: '工程型計算機 / 電子辭典',
    manufacturingCo2eKg: 9.5,
    waterFootprintLiters: 420,
    source: 'Ecoinvent 3.8 Small Consumer Electronics LCA',
  },
  mini_fridge_appliance: {
    code: 'mini_fridge_appliance',
    label: '宿舍單門 / 雙門小冰箱（80–120L）',
    manufacturingCo2eKg: 145.0,
    waterFootprintLiters: 4800,
    source: 'EU JRC / Ecoinvent 3.8 Domestic Refrigerator LCA（含壓縮機與隔熱層）',
  },
};

export const UNIT_PRODUCT_LCA_LIST: UnitProductLcaBenchmark[] =
  UNIT_PRODUCT_LCA_CODES.map((c) => UNIT_PRODUCT_LCA_BENCHMARKS[c]);

/** 依 AI 辨識信心度對應的保守誤差區間（±%） */
export const CONFIDENCE_UNCERTAINTY_RATES: Record<ConfidenceLevel, number> = {
  high: 0.12,
  medium: 0.18,
  low: 0.25,
};

