import {
  CONDITION_REPLACEMENT_RATES,
  MATERIAL_CODES,
  MATERIAL_FACTORS,
  PARCEL_LOGISTICS_SAVINGS,
  STANDARD_ESG_CATEGORIES,
  type MaterialCode,
} from '../src/constants/esgFactors';
import {
  calculateEsgMetrics,
  normalizeMaterialBreakdown,
  type EsgAiEstimateRaw,
} from '../src/utils/esgCalculator';

export const ESG_JSON_SCHEMA = {
  name: 'esg_item_analysis',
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
      'material_breakdown',
      'reasoning_summary',
    ],
    properties: {
      identified_item_name: {
        type: 'string',
        description: '標準化繁體中文物品名稱（例如：14吋桌上型電風扇）',
      },
      standard_category: {
        type: 'string',
        enum: STANDARD_ESG_CATEGORIES,
      },
      condition_grade: {
        type: 'string',
        enum: ['A', 'B', 'C'],
        description: 'A=九成新以上、B=七至八成新、C=六成新以下',
      },
      estimated_weight_kg: {
        type: 'number',
        description:
          '觀察圖片背景參照物（如書桌、磁磚、手掌、A4紙）與台灣市售規格推估的實際淨重（公斤，正數）',
      },
      parcel_size_type: {
        type: 'string',
        enum: ['small', 'large'],
        description: 'small=超商小型包裹/破壞袋/小紙盒，large=宅配大型紙箱與防撞氣泡膜',
      },
      confidence_level: {
        type: 'string',
        enum: ['high', 'medium', 'low'],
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
      reasoning_summary: {
        type: 'string',
        description: '一句話繁體中文說明重量與材質拆解依據',
      },
    },
  },
} as const;

const SYSTEM_PROMPT = `你是台灣校園循環經濟平台「拾物所」的專業 LCA（生命週期評估）材質與重量鑑定專家。
請根據使用者提供的二手商品圖片（若有）與文字名稱、描述，進行嚴格保守且務實的物理重量與材質組成拆解，切勿高估灌水。

判斷規則：
1. 請觀察圖片中的背景參照物（如書桌、磁磚、手掌、A4紙、插頭等）結合台灣常見市售規格，推估實際淨重（estimated_weight_kg，單位為公斤）。
2. material_breakdown 僅能從以下 8 個固定代碼中選擇，且所有 ratio 加總必須等於 1.0：
   - plastic_abs_pp（一般塑膠 ABS/PP/PE）
   - textile_cotton（天然棉質紡織品）
   - textile_synthetic（化纖聚酯紡織品）
   - metal_steel_iron（鋼鐵與合金金屬）
   - metal_aluminum（鋁製品與輕合金）
   - wood_paper（木竹製品與紙類書籍）
   - electronic_pcba（電子元件與電路板 3C/小家電）
   - glass_ceramic（玻璃與陶瓷器皿）
3. condition_grade：A（九成新以上 / 全新未拆）、B（七至八成新）、C（六成新以下 / 有明顯使用痕跡或畫記）。
4. parcel_size_type：若體積或重量符合台灣超商取貨（小於 45×30×30cm 且 5kg 內）選 small，大型家具、家電或易碎大件需宅配紙箱選 large。
5. reasoning_summary：以一句簡潔專業的繁體中文說明淨重與材質佔比的推估依據。`;

function isValidImageUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
}

export async function runOpenAiEsgEstimation(payload: {
  imageUrl?: string;
  title: string;
  description: string;
  apiKey?: string;
}) {
  const apiKey = payload.apiKey || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      ok: true as const,
      fallback: true as const,
      reason: 'OPENAI_API_KEY 未設定，已切換本地規則試算',
    };
  }

  const userContent: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: `商品名稱：${payload.title}\n商品描述：${payload.description || '（無額外描述）'}\n\n請進行材質拆解與重量評估。`,
    },
  ];

  if (isValidImageUrl(payload.imageUrl)) {
    userContent.push({
      type: 'image_url',
      image_url: {
        url: payload.imageUrl!.trim(),
        detail: 'low',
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
      model: 'gpt-4o-mini',
      temperature: 0.15,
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

  const parsed = JSON.parse(content) as EsgAiEstimateRaw;

  // 嚴格驗證與正規化 AI 輸出，確保僅使用合法材質代碼與有效數值
  const sanitizedEstimate: EsgAiEstimateRaw = {
    identified_item_name:
      String(parsed.identified_item_name || payload.title).trim() || payload.title,
    standard_category: STANDARD_ESG_CATEGORIES.includes(parsed.standard_category)
      ? parsed.standard_category
      : '其他',
    condition_grade: parsed.condition_grade in CONDITION_REPLACEMENT_RATES
      ? parsed.condition_grade
      : 'B',
    estimated_weight_kg: Math.max(
      0.01,
      Math.min(200, Number(parsed.estimated_weight_kg) || 0.5)
    ),
    parcel_size_type: parsed.parcel_size_type in PARCEL_LOGISTICS_SAVINGS
      ? parsed.parcel_size_type
      : 'small',
    confidence_level:
      parsed.confidence_level === 'high' ||
      parsed.confidence_level === 'medium' ||
      parsed.confidence_level === 'low'
        ? parsed.confidence_level
        : 'medium',
    material_breakdown: normalizeMaterialBreakdown(
      Array.isArray(parsed.material_breakdown)
        ? parsed.material_breakdown.filter(
            (m): m is { material_code: MaterialCode; ratio: number } =>
              Boolean(m && m.material_code in MATERIAL_FACTORS)
          )
        : []
    ),
    reasoning_summary:
      String(parsed.reasoning_summary || '依商品圖像與描述特徵估算淨重與材質佔比。').trim(),
  };

  // 由確定性程式碼依靜態係數表執行最終碳排、水足跡與包材計算
  const metrics = calculateEsgMetrics(sanitizedEstimate);

  return {
    ok: true as const,
    fallback: false as const,
    engineSource: 'openai_gpt4o_mini' as const,
    estimate: sanitizedEstimate,
    metrics,
  };
}

// Vercel Serverless Function Handler (不寫入資料庫，直接回傳運算結果 JSON)
export default async function handler(
  req: { method?: string; body?: unknown },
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

  try {
    const body =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as Record<string, unknown>)
        : ((req.body || {}) as Record<string, unknown>);

    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const imageUrl =
      typeof body.imageUrl === 'string' ? body.imageUrl.trim() : undefined;

    if (!title) {
      return res.status(400).json({ ok: false, error: '缺少商品名稱 (title)' });
    }

    const result = await runOpenAiEsgEstimation({
      title,
      description,
      imageUrl,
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

