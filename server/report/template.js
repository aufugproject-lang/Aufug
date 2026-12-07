// قالب تقرير PDF: يحوّل JSON النتائج إلى HTML مخصص للطباعة بلغة التحليل.
// لا يستخدم أي ملف من واجهة التطبيق؛ أنماطه في report.css فقط.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { counts, executiveSummary, AREA_LABELS, AREA_MEANING, verdictOf } from '../summary.js';
import { DIMENSIONS, DIMENSION_LABELS, DIMENSION_QUESTIONS, primaryDimension } from '../dimensions.js';
import { CATEGORIES, CATEGORY_LABELS } from '../standards.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const CSS = fs.readFileSync(path.join(here, 'report.css'), 'utf8');

function fontFace(subset, weight, range) {
  try {
    const file = require.resolve(`@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-${subset}-${weight}-normal.woff2`);
    const b64 = fs.readFileSync(file).toString('base64');
    return `@font-face{font-family:'Report Sans';font-weight:${weight};src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${range};}`;
  } catch {
    return '';
  }
}
const AR_RANGE = 'U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F';
const LATIN_RANGE = 'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2190-21FF';
export const FONT_CSS = [400, 600, 700].map((w) => fontFace('arabic', w, AR_RANGE) + fontFace('latin', w, LATIN_RANGE)).join('');

const LABELS = {
  ar: {
    kicker: 'تدقيق جودة الموقع وتجربة العميل وفق المعايير',
    standards: 'WCAG 2.2 AA · استدلالات نيلسن و ISO 9241-11 · Core Web Vitals · تصوير البيانات · التصميم المتجاوب · OWASP · SEO',
    journey: 'الرحلة',
    date: 'تاريخ الإصدار',
    overall: 'الدرجة الكلية',
    of100: 'من 100',
    notScored: 'غير محسوبة',
    status: 'حالة الرحلة',
    url: 'الرابط',
    completed: 'اكتملت الرحلة',
    stepsRan: 'نُفذت كل الخطوات — تحقق شرط النجاح يحتاج حكم النموذج',
    notCompleted: 'لم تكتمل',
    stoppedAt: (n) => `لم تكتمل — توقفت عند الخطوة ${n}`,
    undetermined: 'غير محدد — الدليل لا يكفي للحكم',
    summary: '1. الملخص التنفيذي',
    catScores: 'الدرجة حسب الفئة',
    catCols: ['الفئة', 'المعيار المرجعي', 'الدرجة', 'الملاحظات'],
    notAssessed: 'غير مُقيّمة',
    sevCounts: 'الملاحظات حسب الشدة',
    cwv: 'مقاييس الأداء',
    cwvCols: ['المقياس', 'القيمة', 'الحد', 'التقييم'],
    inpNote: 'يحتاج بيانات مستخدمين حقيقيين (CrUX)',
    tbtNote: 'مؤشر مختبري لـ INP',
    weight: 'حجم الصفحة',
    requests: 'الطلبات',
    conditions: 'ظروف القياس',
    rating: { good: 'جيد', needs_improvement: 'يحتاج تحسين', poor: 'ضعيف' },
    findings: '2. النتائج حسب الفئة',
    cols: ['المشكلة', 'المعيار المخالَف', 'المكان', 'الشدة', 'الإصلاح المقترح'],
    evidence: 'الدليل',
    impactLbl: 'الأثر',
    effort: 'الجهد',
    sourceLbl: 'المصدر',
    noCatFindings: 'لا توجد ملاحظات في هذه الفئة.',
    catNotAssessed: 'لم تُقيّم لعدم توفر دليل؛ طريقة اختبارها في قسم الدليل غير الكافي.',
    top10: '3. أهم 10 إصلاحات حسب الأثر مقابل الجهد',
    topCols: ['#', 'المشكلة', 'الفئة', 'الشدة', 'الجهد', 'المعيار'],
    quick: '4. إصلاحات سريعة (أقل من يوم)',
    none: 'لا توجد بنود.',
    eventsTitle: 'أحداث التحليلات الناقصة',
    eventsCols: ['اسم الحدث', 'متى يجب أن يُطلق', 'سبب اعتباره ناقصًا'],
    checklist: '5. قائمة اختبار قابلة لإعادة الاستخدام',
    clCols: ['الفئة', 'البند', 'الأداة'],
    unverified: 'لم يُتحقق منه في هذا التحليل — طريقة اختباره',
    method: 'منهجية التقييم',
    methodText:
      'فتحت الأداة الموقع بمتصفح Chromium آلي وجمعت الدليل من كل صفحة: فحص axe-core لمعايير WCAG 2.2 AA، واختبار التنقل بلوحة المفاتيح، وتشغيل جوال مقيّد (4G بطيء ومعالج ×4) لقياس Core Web Vitals، وعروض 320 و390 و820 و1440 بكسل، وترويسات الأمان وملفات الارتباط وطلبات التتبع، وعناصر SEO، وإعدادات الرسوم البيانية. كل ملاحظة مرتبطة بمصدر محدد في الدليل وتذكر المعيار المخالف. ما لا يمكن التحقق منه آليًا مذكور مع طريقة اختباره.',
    methodModel: ' ثم راجع نموذج ذكاء اصطناعي الدليل بقواعد تمنع أي ملاحظة بلا مصدر أو معيار.',
    scoring: 'حساب الدرجات',
    recsNote: 'التوصيات مقترحات تخضع للمراجعة البشرية قبل اعتمادها.',
    general: 'الصفحة الأولى / عام',
    sev: { critical: 'حرجة', high: 'عالية', medium: 'متوسطة', low: 'منخفضة' },
    eff: { low: 'أقل من يوم', medium: 'أيام', high: 'أسبوع أو أكثر' },
    header: 'تقرير معيار',
    page: 'صفحة',
    of: 'من',
  },
  en: {
    kicker: 'Standards-based web quality & customer experience audit',
    standards: 'WCAG 2.2 AA · Nielsen heuristics & ISO 9241-11 · Core Web Vitals · Data visualization · Responsive · OWASP · SEO',
    journey: 'Journey',
    date: 'Issued',
    overall: 'Overall score',
    of100: 'of 100',
    notScored: 'Not scored',
    status: 'Journey status',
    url: 'URL',
    completed: 'Journey completed',
    stepsRan: 'All steps ran — the success condition needs the AI model',
    notCompleted: 'Not completed',
    stoppedAt: (n) => `Not completed — stopped at step ${n}`,
    undetermined: 'Undetermined — not enough evidence',
    summary: '1. Executive summary',
    catScores: 'Score by category',
    catCols: ['Category', 'Reference standard', 'Score', 'Findings'],
    notAssessed: 'Not assessed',
    sevCounts: 'Findings by severity',
    cwv: 'Performance metrics',
    cwvCols: ['Metric', 'Value', 'Threshold', 'Rating'],
    inpNote: 'Needs real-user data (CrUX)',
    tbtNote: 'Lab proxy for INP',
    weight: 'Page weight',
    requests: 'Requests',
    conditions: 'Test conditions',
    rating: { good: 'Good', needs_improvement: 'Needs improvement', poor: 'Poor' },
    findings: '2. Findings by category',
    cols: ['Issue', 'Standard / criterion violated', 'Where it occurs', 'Severity', 'Recommended fix'],
    evidence: 'Evidence',
    impactLbl: 'Impact',
    effort: 'Effort',
    sourceLbl: 'Source',
    noCatFindings: 'No findings in this category.',
    catNotAssessed: 'Not assessed for lack of evidence; see the insufficient-evidence section for how to test it.',
    top10: '3. Top 10 priority fixes (impact vs effort)',
    topCols: ['#', 'Issue', 'Category', 'Severity', 'Effort', 'Standard'],
    quick: '4. Quick wins (under a day)',
    none: 'None.',
    eventsTitle: 'Missing analytics events',
    eventsCols: ['Event name', 'When it should fire', 'Why it is considered missing'],
    checklist: '5. Reusable testing checklist',
    clCols: ['Category', 'Check', 'Tool'],
    unverified: 'Not verified in this run — how to test it',
    method: 'Methodology',
    methodText:
      'The tool opened the site in an automated Chromium browser and collected evidence from each page: an axe-core scan for WCAG 2.2 AA, a keyboard navigation pass, a throttled mobile run (slow 4G, CPU ×4) for Core Web Vitals, 320/390/820/1440 px viewports, security headers, cookies and tracking requests, SEO elements and chart configuration. Every finding links to a specific source in the evidence and cites the violated standard. Anything that cannot be verified automatically is listed with how to test it.',
    methodModel: ' An AI model then reviewed the evidence under rules that reject any finding without a source or standard.',
    scoring: 'Scoring',
    recsNote: 'Recommendations are proposals for human review before adoption.',
    general: 'First page / general',
    sev: { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' },
    eff: { low: '< 1 day', medium: 'Days', high: '1 week +' },
    header: 'Meyar report',
    page: 'Page',
    of: 'of',
  },
};

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// نص مختلط: عزل المقاطع اللاتينية داخل العربية لتحافظ على ترتيبها
const LATIN_RUN = /([A-Za-z0-9_/{"'][A-Za-z0-9_.,:;/\-=?&%#{}()"'\[\] ]*[A-Za-z0-9_}"'\]/]|[A-Za-z0-9_])/;
const bidiAr = (v) =>
  String(v ?? '')
    .split(LATIN_RUN)
    .map((part, i) => (i % 2 ? `<bdi>${esc(part)}</bdi>` : esc(part)))
    .join('');
// في التقرير الإنجليزي: عزل المقاطع العربية
const ARABIC_RUN = /([؀-ۿ][؀-ۿ\s«»،؛]*[؀-ۿ»]|[؀-ۿ])/;
const bidiEn = (v) =>
  String(v ?? '')
    .split(ARABIC_RUN)
    .map((part, i) => (i % 2 ? `<bdi dir="rtl">${esc(part)}</bdi>` : esc(part)))
    .join('');

export function formatDate(iso) {
  return new Date(iso).toISOString().slice(0, 10);
}

function ring(score) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const pct = score == null ? 0 : Math.max(0, Math.min(1, score / 100));
  const color = score == null ? '#D5DEEE' : score >= 90 ? '#0F8F94' : score >= 50 ? '#C2410C' : '#B42318';
  return `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="#E6ECF7" stroke-width="9"/>
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>
    <text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-size="26" font-weight="700" fill="#0E1836">${score == null ? '—' : score}</text>
  </svg>`;
}
const scoreTone = (s) => (s == null ? 'na' : s >= 90 ? 'good' : s >= 50 ? 'mid' : 'bad');

const LOGO = `<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><path d="M7 27a13 13 0 0 1 26 0" fill="none" stroke="#1E3A8A" stroke-width="4.5" stroke-linecap="round"/><path d="M20 27l7.5-7.5" stroke="#22C3C8" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="27" r="3.4" fill="#22C3C8"/></svg>`;
const LEGACY = { UX: 'usability', CX: 'usability', navigation: 'usability', friction: 'usability', feature_completeness: 'usability', analytics: 'usability', accessibility: 'accessibility' };

// نصوص التقرير الموجّه لفريق المنتج والإدارة
const BIZ = {
  ar: {
    kicker: 'تقرير جودة تجربة العميل — لفريق المنتج والإدارة',
    summary: '1. الملخص التنفيذي',
    startWith: 'ابدأ بهذه الإجراءات',
    areas: 'التجربة حسب المحور',
    areaCols: ['المحور', 'السؤال الذي يجيب عنه', 'الدرجة', 'المشكلات'],
    satNote: 'تقدير مبني على المحاور الخمسة، وليس قياسًا مباشرًا لآراء العملاء.',
    techScores: 'الدرجات حسب المعايير التقنية',
    techCols: ['المجال التقني', 'المعيار المرجعي', 'الدرجة'],
    byPriority: 'المشكلات حسب الأولوية',
    speed: 'سرعة الموقع كما يشعر بها العميل',
    speedCols: ['المؤشر', 'النتيجة', 'التقييم'],
    lcp: 'ظهور المحتوى الرئيسي',
    cls: 'ثبات الصفحة أثناء التحميل',
    weight: 'حجم الصفحة',
    speedNote: 'قيست على جوال بشبكة بطيئة، كما يجربها كثير من العملاء.',
    plan: '2. خطة العمل المقترحة',
    planNote: 'مرتبة حسب أثرها على العملاء مقابل الجهد المطلوب.',
    planCols: ['#', 'ما الذي نصلحه', 'لماذا يهم', 'الأولوية', 'الجهد'],
    quick: '3. مكاسب سريعة (أقل من يوم)',
    issues: '4. المشكلات بالتفصيل',
    impact: 'الأثر على العمل',
    where: 'أين',
    fix: 'الحل المقترح',
    priority: 'الأولوية',
    analytics: '5. ما لا يمكن قياسه حاليًا',
    analyticsNote: 'بيانات تتبع ناقصة تمنعكم من قياس نجاح الرحلة. الاسم المقترح موجّه للفريق التقني.',
    analyticsCols: ['ما الذي لا يُقاس', 'لماذا يهم', 'الاسم المقترح'],
    unverified: 'يحتاج مراجعة يدوية',
    unverifiedNote: 'جوانب لم يتمكن التحليل الآلي من التحقق منها:',
    method: 'كيف أُعد هذا التقرير',
    methodText:
      'زار معيار الموقع كما يزوره العميل، على الجوال والحاسب، وقيّمه في سبعة محاور ثابتة مبنية على معايير دولية معتمدة. كل مشكلة في هذا التقرير مبنية على ما رُصد فعلًا في الموقع، والتفاصيل التقنية لكل مشكلة في الملحق المخصص للفريق التقني.',
    methodModel: ' وراجع نموذج ذكاء اصطناعي النتائج وصاغها بلغة واضحة دون أن يضيف ما لم يُرصد.',
    appendix: 'ملحق: تفاصيل للفريق التقني',
    appendixNote: 'للمطورين والمصممين: المعيار المخالف، ومكان المشكلة، والدليل الذي بُنيت عليه، ومثال للإصلاح عند توفره.',
    appCols: ['#', 'المشكلة والدليل', 'المعيار', 'المكان'],
    noIssues: 'لا توجد مشكلات في هذا المحور.',
    notAssessedArea: 'لم يُقيّم هذا المحور لعدم توفر دليل كافٍ.',
    notAssessed: 'لم يُقيّم',
    general: 'الموقع بشكل عام',
    step: 'الخطوة',
  },
  en: {
    kicker: 'Customer experience quality report — for product and leadership teams',
    summary: '1. Executive summary',
    startWith: 'Start with these actions',
    areas: 'Experience by dimension',
    areaCols: ['Dimension', 'The question it answers', 'Score', 'Issues'],
    satNote: 'An estimate built from the five dimensions, not a direct measure of customer opinion.',
    techScores: 'Scores by technical standard',
    techCols: ['Technical area', 'Reference standard', 'Score'],
    byPriority: 'Issues by priority',
    speed: 'Site speed as customers feel it',
    speedCols: ['Measure', 'Result', 'Rating'],
    lcp: 'Main content appears',
    cls: 'Page stays stable while loading',
    weight: 'Page size',
    speedNote: 'Measured on a phone over a slow network, as many customers use it.',
    plan: '2. Recommended action plan',
    planNote: 'Ranked by impact on customers against the effort required.',
    planCols: ['#', 'What to fix', 'Why it matters', 'Priority', 'Effort'],
    quick: '3. Quick wins (under a day)',
    issues: '4. Issues in detail',
    impact: 'Business impact',
    where: 'Where',
    fix: 'Recommended fix',
    priority: 'Priority',
    analytics: '5. What you cannot measure today',
    analyticsNote: 'Missing tracking that stops you measuring whether the journey succeeds. Suggested names are for the technical team.',
    analyticsCols: ['Not measured today', 'Why it matters', 'Suggested name'],
    unverified: 'Needs a manual check',
    unverifiedNote: 'Aspects the automated review could not verify:',
    method: 'How this report was produced',
    methodText:
      'Meyar visited the site the way a customer does, on mobile and desktop, and assessed it across seven fixed areas built on recognised international standards. Every issue in this report is based on what was actually observed on the site; the technical detail for each issue is in the appendix for the technical team.',
    methodModel: ' An AI model then reviewed the results and wrote them in plain language, without adding anything that was not observed.',
    appendix: 'Appendix: details for the technical team',
    appendixNote: 'For developers and designers: the standard breached, where the issue is, the evidence it rests on, and an example fix where available.',
    appCols: ['#', 'Issue and evidence', 'Standard', 'Location'],
    noIssues: 'No issues in this area.',
    notAssessedArea: 'This area was not assessed: not enough evidence.',
    notAssessed: 'Not assessed',
    general: 'The site overall',
    step: 'Step',
  },
};

export function renderReport(r) {
  const lang = r.meta.lang === 'en' ? 'en' : 'ar';
  const L = LABELS[lang];
  const B = BIZ[lang];
  const AL = AREA_LABELS[lang];
  const AM = AREA_MEANING[lang];
  const DL = DIMENSION_LABELS[lang];
  const DQ = DIMENSION_QUESTIONS[lang];
  const ds = r.dimension_scores || {};
  const sat = r.predicted_satisfaction;
  const dimOf = (f) => (f.dimensions && f.dimensions[0]) || primaryDimension(f);
  const bidi = lang === 'en' ? bidiEn : bidiAr;
  const dir = lang === 'en' ? 'ltr' : 'rtl';
  const date = formatDate(r.meta.created_at);
  const c = counts(r.findings);
  const catOf = (f) => (CATEGORIES.includes(f.category) ? f.category : LEGACY[f.category || f.criterion] || 'usability');
  const overall = r.overall_score_out_of_100 != null ? r.overall_score_out_of_100 : r.score_out_of_5 != null ? Math.round(r.score_out_of_5 * 20) : null;
  const cs = r.category_scores || {};
  const url = (r.collected_evidence && r.collected_evidence.target_url) || '';
  // مكان المشكلة بلغة الرحلة: اسم الخطوة كما كتبها الفريق، لا مسار الكود
  const stepName = (n) => ((r.meta.steps || []).find((x) => x.number === n) || {}).text || '';
  const placeOf = (f) => {
    const name = f.step > 0 ? stepName(f.step) : '';
    return name ? `${B.step} ${f.step}: ${bidi(name)}` : B.general;
  };
  const completion =
    r.completed === true && ['evidence_only', 'rules'].includes(r.meta.analysis_mode)
      ? L.stepsRan
      : r.completed === true
        ? L.completed
        : r.completed === false
          ? r.stopped_at_step != null
            ? L.stoppedAt(r.stopped_at_step)
            : L.notCompleted
          : L.undetermined;
  const summaryText = executiveSummary(r, lang);
  const sevBadge = (s) => `<span class="sev sev-${esc(s)}">${esc(L.sev[s] || s)}</span>`;
  const scoreCell = (x) =>
    `<span dir="ltr" class="score score-${scoreTone(x)}">${x == null ? B.notAssessed : `${x} / 100`}</span>`;

  const top = (r.priorities || []).map((i) => r.findings[i]).filter(Boolean);
  const quick = (r.quick_wins || []).map((i) => r.findings[i]).filter(Boolean);
  const firstActions = top.slice(0, 3);

  const areaRows =
    DIMENSIONS.map((k) => {
      const x = ds[k] || {};
      const n = r.findings.filter((f) => dimOf(f) === k).length;
      return `<tr><td><strong>${esc(DL[k])}</strong></td><td class="muted">${esc(DQ[k])}</td><td>${scoreCell(x.score)}</td><td>${n}</td></tr>`;
    }).join('') +
    (sat != null ? `<tr class="sat-row"><td><strong>${esc(DL.satisfaction)}</strong></td><td class="muted">${esc(B.satNote)}</td><td><span dir="ltr" class="score score-${scoreTone(sat)}">${sat}%</span></td><td>—</td></tr>` : '');
  const techRowsTable = CATEGORIES.map((k) => {
    const x = cs[k] || {};
    return `<tr><td>${esc(AL[k])}</td><td class="std">${esc(x.standard || '')}</td><td>${scoreCell(x.score)}</td></tr>`;
  }).join('');

  const m = r.metrics;
  const sec = (v) => (v == null ? '—' : `${(v / 1000).toFixed(1)} s`);
  const rate = (x) => (x ? `<span class="rate rate-${x}">${L.rating[x]}</span>` : '—');
  const speed = m
    ? `<h3>${B.speed}</h3>
  <table class="data">
    <colgroup><col><col style="width:32mm"><col style="width:32mm"></colgroup>
    <thead><tr>${B.speedCols.map((x) => `<th>${x}</th>`).join('')}</tr></thead>
    <tbody>
      <tr><td>${B.lcp}</td><td class="ltr">${sec(m.lcp.value)}</td><td>${rate(m.lcp.rating)}</td></tr>
      <tr><td>${B.cls}</td><td class="ltr">${m.cls.value == null ? '—' : m.cls.value}</td><td>${rate(m.cls.rating)}</td></tr>
      <tr><td>${B.weight}</td><td class="ltr">${(m.total_kb / 1024).toFixed(1)} MB</td><td>${rate(m.total_kb > 1600 ? 'poor' : 'good')}</td></tr>
    </tbody>
  </table>
  <p class="small muted">${B.speedNote}</p>`
    : '';

  // بطاقة مشكلة لفريق المنتج: ما المشكلة، أثرها، أين، والحل؛ بلا تفاصيل تقنية
  const issueCard = (f) => `<div class="fcard sevb-${esc(f.severity)}">
      <div class="fc-head">
        <div class="fc-title">${bidi(f.title || f.impact || f.evidence)}</div>
        <div class="fc-meta">${sevBadge(f.severity)}<span class="small muted">${L.effort}: ${esc(L.eff[f.effort || 'medium'])}</span></div>
      </div>
      <table class="fc-kv">
        ${f.impact && f.title ? `<tr><th>${B.impact}</th><td>${bidi(f.impact)}</td></tr>` : ''}
        <tr><th>${B.where}</th><td>${placeOf(f)}</td></tr>
        <tr class="fix"><th>${B.fix}</th><td>${bidi(f.recommendation)}</td></tr>
      </table>
    </div>`;

  const areaSections = DIMENSIONS.map((k) => {
    const x = ds[k] || {};
    const list = r.findings.filter((f) => dimOf(f) === k);
    const head = `<h3 class="cat-head">${esc(DL[k])} ${scoreCell(x.score)}</h3><p class="small muted std-line">${esc(DQ[k])}</p>`;
    if (!list.length) return `<div class="cat-block"><div class="cat-top">${head}</div><p class="muted">${x.score == null ? B.notAssessedArea : B.noIssues}</p></div>`;
    return `<div class="cat-block"><div class="cat-top">${head}</div>${list.map(issueCard).join('')}</div>`;
  }).join('');

  // الملحق التقني: كل التفاصيل التي أُزيلت من متن التقرير
  const techRows = r.findings
    .map((f, i) => `<tr class="row-${esc(f.severity)}">
      <td>${i + 1}</td>
      <td><strong>${bidi(f.title || f.impact)}</strong>
        <div class="small muted">${L.evidence}: ${bidi(f.evidence)}</div>
        <div class="small muted">${L.sourceLbl}: <span class="ltr">${esc(f.evidence_source)}</span></div>
        ${f.code ? `<pre class="code">${esc(f.code)}</pre>` : ''}</td>
      <td class="std"><div class="small muted">${esc(AL[catOf(f)])}</div>${esc(f.standard || '—')}</td>
      <td class="where">${f.where ? `<span class="ltr">${esc(f.where)}</span>` : '—'}</td>
    </tr>`)
    .join('');

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<title>${esc(L.header)} — ${esc(r.product_name)}</title>
<style>${FONT_CSS}${CSS}</style>
</head>
<body class="${dir}">

<div class="cover">
  ${LOGO}
  <div class="kicker">${esc(B.kicker)}</div>
  <h1>${bidi(r.product_name)}</h1>
  ${url ? `<div class="journey ltr">${esc(url)}</div>` : `<div class="journey">${L.journey}: ${bidi(r.journey)}</div>`}
  <div class="cover-score">
    ${ring(overall)}
    <div><div class="big">${overall == null ? L.notScored : `${overall} / 100`}</div><div class="verdict">${esc(verdictOf(overall, lang))}</div><div class="muted">${L.overall}</div></div>
  </div>
  <table class="cover-cats">
    ${DIMENSIONS.map((k) => `<tr><td>${esc(DL[k])}</td><td class="num"><span dir="ltr" class="score score-${scoreTone((ds[k] || {}).score)}">${(ds[k] || {}).score == null ? B.notAssessed : ds[k].score}</span></td></tr>`).join('')}
    ${sat != null ? `<tr class="sat-row"><td>${esc(DL.satisfaction)}</td><td class="num"><span dir="ltr" class="score score-${scoreTone(sat)}">${sat}%</span></td></tr>` : ''}
  </table>
  <table class="meta">
    <tr><th>${L.date}</th><td><span class="ltr">${date}</span></td></tr>
    <tr><th>${L.status}</th><td>${esc(completion)}</td></tr>
  </table>
</div>

<section>
  <h2>${B.summary}</h2>
  <p class="lead">${bidi(summaryText)}</p>
  ${
    firstActions.length
      ? `<div class="actions-box"><h3>${B.startWith}</h3><ol class="actions">${firstActions
          .map((f) => `<li><strong>${bidi(f.title || f.impact)}</strong><div>${bidi(f.recommendation)}</div></li>`)
          .join('')}</ol></div>`
      : ''
  }
  <h3>${B.areas}</h3>
  <table class="data">
    <colgroup><col style="width:38mm"><col><col style="width:24mm"><col style="width:18mm"></colgroup>
    <thead><tr>${B.areaCols.map((x) => `<th>${x}</th>`).join('')}</tr></thead>
    <tbody>${areaRows}</tbody>
  </table>
  <p class="sev-line">${B.byPriority}: ${['critical', 'high', 'medium', 'low'].map((s) => `${sevBadge(s)} ${c[s]}`).join(' &nbsp;·&nbsp; ')}</p>
  ${speed}
</section>

<section class="new-page">
  <h2>${B.plan}</h2>
  <p class="small muted">${B.planNote}</p>
  ${
    top.length
      ? `<table class="data">
    <colgroup><col style="width:8mm"><col style="width:58mm"><col><col style="width:20mm"><col style="width:22mm"></colgroup>
    <thead><tr>${B.planCols.map((x) => `<th>${x}</th>`).join('')}</tr></thead>
    <tbody>${top.map((f, i) => `<tr class="row-${esc(f.severity)}"><td>${i + 1}</td><td><strong>${bidi(f.title || f.impact)}</strong></td><td>${bidi(f.impact || '')}</td><td>${sevBadge(f.severity)}</td><td>${esc(L.eff[f.effort || 'medium'])}</td></tr>`).join('')}</tbody>
  </table>`
      : `<p class="muted">${L.none}</p>`
  }
</section>

<section>
  <h2>${B.quick}</h2>
  ${
    quick.length
      ? quick
          .map((f, i) => `<div class="qcard"><div class="q-num">${i + 1}</div><div class="q-body">
            <div class="fc-title">${bidi(f.title || f.impact)} ${sevBadge(f.severity)}</div>
            <div class="small muted">${esc(DL[dimOf(f)])}</div>
            <div class="q-fix">${bidi(f.recommendation)}</div></div></div>`)
          .join('')
      : `<p class="muted">${L.none}</p>`
  }
</section>

<section class="new-page">
  <h2>${B.issues}</h2>
  ${areaSections}
  <p class="review-note">${L.recsNote}</p>
</section>

${
  r.missing_analytics_events.length
    ? `<section><h2>${B.analytics}</h2>
  <p class="small muted">${B.analyticsNote}</p>
  <table class="data">
    <colgroup><col style="width:58mm"><col><col style="width:38mm"></colgroup>
    <thead><tr>${B.analyticsCols.map((x) => `<th>${x}</th>`).join('')}</tr></thead>
    <tbody>${r.missing_analytics_events.map((e) => `<tr><td>${bidi(e.when)}</td><td>${bidi(e.why)}</td><td class="ltr code-cell small">${esc(e.event_name)}</td></tr>`).join('')}</tbody>
  </table></section>`
    : ''
}

${
  r.insufficient_evidence.length
    ? `<section class="keep"><h2>${B.unverified}</h2><p class="small muted">${B.unverifiedNote}</p><ul class="plain">${r.insufficient_evidence.map((x) => `<li>${bidi(x)}</li>`).join('')}</ul></section>`
    : ''
}

<section class="keep">
  <h2>${B.method}</h2>
  <div class="method-box">
    <p>${B.methodText}${r.meta.analysis_mode === 'model' ? B.methodModel : ''}</p>
  </div>
</section>

${
  r.findings.length
    ? `<section class="new-page appendix">
  <h2>${B.appendix}</h2>
  <p class="small muted">${B.appendixNote}</p>
  <h3>${B.techScores}</h3>
  <table class="data">
    <colgroup><col style="width:40mm"><col><col style="width:24mm"></colgroup>
    <thead><tr>${B.techCols.map((x) => `<th>${x}</th>`).join('')}</tr></thead>
    <tbody>${techRowsTable}</tbody>
  </table>
  <h3>${B.issues.replace(/^\d+\.\s*/, '')}</h3>
  <table class="data">
    <colgroup><col style="width:7mm"><col><col style="width:40mm"><col style="width:32mm"></colgroup>
    <thead><tr>${B.appCols.map((x) => `<th>${x}</th>`).join('')}</tr></thead>
    <tbody>${techRows}</tbody>
  </table>
</section>`
    : ''
}

</body>
</html>`;
}

function hf(r, inner) {
  const dir = r.meta.lang === 'en' ? 'ltr' : 'rtl';
  return `<div style="width:100%;font-size:7.5pt;color:#5B6787;padding:0 16mm;direction:${dir};font-family:'Report Sans',sans-serif;display:flex;justify-content:space-between;">
    <style>${FONT_CSS}</style>${inner}</div>`;
}

export function headerTemplate(r) {
  const L = LABELS[r.meta.lang === 'en' ? 'en' : 'ar'];
  const bidi = r.meta.lang === 'en' ? bidiEn : bidiAr;
  return hf(r, `<span>${L.header} — ${bidi(r.product_name)}</span><span>${bidi(r.journey)}</span>`);
}

export function footerTemplate(r) {
  const L = LABELS[r.meta.lang === 'en' ? 'en' : 'ar'];
  return hf(r, `<span>${L.page} <span class="pageNumber"></span> ${L.of} <span class="totalPages"></span></span><span dir="ltr">${formatDate(r.meta.created_at)}</span>`);
}
