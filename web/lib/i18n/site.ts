// web/lib/i18n/site.ts
// The words on the public website.
//
// The English object is written first. The Arabic object is typed against it,
// so a missing translation is a compile error rather than a page that
// half-switches to Arabic.
import type { Copy } from './index';

const en = {
  nav: {
    main: 'Main',
    vendors: 'Vendors',
    offers: 'Offers & bundles',
    aiGiftCards: 'AI gift cards',
    business: 'For business',
    businessOverview: 'Business gifts',
    vendorSignUp: 'Become a vendor',
    partnerSignUp: 'Become a partner',
    howItWorks: 'How it works',
    contact: 'Contact',
    vendorSignIn: 'Vendor sign in',
    getTheApp: 'Get the app',
    openMenu: 'Open the menu',
    closeMenu: 'Close the menu',
  },
  home: {
    heroTitleLine1: 'Your local favourites,',
    heroTitleLine2: 'ready in your',
    heroTitleAccent: 'wallet',
    heroLede:
      'The everyday prepaid wallet for local businesses in Qatar. Buy gift cards, prepaid bundles and store credit for yourself or as a gift — keep them in your wallet, spend in parts, and save when you prepay.',
    browseBusinesses: 'Browse businesses',
    walletReady: 'Apple & Google Wallet ready',
    spendInParts: 'Spend in parts',
    englishAndArabic: 'English & Arabic',
    artThreeSessions: '3 sessions',
    artSlowDown: 'Prepaid bundle · valid 12 months',
    artTreatYourself: 'For you or a gift · no expiry',
    artOneAdventure: 'One adventure',
    artForTwo: 'For two · Doha Corniche',
    artSentWhatsApp: 'Sent on WhatsApp',
    artScanCounter: 'Scan at the counter',
    artAddedWallet: 'Added to Wallet',
    statBusinesses: 'Businesses on Tazella',
    statGifts: 'Cards & bundles ready',
    statCategories: 'Categories to explore',
    statWays: 'Ways to use Tazella',
    eyebrowThreeWays: 'One wallet, many ways to pay ahead',
    titleThreeWays: 'For yourself, for someone else, or for your team.',
    bodyThreeWays:
      'Keep a coffee bundle in your wallet, send a spa gift, or reward a whole team. Every card is stored digitally, can be spent in parts, and shows its value clearly.',
    typeGiftCards: 'Gift cards & store credit',
    typeGiftCardsBody:
      'Pick a business and an amount. Use it yourself or send it as a gift — the balance stays on the card until it reaches zero.',
    tagAnyAmount: 'Any amount',
    tagNoChangeLost: 'No change lost',
    typeExperiences: 'Prepaid bundles & experiences',
    typeExperiencesBody:
      'Prepay for packs with real value: 10 coffees, 5 sessions, a massage or a kayak trip. You see the regular price, bundle price and savings before you buy.',
    tagPackages: 'Save on bundles',
    tagBookATime: 'Book a time',
    typeCorporateRewards: 'Corporate rewards',
    typeCorporateRewardsBody:
      'Buy codes in bulk, distribute them to your team, and see exactly what has been redeemed. Built for HR and finance.',
    tagBulkCodes: 'Bulk codes',
    tagReports: 'Reports',
    eyebrowCorporate: 'For companies',
    titleCorporate: 'Buy ahead for your whole team.',
    bodyCorporate:
      'Prepaid bundles, store credit and bulk codes for staff and clients — one invoice, one dashboard, every redemption tracked.',
    corporateCta: 'Explore business purchases',
    offersTitle: 'Offers and prepaid bundles',
    offersLede:
      'Every live offer from approved businesses. Prepay for yourself, send one as a gift, or buy for your team.',
    offersEmpty: 'No live offers yet',
    offersEmptyBody: 'Businesses publish new offers often — check back soon.',
    eyebrowLocal: 'Local favourites',
    titleLocal: 'Independent businesses doing lovely things.',
    bodyLocal:
      'Every business is reviewed before they go live. No chains, no filler — just places worth leaving the house for.',
    allBusinesses: 'All businesses',
    emptyBusinessesTitle: 'Businesses are moving in',
    emptyBusinessesBody: 'We are onboarding our first Doha partners right now. Check back soon.',
    enterprisePartner: 'Enterprise partner',
    qatar: 'Qatar',
    localFavourite: 'A local favourite on Tazella.',
    viewGifts: 'View offers',
    eyebrowReady: 'Ready to use or send',
    titleReady: 'Cards and bundles people are picking this week.',
    emptyGiftsTitle: 'No live offers yet',
    emptyGiftsBody: 'Once our businesses publish their offers, they will appear right here.',
    tazellaPartner: 'Tazella partner',
    eyebrowSimple: 'Simple by design',
    titleSimple: 'From “I want this” to in your wallet, in under a minute.',
    step1Title: 'Choose a card or bundle',
    step1Body: 'Pick a business, an amount, or a prepaid bundle with clear savings.',
    step2Title: 'Keep it or gift it',
    step2Body: 'Add it to your own wallet, or add a note, design and delivery for someone else.',
    step3Title: 'Pay and save',
    step3Body: 'Pay securely. Prepaid bundles show what you save before checkout.',
    step4Title: 'Spend it slowly',
    step4Body: 'Scan at the counter. Whatever is left stays in your wallet for next time.',
    eyebrowForVendors: 'For vendors',
    titleForVendors: 'Get paid upfront. Welcome customers back.',
    bodyForVendors:
      'Sell gift cards, prepaid bundles and store credit on Tazella. Customers pay upfront, you get cash flow, and every redemption is tracked in one dashboard.',
    applyAsVendor: 'Apply as a vendor',
    corporateGifting: 'Corporate gifting',
    titleVerified: 'Every card is verified.',
    bodyVerified:
      'Balances live on our ledger, not on a screenshot. Vendors redeem with a scan and the remaining value is updated instantly.',
    checkPartial: 'Partial spending, always',
    checkExpiry: 'Expiry set by the vendor',
    checkWallet: 'Wallet passes with a QR code',
    titleOneBalance: 'One balance. No awkward maths.',
    bodyOneBalance:
      'Spend QAR 10 of a QAR 100 card and QAR 90 stays available. No value lost in a drawer, no “use it or lose it” pressure.',
    labelBalance: 'Wallet card balance',
    labelCoffee: 'Coffee and cake',
    labelAvailable: 'Still available',
    eyebrowGoodToKnow: 'Good to know',
    titleGoodToKnow: 'Questions people ask before their first card.',
    allAnswers: 'All answers',
    faq1Q: 'Can I spend only part of a card?',
    faq1A:
      'Yes. Every monetary card keeps a running balance. Spend QAR 10 from a QAR 100 card and QAR 90 remains for next time — whether you bought it for yourself or received it as a gift.',
    faq2Q: 'Can I buy for myself, or only as a gift?',
    faq2A:
      'Both. You can keep a card or prepaid bundle in your own Tazella wallet, or send it to someone by email, SMS, link or WhatsApp. They claim it and show the QR code at the vendor.',
    faq3Q: 'What is a prepaid bundle?',
    faq3A:
      'A prepaid bundle is a pack you pay for upfront — for example 10 coffees or 5 spa sessions — at a lower total price than buying them one by one. Tazella shows the regular price, bundle price and your savings before you buy.',
    faq4Q: 'Do cards work in Apple and Google Wallet?',
    faq4A:
      'Wallet passes are part of the Tazella app experience. Once you claim or buy a card, you can add it to your phone\'s wallet and show the QR code at the counter.',
  },
  faq: {
    eyebrow: 'Good to know',
    title: 'Everything you might ask before your first card.',
    lede:
      'Buying for yourself, sending a gift, redeeming at the counter, and settling as a vendor — here is how Tazella works.',
    sections: [
      {
        title: 'Buying and sending',
        items: [
          {
            q: 'Can I buy for myself, or only as a gift?',
            a: 'Both. You can keep a gift card, prepaid bundle or store credit in your own Tazella wallet, or send it to someone else. When you buy for yourself, it appears in My Wallet ready to use.',
          },
          {
            q: 'What is a prepaid bundle?',
            a: 'A prepaid bundle is a pack you pay for upfront — for example 10 coffees or 5 sessions — at a lower total price than buying one by one. You see the regular price, bundle price and your savings before you buy.',
          },
          {
            q: 'How do I send a gift?',
            a: 'Choose a business, pick an amount or package, add a message and design, then send it by email, SMS, link or WhatsApp. The recipient claims it and it lands in their wallet.',
          },
          {
            q: 'Can I schedule a gift for later?',
            a: 'Yes. Pick a delivery date during checkout and the gift will be held until that morning. You can see scheduled gifts in your account.',
          },
          {
            q: 'Can I cancel or refund a gift?',
            a: 'Unclaimed gifts can be cancelled from your account within the cancellation window. Once a gift has been claimed, it can no longer be refunded. Contact us if something is not right.',
          },
        ],
      },
      {
        title: 'Using your wallet',
        items: [
          {
            q: 'How do I claim or find my card?',
            a: 'Cards you buy for yourself appear in My Wallet automatically. If someone sent you a gift, tap the link in the message, sign in, and the card is added to your wallet.',
          },
          {
            q: 'Can I spend only part of a card?',
            a: 'Yes. Monetary cards keep a running balance. Spend QAR 10 of a QAR 100 card and QAR 90 remains for your next visit. The balance updates at the counter and in the app.',
          },
          {
            q: 'How do I use a prepaid bundle or experience?',
            a: 'Open the card in My Wallet and follow the vendor’s instructions. Some experiences need a booking; others can be used during opening hours. The card shows how many sessions remain.',
          },
          {
            q: 'Do cards expire?',
            a: 'Each vendor sets an expiry for their cards. The date is shown before you buy or claim it and on the card afterwards. Cards without an expiry stay valid until the balance or sessions reach zero.',
          },
          {
            q: 'Can I add a card to Apple or Google Wallet?',
            a: 'Yes — open a card in the app and use Add to Wallet. The pass shows the balance and a QR code that vendors scan at the counter.',
          },
        ],
      },
      {
        title: 'For vendors',
        items: [
          {
            q: 'How do I join Tazella?',
            a: 'Apply from the vendor sign-up page. Tell us about your business, what you sell and where you are. Our team reviews every application before your offers go live.',
          },
          {
            q: 'How do I get paid?',
            a: 'Customers pay upfront when they buy a gift card, prepaid bundle or store credit. Payouts and settlements are handled through the agreed payment flow, and your dashboard shows sales, commission and your share.',
          },
          {
            q: 'How do I redeem a card?',
            a: 'Open the Redeem screen in your vendor dashboard, enter the card code, and choose the amount or sessions used. The balance updates instantly and a reference is recorded for your reports.',
          },
          {
            q: 'Can I set my own prices and bundles?',
            a: 'Yes. Gift cards and store credit support custom amounts. Prepaid bundles have a fixed price, quantity and clear savings. Experience offers are packages you define with sessions and price.',
          },
        ],
      },
      {
        title: 'For businesses',
        items: [
          {
            q: 'Can we buy in bulk?',
            a: 'Yes. Enterprise partners buy codes in bulk, import them into the dashboard, and allocate them to employees or clients. Each code is encrypted at rest and only revealed when allocated.',
          },
          {
            q: 'Can we track redemptions?',
            a: 'The enterprise dashboard shows available, allocated, delivered and redeemed codes, plus reports by product and period. You can export the data whenever you need it.',
          },
          {
            q: 'Can the rewards be branded?',
            a: 'We can add a company message to the delivery email and agree a custom catalogue for larger programmes. Talk to our corporate team about what you need.',
          },
        ],
      },
    ],
    stillStuck: 'Still stuck?',
    stillStuckBody:
      'Send us a note and a real person will get back to you, usually the same day.',
    contactSupport: 'Contact support',
    browseVendors: 'Browse vendors',
  },
  contact: {
    eyebrow: 'Say hello',
    title: 'We are real people, in Doha.',
    lede:
      'Questions about a gift, a balance, a booking or a partnership — send us a note and we will help.',
    formTitle: 'Send us a message',
    formSuccess: 'Thank you — your message is with our team.',
    labelYourName: 'Your name',
    placeholderFullName: 'Full name',
    labelSubject: 'Subject',
    subjectGiftSupport: 'Gift support',
    subjectVendorQuestion: 'Vendor question',
    subjectCorporateGifting: 'Corporate gifting',
    subjectPress: 'Press or partnership',
    subjectOther: 'Something else',
    labelMessage: 'Message',
    placeholderHowCanWeHelp: 'How can we help?',
    sendMessage: 'Send message',
    replyNoteBefore: 'We usually reply within one working day. See our',
    privacyPolicy: 'privacy policy',
    replyNoteAfter: 'for how we handle your details.',
    phoneHours: 'Sunday to Thursday, 9am–6pm',
    officeTitle: 'Office',
    dohaQatar: 'Doha, Qatar',
    visitsByAppointment: 'Visits by appointment.',
    forVendorsTitle: 'For vendors',
    forVendorsBody:
      'Already selling on Tazella? Sign in to your dashboard for order and redemption support.',
    vendorFaq: 'Vendor FAQ',
    corporateQuoteBefore: 'Looking for a corporate quote? Use the',
    enterpriseEnquiryForm: 'enterprise enquiry form',
    corporateQuoteAfter: 'so it reaches the right team.',
  },
  corporate: {
    eyebrow: 'Tazella for business',
    title: 'Buy gift cards in bulk for your team and customers.',
    lede:
      'Register as a Business / Bulk Buyer to access exclusive corporate deals and volume pricing from vendors on Tazella. Get approved, browse bulk offers, place orders, and distribute digital gift cards from one place.',
    talkToTeam: 'Buy in bulk',
    partnerSignIn: 'Business sign in',
    trustInvoice: 'Invoices & receipts',
    trustReporting: 'Order history & exports',
    trustLocal: 'Exclusive bulk pricing',
    tileMembers: 'Register your business',
    tileMembersBody: 'Submit company details for approval',
    tileEach: 'Approved access',
    tileEachBody: 'Bulk prices visible only to approved buyers',
    tileRedeemed: 'Order & distribute',
    tileRedeemedBody: 'Track orders and export gift cards',
    eyebrowWhy: 'Why Tazella',
    titleWhy: 'Corporate bulk purchasing built into Tazella.',
    cardLocalTitle: 'Exclusive vendor bulk offers',
    cardLocalBody:
      'Vendors publish bulk-only products with discounted unit prices and volume tiers. Regular customers never see bulk pricing.',
    cardNumbersTitle: 'Clear totals and savings',
    cardNumbersBody:
      'Choose quantities, see tier pricing and totals update automatically, and place bulk orders with a full accounting breakdown.',
    cardSafeTitle: 'Approved and secure',
    cardSafeBody:
      'Business accounts are reviewed and approved by admins. Bulk offers and prices are enforced by backend permissions, not just the UI.',
    cardSendTitle: 'Send every card automatically',
    cardSendBody:
      'Upload the list of people as a CSV. Each person is matched to one gift card and gets their own link by email, ready to open in the Tazella app.',
    eyebrowHow: 'How it works',
    titleHow: 'From registration to delivery in four steps.',
    bodyHow:
      'Create a business account, get approved, and purchase exclusive bulk gift card offers with volume-based pricing and digital distribution.',
    check1: 'Register as a Business / Bulk Buyer with your company details',
    check2: 'Wait for admin approval to unlock restricted bulk deals and pricing',
    check3: 'Browse offers, choose quantity, apply tier pricing automatically and place a bulk order',
    check4: 'Upload your recipient list as CSV and let Tazella email each person their own gift card link',
    timeline: [
      { title: 'Register', body: 'Create a business account with company and contact details.' },
      { title: 'Approval', body: 'Admin reviews and approves your bulk buyer access.' },
      { title: 'Bulk deals', body: 'Browse exclusive offers, volume tiers and place bulk orders.' },
      { title: 'Distribute', body: 'Upload your list, and every gift card is emailed to its recipient.' },
    ],
    eyebrowUseCases: 'Use cases',
    titleUseCases: 'Built for teams and campaigns.',
    bodyUseCases:
      'Employee rewards, customer incentives, events, onboarding, wellness, Ramadan and National Day gifting — purchased in bulk at discounted rates.',
    useCases: [
      'Employee rewards',
      'Customer incentives',
      'Events & campaigns',
      'Onboarding',
      'Wellness',
      'Ramadan',
      'National Day',
      'Client gifts',
    ],
    eyebrowLetsTalk: 'Need a custom program?',
    titleLetsTalk: 'Talk to us about larger requirements.',
    bodyLetsTalk:
      'Register for self-serve bulk buying above, or send an enquiry if you need a custom catalogue, special pricing, or help planning a larger program.',
    officeTitle: 'Office',
    dohaQatar: 'Doha, Qatar',
    alreadyPartnerBefore: 'Already registered as a business buyer?',
    signInDashboard: 'Sign in to bulk deals',
    alreadyPartnerAfter: 'to browse offers, place orders and manage distribution.',
    enquiryTitle: 'Custom corporate enquiry',
    enquirySuccess: 'Thank you — your enquiry is with our team.',
    placeholderCompanyName: 'Company name',
    labelYourName: 'Your name',
    placeholderFullName: 'Full name',
    labelWorkEmail: 'Work email',
    labelTeamSize: 'Team size',
    optionSelect: 'Select',
    labelPlanning: 'What are you planning?',
    placeholderPlanning: 'Occasion, headcount, budget per person, timeline…',
    sendEnquiry: 'Send enquiry',
    formConsentBefore: 'By sending this form you agree to our',
    privacyPolicy: 'privacy policy',
    eyebrowCta: 'Corporate & bulk gift cards',
    titleCta: 'Exclusive pricing for approved business buyers.',
    bodyCta:
      'Register your company, get approved, and unlock vendor bulk deals with tiered pricing, order tracking, invoices and gift card distribution.',
    requestDemo: 'Register for bulk buying',
  },
  vendorSignup: {
    metaTitle: 'Become a vendor',
    metaDescription:
      'Get paid upfront when customers buy gift cards, prepaid bundles and wallet credit from your business. Free up cash flow and working capital with a guaranteed returning customer — without raising capital.',
    hero: {
      eyebrow: 'For vendors',
      title: 'Get paid today. Welcome them back tomorrow.',
      lede:
        'Every gift card, prepaid bundle or wallet top-up is like an interest-free advance for your business — with a guaranteed customer attached. Customers pay upfront, you get the cash flow and working capital you need without raising capital, and we handle the cards, checkout and every redemption.',
      primary: 'Apply as a vendor',
      secondary: 'See the integrations',
      trustOne: 'Paid upfront',
      trustTwo: 'Guaranteed returning customer',
      trustThree: 'No equity, no debt',
    },
    why: {
      eyebrow: 'Why join',
      title: 'Upfront cash, with a customer already committed.',
      body: 'Tazella turns future visits into working capital today, while handling the product, payments and tracking for you.',
      cards: [
        {
          title: 'Get paid upfront',
          body: 'When a customer buys a gift card, prepaid bundle or store credit, you get paid at purchase. That means immediate cash flow instead of waiting for the visit.',
        },
        {
          title: 'A guaranteed customer comes back',
          body: 'Unlike a loan, every prepaid sale comes with a customer who has already chosen your business. They return to redeem, and they often spend more when they do.',
        },
        {
          title: 'Sell more than gift cards',
          body: 'Offer gift cards, prepaid bundles, experiences and wallet credit. Bundles let customers prepay for packs like “10 coffees” or “5 sessions” and see their savings upfront.',
        },
        {
          title: 'We handle the hard part',
          body: 'Codes, balances, expiry, partial spending, wallet passes, redemptions and reporting are all managed by Tazella. No spreadsheets, no manual tracking.',
        },
      ],
    },
    integrations: {
      eyebrow: 'Sell everywhere',
      title: 'Let customers buy and spend on your website or app.',
      body: 'If you already sell online, Tazella gift cards and prepaid bundles become one more way to pay — without building a new checkout from scratch.',
      cards: [
        {
          title: 'WordPress plugin',
          body: 'Install the Tazella plugin on WooCommerce and gift cards appear as a payment method at checkout. The plugin holds the balance, confirms the order, and releases it if the order fails.',
        },
        {
          title: 'Hosted redeem page',
          body: 'Drop a link or WebView into any storefront. It handles code entry, partial redemption and the hold, then returns the result to your page.',
        },
        {
          title: 'REST API',
          body: 'Check, reserve, confirm and release from your own backend with server-to-server keys and idempotent calls.',
        },
        {
          title: 'Mobile SDKs',
          body: 'Flutter, React Native, iOS and Android SDKs open the same redeem sheet inside your app and return one result object.',
        },
      ],
      cta: 'Read the integration guide',
      note: 'Every path uses the same ledger, so a card cannot be spent twice.',
    },
    steps: {
      eyebrow: 'How it works',
      title: 'From application to upfront revenue.',
      body: 'Most vendors are live in a few steps. We review every business before it appears in the marketplace.',
      check1: 'Get paid upfront when customers buy',
      check2: 'Gift cards, bundles and wallet credit managed by Tazella',
      check3: 'Plugin, hosted page, API and SDKs included',
      check4: 'Redemptions and reporting ready for finance',
      timeline: [
        { title: 'Apply', body: 'Create your business account and tell us what you sell.' },
        {
          title: 'Get set up',
          body: 'We review your business, agree the commercial terms and prepare your listing.',
        },
        { title: 'Go live', body: 'Your gift cards and bundles appear in the marketplace, app and your own channels.' },
        {
          title: 'Get paid and welcome them back',
          body: 'Customers pay upfront, you receive the cash, and every redemption is tracked in your dashboard when they come in.',
        },
      ],
    },
    cta: {
      eyebrow: 'Ready for upfront cash flow?',
      title: 'Turn future visits into working capital today.',
      body: 'Join Tazella and sell gift cards, prepaid bundles and wallet credit — like an advance for your business, with a guaranteed customer attached. No equity. No loans. No raising capital.',
      primary: 'Apply as a vendor',
      secondary: 'Talk to us',
    },
  },
  partnerSignup: {
    metaTitle: 'Become a partner',
    metaDescription:
      'Bring your own gift card codes to Tazella. You keep issuing and redeeming in your own systems; we bring the marketplace, checkout and settlement. For established brands, retailers, hotels and experience providers.',
    hero: {
      eyebrow: 'For partners',
      title: 'Bring your own codes. Keep your own systems.',
      lede:
        'Already issue gift cards or vouchers? You keep issuing and redeeming them exactly as you do today. Tazella becomes another place customers discover and buy them — with settlement and reporting handled.',
      primary: 'Apply as a partner',
      secondary: 'Talk to us',
      trustOne: 'Your codes, your systems',
      trustTwo: 'No re-issue or migration',
      trustThree: 'Settlement & reporting',
    },
    why: {
      eyebrow: 'Why join',
      title: 'Distribution without changing how you work.',
      body: 'You stay the issuer. We add a sales channel and a clean reconciliation trail.',
      cards: [
        {
          title: 'Keep your codes',
          body: 'Import the codes you already issue. We encrypt them, check for duplicates and allocate one per order. Nothing is re-issued.',
        },
        {
          title: 'Redeem in your systems',
          body: 'Customers redeem through your POS, e-commerce or booking system. Your existing rules, balances and controls stay in charge.',
        },
        {
          title: 'Reach gift buyers',
          body: 'Your products appear in the Tazella marketplace, app and corporate gifting flows, in front of customers already looking to give.',
        },
        {
          title: 'Clear settlement',
          body: 'Orders, redemptions and commission are tracked per code so finance can reconcile without chasing spreadsheets.',
        },
      ],
    },
    difference: {
      eyebrow: 'Vendor or partner?',
      title: 'The only difference is who creates and redeems the card.',
      body: 'Both sell through Tazella. The difference is where the gift card lives.',
      vendorTitle: 'Vendor',
      vendorBody:
        'We create the gift cards for you and track the spending. You accept them with our dashboard, plugin, API or SDK.',
      vendorCta: 'I want Tazella to create my cards',
      partnerTitle: 'Partner',
      partnerBody:
        'You bring your own codes and redeem them through your own systems. We list, sell, allocate and report.',
      partnerCta: 'I already have my own codes',
      current: 'You are here',
    },
    steps: {
      eyebrow: 'How it works',
      title: 'From application to live inventory.',
      body: 'Partners are usually live once their products and codes are loaded.',
      check1: 'Your own codes, imported and encrypted',
      check2: 'Redemption stays in your systems',
      check3: 'Marketplace, app and corporate distribution',
      check4: 'Per-code settlement reporting',
      timeline: [
        {
          title: 'Apply',
          body: 'Create your partner account and tell us about your business and your codes.',
        },
        {
          title: 'Set up products',
          body: 'Define denominations, prices and validity, then import your codes.',
        },
        { title: 'Go live', body: 'Your products appear in the marketplace and app.' },
        {
          title: 'Allocate and reconcile',
          body: 'Every sale allocates one code; redemption and settlement are reported in your portal.',
        },
      ],
    },
    cta: {
      eyebrow: 'Already issuing gift cards?',
      title: 'Join Tazella as a partner.',
      body: 'Bring your catalogue and codes. We will set up your products, connect settlement and take you live.',
      primary: 'Apply as a partner',
      secondary: 'See the vendor option',
    },
  },
  download: {
    eyebrow: 'The Tazella app',
    title: 'Your local prepaid wallet, in one pocket.',
    lede:
      'Buy gift cards, prepaid bundles and store credit from Qatar\'s best independent businesses — for yourself or as a gift. Balances update as you spend, and every card has a QR code ready for the counter.',
    comingSoonOnThe: 'Coming soon on the',
    comingSoonOn: 'Coming soon on',
    testingNote:
      'The app is in final testing. Join the launch list and we will send one email when it is ready.',
    myGifts: 'My wallet',
    balanceRemaining: 'Balance remaining',
    sessionsUsed: '2 of 3 sessions',
    bookNextVisit: 'Book your next visit',
    readyToUse: 'Ready to use',
    sentInSeconds: 'Sent in seconds',
    walletReady: 'Wallet ready',
    eyebrowInside: 'Inside the app',
    titleInside: 'Small app, thoughtful details.',
    cardGiftsTitle: 'Cards, bundles and experiences',
    cardGiftsBody:
      'Buy a flexible amount, a prepaid bundle, or a vendor-made experience. Keep them in your wallet or send them as a gift, with clear balances and expiry dates.',
    cardScanTitle: 'One scan to redeem',
    cardScanBody:
      'Show the QR code at the counter. Vendors enter the amount or sessions used and the balance updates immediately.',
    cardWalletTitle: 'Apple and Google Wallet',
    cardWalletBody:
      'Add a card to your phone\'s wallet so it is always with you, even when the app is closed.',
    cardSendTitle: 'Send it your way',
    cardSendBody:
      'Email, SMS, a link or WhatsApp. Buy for yourself, or schedule a gift for a birthday morning with a note in your own words.',
    cardLanguagesTitle: 'English and Arabic',
    cardLanguagesBody:
      'The whole experience works in both languages, with a proper right-to-left layout when Arabic is selected.',
    cardRemindersTitle: 'Gentle reminders',
    cardRemindersBody:
      'A nudge before a card expires, and a note when someone claims what you sent. No noise.',
    eyebrowBeFirst: 'Be first',
    titleBeFirst: 'Join the launch list.',
    bodyBeFirst:
      'One email when the app goes live on iPhone and Android. No newsletter, no offers, no sharing your address.',
    beFirstSuccess: 'You are on the list. We will be in touch.',
    emailAddress: 'Email address',
    notifyMe: 'Notify me',
    browseFirstBefore: 'Prefer to browse first?',
    seeVendors: 'See the vendors already on Tazella',
    alreadyGiftTitle: 'Already have a card or gift?',
    alreadyGiftBody:
      'If someone sent you a Tazella link, or you bought a card for yourself, open it on this phone. You can claim it in the browser now; the app will pick it up when you install it.',
    howClaimingWorks: 'How claiming works',
    getHelp: 'Get help',
    walletNote:
      'Every card can be added to Apple Wallet or Google Wallet from the card screen in the app.',
  },
  vendors: {
    pageTitle: 'Businesses',
    eyebrow: 'The directory',
    title: 'Find a business worth leaving the house for.',
    ledeOne:
      '{count} business on Tazella, reviewed and ready to welcome you. Buy for yourself or as a gift, and spend in parts.',
    ledeMany:
      '{count} businesses on Tazella, reviewed and ready to welcome you. Buy for yourself or as a gift, and spend in parts.',
    searchPlaceholder: 'Search cafés, spas, adventures…',
    searchLabel: 'Search businesses',
    emptyTitle: 'Nothing matches that search',
    emptyBody:
      'Try a different word, or clear the filters to see everyone on Tazella.',
    clearFilters: 'Clear filters',
    enterprisePartner: 'Enterprise partner',
    qatar: 'Qatar',
    localFavourite: 'A local favourite on Tazella.',
    giftCountOne: 'gift',
    giftCountMany: 'gifts',
    viewGifts: 'View gifts',
  },
  vendorDetail: {
    notFound: 'Business not found',
    metaDescription: 'Gifts from {name} on Tazella.',
    allBusinesses: 'All businesses',
    enterprisePartner: 'Enterprise partner',
    verifiedBusiness: 'Verified business',
    qatar: 'Qatar',
    localFavourite: 'A local favourite on Tazella.',
    getTheAppToSend: 'Get the app to send',
    sentAndStored: 'Gifts are sent and stored in the Tazella app.',
    giftsFrom: 'Gifts from {name}',
    title: 'Pick something they will remember.',
    emptyTitle: 'Gifts are on the way',
    emptyBody: '{name} has not published an offer yet. Check back shortly.',
    thoughtfulGift: 'A thoughtful local gift.',
    validDays: 'Valid {days} days',
    validUntil: 'Valid until {date}',
    noExpiry: 'No expiry',
    sendThisGift: 'Send this gift',
    whereToFind: 'Where to find them',
    doha: 'Doha',
    seeVendorForHours: 'See vendor for hours',
    questionsTitle: 'Questions about this gift?',
    questionsBody:
      'Reach the Tazella team and we will help with delivery, balances or bookings.',
    contactUs: 'Contact us',
  },
  privacy: {
    eyebrow: 'Legal',
    title: 'Privacy policy',
    lastUpdated: 'Last updated: 11 November 2026',
    collectTitle: 'What we collect',
    collectBody:
      'Account details (name, email, phone), gift and order details, delivery details for the recipient, and the information you send us through support forms. Vendors provide business details, locations and payout information. Enterprise partners provide company and contact details.',
    useTitle: 'How we use it',
    useBody:
      'To create and secure your account, issue and deliver gifts, let vendors redeem them, calculate settlements, provide support, prevent fraud and meet our legal obligations. We also use aggregated, non-identifying information to understand which parts of the marketplace are working.',
    whoTitle: 'Who sees what',
    whoBody:
      'Vendors see the details needed to fulfil and redeem a gift, such as the recipient name, voucher code and redemption history. Enterprise partners see their own inventory and redemption reports. Our team sees what is needed to operate and support the platform. We do not sell personal data.',
    paymentsTitle: 'Payments',
    paymentsBody:
      'Card payments are processed by our licensed payment provider. Tazella does not store full card numbers. Payment references and status are kept so we can reconcile orders and refunds.',
    storageTitle: 'Storage and security',
    storageBody:
      'Data is stored with our cloud database provider using encryption in transit and at rest. Access is limited by role-based policies. Enterprise codes are stored encrypted and shown only when allocated. No system is perfect; if we become aware of a breach that affects you, we will tell you.',
    retentionTitle: 'Retention',
    retentionBody:
      'We keep account and transaction records for as long as needed to provide the service and meet accounting and legal requirements. Support messages are kept for two years unless they relate to an open dispute.',
    choicesTitle: 'Your choices',
    choicesBodyOne:
      'You can ask for a copy of your data, correct it, or ask us to close your account. Some records must be kept for tax and accounting. Email',
    choicesBodyTwo: 'and we will respond within 30 days.',
    cookiesTitle: 'Cookies',
    cookiesBody:
      'The website uses essential cookies to keep you signed in to a dashboard. We do not use advertising cookies. You can clear cookies in your browser, but you will need to sign in again.',
    contactTitle: 'Contact',
    contactBodyBefore: 'Tazella, Doha, Qatar. Questions?',
    contactLink: 'Contact us',
  },
  accountDeletion: {
    eyebrow: 'Your account',
    title: 'Delete your Tazella account',
    lede:
      'You can delete your Tazella account, and the personal data attached to it, at any time. Do it yourself in the app, or ask us here if you cannot open the app.',
    inAppTitle: 'Delete it in the app',
    inAppStep1: 'Open Tazella and sign in.',
    inAppStep2: 'Open Profile, then choose Delete account.',
    inAppStep3:
      'Confirm. The account is deleted immediately and you are signed out.',
    requestTitle: 'Ask us to delete it',
    requestBody:
      'If you cannot sign in, or no longer have the app, email us from the address on the account and we will delete it for you.',
    requestEmail: 'hello@tazella.com.qa',
    requestSubject: 'Delete my account',
    requestTime:
      'We confirm every request within 7 days, usually much sooner. We may ask one question to check the account is yours.',
    formEmailLabel: 'Email on the account',
    formEmailPlaceholder: 'you@example.com',
    formNoteLabel: 'Anything else we should know? (optional)',
    formNotePlaceholder: 'For example: I no longer use this email address.',
    formSubmit: 'Send deletion request',
    formSuccess: 'Request received. We will confirm by email within 7 days.',
    formOrEmail: 'Prefer email? Write to',
    formPrivacy:
      'Use the address on the account — we can only act on a request from it. We use it for nothing else.',
    deletedTitle: 'What is deleted',
    deletedBody:
      'Your profile, name, email, phone, saved addresses, saved recipients, favourites, notifications and push tokens, and any gift baskets you created on your own. You are signed out everywhere.',
    keptTitle: 'What we keep',
    keptBody:
      'Order and gift-card records that accounting, tax and dispute handling require. They stay detached from your personal profile, and a gift you already sent or claimed stays valid for its recipient until it expires.',
    businessTitle: 'Business accounts',
    businessBody:
      'Vendor, enterprise, bulk buyer and admin accounts cannot be deleted from the app, because other people and open orders depend on them. Email us and we will close the business account and remove its users once open orders are settled.',
    helpTitle: 'Need help?',
    helpBody: 'Questions about deletion or your data? Email',
    helpAfter: 'and we will answer within 30 days.',
    privacyLink: 'Read the privacy policy',
  },
  terms: {
    eyebrow: 'Legal',
    title: 'Terms of service',
    lastUpdated: 'Last updated: 11 November 2026',
    s1Title: '1. About Tazella',
    s1Body:
      'Tazella is a marketplace that connects customers with independent businesses in Qatar. We provide the platform for buying, sending and tracking gift cards and experience packages. The goods and services themselves are supplied by the vendor named on the gift.',
    s2Title: '2. Accounts',
    s2Body:
      'You must provide accurate details and keep your sign-in credentials secure. You are responsible for activity under your account. Vendors and enterprise partners must have authority to act for the business they register.',
    s3Title: '3. Buying a gift',
    s3Body:
      'Prices are shown in Qatari riyals and include the vendor\'s price. Experience gifts are sold as fixed packages set by the vendor; monetary gifts can be bought at preset or custom amounts within the vendor\'s limits. An order is confirmed when payment is authorised and the gift is issued.',
    s4Title: '4. Delivery and claiming',
    s4Body:
      'Gift links are delivered to the contact details you provide. You are responsible for checking those details. A gift can be claimed once, by the first person who signs in and opens the link. Unclaimed gifts remain available to the buyer to resend or cancel within the cancellation window.',
    s5Title: '5. Using a gift',
    s5Body:
      'Monetary gifts keep a balance and can be spent in parts until the balance reaches zero. Experience gifts have a set number of sessions. Vendors may require a booking. Expiry dates are shown before purchase and on the gift. Gifts cannot be exchanged for cash unless required by law.',
    s6Title: '6. Vendor obligations',
    s6Body:
      'Vendors must honour valid gifts, keep their offers and opening details accurate, and redeem only through the Tazella tools. Vendors are responsible for the services they supply and for their own licences and insurance.',
    s7Title: '7. Refunds and disputes',
    s7Body:
      'Unclaimed gifts may be cancelled in line with the refund window shown at checkout. Once a gift has been claimed, refunds are at the vendor\'s discretion except where the law requires otherwise. Contact us if a gift cannot be used and we will help resolve it with the vendor.',
    s8Title: '8. Acceptable use',
    s8Body:
      'Do not use Tazella for fraud, money laundering, resale of gift codes without permission, or any unlawful purpose. We may suspend accounts or void gifts where we reasonably suspect abuse.',
    s9Title: '9. Liability',
    s9Body:
      'We run the marketplace with reasonable care, but we do not control vendor premises or services. To the extent permitted by Qatari law, our liability is limited to the value of the affected order.',
    s10Title: '10. Contact',
    s10BodyOne: 'Questions about these terms? Email',
    s10BodyTwo: 'or use the',
    contactForm: 'contact form',
  },
};

type SiteCopy = typeof en;

const ar: SiteCopy = {
  nav: {
    main: 'القائمة الرئيسية',
    vendors: 'المتاجر',
    offers: 'العروض والباقات',
    aiGiftCards: 'بطاقات AI',
    business: 'للأعمال',
    businessOverview: 'هدايا للشركات',
    vendorSignUp: 'سجّل متجرك',
    partnerSignUp: 'سجّل كشريك',
    howItWorks: 'كيف تعمل',
    contact: 'تواصل معنا',
    vendorSignIn: 'دخول المتاجر',
    getTheApp: 'حمّل التطبيق',
    openMenu: 'افتح القائمة',
    closeMenu: 'أغلق القائمة',
  },
  home: {
    heroTitleLine1: 'مفضّلاتك المحلية،',
    heroTitleLine2: 'جاهزة في',
    heroTitleAccent: 'محفظتك',
    heroLede:
      'المحفظة اليومية المدفوعة مسبقاً للأنشطة المحلية في قطر. اشترِ بطاقات الهدايا والباقات المدفوعة مسبقاً ورصيد المتجر لنفسك أو كهدية — احتفظ بها في محفظتك، وأنفقها على دفعات، ووفر عند الدفع المسبق.',
    browseBusinesses: 'تصفّح المتاجر',
    walletReady: 'متوافقة مع Apple وGoogle Wallet',
    spendInParts: 'أنفقها على دفعات',
    englishAndArabic: 'بالإنجليزية والعربية',
    artThreeSessions: '3 جلسات',
    artSlowDown: 'باقة مدفوعة مسبقاً · صالحة 12 شهراً',
    artTreatYourself: 'لك أو كهدية · بدون انتهاء',
    artOneAdventure: 'مغامرة واحدة',
    artForTwo: 'لشخصين · كورنيش الدوحة',
    artSentWhatsApp: 'أُرسلت عبر واتساب',
    artScanCounter: 'امسح الرمز عند الصندوق',
    artAddedWallet: 'أُضيفت إلى المحفظة',
    statBusinesses: 'متاجر على Tazella',
    statGifts: 'بطاقات وباقات جاهزة',
    statCategories: 'فئات تستكشفها',
    statWays: 'طرق لاستخدام Tazella',
    eyebrowThreeWays: 'محفظة واحدة، طرق كثيرة للدفع المسبق',
    titleThreeWays: 'لنفسك، أو لمن تحب، أو لفريقك.',
    bodyThreeWays:
      'احتفظ بباقة قهوة في محفظتك، أو أرسل هدية سبا، أو كافئ فريقاً كاملاً. كل بطاقة تُحفظ رقمياً، ويمكن إنفاقها على دفعات، وقيمتها واضحة.',
    typeGiftCards: 'بطاقات الهدايا ورصيد المتجر',
    typeGiftCardsBody:
      'اختر متجراً ومبلغاً. استخدمها لنفسك أو أرسلها كهدية — ويبقى الرصيد على البطاقة حتى يصل إلى الصفر.',
    tagAnyAmount: 'أي مبلغ',
    tagNoChangeLost: 'لا فاقد للرصيد',
    typeExperiences: 'الباقات المدفوعة مسبقاً والتجارب',
    typeExperiencesBody:
      'ادفع مقدماً مقابل باقات ذات قيمة حقيقية: 10 قهوة، 5 جلسات، جلسة مساج أو رحلة كاياك. ترى السعر العادي وسعر الباقة والتوفير قبل الشراء.',
    tagPackages: 'وفّر مع الباقات',
    tagBookATime: 'احجز موعداً',
    typeCorporateRewards: 'مكافآت المؤسسات',
    typeCorporateRewardsBody:
      'اشترِ الرموز بالجملة، ووزّعها على فريقك، وتابع بدقة ما تم استبداله. مصمّمة لفرق الموارد البشرية والمالية.',
    tagBulkCodes: 'رموز بالجملة',
    tagReports: 'تقارير',
    eyebrowCorporate: 'للشركات',
    titleCorporate: 'اشترِ مقدماً لفريقك بالكامل.',
    bodyCorporate:
      'باقات مدفوعة مسبقاً ورصيد متجر ورموز بالجملة للموظفين والعملاء — فاتورة واحدة ولوحة واحدة وتتبّع لكل استخدام.',
    corporateCta: 'استكشف مشتريات الأعمال',
    offersTitle: 'العروض والباقات المدفوعة مسبقاً',
    offersLede:
      'كل عرض متاح من المتاجر المعتمدة. ادفع مقدماً لنفسك أو أرسل هدية أو اشترِ لفريقك.',
    offersEmpty: 'لا توجد عروض متاحة بعد',
    offersEmptyBody: 'تنشر المتاجر عروضاً جديدة باستمرار — عُد قريباً.',
    eyebrowLocal: 'المفضّلة محلياً',
    titleLocal: 'متاجر مستقلة تقدّم أشياء جميلة.',
    bodyLocal:
      'كل متجر تتم مراجعته قبل نشره. لا سلاسل ولا حشو — فقط أماكن تستحق أن تخرج من البيت لأجلها.',
    allBusinesses: 'كل المتاجر',
    emptyBusinessesTitle: 'المتاجر في طور الانضمام',
    emptyBusinessesBody: 'نعمل الآن على ضمّ أول شركائنا في الدوحة. عد قريباً.',
    enterprisePartner: 'شريك مؤسسي',
    qatar: 'قطر',
    localFavourite: 'من المتاجر المفضّلة محلياً على Tazella.',
    viewGifts: 'عرض العروض',
    eyebrowReady: 'جاهزة للاستخدام أو الإهداء',
    titleReady: 'بطاقات وباقات يختارها الناس هذا الأسبوع.',
    emptyGiftsTitle: 'لا توجد عروض منشورة بعد',
    emptyGiftsBody: 'فور نشر متاجرنا لعروضها، ستظهر هنا مباشرة.',
    tazellaPartner: 'شريك على Tazella',
    eyebrowSimple: 'بسيطة بالتصميم',
    titleSimple: 'من «أريد هذا» إلى محفظتك، في أقل من دقيقة.',
    step1Title: 'اختر بطاقة أو باقة',
    step1Body: 'اختر متجراً أو مبلغاً أو باقة مدفوعة مسبقاً بتوفير واضح.',
    step2Title: 'احتفظ بها أو أهدها',
    step2Body: 'أضفها إلى محفظتك، أو أضف رسالة وتصميماً وموعد تسليم لشخص آخر.',
    step3Title: 'ادفع ووفر',
    step3Body: 'ادفع بأمان. تظهر الباقات المدفوعة مسبقاً مقدار التوفير قبل الدفع.',
    step4Title: 'أنفقها على مهل',
    step4Body: 'امسح الرمز عند الصندوق. وما يتبقّى يبقى في محفظتك للمرّة القادمة.',
    eyebrowForVendors: 'للمتاجر',
    titleForVendors: 'احصل على الدفع مقدماً. واستقبل العملاء مجدداً.',
    bodyForVendors:
      'بع بطاقات الهدايا والباقات المدفوعة مسبقاً ورصيد المتجر على Tazella. يدفع العملاء مقدماً، وتحصل على سيولة، ويُتتبَّع كل استبدال في لوحة تحكم واحدة.',
    applyAsVendor: 'انضم كتاجر',
    corporateGifting: 'الهدايا المؤسسية',
    titleVerified: 'كل بطاقة موثّقة.',
    bodyVerified:
      'الأرصدة محفوظة في سجلّنا، لا في لقطة شاشة. يستبدل المتجر بالمسح، وتتحدّث القيمة المتبقّية فوراً.',
    checkPartial: 'إنفاق جزئي، دائماً',
    checkExpiry: 'تاريخ انتهاء يحدّده المتجر',
    checkWallet: 'بطاقات محفظة مع رمز QR',
    titleOneBalance: 'رصيد واحد. بلا حسابات محرجة.',
    bodyOneBalance:
      'أنفق 10 ريالات من بطاقة بقيمة 100 ريال، ويتبقّى 90 ريالاً متاحة. لا قيمة تضيع في الدرج، ولا ضغط من نوع «استخدمها أو تفقدها».',
    labelBalance: 'رصيد بطاقة المحفظة',
    labelCoffee: 'قهوة وحلوى',
    labelAvailable: 'ما زال متاحاً',
    eyebrowGoodToKnow: 'معلومة مفيدة',
    titleGoodToKnow: 'أسئلة يطرحها الناس قبل أول بطاقة.',
    allAnswers: 'كل الإجابات',
    faq1Q: 'هل يمكنني إنفاق جزء فقط من البطاقة؟',
    faq1A:
      'نعم. كل بطاقة نقدية تحتفظ برصيد متجدد. أنفق 10 ريالات من بطاقة بقيمة 100 ريال، وتبقى 90 ريالاً للمرّة القادمة — سواء اشتريتها لنفسك أو استلمتها كهدية.',
    faq2Q: 'هل يمكنني الشراء لنفسي أم كهدية فقط؟',
    faq2A:
      'كلاهما. يمكنك الاحتفاظ ببطاقة أو باقة مدفوعة مسبقاً في محفظة Tazella الخاصة بك، أو إرسالها لشخص آخر عبر البريد الإلكتروني أو رسالة نصية أو رابط أو واتساب. يستلمها ويعرض رمز QR عند المتجر.',
    faq3Q: 'ما هي الباقة المدفوعة مسبقاً؟',
    faq3A:
      'الباقة المدفوعة مسبقاً هي حزمة تدفع ثمنها مقدماً — مثل 10 قهوة أو 5 جلسات سبا — بسعر إجمالي أقل من شرائها واحدة تلو الأخرى. تعرض Tazella السعر العادي وسعر الباقة وتوفيرك قبل الشراء.',
    faq4Q: 'هل تعمل البطاقات مع Apple وGoogle Wallet؟',
    faq4A:
      'بطاقات المحفظة جزء من تجربة تطبيق Tazella. بعد شراء البطاقة أو استلامها، يمكنك إضافتها إلى محفظة هاتفك وعرض رمز QR عند الصندوق.',
  },
  faq: {
    eyebrow: 'معلومة مفيدة',
    title: 'كل ما قد تسأل عنه قبل أول بطاقة.',
    lede: 'الشراء لنفسك أو كهدية، والاستخدام في المتجر، وتصفية الحساب كمتجر — إليك كيف يعمل Tazella.',
    sections: [
      {
        title: 'الشراء والإهداء',
        items: [
          {
            q: 'هل يمكنني الشراء لنفسي أم كهدية فقط؟',
            a: 'كلاهما. يمكنك الاحتفاظ ببطاقة هدية أو باقة مدفوعة مسبقاً أو رصيد متجر في محفظة Tazella الخاصة بك، أو إرسالها لشخص آخر. عندما تشتري لنفسك تظهر في «محفظتي» جاهزة للاستخدام.',
          },
          {
            q: 'ما هي الباقة المدفوعة مسبقاً؟',
            a: 'هي حزمة تدفع ثمنها مقدماً — مثل 10 قهوة أو 5 جلسات — بسعر إجمالي أقل من شرائها واحدة تلو الأخرى. ترى السعر العادي وسعر الباقة وتوفيرك قبل الشراء.',
          },
          {
            q: 'كيف أرسل هدية؟',
            a: 'اختر متجراً، واختر مبلغاً أو باقة، وأضف رسالة وتصميماً، ثم أرسلها عبر البريد الإلكتروني أو الرسائل أو رابط أو واتساب. يستلمها المرسل إليه وتصل إلى محفظته.',
          },
          {
            q: 'هل يمكنني جدولة هدية لوقت لاحق؟',
            a: 'نعم. اختر تاريخ التسليم أثناء الدفع وستُحفظ حتى صباح ذلك اليوم. يمكنك رؤية الهدايا المجدولة في حسابك.',
          },
          {
            q: 'هل يمكنني إلغاء هدية أو استردادها؟',
            a: 'يمكن إلغاء الهدايا غير المستلمة من حسابك ضمن نافذة الإلغاء. وبعد استلامها لا يمكن استردادها. تواصل معنا إن وُجد خلل.',
          },
        ],
      },
      {
        title: 'استخدام محفظتك',
        items: [
          {
            q: 'كيف أستلم بطاقتي أو أجدها؟',
            a: 'البطاقات التي تشتريها لنفسك تظهر في «محفظتي» تلقائياً. إذا أُرسلت لك هدية، اضغط الرابط في الرسالة وسجّل الدخول لتضاف إلى محفظتك.',
          },
          {
            q: 'هل يمكنني إنفاق جزء فقط من البطاقة؟',
            a: 'نعم. تحتفظ البطاقات النقدية برصيد متجدد. أنفق 10 ريالات من بطاقة 100 ريال ويبقى 90 ريالاً للزيارة القادمة. يتحدّث الرصيد عند الصندوق وفي التطبيق.',
          },
          {
            q: 'كيف أستخدم باقة مدفوعة مسبقاً أو تجربة؟',
            a: 'افتح البطاقة في «محفظتي» واتّبع تعليمات المتجر. بعضها يتطلّب حجزاً والبعض يُستخدم خلال ساعات العمل. تظهر البطاقة عدد الجلسات المتبقية.',
          },
          {
            q: 'هل تنتهي صلاحية البطاقات؟',
            a: 'يحدّد كل متجر تاريخ انتهاء. يظهر قبل الشراء أو الاستلام وعلى البطاقة بعد ذلك. البطاقات بدون انتهاء تبقى صالحة حتى نفاد الرصيد أو الجلسات.',
          },
          {
            q: 'هل يمكنني إضافتها إلى Apple أو Google Wallet؟',
            a: 'نعم — افتح البطاقة في التطبيق واستخدم «إضافة إلى المحفظة». تعرض البطاقة الرصيد ورمز QR الذي يمسحه المتجر.',
          },
        ],
      },
      {
        title: 'للمتاجر',
        items: [
          {
            q: 'كيف أنضم إلى Tazella؟',
            a: 'قدّم طلبك من صفحة التسجيل للمتاجر. أخبرنا عن متجرك وما تبيعه وأين كنت. يراجع فريقنا كل طلب قبل نشر عروضك.',
          },
          {
            q: 'كيف أحصل على مستحقاتي؟',
            a: 'يدفع العملاء مقدماً عند شراء بطاقة هدية أو باقة مدفوعة مسبقاً أو رصيد متجر. تتم التسوية عبر مسار الدفع المتفق عليه، وتعرض لوحة التحكم المبيعات والعمولة وحصتك.',
          },
          {
            q: 'كيف أستبدل بطاقة؟',
            a: 'افتح شاشة «الاستبدال» في لوحة تحكم المتجر، وأدخل رمز البطاقة، واختر المبلغ أو الجلسات المستخدمة. يتحدّث الرصيد فوراً ويُسجَّل مرجع في التقارير.',
          },
          {
            q: 'هل يمكنني تحديد أسعاري وباقاتي؟',
            a: 'نعم. بطاقات الهدايا ورصيد المتجر يدعمان مبالغ مخصصة. الباقات المدفوعة مسبقاً لها سعر وكمية وتوفير واضح. عروض التجارب باقات تعرفها أنت بجلسات وسعر.',
          },
        ],
      },
      {
        title: 'للشركات',
        items: [
          {
            q: 'هل يمكننا الشراء بالجملة؟',
            a: 'نعم. يشتري الشركاء المؤسسيون الرموز بالجملة، ويستوردونها، ويوزّعونها على الموظفين أو العملاء. كل رمز مشفّر ولا يُكشف إلا عند التوزيع.',
          },
          {
            q: 'هل يمكننا متابعة الاستبدال؟',
            a: 'تعرض لوحة التحكم المؤسسية الرموز المتاحة والموزّعة والمسلّمة والمستبدَلة وتقارير حسب المنتج والفترة، ويمكنك التصدير متى أردت.',
          },
          {
            q: 'هل يمكن وضع علامة تجارية للمكافآت؟',
            a: 'يمكننا إضافة رسالة الشركة إلى بريد التسليم والاتفاق على كتالوج مخصّص للبرامج الأكبر. تواصل مع فريقنا المؤسسي.',
          },
        ],
      },
    ],
    stillStuck: 'ما زلت بحاجة لمساعدة؟',
    stillStuckBody: 'أرسل لنا رسالة وسيرد عليك شخص حقيقي عادةً في اليوم نفسه.',
    contactSupport: 'تواصل مع الدعم',
    browseVendors: 'تصفّح المتاجر',
  },
  contact: {
    eyebrow: 'قل مرحباً',
    title: 'نحن أشخاص حقيقيون في الدوحة.',
    lede: 'أسئلة عن هدية أو رصيد أو حجز أو شراكة — أرسل لنا رسالة وسنساعدك.',
    formTitle: 'أرسل لنا رسالة',
    formSuccess: 'شكراً لك — وصلتنا رسالتك وسيراجعها فريقنا.',
    labelYourName: 'اسمك',
    placeholderFullName: 'الاسم الكامل',
    labelSubject: 'الموضوع',
    subjectGiftSupport: 'دعم الهدايا',
    subjectVendorQuestion: 'استفسار للمتاجر',
    subjectCorporateGifting: 'الهدايا المؤسسية',
    subjectPress: 'صحافة أو شراكة',
    subjectOther: 'موضوع آخر',
    labelMessage: 'الرسالة',
    placeholderHowCanWeHelp: 'كيف يمكننا مساعدتك؟',
    sendMessage: 'إرسال الرسالة',
    replyNoteBefore: 'نردّ عادةً خلال يوم عمل واحد. راجع',
    privacyPolicy: 'سياسة الخصوصية',
    replyNoteAfter: 'للمعرفة كيف نتعامل مع بياناتك.',
    phoneHours: 'من الأحد إلى الخميس، 9 صباحاً – 6 مساءً',
    officeTitle: 'المكتب',
    dohaQatar: 'الدوحة، قطر',
    visitsByAppointment: 'الزيارة بموعد مسبق.',
    forVendorsTitle: 'للمتاجر',
    forVendorsBody:
      'هل تبيع بالفعل على Tazella؟ سجّل الدخول إلى لوحة التحكم للحصول على دعم الطلبات والاستبدال.',
    vendorFaq: 'أسئلة المتاجر',
    corporateQuoteBefore: 'تبحث عن عرض سعر مؤسسي؟ استخدم',
    enterpriseEnquiryForm: 'نموذج الاستفسار المؤسسي',
    corporateQuoteAfter: 'حتى تصل إلى الفريق المختص.',
  },
  corporate: {
    eyebrow: 'Tazella للأعمال',
    title: 'اشترِ بطاقات الهدايا بالجملة لفريقك وعملائك.',
    lede:
      'سجّل كمشتري أعمال/جملة للوصول إلى عروض الشركات الحصرية وأسعار الكميات من البائعين على Tazella. احصل على الموافقة، وتصفّح العروض، وأرسل الطلبات، ووزّع بطاقات الهدايا الرقمية من مكان واحد.',
    talkToTeam: 'اشترِ بالجملة',
    partnerSignIn: 'تسجيل دخول الأعمال',
    trustInvoice: 'فواتير وإيصالات',
    trustReporting: 'سجل الطلبات والتصدير',
    trustLocal: 'أسعار جملة حصرية',
    tileMembers: 'سجّل شركتك',
    tileMembersBody: 'قدّم بيانات الشركة للمراجعة',
    tileEach: 'وصول بعد الموافقة',
    tileEachBody: 'أسعار الجملة متاحة للمشترين المعتمدين فقط',
    tileRedeemed: 'اطلب ووزّع',
    tileRedeemedBody: 'تابع الطلبات وصدّر بطاقات الهدايا',
    eyebrowWhy: 'لماذا Tazella',
    titleWhy: 'شراء بطاقات الهدايا بالجملة مدمج في Tazella.',
    cardLocalTitle: 'عروض جملة حصرية من البائعين',
    cardLocalBody:
      'ينشر البائعون منتجات مخصّصة للجملة بأسعار مخفّضة وشرائح كمية. لا تظهر أسعار الجملة للعملاء العاديين أبداً.',
    cardNumbersTitle: 'إجماليات وتوفير واضح',
    cardNumbersBody:
      'اختر الكميات، وشاهد تسعير الشرائح والإجمالي يتحدّث تلقائياً، وأرسل طلبات الجملة مع تفاصيل محاسبية كاملة.',
    cardSafeTitle: 'موافقة وأمان',
    cardSafeBody:
      'تتم مراجعة حسابات الأعمال واعتمادها من الإدارة. وتُطبَّق قيود الوصول إلى عروض وأسعار الجملة عبر صلاحيات الخادم، وليس الواجهة فقط.',
    cardSendTitle: 'أرسل كل بطاقة تلقائياً',
    cardSendBody:
      'ارفع قائمة الأشخاص كملف CSV. يُطابَق كل شخص مع بطاقة هدية واحدة ويحصل على رابط خاص به عبر البريد، جاهزاً للفتح في تطبيق Tazella.',
    eyebrowHow: 'كيف تعمل',
    titleHow: 'من التسجيل إلى التوزيع في أربع خطوات.',
    bodyHow:
      'أنشئ حساب أعمال، واحصل على الموافقة، واشترِ عروض بطاقات الهدايا بالجملة بأسعار حسب الكمية مع توزيع رقمي.',
    check1: 'سجّل كمشتري أعمال/جملة وأدخل بيانات شركتك',
    check2: 'انتظر موافقة الإدارة لفتح عروض وأسعار الجملة المقيدة',
    check3: 'تصفّح العروض، اختر الكمية، يُطبَّق تسعير الشرائح تلقائياً وأرسل طلب الجملة',
    check4: 'ارفع قائمة المستلمين كملف CSV، ويرسل Tazella لكل شخص رابط بطاقته بالبريد',
    timeline: [
      { title: 'التسجيل', body: 'أنشئ حساب أعمال مع بيانات الشركة وجهة الاتصال.' },
      { title: 'الموافقة', body: 'تراجع الإدارة طلبك وتعتمد وصول مشتري الجملة.' },
      { title: 'عروض الجملة', body: 'تصفّح العروض الحصرية وشرائح الأسعار وأرسل طلبات الجملة.' },
      { title: 'التوزيع', body: 'ارفع قائمتك، وتُرسل كل بطاقة هدية إلى مستلمها بالبريد.' },
    ],
    eyebrowUseCases: 'حالات الاستخدام',
    titleUseCases: 'مصمّمة للفرق والحملات.',
    bodyUseCases:
      'مكافآت الموظفين، حوافز العملاء، الفعاليات، الترحيب بالموظفين، العافية، وهدايا رمضان واليوم الوطني — تُشترى بالجملة بأسعار مخفّضة.',
    useCases: [
      'مكافآت الموظفين',
      'حوافز العملاء',
      'الفعاليات والحملات',
      'الترحيب بالموظفين',
      'العافية',
      'رمضان',
      'اليوم الوطني',
      'هدايا العملاء',
    ],
    eyebrowLetsTalk: 'تحتاج برنامجاً مخصّصاً؟',
    titleLetsTalk: 'تحدّث معنا حول المتطلبات الأكبر.',
    bodyLetsTalk:
      'سجّل للشراء بالجملة ذاتياً أعلاه، أو أرسل استفساراً إذا كنت تحتاج كتالوجاً مخصّصاً أو تسعيراً خاصاً أو مساعدة في تخطيط برنامج أكبر.',
    officeTitle: 'المكتب',
    dohaQatar: 'الدوحة، قطر',
    alreadyPartnerBefore: 'مسجّل بالفعل كمشتري أعمال؟',
    signInDashboard: 'سجّل الدخول إلى عروض الجملة',
    alreadyPartnerAfter: 'لتصفّح العروض وإرسال الطلبات وإدارة التوزيع.',
    enquiryTitle: 'استفسار مؤسسي مخصّص',
    enquirySuccess: 'شكراً لك — وصل استفسارك وسيراجعه فريقنا.',
    placeholderCompanyName: 'اسم الشركة',
    labelYourName: 'اسمك',
    placeholderFullName: 'الاسم الكامل',
    labelWorkEmail: 'البريد الإلكتروني للعمل',
    labelTeamSize: 'عدد الفريق',
    optionSelect: 'اختر',
    labelPlanning: 'ما الذي تخطّط له؟',
    placeholderPlanning: 'المناسبة، عدد الأشخاص، الميزانية لكل شخص، الجدول الزمني…',
    sendEnquiry: 'إرسال الاستفسار',
    formConsentBefore: 'بإرسال هذا النموذج، فإنك توافق على',
    privacyPolicy: 'سياسة الخصوصية',
    eyebrowCta: 'بطاقات هدايا للشركات والجملة',
    titleCta: 'أسعار حصرية لمشتري الأعمال المعتمدين.',
    bodyCta:
      'سجّل شركتك، واحصل على الموافقة، وافتح عروض الجملة من البائعين مع تسعير الشرائح وتتبع الطلبات والفواتير وتوزيع بطاقات الهدايا.',
    requestDemo: 'سجّل للشراء بالجملة',
  },
  vendorSignup: {
    metaTitle: 'كن بائعاً',
    metaDescription:
      'احصل على الدفع مقدماً عندما يشتري العملاء بطاقات الهدايا والباقات المدفوعة مسبقاً ورصيد المحفظة من نشاطك. حرّر التدفق النقدي ورأس المال العامل مع عميل مضمون يعود إليك — دون جمع رأس مال.',
    hero: {
      eyebrow: 'للبائعين',
      title: 'احصل على الدفع اليوم. واستقبل العميل غداً.',
      lede:
        'كل بطاقة هدية أو باقة مدفوعة مسبقاً أو تعبئة رصيد في المحفظة أشبه بسلفة بلا فوائد لنشاطك — مع عميل مضمون يعود إليك. يدفع العملاء مقدماً، فتحصل على التدفق النقدي ورأس المال العامل الذي تحتاجه دون جمع رأس مال، ونتولّى نحن البطاقات والدفع وكل عملية استبدال.',
      primary: 'تقدّم كبائع',
      secondary: 'اطّلع على التكاملات',
      trustOne: 'دفع مقدّم',
      trustTwo: 'عميل مضمون يعود إليك',
      trustThree: 'لا حصص، لا ديون',
    },
    why: {
      eyebrow: 'لماذا تنضم',
      title: 'سيولة مقدّمة، مع عميل ملتزم بالفعل.',
      body: 'تحوّل Tazella الزيارات المستقبلية إلى رأس مال عامل اليوم، وتتولّى المنتج والمدفوعات والتتبّع نيابةً عنك.',
      cards: [
        {
          title: 'احصل على الدفع مقدماً',
          body: 'عندما يشتري العميل بطاقة هدية أو باقة مدفوعة مسبقاً أو رصيد متجر، تحصل على المال عند الشراء. سيولة فورية بدل انتظار الزيارة.',
        },
        {
          title: 'عميل مضمون يعود إليك',
          body: 'على عكس القرض، كل عملية شراء مسبق تأتي مع عميل اختار نشاطك بالفعل. يعود للاستبدال، وغالباً ما ينفق أكثر عندما يزورك.',
        },
        {
          title: 'بع أكثر من بطاقات الهدايا',
          body: 'قدّم بطاقات الهدايا والباقات المدفوعة مسبقاً والتجارب ورصيد المحفظة. تتيح الباقات للعملاء الدفع مقدماً مقابل باقات مثل «10 قهوة» أو «5 جلسات» مع رؤية التوفير مسبقاً.',
        },
        {
          title: 'نتولّى الجزء الصعب',
          body: 'الرموز والأرصدة وتواريخ الانتهاء والإنفاق الجزئي ومحافظ الهاتف والاستبدالات والتقارير — كل ذلك تديره Tazella. بلا جداول، بلا تتبّع يدوي.',
        },
      ],
    },
    integrations: {
      eyebrow: 'بع في كل مكان',
      title: 'دع العملاء يشترون وينفقون على موقعك أو تطبيقك.',
      body: 'إذا كنت تبيع عبر الإنترنت، تصبح بطاقات هدايا Tazella والباقات المدفوعة مسبقاً طريقة دفع إضافية — دون بناء صفحة دفع جديدة من الصفر.',
      cards: [
        {
          title: 'إضافة ووردبريس',
          body: 'ثبّت إضافة Tazella على WooCommerce لتظهر بطاقات الهدايا كطريقة دفع عند إتمام الطلب. تحجز الإضافة الرصيد وتؤكّد الطلب وتحرّره إذا فشل.',
        },
        {
          title: 'صفحة استبدال مستضافة',
          body: 'أضف رابطاً أو WebView إلى أي متجر. تتولّى إدخال الرمز والاستبدال الجزئي والحجز، ثم تعيد النتيجة إلى صفحتك.',
        },
        {
          title: 'واجهة REST',
          body: 'تحقّق واحجز وأكّد وحرّر من خادمك بمفاتيح سرية ونداءات آمنة التكرار.',
        },
        {
          title: 'حِزم SDK للجوال',
          body: 'حِزم Flutter وReact Native وiOS وAndroid تفتح نفس نافذة الاستبدال داخل تطبيقك وتعيد نتيجة واحدة.',
        },
      ],
      cta: 'اقرأ دليل التكامل',
      note: 'كل الطرق تستخدم نفس السجل، فلا يمكن إنفاق البطاقة مرتين.',
    },
    steps: {
      eyebrow: 'كيف تعمل',
      title: 'من التقديم إلى إيراد مقدّم.',
      body: 'معظم البائعين يبدأون خلال خطوات قليلة. نراجع كل نشاط قبل ظهوره في السوق.',
      check1: 'احصل على الدفع مقدماً عند شراء العملاء',
      check2: 'بطاقات هدايا وباقات ورصيد محفظة تديره Tazella',
      check3: 'إضافة وصفحة مستضافة وواجهة API وحِزم SDK',
      check4: 'استبدالات وتقارير جاهزة للمالية',
      timeline: [
        { title: 'تقدّم', body: 'أنشئ حساب أعمالك وأخبرنا بما تبيعه.' },
        {
          title: 'نجهّز حسابك',
          body: 'نراجع نشاطك ونتفق على الشروط التجارية ونجهّز صفحتك.',
        },
        { title: 'انطلق', body: 'تظهر بطاقات هداياك وباقاتك في السوق والتطبيق وقنواتك الخاصة.' },
        {
          title: 'احصل على المال واستقبلهم',
          body: 'يدفع العملاء مقدماً، وتستلم السيولة، ويُسجَّل كل استبدال في لوحتك عندما يزورونك.',
        },
      ],
    },
    cta: {
      eyebrow: 'جاهز لسيولة نقدية مقدّمة؟',
      title: 'حوّل الزيارات المستقبلية إلى رأس مال عامل اليوم.',
      body: 'انضم إلى Tazella وبِع بطاقات الهدايا والباقات المدفوعة مسبقاً ورصيد المحفظة — أشبه بسلفة لنشاطك، مع عميل مضمون يعود إليك. بلا حصص. بلا قروض. بلا جمع رأس مال.',
      primary: 'تقدّم كبائع',
      secondary: 'تحدّث معنا',
    },
  },
  partnerSignup: {
    metaTitle: 'كن شريكاً',
    metaDescription:
      'أحضر رموز بطاقات هداياك إلى Tazella. تبقى الإصدار والاستبدال في أنظمتك؛ ونحن نوفّر السوق والدفع والتسوية. مناسب للعلامات والمتاجر والفنادق ومزوّدي التجارب.',
    hero: {
      eyebrow: 'للشركاء',
      title: 'أحضر رموزك. واحتفظ بأنظمتك.',
      lede:
        'هل تُصدر بطاقات هدايا أو قسائم بالفعل؟ تبقى الإصدار والاستبدال كما هي اليوم. وتصبح Tazella مكاناً إضافياً يكتشف فيه العملاء بطاقاتك ويشترونها — مع تسوية وتقارير واضحة.',
      primary: 'تقدّم كشريك',
      secondary: 'تحدّث معنا',
      trustOne: 'رموزك وأنظمتك',
      trustTwo: 'بلا إعادة إصدار أو ترحيل',
      trustThree: 'تسوية وتقارير',
    },
    why: {
      eyebrow: 'لماذا تنضم',
      title: 'توزيع دون تغيير طريقة عملك.',
      body: 'تبقى أنت المُصدر. ونضيف قناة بيع وسجل مطابقة واضح.',
      cards: [
        {
          title: 'احتفظ برموزك',
          body: 'استورد الرموز التي تُصدرها بالفعل. نشفّرها ونتحقّق من التكرار ونخصّص رمزاً لكل طلب. لا يُعاد إصدار شيء.',
        },
        {
          title: 'استبدل في أنظمتك',
          body: 'يستبدل العملاء عبر نقاط البيع أو المتجر الإلكتروني أو نظام الحجز لديك. تبقى قواعدك وأرصدتك وضوابطك هي المرجع.',
        },
        {
          title: 'اوصل إلى مشتري الهدايا',
          body: 'تظهر منتجاتك في سوق Tazella وتطبيقها ومسارات الهدايا المؤسسية، أمام عملاء يبحثون عن هدية بالفعل.',
        },
        {
          title: 'تسوية واضحة',
          body: 'تُتبَّع الطلبات والاستبدالات والعمولة لكل رمز ليطابق فريق المالية دون ملاحقة الجداول.',
        },
      ],
    },
    difference: {
      eyebrow: 'بائع أم شريك؟',
      title: 'الفرق الوحيد هو من يُنشئ البطاقة ومن يستبدلها.',
      body: 'كلاهما يبيع عبر Tazella. والفرق في مكان وجود بطاقة الهدية.',
      vendorTitle: 'بائع',
      vendorBody:
        'نُنشئ بطاقات الهدايا لك ونتتبّع الإنفاق. وتستخدم لوحتنا أو الإضافة أو الواجهة أو SDK لقبولها.',
      vendorCta: 'أريد أن تُنشئ Tazella بطاقاتي',
      partnerTitle: 'شريك',
      partnerBody:
        'تحضر رموزك وتستبدلها عبر أنظمتك. ونحن نعرض ونبيع ونخصّص ونقدّم التقارير.',
      partnerCta: 'لديّ رموزي بالفعل',
      current: 'أنت هنا',
    },
    steps: {
      eyebrow: 'كيف تعمل',
      title: 'من التقديم إلى مخزون جاهز.',
      body: 'يبدأ الشركاء عادةً بعد تحميل منتجاتهم ورموزهم.',
      check1: 'رموزك الخاصة، مستوردة ومشفّرة',
      check2: 'الاستبدال يبقى في أنظمتك',
      check3: 'السوق والتطبيق والتوزيع المؤسسي',
      check4: 'تقارير تسوية لكل رمز',
      timeline: [
        {
          title: 'تقدّم',
          body: 'أنشئ حساب الشريك وأخبرنا عن نشاطك ورموزك.',
        },
        {
          title: 'جهّز المنتجات',
          body: 'حدّد الفئات والأسعار والصلاحية، ثم استورد رموزك.',
        },
        { title: 'انطلق', body: 'تظهر منتجاتك في السوق والتطبيق.' },
        {
          title: 'خصّص وطابق',
          body: 'كل عملية بيع تخصّص رمزاً واحداً؛ والاستبدال والتسوية يظهران في بوابتك.',
        },
      ],
    },
    cta: {
      eyebrow: 'هل تُصدر بطاقات هدايا بالفعل؟',
      title: 'انضم إلى Tazella كشريك.',
      body: 'أحضر كتالوجك ورموزك. سنجهّز منتجاتك ونربط التسوية وننطلق بك.',
      primary: 'تقدّم كشريك',
      secondary: 'اطّلع على خيار البائع',
    },
  },
  download: {
    eyebrow: 'تطبيق Tazella',
    title: 'محفظتك المحلية المدفوعة مسبقاً، في جيب واحد.',
    lede:
      'اشترِ بطاقات الهدايا والباقات المدفوعة مسبقاً ورصيد المتجر من أفضل المتاجر المستقلة في قطر — لنفسك أو كهدية. تتحدّث الأرصدة مع إنفاقك، وتحمل كل بطاقة رمز QR جاهزاً عند الصندوق.',
    comingSoonOnThe: 'قريباً على',
    comingSoonOn: 'قريباً على',
    testingNote:
      'التطبيق في مراحل الاختبار النهائية. انضم إلى قائمة الإطلاق وسنرسل لك رسالة واحدة عندما يكون جاهزاً.',
    myGifts: 'محفظتي',
    balanceRemaining: 'الرصيد المتبقي',
    sessionsUsed: '2 من 3 جلسات',
    bookNextVisit: 'احجز زيارتك القادمة',
    readyToUse: 'جاهزة للاستخدام',
    sentInSeconds: 'تُرسل خلال ثوانٍ',
    walletReady: 'المحفظة جاهزة',
    eyebrowInside: 'داخل التطبيق',
    titleInside: 'تطبيق صغير، وتفاصيل مدروسة.',
    cardGiftsTitle: 'بطاقات وباقات وتجارب',
    cardGiftsBody:
      'اشترِ مبلغاً مرناً أو باقة مدفوعة مسبقاً أو تجربة من المتجر. احتفظ بها في محفظتك أو أرسلها كهدية، مع أرصدة واضحة وتواريخ انتهاء.',
    cardScanTitle: 'مسح واحد للاستبدال',
    cardScanBody:
      'اعرض رمز QR عند الصندوق. يسجّل المتجر المبلغ أو الجلسات المستخدمة ويتحدّث الرصيد فوراً.',
    cardWalletTitle: 'Apple وGoogle Wallet',
    cardWalletBody:
      'أضف البطاقة إلى محفظة هاتفك لتبقى معك دائماً، حتى عند إغلاق التطبيق.',
    cardSendTitle: 'أرسلها بالطريقة التي تناسبك',
    cardSendBody:
      'بريد إلكتروني أو رسالة أو رابط أو واتساب. اشترِ لنفسك، أو جدوِل هدية لصباح عيد ميلاد مع رسالة بكلماتك.',
    cardLanguagesTitle: 'العربية والإنجليزية',
    cardLanguagesBody:
      'تعمل التجربة بالكامل باللغتين، مع تخطيط صحيح من اليمين إلى اليسار عند اختيار العربية.',
    cardRemindersTitle: 'تذكيرات لطيفة',
    cardRemindersBody:
      'تنبيه قبل انتهاء صلاحية البطاقة، ورسالة عند استلام أحدهم لما أرسلته. بلا ضجيج.',
    eyebrowBeFirst: 'كن أول من يعرف',
    titleBeFirst: 'انضم إلى قائمة الإطلاق.',
    bodyBeFirst:
      'رسالة واحدة عندما ينطلق التطبيق على iPhone وAndroid. بلا نشرة بريدية، وبلا عروض، وبلا مشاركة عنوانك.',
    beFirstSuccess: 'أنت على القائمة. سنتواصل معك.',
    emailAddress: 'عنوان البريد الإلكتروني',
    notifyMe: 'أبلغوني',
    browseFirstBefore: 'تفضّل التصفّح أولاً؟',
    seeVendors: 'اطّلع على المتاجر الموجودة بالفعل على Tazella',
    alreadyGiftTitle: 'لديك بطاقة أو هدية بالفعل؟',
    alreadyGiftBody:
      'إذا أرسل لك أحدهم رابط Tazella، أو اشتريت بطاقة لنفسك، افتحها على هذا الهاتف. يمكنك استلامها في المتصفح الآن وسيتعرّف عليها التطبيق عند تثبيته.',
    howClaimingWorks: 'كيف تتم عملية الاستلام',
    getHelp: 'احصل على المساعدة',
    walletNote:
      'يمكن إضافة كل بطاقة إلى Apple Wallet أو Google Wallet من شاشة البطاقة في التطبيق.',
  },
  vendors: {
    pageTitle: 'المتاجر',
    eyebrow: 'الدليل',
    title: 'اكتشف متجراً يستحق أن تخرج من البيت لأجله.',
    ledeOne:
      '{count} متجر على Tazella، تمت مراجعته وجاهز لاستقبالك. اشترِ لنفسك أو كهدية، وأنفق على دفعات.',
    ledeMany:
      '{count} متاجر على Tazella، تمت مراجعتها وجاهزة لاستقبالك. اشترِ لنفسك أو كهدية، وأنفق على دفعات.',
    searchPlaceholder: 'ابحث عن مقاهي وسبا ومغامرات…',
    searchLabel: 'ابحث في المتاجر',
    emptyTitle: 'لا توجد نتائج مطابقة',
    emptyBody: 'جرّب كلمة أخرى، أو امسح عوامل التصفية لعرض كل ما هو موجود على Tazella.',
    clearFilters: 'مسح عوامل التصفية',
    enterprisePartner: 'شريك مؤسسي',
    qatar: 'قطر',
    localFavourite: 'من المتاجر المفضّلة محلياً على Tazella.',
    giftCountOne: 'هدية',
    giftCountMany: 'هدايا',
    viewGifts: 'عرض الهدايا',
  },
  vendorDetail: {
    notFound: 'لم يتم العثور على المتجر',
    metaDescription: 'هدايا من {name} على Tazella.',
    allBusinesses: 'كل المتاجر',
    enterprisePartner: 'شريك مؤسسي',
    verifiedBusiness: 'متجر موثّق',
    qatar: 'قطر',
    localFavourite: 'من المتاجر المفضّلة محلياً على Tazella.',
    getTheAppToSend: 'حمّل التطبيق للإرسال',
    sentAndStored: 'تُرسل الهدايا وتُحفظ في تطبيق Tazella.',
    giftsFrom: 'هدايا من {name}',
    title: 'اختر شيئاً لا يُنسى.',
    emptyTitle: 'الهدايا في الطريق',
    emptyBody: 'لم ينشر {name} أي عرض بعد. عد قريباً.',
    thoughtfulGift: 'هدية محلية مميزة.',
    validDays: 'صالحة {days} يوماً',
    validUntil: 'صالحة حتى {date}',
    noExpiry: 'بدون انتهاء',
    sendThisGift: 'أرسل هذه الهدية',
    whereToFind: 'أين تجدهم',
    doha: 'الدوحة',
    seeVendorForHours: 'راجع المتجر لمعرفة أوقات العمل',
    questionsTitle: 'أسئلة حول هذه الهدية؟',
    questionsBody: 'تواصل مع فريق Tazella وسنساعدك في التسليم والأرصدة والحجوزات.',
    contactUs: 'تواصل معنا',
  },
  privacy: {
    eyebrow: 'قانوني',
    title: 'سياسة الخصوصية',
    lastUpdated: 'آخر تحديث: 11 نوفمبر 2026',
    collectTitle: 'ما الذي نجمعه',
    collectBody:
      'بيانات الحساب (الاسم والبريد الإلكتروني ورقم الهاتف)، وبيانات الهدايا والطلبات، وبيانات تسليم المستلم، والمعلومات التي ترسلها إلينا عبر نماذج الدعم. وتقدّم المتاجر بيانات النشاط والمواقع ومعلومات التحويل البنكي. وتقدّم الشركاء المؤسسيون بيانات الشركة وبيانات التواصل.',
    useTitle: 'كيف نستخدمها',
    useBody:
      'لإنشاء حسابك وتأمينه، وإصدار الهدايا وتسليمها، والسماح للمتاجر باستبدالها، وحساب التسويات، وتقديم الدعم، ومنع الاحتيال، والوفاء بالتزاماتنا القانونية. ونستخدم أيضاً معلومات مجمّعة لا تكشف عن هويتك لفهم أجزاء السوق التي تعمل جيداً.',
    whoTitle: 'من يرى ماذا',
    whoBody:
      'ترى المتاجر التفاصيل اللازمة لتنفيذ الهدية واستبدالها، مثل اسم المستلم ورمز القسيمة وسجل الاستبدال. وترى الشركاء المؤسسيون مخزونها وتقارير الاستبدال الخاصة بهم. ويري فريقنا ما يلزم لتشغيل المنصة ودعمها. ولا نبيع البيانات الشخصية.',
    paymentsTitle: 'المدفوعات',
    paymentsBody:
      'تتم معالجة مدفوعات البطاقات عبر مزوّد خدمات الدفع المرخّص لنا. ولا يحتفظ Tazella بأرقام البطاقات الكاملة. ونحتفظ بمراجع الدفع وحالته، حتى نتمكّن من تصفية الطلبات والاستردادات.',
    storageTitle: 'التخزين والأمان',
    storageBody:
      'تُخزَّن البيانات لدى مزوّد قواعد البيانات السحابي لدينا مع التشفير أثناء النقل وفي حالة السكون. وتُقيَّد الوصول بسياسات قائمة على الأدوار. وتُخزَّن الرموز المؤسسية مشفّرة ولا تظهر إلا عند توزيعها. ولا يوجد نظام مثالي؛ وإذا تأكدنا من وقوع اختراق يمسّك فسنُبلغك.',
    retentionTitle: 'مدة الاحتفاظ',
    retentionBody:
      'نحتفظ بسجلات الحسابات والمعاملات طالما كانت ضرورية لتقديم الخدمة والوفاء بالمتطلبات المحاسبية والقانونية. وتُحفظ رسائل الدعم لمدة عامين إلا إذا كانت تتعلق بنزاع لم يُغلق.',
    choicesTitle: 'خياراتك',
    choicesBodyOne:
      'يمكنك أن تطلب نسخة من بياناتك أو تصحيحها أو أن تطلب إغلاق حسابك. ويجب الاحتفاظ ببعض السجلات للضرائب والمحاسبة. راسلنا على',
    choicesBodyTwo: 'وسنردّ عليك خلال 30 يوماً.',
    cookiesTitle: 'ملفات تعريف الارتباط',
    cookiesBody:
      'يستخدم الموقع ملفات تعريف ارتباط ضرورية لإبقائك مسجّل الدخول إلى لوحة التحكم. ولا نستخدم ملفات تعريف ارتباط إعلانية. يمكنك مسحها من متصفحك، لكنك ستحتاج إلى تسجيل الدخول من جديد.',
    contactTitle: 'تواصل معنا',
    contactBodyBefore: 'Tazella، الدوحة، قطر. هل لديك أسئلة؟',
    contactLink: 'تواصل معنا',
  },
  accountDeletion: {
    eyebrow: 'حسابك',
    title: 'حذف حسابك في Tazella',
    lede:
      'يمكنك حذف حسابك في Tazella والبيانات الشخصية المرتبطة به في أي وقت. احذفه بنفسك من التطبيق، أو اطلبه من هنا إن لم تستطع فتح التطبيق.',
    inAppTitle: 'احذفه من التطبيق',
    inAppStep1: 'افتح Tazella وسجّل الدخول.',
    inAppStep2: 'افتح الملف الشخصي ثم اختر حذف الحساب.',
    inAppStep3: 'أكّد الحذف. يُحذف الحساب فوراً ويتم تسجيل خروجك.',
    requestTitle: 'اطلب منّا حذفه',
    requestBody:
      'إن لم تستطع تسجيل الدخول أو لم يعد لديك التطبيق، راسلنا من البريد المسجّل في الحساب وسنحذفه لك.',
    requestEmail: 'hello@tazella.com.qa',
    requestSubject: 'حذف حسابي',
    requestTime:
      'نؤكد كل طلب خلال 7 أيام، وغالباً أسرع من ذلك بكثير. قد نطرح سؤالاً واحداً للتأكد من أن الحساب لك.',
    formEmailLabel: 'البريد المسجّل في الحساب',
    formEmailPlaceholder: 'you@example.com',
    formNoteLabel: 'هل هناك ما نحتاج معرفته؟ (اختياري)',
    formNotePlaceholder: 'مثال: لم أعد أستخدم هذا البريد.',
    formSubmit: 'إرسال طلب الحذف',
    formSuccess: 'وصلنا طلبك. سنؤكد بالبريد خلال 7 أيام.',
    formOrEmail: 'تفضّل البريد؟ راسلنا على',
    formPrivacy:
      'استخدم البريد المسجّل في الحساب — لا يمكننا تنفيذ طلب من عنوان آخر. ولا نستخدمه لغير ذلك.',
    deletedTitle: 'ما يُحذف',
    deletedBody:
      'ملفك الشخصي واسمك وبريدك ورقم هاتفك والعناوين المحفوظة والمستلمون المحفوظون والمفضلة والإشعارات ورموز الدفع، وأي سلال هدايا أنشأتها بنفسك. ويتم تسجيل خروجك من كل الأجهزة.',
    keptTitle: 'ما نحتفظ به',
    keptBody:
      'سجلات الطلبات وبطاقات الهدايا التي تتطلبها المحاسبة والضرائب ومعالجة النزاعات. تبقى منفصلة عن ملفك الشخصي، وتبقى الهدية التي أرسلتها أو استلمتها صالحة لمستلمها حتى انتهاء صلاحيتها.',
    businessTitle: 'حسابات الأعمال',
    businessBody:
      'لا يمكن حذف حسابات المتاجر والشركاء والمشترين بالجملة والإدارة من التطبيق، لأن أشخاصاً آخرين وطلبات مفتوحة تعتمد عليها. راسلنا وسنغلق حساب العمل ونزيل مستخدميه بعد تسوية الطلبات المفتوحة.',
    helpTitle: 'تحتاج مساعدة؟',
    helpBody: 'أسئلة عن الحذف أو بياناتك؟ راسلنا على',
    helpAfter: 'وسنجيب خلال 30 يوماً.',
    privacyLink: 'اقرأ سياسة الخصوصية',
  },
  terms: {
    eyebrow: 'قانوني',
    title: 'شروط الخدمة',
    lastUpdated: 'آخر تحديث: 11 نوفمبر 2026',
    s1Title: '1. عن Tazella',
    s1Body:
      'Tazella سوق يربط العملاء بالمتاجر المستقلة في قطر. ونوفّر المنصة لشراء بطاقات الهدايا وباقات التجارب وإرسالها ومتابعتها. أما السلع والخدمات نفسها فيوفّرها المتجر المذكور على الهدية.',
    s2Title: '2. الحسابات',
    s2Body:
      'يجب أن تقدّم بيانات دقيقة وتحافظ على سرية بيانات تسجيل الدخول. وأنت مسؤول عن النشاط الذي يتم عبر حسابك. ويجب أن يكون للمتاجر والشركاء المؤسسيين صلاحية التصرّف نيابةً عن المتجر الذي يسجّلون فيه.',
    s3Title: '3. شراء هدية',
    s3Body:
      'تُعرض الأسعار بالريال القطري وتشمل سعر المتجر. وتُباع هدايا التجارب كباقات ثابتة يحدّدها المتجر؛ أما الهدايا النقدية فيمكن شراؤها بمبالغ جاهزة أو مخصصة ضمن حدود المتجر. ويُعتبر الطلب مؤكّداً عند الموافقة على الدفع وإصدار الهدية.',
    s4Title: '4. التسليم والاستلام',
    s4Body:
      'تُسلَّم روابط الهدايا إلى بيانات التواصل التي تقدّمها. وأنت مسؤول عن التحقق من تلك البيانات. ويمكن استلام الهدية مرة واحدة، من أول شخص يسجّل الدخول ويفتح الرابط. وتبقى الهدايا غير المستلمة متاحة للمشتري لإعادة إرسالها أو إلغائها ضمن نافذة الإلغاء.',
    s5Title: '5. استخدام الهدية',
    s5Body:
      'تحتفظ الهدايا النقدية برصيد ويمكن إنفاقها على دفعات حتى يصل الرصيد إلى الصفر. أما هدايا التجارب فلها عدد محدّد من الجلسات. وقد يطلب المتجر حجزاً. وتظهر تواريخ الانتهاء قبل الشراء وعلى الهدية. ولا يمكن استبدال الهدايا نقداً إلا إذا اقتضى القانون ذلك.',
    s6Title: '6. التزامات المتاجر',
    s6Body:
      'يجب على المتاجر الوفاء بالهدايا السارية، والحفاظ على دقة عروضها ومعلومات ساعات عملها، والاستبدال عبر أدوات Tazella فقط. وتتحمّل المتاجر مسؤولية الخدمات التي تقدّمها وتراخيصها وتأمينها.',
    s7Title: '7. الاستردادات والنزاعات',
    s7Body:
      'يمكن إلغاء الهدايا غير المستلمة وفقاً لنافذة الاسترداد المعروضة عند الدفع. وبعد استلام الهدية تكون الاستردادات وفق تقدير المتجر، إلا إذا نص القانون على خلاف ذلك. تواصل معنا إذا تعذّر استخدام هدية وسنساعدك في حلها مع المتجر.',
    s8Title: '8. الاستخدام المقبول',
    s8Body:
      'لا تستخدم Tazella في الاحتيال أو غسل الأموال أو إعادة بيع رموز الهدايا دون إذن أو لأي غرض غير قانوني. وقد نعلّق الحسابات أو نلغي الهدايا عند الاشتباه المعقول في إساءة الاستخدام.',
    s9Title: '9. المسؤولية',
    s9Body:
      'نشغّل السوق بعناية معقولة، لكننا لا نتحكّم في منشآت المتاجر أو خدماتهم. وإلى الحدّ الذي يسمح به القانون القطري، تقتصر مسؤوليتنا على قيمة الطلب المتأثر.',
    s10Title: '10. تواصل معنا',
    s10BodyOne: 'هل لديك أسئلة حول هذه الشروط؟ راسلنا على',
    s10BodyTwo: 'أو استخدم',
    contactForm: 'نموذج التواصل',
  },
};

export const site: Copy<SiteCopy> = { en, ar };
export type SiteCopyShape = SiteCopy;
