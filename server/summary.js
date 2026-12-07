// ملخص تنفيذي نصي يُبنى من بيانات النتيجة فقط (بدون نموذج)، ويُعرض في الواجهة والتقرير.
import { CATEGORIES, CATEGORY_LABELS, SEVERITY_RANK } from './standards.js';
import { DIMENSIONS, DIMENSION_LABELS } from './dimensions.js';

export function counts(findings) {
  const c = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) if (c[f.severity] != null) c[f.severity]++;
  return c;
}

export function byCriterion(findings) {
  const out = {};
  for (const f of findings) {
    const k = f.category || f.criterion;
    const e = (out[k] ||= { count: 0, worst: 'low' });
    e.count++;
    if ((SEVERITY_RANK[f.severity] || 0) > (SEVERITY_RANK[e.worst] || 0)) e.worst = f.severity;
  }
  return out;
}

export function topRecommendations(findings, n = 3) {
  const conf = { high: 0, medium: 1, low: 2 };
  const seen = new Set();
  return [...findings]
    .filter((f) => f.recommendation)
    .sort((a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0) || conf[a.confidence] - conf[b.confidence] || a.step - b.step)
    .filter((f) => (seen.has(f.recommendation) ? false : seen.add(f.recommendation)))
    .slice(0, n);
}

// أسماء المحاور ومعناها بلغة الأعمال (لمالك المنتج والإدارة)
export const AREA_LABELS = {
  ar: {
    accessibility: 'إمكانية الوصول',
    usability: 'سهولة الاستخدام',
    performance: 'السرعة',
    data_visualization: 'وضوح البيانات',
    responsive: 'العمل على كل الأجهزة',
    security_privacy: 'الأمان والخصوصية',
    seo_content: 'الظهور في البحث',
  },
  en: {
    accessibility: 'Accessibility',
    usability: 'Ease of use',
    performance: 'Speed',
    data_visualization: 'Clear data',
    responsive: 'Works on every device',
    security_privacy: 'Security & privacy',
    seo_content: 'Search visibility',
  },
};
export const AREA_MEANING = {
  ar: {
    accessibility: 'هل يستطيع جميع العملاء، بمن فيهم ذوو الإعاقة، استخدام المنصة؟',
    usability: 'هل يُنجز العميل مهامه بسهولة ودون تعثر؟',
    performance: 'هل تظهر الصفحات بسرعة دون انتظار؟',
    data_visualization: 'هل الأرقام والرسوم واضحة ومفهومة؟',
    responsive: 'هل التجربة متسقة على الجوال والحاسب؟',
    security_privacy: 'هل بيانات العملاء محمية وموافقتهم محترمة؟',
    seo_content: 'هل يصل العملاء إلى المنصة عبر محركات البحث؟',
  },
  en: {
    accessibility: 'Can every customer, including people with disabilities, use the product?',
    usability: 'Can customers complete their tasks easily, without getting stuck?',
    performance: 'Do pages appear quickly, without waiting?',
    data_visualization: 'Are numbers and charts clear and easy to read?',
    responsive: 'Is the experience consistent on mobile and desktop?',
    security_privacy: 'Is customer data protected and consent respected?',
    seo_content: 'Can customers find the product through search engines?',
  },
};

// وصف الدرجة: ممتاز 90+، جيد 75+، يحتاج تحسين 50+، ضعيف دون ذلك
export function verdictOf(score, lang) {
  if (score == null) return '';
  const v = score >= 90 ? 0 : score >= 75 ? 1 : score >= 50 ? 2 : 3;
  return (lang === 'en' ? ['Excellent', 'Good', 'Needs improvement', 'Weak'] : ['ممتاز', 'جيد', 'يحتاج تحسين', 'ضعيف'])[v];
}

// ملخص تنفيذي بلغة الأعمال: الدرجة ومعناها، ورضا العميل المتوقع، والمشكلات المؤثرة، وأقوى وأضعف محور
export function executiveSummary(r, lang) {
  const en = lang === 'en';
  const c = counts(r.findings);
  const total = r.findings.length;
  const urgent = c.critical + c.high;
  const overall = r.overall_score_out_of_100;
  const labels = DIMENSION_LABELS[en ? 'en' : 'ar'];
  const ds = r.dimension_scores || {};
  const scored = DIMENSIONS.filter((k) => ds[k] && ds[k].score != null).sort((a, b) => ds[a].score - ds[b].score);
  const worst = scored[0];
  const best = scored[scored.length - 1];
  const sc = (k) => ds[k].score;
  const sat = r.predicted_satisfaction;
  if (en) {
    const s1 = overall != null
      ? `“${r.product_name}” scored ${overall}/100 on the Meyar experience index: ${verdictOf(overall, 'en').toLowerCase()}${sat != null ? `, with predicted customer satisfaction of ${sat}%` : ''}.`
      : `“${r.product_name}” could not be given an overall score from the evidence available.`;
    const s2 = total
      ? `The review found ${total} issues${urgent ? `, ${urgent} of them high priority and directly affecting customers` : ', none of them high priority'}.`
      : 'The review found no issues affecting customers.';
    const s3 = best && worst && best !== worst ? `Strongest: ${labels[best]} (${sc(best)}). Needs most attention: ${labels[worst]} (${sc(worst)}).` : '';
    return [s1, s2, s3].filter(Boolean).join(' ');
  }
  const s1 = overall != null
    ? `حصلت «${r.product_name}» على ${overall} من 100 في مؤشر معيار لجودة التجربة، وهو مستوى «${verdictOf(overall, 'ar')}»${sat != null ? `، ورضا العميل المتوقع ${sat}%` : ''}.`
    : `تعذّر حساب درجة كلية لـ«${r.product_name}» من الدليل المتاح.`;
  const s2 = total
    ? `رصد التحليل ${total} مشكلة${urgent ? `، منها ${urgent} عالية الأولوية تؤثر مباشرة على العملاء` : '، ليس بينها ما هو عالي الأولوية'}.`
    : 'لم يرصد التحليل مشكلات تؤثر على العملاء.';
  const s3 = best && worst && best !== worst ? `الأقوى: ${labels[best]} (${sc(best)})، والأحوج للاهتمام: ${labels[worst]} (${sc(worst)}).` : '';
  return [s1, s2, s3].filter(Boolean).join(' ');
}
