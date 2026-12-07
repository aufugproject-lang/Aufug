// محاور التجربة والأعمال: طبقة فوق المعايير التقنية.
// كل ملاحظة تُربط بمحور أو أكثر، ودرجة المحور من 100 تنقص بأثر ملاحظاته وإشارات الرحلة.
// المعايير التقنية (WCAG ونيلسن وCore Web Vitals) تبقى الدليل الذي بُنيت عليه الملاحظات.
import { SEVERITY_PENALTY } from './standards.js';

export const DIMENSIONS = ['task_success', 'journey', 'effort', 'trust', 'business'];

export const DIMENSION_LABELS = {
  ar: {
    task_success: 'نجاح المهمة',
    journey: 'فعالية الرحلة',
    effort: 'سهولة الرحلة',
    trust: 'الثقة والاطمئنان',
    business: 'الأثر على الأعمال',
    satisfaction: 'رضا العميل المتوقع',
  },
  en: {
    task_success: 'Task success',
    journey: 'Journey effectiveness',
    effort: 'Ease (customer effort)',
    trust: 'Trust & confidence',
    business: 'Business outcomes',
    satisfaction: 'Predicted satisfaction',
  },
};

export const DIMENSION_QUESTIONS = {
  ar: {
    task_success: 'هل يُنجز العميل ما جاء من أجله؟',
    journey: 'أين يتعثر العملاء أو يتركون الرحلة؟',
    effort: 'ما مدى سهولة إكمال الرحلة؟ كلما ارتفعت الدرجة قلّ الجهد المطلوب.',
    trust: 'هل يشعر العميل بالثقة والاطمئنان أثناء التعامل مع الخدمة؟',
    business: 'هل تدعم التجربة التحويل والاحتفاظ بالعملاء والتفاعل؟',
    satisfaction: 'تقدير مبني على المحاور الخمسة، وليس قياسًا مباشرًا لآراء العملاء.',
  },
  en: {
    task_success: 'Can customers accomplish what they came to do?',
    journey: 'Where do customers struggle or abandon the journey?',
    effort: 'How easy is it to complete the journey? A higher score means less effort.',
    trust: 'Do customers feel confident interacting with the service?',
    business: 'Does the experience support conversion, retention and engagement?',
    satisfaction: 'An estimate built from the five dimensions, not a direct measure of customer opinion.',
  },
};

// وزن رضا العميل المتوقع: النجاح والسهولة والثقة أكثر ما يصنع الرضا
const SATISFACTION_WEIGHTS = { task_success: 0.3, effort: 0.25, trust: 0.2, journey: 0.15, business: 0.1 };
// الثقة في الملاحظة تحدد وزن أثرها
const CONFIDENCE_WEIGHT = { high: 1, medium: 0.5, low: 0 };

const TRUST_WORDS = /سعر|أسعار|تكلفة|رسوم|الشحن|مخفي|مفاجئ|أمان|آمن|خصوصي|ثقة|موافقة|خُصم|يُخصم|price|pricing|cost|fee|shipping|charge|hidden|surprise|secur|privacy|trust|consent/i;
const CONVERSION_WORDS = /الدفع|الطلب|السلة|الشراء|التسجيل|الحجز|الاشتراك|البيع|checkout|payment|order|cart|purchase|sign.?up|register|booking|subscri|sale|conversion/i;

// ربط الملاحظة بمحاورها: [محور, وزن] — الأول هو المحور الرئيسي
export function dimensionsOf(f) {
  if (Array.isArray(f.dimensions) && f.dimensions.length) {
    const valid = f.dimensions.filter((d) => DIMENSIONS.includes(d));
    if (valid.length) return valid.map((d, i) => [d, i === 0 ? 1 : 0.5]);
  }
  const blocking = f.severity === 'critical' || f.severity === 'high';
  const inJourney = Number.isInteger(f.step) && f.step > 0;
  const text = `${f.title || ''} ${f.impact || ''}`;
  const out = new Map();
  const add = (d, w) => out.set(d, Math.max(out.get(d) || 0, w));
  switch (f.category) {
    case 'usability':
      if (blocking) add('task_success', 1);
      else add('effort', 1);
      if (inJourney) add('journey', 0.5);
      break;
    case 'accessibility':
      if (blocking) add('task_success', 1);
      add('effort', blocking ? 0.5 : 1);
      break;
    case 'performance':
      add('effort', 1);
      add('business', 0.5);
      break;
    case 'data_visualization':
      add('effort', 1);
      add('trust', 0.5);
      break;
    case 'responsive':
      add('effort', 1);
      if (blocking) add('task_success', 0.5);
      break;
    case 'security_privacy':
      add('trust', 1);
      add('business', 0.5);
      break;
    case 'seo_content':
      add('business', 1);
      break;
    default:
      add('effort', 1);
  }
  if (TRUST_WORDS.test(text)) {
    // تكلفة مخفية أو رسالة مقلقة: أثرها الأول على الثقة لا على الجهد
    if (!blocking && out.get('effort') === 1) out.set('effort', 0.5);
    add('trust', blocking ? 0.5 : 1);
  }
  if (CONVERSION_WORDS.test(text)) add('business', 0.5);
  return [...out.entries()].sort((a, b) => b[1] - a[1]);
}

export const primaryDimension = (f) => dimensionsOf(f)[0][0];

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

// درجات المحاور الخمسة، ورضا العميل المتوقع، والدرجة الكلية (متوسط المحاور)
export function computeDimensions(findings, { assessed = true, completed = null, stoppedAt = null, missingEvents = 0 } = {}) {
  if (!assessed) {
    const empty = Object.fromEntries(DIMENSIONS.map((d) => [d, { score: null, findings: 0 }]));
    return { dimensions: empty, overall: null, satisfaction: null };
  }
  const penalty = Object.fromEntries(DIMENSIONS.map((d) => [d, 0]));
  const count = Object.fromEntries(DIMENSIONS.map((d) => [d, 0]));
  for (const f of findings) {
    const w = CONFIDENCE_WEIGHT[f.confidence] ?? 0.5;
    for (const [d, share] of dimensionsOf(f)) {
      penalty[d] += (SEVERITY_PENALTY[f.severity] || 0) * w * share;
      if (share === 1) count[d]++;
    }
  }
  // إشارات الرحلة: توقفها يضر نجاح المهمة وفعالية الرحلة؛ غياب التتبع يحجب قياس الأثر
  if (completed === false) {
    penalty.task_success += 30;
    penalty.journey += 25;
  }
  penalty.business += Math.min(20, missingEvents * 5);

  const dimensions = {};
  for (const d of DIMENSIONS) dimensions[d] = { score: clamp(100 - penalty[d]), findings: count[d] };
  if (completed === false) dimensions.task_success.score = Math.min(dimensions.task_success.score, 40);
  if (stoppedAt != null) dimensions.journey.stopped_at_step = stoppedAt;

  const overall = clamp(DIMENSIONS.reduce((s, d) => s + dimensions[d].score, 0) / DIMENSIONS.length);
  const satisfaction = clamp(DIMENSIONS.reduce((s, d) => s + dimensions[d].score * SATISFACTION_WEIGHTS[d], 0));
  return { dimensions, overall, satisfaction };
}
