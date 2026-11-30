// web/lib/i18n/integrations.ts
// Copy for the public /plug-in-integrations page.
//
// Keep the language honest: the gateway and redemption lifecycle are built, and
// the WordPress/WooCommerce plugin is available in sandbox. No other platform
// connector is live. Future platform names are targets, not claims.

import type { Copy } from './index';

const en = {
  meta: {
    title: 'Plug in integrations | Tazella',
    description:
      'Add Tazella gift cards as a payment method on your WordPress or WooCommerce store. One marketplace, one ledger, one verified business identity.',
    ogTitle: 'Plug Tazella gift cards into your WooCommerce store',
    ogDescription:
      'The official Tazella Gift Cards plugin for WordPress: verify, preview, reserve, capture and refund — with money decided on the server.',
  },
  hero: {
    eyebrow: 'Tazella for platforms',
    title: 'Plug in integrations',
    lede:
      'Make Tazella gift cards a payment method at your checkout. One verified business identity, one balance ledger and one redemption history — wherever the card is spent.',
    primaryCta: 'Talk to our team',
    secondaryCta: 'See how it works',
    trustOne: 'One source of truth',
    trustTwo: 'Backend-authorised',
    trustThree: 'Sandbox first',
    statusNote:
      'WordPress/WooCommerce is available in sandbox today. Other platform integrations are in development and will be published here once they are ready.',
  },
  value: {
    eyebrow: 'Why plug in',
    title: 'One gift card, usable beyond our own app.',
    body:
      'The marketplace stays the source of truth. Your store asks Tazella to check a card and move value; it never holds a balance of its own.',
    cards: [
      {
        title: 'For customers',
        body:
          'Pay with a gift card at your WooCommerce checkout instead of typing a code somewhere else.',
      },
      {
        title: 'For stores',
        body:
          'Add a local gift-card payment method to WooCommerce through one documented API: validate, preview, reserve, capture and refund.',
      },
      {
        title: 'For businesses',
        body:
          'Your WooCommerce store identity is mapped to your Tazella business and verified before it can accept a card.',
      },
      {
        title: 'For finance',
        body:
          'Every redemption and reversal lands in the same ledger and redemption history used by the marketplace today.',
      },
    ],
  },
  flow: {
    eyebrow: 'Payment lifecycle',
    title: 'Five steps, one authoritative decision-maker.',
    body:
      'Your store can request an operation. Tazella alone decides whether the card is valid, who owns it, how much is available and when value moves.',
    steps: [
      {
        title: 'Map and verify',
        body:
          'Your WooCommerce store is linked to a Tazella business and verified. An ID typed by a user is never proof of ownership.',
      },
      {
        title: 'Validate and preview',
        body:
          'Read-only checks return a masked card, currency and available balance. No hold is created and no money moves.',
      },
      {
        title: 'Reserve',
        body:
          'A short-lived hold locks the eligible amount. The ledger is untouched, and the hold expires if checkout stalls.',
      },
      {
        title: 'Capture or release',
        body:
          'Capture writes the redemption and ledger entry. Release cancels the hold without writing any ledger entry.',
      },
      {
        title: 'Refund or reconcile',
        body:
          'A reversal is an audited, idempotent ledger entry. Uncertain payment states become a reconciliation case, never a guess.',
      },
    ],
    note:
      'An external redemption is never a purchase: it creates no order, no invoice and no fulfilment in the marketplace.',
  },
  wordpress: {
    eyebrow: 'For WordPress',
    title: 'Drop it into WooCommerce.',
    body:
      'Generate a key in your vendor dashboard, paste it into the plugin, and the gift-card method appears at checkout.',
    steps: [
      {
        title: 'Get your key',
        body:
          'In the vendor dashboard open Settings → WordPress payment keys and create a sandbox key. It is shown once.',
      },
      {
        title: 'Install the plugin',
        body:
          'Upload the Tazella Gift Cards ZIP in WordPress, activate it, then paste the API key and signing secret into the payment settings.',
      },
      {
        title: 'Take payments',
        body:
          'Works with classic shortcode checkout and WooCommerce Blocks. The card must match the store currency; no conversion is performed.',
      },
    ],
    downloadTitle: 'Download the plugin',
    downloadBody:
      'The installable ZIP is built from the same source as the gateway. Version {version}. Upload it to WordPress as-is — do not unzip it first.',
    downloadCta: 'Download plugin (ZIP)',
    downloadNote:
      'The connection check on the payment settings page must read “Connection verified” before you enable the method.',
    requirementsTitle: 'Before you start',
    requirements: [
      'WordPress 6.4 or newer with WooCommerce 8.0 or newer active.',
      'PHP 7.4 or newer, and HTTPS on the store domain.',
      'A verified store mapping in Tazella. A key is issued for exactly one mapping.',
      'Store currency equal to the currency configured in the plugin. No conversion is performed.',
    ],
    installTitle: 'Install in five steps',
    installSteps: [
      'Download the ZIP above and keep it zipped.',
      'In WordPress open Plugins → Add New → Upload Plugin, choose the ZIP, then Install Now.',
      'Activate “Tazella Gift Cards”.',
      'Open WooCommerce → Settings → Payments → Tazella gift cards, paste the API key and signing secret, and pick the environment the key was issued for.',
      'Save the settings. Confirm the connection check passes, enable the method, and place a sandbox order.',
    ],
    keysCta: 'Open WordPress payment keys',
    note:
      'This is an early plugin. Run it in sandbox first; production access requires verification and a production key.',
  },
  api: {
    eyebrow: 'For developers',
    title: 'The integration surface at a glance.',
    body:
      'A small, explicit API. Every money-moving call is authenticated, signed, rate-limited and idempotent.',
    headersTitle: 'Request headers',
    headers: [
      { name: 'Authorization', body: 'Bearer platform API key, stored server-side as a hash.' },
      { name: 'X-Timestamp / X-Signature', body: 'HMAC-SHA256 over the timestamp and raw body.' },
      { name: 'X-Idempotency-Key', body: 'Required on every money-moving operation.' },
    ],
    headersNote:
      'Platform, environment and store are derived from the key. Optional matching headers are accepted for platform-level connectors.',
    endpointsTitle: 'Operations',
    endpoints: [
      { method: 'GET', path: '/health', body: 'Credential and platform status.' },
      { method: 'POST', path: '/gift-cards/validate', body: 'Read-only card and merchant check.' },
      { method: 'POST', path: '/gift-cards/preview', body: 'Read-only eligible amount.' },
      { method: 'POST', path: '/reservations', body: 'Create a short-lived hold.' },
      { method: 'GET', path: '/reservations/{reference}', body: 'Reservation state.' },
      { method: 'POST', path: '/reservations/{reference}/capture', body: 'Finalise the redemption.' },
      { method: 'POST', path: '/reservations/{reference}/release', body: 'Cancel a hold.' },
      { method: 'POST', path: '/redemptions/{id}/refund', body: 'Audited reversal.' },
      { method: 'POST', path: '/orders/events', body: 'Verified platform order event.' },
    ],
    note:
      'The public API is under `/api/integrations/v1/`. Credentials and signing secrets are issued by Tazella; the checkout component never holds them.',
    idempotency:
      'Repeating a request with the same idempotency key returns the original response. Reusing a key with different content is rejected.',
    environments:
      'Sandbox and production are separate credential environments. Sandbox tests never touch production data.',
  },
  trust: {
    eyebrow: 'Safety by design',
    title: 'What the integration cannot do.',
    body: 'The same rules that protect the marketplace apply when a card is spent outside it.',
    bullets: [
      'No second balance store, ledger, business identity system or login.',
      'No money decision in the browser or in the checkout component.',
      'No full card code, buyer identity or internal voucher ID returned to a platform.',
      'No silent currency conversion, and no capture above the reserved amount.',
      'No release of a captured payment; uncertainty goes to reconciliation.',
      'No secret in client-side code, analytics or request logs.',
    ],
  },
  faq: {
    eyebrow: 'Questions',
    title: 'Good to know.',
    items: [
      {
        q: 'Which platforms are supported today?',
        a: 'WordPress/WooCommerce, through the official Tazella Gift Cards plugin, in sandbox. Other integrations are in development and will be published here once they are approved and available.',
      },
      {
        q: 'Does this create another gift-card system?',
        a: 'No. External payments write to the same vouchers, ledger entries and redemption history as in-app redemptions. The marketplace remains the single source of truth.',
      },
      {
        q: 'Does my store get the full card number?',
        a: 'No. Your store receives a masked card and only the information needed to complete a payment. The backend resolves the business and balance itself.',
      },
      {
        q: 'What happens if a payment is uncertain?',
        a: 'The reservation moves to a reconciliation case. Tazella does not guess, release captured value or duplicate a deduction.',
      },
      {
        q: 'Can I use this on my WordPress or WooCommerce store?',
        a: 'Yes, in sandbox. The WooCommerce plugin supports classic and block checkout. Generate a key in your vendor dashboard, paste the key and signing secret into the plugin, and everything else is derived from the key. It is not yet production-certified.',
      },
      {
        q: 'Where do I download the WordPress plugin?',
        a: 'From the WordPress section of this page. The ZIP is public and versioned. Upload it in Plugins → Add New → Upload Plugin. You still need a sandbox key from your vendor dashboard before the payment method appears at checkout.',
      },
      {
        q: 'How do I start an integration?',
        a: 'Contact our team with your platform, business and target go-live environment. We will review capabilities and issue sandbox credentials only where an integration is approved.',
      },
    ],
  },
  cta: {
    eyebrow: 'Let’s connect',
    title: 'Make gift cards work at your checkout.',
    body:
      'Download the WordPress plugin to start in sandbox, or contact our team about bringing Tazella gift cards to another platform.',
    primary: 'Contact the team',
    secondary: 'Become a vendor',
  },
  dashboard: {
    eyebrow: 'Integrations',
    title: 'WordPress payment keys',
    description:
      'Each key belongs to one verified store mapping and can only redeem that business’s cards.',
    noMapping:
      'No verified store mapping yet. Contact Tazella to connect your WordPress site before generating a key.',
    mapping: 'Verified store',
    status: 'Status',
    credentials: 'Keys',
    noCredentials: 'No keys have been issued yet.',
    generate: 'Generate a key',
    environment: 'Environment',
    sandbox: 'Sandbox',
    production: 'Production',
    label: 'Label',
    labelPlaceholder: 'My WordPress site',
    create: 'Create key',
    shownOnce: 'Copy these now. They are shown only once.',
    apiKey: 'Secret key',
    publishableKey: 'Publishable key',
    signingSecret: 'Signing secret',
    warning: 'Store the secret key and signing secret in the WordPress plugin. The publishable key is only for the hosted modal and mobile SDKs — it can check and reserve, never confirm.',
    revoke: 'Revoke',
    active: 'Active',
    revoked: 'Revoked',
    lastUsed: 'Last used',
    never: 'Never',
    needPermission: 'Only owners and managers can manage keys.',
  },
};

const ar: typeof en = {
  meta: {
    title: 'ربط التكاملات | تازيلا',
    description:
      'أضف بطاقات هدايا تازيلا كوسيلة دفع على متجرك في ووردبريس أو WooCommerce. سوق واحد، دفتر أستاذ واحد، وهوية عمل مؤكدة واحدة.',
    ogTitle: 'اربط بطاقات هدايا تازيلا بمتجرك على WooCommerce',
    ogDescription:
      'إضافة تازيلا الرسمية لبطاقات الهدايا في ووردبريس: تحقق، معاينة، حجز، تحصيل واسترداد — مع قرار مالي تتخذه الخوادم وحدها.',
  },
  hero: {
    eyebrow: 'تازيلا للمنصات',
    title: 'ربط التكاملات',
    lede:
      'اجعل بطاقات هدايا تازيلا وسيلة دفع عند إتمام الطلب في متجرك. هوية عمل مؤكدة واحدة، دفتر أستاذ واحد، وسجل استرداد واحد — أينما أُنفقت البطاقة.',
    primaryCta: 'تحدث مع فريقنا',
    secondaryCta: 'شاهد كيف تعمل',
    trustOne: 'مصدر واحد للحقيقة',
    trustTwo: 'قرار من الخادم',
    trustThree: 'بيئة تجريبية أولاً',
    statusNote:
      'ووردبريس/WooCommerce متاح في البيئة التجريبية اليوم. تكاملات المنصات الأخرى قيد التطوير وستُنشر هنا عندما تصبح جاهزة.',
  },
  value: {
    eyebrow: 'لماذا نربط',
    title: 'بطاقة هدية واحدة، خارج تطبيقنا أيضاً.',
    body:
      'يظل السوق هو مصدر الحقيقة. يطلب متجرك من تازيلا التحقق من البطاقة وتحويل القيمة، ولا يحتفظ برصيد خاص به.',
    cards: [
      {
        title: 'للعملاء',
        body: 'ادفع ببطاقة هدية عند إتمام الطلب في متجرك على WooCommerce بدلاً من إدخال الرمز في مكان آخر.',
      },
      {
        title: 'للمتاجر',
        body: 'أضف وسيلة دفع محلية ببطاقات الهدايا إلى WooCommerce عبر واجهة موثقة: تحقق، معاينة، حجز، تحصيل واسترداد.',
      },
      {
        title: 'للأنشطة التجارية',
        body: 'يُربط معرف متجرك على WooCommerce بنشاطك في تازيلا ويُتحقق منه قبل قبول أي بطاقة.',
      },
      {
        title: 'للشؤون المالية',
        body: 'كل استرداد أو إلغاء يُسجّل في دفتر الأستاذ وسجل الاسترداد نفسيهما اللذين يستخدمهما السوق اليوم.',
      },
    ],
  },
  flow: {
    eyebrow: 'دورة الدفع',
    title: 'خمس خطوات، وصانع قرار واحد.',
    body:
      'يمكن لمتجرك طلب العملية، لكن تازيلا وحدها تقرر صحة البطاقة ومالكها والمتوفر منها ومتى تُحوّل القيمة.',
    steps: [
      {
        title: 'الربط والتحقق',
        body: 'يُربط متجرك على WooCommerce بنشاط تازيلا ويُتحقق منه. المعرف الذي يُدخله المستخدم ليس دليلاً على الملكية.',
      },
      {
        title: 'التحقق والمعاينة',
        body: 'فحوصات للقراءة فقط تعرض بطاقة مقنّعة والعملة والرصيد المتاح. لا يُنشأ حجز ولا تُحوّل أموال.',
      },
      {
        title: 'الحجز',
        body: 'يُثبّت حجز قصير الأمد المبلغ المؤهل. دفتر الأستاذ لا يتغير، وينتهي الحجز إذا توقف إتمام الطلب.',
      },
      {
        title: 'التحصيل أو الإلغاء',
        body: 'التحصيل يسجّل الاسترداد والقيد في دفتر الأستاذ. الإلغاء يفك الحجز دون أي قيد مالي.',
      },
      {
        title: 'الاسترداد أو التسوية',
        body: 'الإلغاء المالي قيد موثق وخاضع للمطابقة. حالات الدفع غير المؤكدة تتحول إلى ملف تسوية، لا إلى تخمين.',
      },
    ],
    note: 'الاسترداد الخارجي ليس عملية شراء: لا ينشئ طلباً ولا فاتورة ولا أي تنفيذ داخل السوق.',
  },
  wordpress: {
    eyebrow: 'لووردبريس',
    title: 'أضفه إلى WooCommerce.',
    body: 'أنشئ مفتاحاً من لوحة البائع، الصقه في الإضافة، وستظهر وسيلة الدفع ببطاقة الهدايا عند إتمام الطلب.',
    steps: [
      { title: 'احصل على المفتاح', body: 'في لوحة البائع افتح الإعدادات ← مفاتيح دفع ووردبريس وأنشئ مفتاحاً تجريبياً. يظهر مرة واحدة فقط.' },
      { title: 'ثبّت الإضافة', body: 'ارفع ملف Tazella Gift Cards ZIP في ووردبريس، فعّله، ثم الصق مفتاح الواجهة وسر التوقيع في إعدادات الدفع.' },
      { title: 'استقبل المدفوعات', body: 'يعمل مع إتمام الطلب التقليدي وكتل WooCommerce. يجب أن تطابق البطاقة عملة المتجر؛ ولا يتم أي تحويل عملة.' },
    ],
    downloadTitle: 'حمّل الإضافة',
    downloadBody:
      'ملف ZIP القابل للتركيب مبني من المصدر نفسه المستخدم في البوابة. الإصدار {version}. ارفعه إلى ووردبريس كما هو — دون فك الضغط أولاً.',
    downloadCta: 'تحميل الإضافة (ZIP)',
    downloadNote:
      'يجب أن يظهر «تم التحقق من الاتصال» في صفحة إعدادات الدفع قبل تفعيل وسيلة الدفع.',
    requirementsTitle: 'قبل أن تبدأ',
    requirements: [
      'ووردبريس 6.4 أو أحدث مع WooCommerce 8.0 أو أحدث مفعّل.',
      'PHP 7.4 أو أحدث، وHTTPS على نطاق المتجر.',
      'ربط متجر مؤكد في تازيلا. يُصدر المفتاح لربط واحد فقط.',
      'عملة المتجر مطابقة للعملة المضبوطة في الإضافة. لا يتم أي تحويل.',
    ],
    installTitle: 'التثبيت في خمس خطوات',
    installSteps: [
      'حمّل ملف ZIP أعلاه واتركه مضغوطاً.',
      'في ووردبريس افتح إضافات ← أضف جديداً ← رفع إضافة، اختر الملف ثم «ثبّت الآن».',
      'فعّل «Tazella Gift Cards».',
      'افتح WooCommerce ← الإعدادات ← الدفع ← Tazella gift cards، والصق مفتاح الواجهة وسر التوقيع، واختر البيئة التي أُصدر لها المفتاح.',
      'احفظ الإعدادات. تأكد من نجاح فحص الاتصال، ثم فعّل وسيلة الدفع ونفّذ طلباً تجريبياً.',
    ],
    keysCta: 'افتح مفاتيح دفع ووردبريس',
    note: 'هذه إضافة مبكرة. اختبرها أولاً في البيئة التجريبية؛ الوصول للإنتاج يتطلب التحقق ومفتاح إنتاج.',
  },
  api: {
    eyebrow: 'للمطورين',
    title: 'لمحة عن واجهة التكامل.',
    body: 'واجهة صغيرة وواضحة. كل عملية تحوّل أموالاً موثقة وموقّعة ومحددة المعدل وخاضعة للمطابقة.',
    headersTitle: 'ترويسات الطلب',
    headers: [
      { name: 'Authorization', body: 'مفتاح منصة يحمله الرابط، ويُخزّن كتجزئة على الخادم.' },
      { name: 'X-Timestamp / X-Signature', body: 'توقيع HMAC-SHA256 على الطابع الزمني وجسم الطلب.' },
      { name: 'X-Idempotency-Key', body: 'مطلوب في كل عملية تحوّل أموالاً.' },
    ],
    headersNote: 'المنصة والبيئة والمتجر تُستمد من المفتاح. تُقبل ترويسات مطابقة اختيارية لتكاملات مستوى المنصة.',
    endpointsTitle: 'العمليات',
    endpoints: [
      { method: 'GET', path: '/health', body: 'حالة بيانات الدخول والمنصة.' },
      { method: 'POST', path: '/gift-cards/validate', body: 'فحص للقراءة فقط للبطاقة والتاجر.' },
      { method: 'POST', path: '/gift-cards/preview', body: 'المبلغ المؤهل للقراءة فقط.' },
      { method: 'POST', path: '/reservations', body: 'إنشاء حجز قصير الأمد.' },
      { method: 'GET', path: '/reservations/{reference}', body: 'حالة الحجز.' },
      { method: 'POST', path: '/reservations/{reference}/capture', body: 'إتمام الاسترداد.' },
      { method: 'POST', path: '/reservations/{reference}/release', body: 'إلغاء الحجز.' },
      { method: 'POST', path: '/redemptions/{id}/refund', body: 'إلغاء مالي موثق.' },
      { method: 'POST', path: '/orders/events', body: 'حدث طلب موثق من المنصة.' },
    ],
    note: 'الواجهة العامة تحت `/api/integrations/v1/`. بيانات الدخول وأسرار التوقيع تصدرها تازيلا، ولا يحملها مكوّن إتمام الطلب.',
    idempotency: 'إعادة الطلب بالمفتاح نفسه تُعيد الاستجابة الأصلية. إعادة استخدام المفتاح بمحتوى مختلف تُرفض.',
    environments: 'بيئتا sandbox وproduction منفصلتان. اختبارات البيئة التجريبية لا تمس بيانات الإنتاج.',
  },
  trust: {
    eyebrow: 'الأمان بالتصميم',
    title: 'ما لا يستطيع التكامل فعله.',
    body: 'القواعد نفسها التي تحمي السوق تسري عند إنفاق البطاقة خارجه.',
    bullets: [
      'لا رصيد إضافي ولا دفتر أستاذ ولا نظام هوية ولا دخول منفصل.',
      'لا قرار مالي في المتصفح أو في مكوّن إتمام الطلب.',
      'لا رقم بطاقة كامل ولا هوية المشتري ولا معرف بطاقة داخلي للمنصة.',
      'لا تحويل عملة ضمني، ولا تحصيل فوق المبلغ المحجوز.',
      'لا إلغاء لدفع مُحصّل؛ أي عدم يقين يذهب إلى التسوية.',
      'لا أسرار في كود العميل ولا في التحليلات ولا في سجلات الطلبات.',
    ],
  },
  faq: {
    eyebrow: 'أسئلة',
    title: 'ما تحتاج معرفته.',
    items: [
      {
        q: 'ما المنصات المدعومة اليوم؟',
        a: 'ووردبريس/WooCommerce عبر إضافة تازيلا الرسمية لبطاقات الهدايا، في البيئة التجريبية. التكاملات الأخرى قيد التطوير وستُنشر هنا بعد اعتمادها وتوفرها.',
      },
      {
        q: 'هل ينشئ هذا نظام بطاقات هدايا آخر؟',
        a: 'لا. عمليات الدفع الخارجية تكتب في البطاقات وقيود دفتر الأستاذ وسجل الاسترداد نفسها المستخدمة داخل التطبيق. السوق هو مصدر الحقيقة الوحيد.',
      },
      {
        q: 'هل يحصل متجري على رقم البطاقة كاملاً؟',
        a: 'لا. يحصل متجرك على بطاقة مقنّعة فقط وعلى المعلومات اللازمة لإتمام الدفع. يتحقق الخادم من التاجر والرصيد بنفسه.',
      },
      {
        q: 'ماذا يحدث إذا كان الدفع غير مؤكد؟',
        a: 'ينتقل الحجز إلى ملف تسوية. لا تخمّن تازيلا، ولا تُطلق قيمة مُحصّلة، ولا تكرر الخصم.',
      },
      {
        q: 'هل أستطيع استخدام هذا على متجري ووردبريس أو WooCommerce؟',
        a: 'نعم، في البيئة التجريبية. تدعم إضافة WooCommerce إتمام الطلب التقليدي وكتل WooCommerce. أنشئ مفتاحاً من لوحة البائع، الصق المفتاح وسر التوقيع في الإضافة، وكل شيء آخر يُستمد من المفتاح. لم تُعتمد للإنتاج بعد.',
      },
      {
        q: 'من أين أحمّل إضافة ووردبريس؟',
        a: 'من قسم ووردبريس في هذه الصفحة. ملف ZIP متاح للعموم ومُصدّر بإصدار. ارفعه من إضافات ← أضف جديداً ← رفع إضافة. ما زلت تحتاج مفتاحاً تجريبياً من لوحة البائع قبل ظهور وسيلة الدفع عند إتمام الطلب.',
      },
      {
        q: 'كيف أبدأ التكامل؟',
        a: 'تواصل مع فريقنا واذكر المنصة والنشاط التجاري والبيئة المستهدفة. سنراجع القدرات ونصدر بيانات الدخول التجريبية حيث يُوافق على التكامل.',
      },
    ],
  },
  cta: {
    eyebrow: 'لنربط',
    title: 'اجعل بطاقات الهدايا تعمل عند إتمام الطلب.',
    body: 'حمّل إضافة ووردبريس للبدء في البيئة التجريبية، أو تواصل مع فريقنا لجلب بطاقات هدايا تازيلا إلى منصة أخرى.',
    primary: 'تواصل مع الفريق',
    secondary: 'سجّل متجرك',
  },
  dashboard: {
    eyebrow: 'التكاملات',
    title: 'مفاتيح دفع ووردبريس',
    description: 'كل مفتاح يخص ربط متجر مؤكد واحد، ولا يمكنه استرداد بطاقات نشاط تجاري آخر.',
    noMapping: 'لا يوجد ربط متجر مؤكد بعد. تواصل مع تازيلا لربط موقع ووردبريس قبل إنشاء مفتاح.',
    mapping: 'المتجر المؤكد',
    status: 'الحالة',
    credentials: 'المفاتيح',
    noCredentials: 'لم تُصدر أي مفاتيح بعد.',
    generate: 'إنشاء مفتاح',
    environment: 'البيئة',
    sandbox: 'تجريبي',
    production: 'إنتاج',
    label: 'الاسم',
    labelPlaceholder: 'موقعي على ووردبريس',
    create: 'إنشاء',
    shownOnce: 'انسخ هذه القيم الآن. تظهر مرة واحدة فقط.',
    apiKey: 'المفتاح السري',
    publishableKey: 'المفتاح العام',
    signingSecret: 'سر التوقيع',
    warning: 'احفظ المفتاح السري وسر التوقيع في إضافة ووردبريس. المفتاح العام مخصص فقط لنافذة الدفع وإضافات الجوال — يمكنه التحقق والحجز، ولا يمكنه التحصيل.',
    revoke: 'إلغاء',
    active: 'نشط',
    revoked: 'ملغي',
    lastUsed: 'آخر استخدام',
    never: 'لم يُستخدم',
    needPermission: 'المالكون والمدراء فقط هم من يديرون المفاتيح.',
  },
};

export const integrationsCopy: Copy<typeof en> = { en, ar };
