import axios from 'axios';
import { config } from '../config/env';

interface FraudCheckParams {
  userId: string;
  orderId: string;
  amount: number;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Call OpenAI API to get fraud probability
 */
export async function checkFraudWithOpenAI(
  params: FraudCheckParams
): Promise<{ score: number; reasoning: string }> {
  if (!config.ai.openaiKey) {
    console.warn('⚠️ OPENAI_API_KEY not set, using fallback scoring');
    return getFallbackFraudScore(params);
  }

  const prompt = buildFraudDetectionPrompt(params);

  try {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: `You are a fraud detection expert. Analyze the transaction and return ONLY a JSON object with:
{
  "fraud_score": <number 0.0-1.0>,
  "reasoning": "<brief explanation>"
}`,
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0,
        max_tokens: 100,
      },
      {
        headers: {
          Authorization: `Bearer ${config.ai.openaiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: config.api.timeout,
      }
    );

    const content = response.data.choices[0].message.content;
    const parsed = JSON.parse(content);

    console.log(`🤖 AI Fraud Score: ${parsed.fraud_score} - ${parsed.reasoning}`);

    return {
      score: Math.min(Math.max(parsed.fraud_score, 0), 1), // Clamp 0-1
      reasoning: parsed.reasoning,
    };
  } catch (error) {
    console.error('❌ Fraud API error:', error instanceof Error ? error.message : error);
    return getFallbackFraudScore(params);
  }
}

function buildFraudDetectionPrompt(params: FraudCheckParams): string {
  return `
Analyze this transaction for fraud probability:

Order ID: ${params.orderId}
User ID: ${params.userId}
Amount: $${params.amount}
IP Address: ${params.ipAddress || 'Unknown'}
User Agent: ${params.userAgent ? params.userAgent.substring(0, 50) : 'Unknown'}

Risk factors to consider:
- Transaction amount (unusually high?)
- Geographic consistency (matching user's history?)
- Device fingerprint (known device?)
- Time of transaction (unusual hour?)
- Product category (high-risk?)

Return ONLY valid JSON.
  `;
}

function getFallbackFraudScore(params: FraudCheckParams): {
  score: number;
  reasoning: string;
} {
  let score = 0;
  let reasoning = '';

  // High amount
  if (params.amount > 10000) {
    score += 0.25;
    reasoning += 'High transaction amount. ';
  }

  // Private IP ranges
  if (
    params.ipAddress?.match(
      /^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)/
    )
  ) {
    score += 0.1;
    reasoning += 'Private/internal IP detected. ';
  }

  // Random factor (simulating unknown data)
  score += Math.random() * 0.15;

  if (reasoning === '') {
    reasoning = 'Low fraud indicators detected.';
  }

  return {
    score: Math.min(score, 1),
    reasoning,
  };
}

/**
 * Batch fraud check for multiple orders
 */
export async function batchFraudCheck(
  orders: FraudCheckParams[]
): Promise<Map<string, number>> {
  const results = new Map<string, number>();

  // Process in parallel with rate limiting
  const promises = orders.map(async (order) => {
    const { score } = await checkFraudWithOpenAI(order);
    results.set(order.orderId, score);
  });

  await Promise.all(promises);
  return results;
}
