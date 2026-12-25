import {
  buildLocalHeuristicEstimate,
  calculateEsgMetrics,
  type EsgAiEstimateRaw,
  type EsgCalculatedRecord,
  type EsgItemInput,
  type EsgMetricsResult,
} from '../utils/esgCalculator';

interface ApiEstimateResponse {
  ok?: boolean;
  fallback?: boolean;
  reason?: string;
  engineSource?: 'openai_gpt4o_mini';
  estimate?: EsgAiEstimateRaw;
  metrics?: EsgMetricsResult;
}

/**
 * 呼叫後端 /api/esg-estimate（OpenAI Vision gpt-4o-mini）；
 * 若環境尚未設定 OPENAI_API_KEY 或離線，則自動以本地規則推估引擎計算並標記來源。
 */
export async function estimateItemEsg(
  item: EsgItemInput
): Promise<{ record: EsgCalculatedRecord; fallbackReason?: string }> {
  try {
    const res = await fetch('/api/esg-estimate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageUrl: item.imageUrl || '',
        extraImageUrls: item.extraImageUrls || [],
        title: item.title,
        description: item.description,
      }),
    });

    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as ApiEstimateResponse;
        if (data.ok && !data.fallback && data.estimate && data.metrics) {
          return {
            record: {
              itemId: item.id,
              estimate: data.estimate,
              metrics: data.metrics,
              engineSource: 'openai_gpt4o_mini',
              isManuallyAdjusted: false,
              calculatedAt: new Date().toISOString(),
            },
          };
        }
        // Fallback requested by API (e.g., OPENAI_API_KEY not configured)
        const heuristic = buildLocalHeuristicEstimate({
          title: item.title,
          description: item.description,
          originalCondition: item.originalCondition,
        });
        return {
          record: {
            itemId: item.id,
            estimate: heuristic,
            metrics: calculateEsgMetrics(heuristic),
            engineSource: 'local_heuristic',
            isManuallyAdjusted: false,
            calculatedAt: new Date().toISOString(),
          },
          fallbackReason: data.reason,
        };
      }
    }
  } catch {
    // Network / static host fallback
  }

  const heuristic = buildLocalHeuristicEstimate({
    title: item.title,
    description: item.description,
    originalCondition: item.originalCondition,
  });

  return {
    record: {
      itemId: item.id,
      estimate: heuristic,
      metrics: calculateEsgMetrics(heuristic),
      engineSource: 'local_heuristic',
      isManuallyAdjusted: false,
      calculatedAt: new Date().toISOString(),
    },
    fallbackReason: '目前使用本地規則試算引擎（設定 OPENAI_API_KEY 後自動啟用 GPT-4o-mini 視覺分析）',
  };
}

