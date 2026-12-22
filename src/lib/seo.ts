// Shared JSON-LD builders. Every page includes the Organization + WebSite
// nodes (HANDOFF.md problem #7: structured data was only a thin Product +
// FAQPage). Honesty constraints from the research: no review, aggregateRating,
// priceValidUntil, shipping or return policy nodes anywhere (none of it is real).

export const SITE = 'https://calmbrainco.pages.dev';

export function abs(path: string): string {
  if (path.startsWith('http')) return path;
  return `${SITE}${path.startsWith('/') ? path : `/${path}`}`;
}

export const organizationNode = {
  '@type': 'OnlineStore',
  '@id': `${SITE}/#organization`,
  name: 'Calm Brain Co',
  url: `${SITE}/`,
  description:
    'Calm Brain Co makes undated printable planners for ADHD brains, sold as instant PDF downloads (US Letter and A4 included) through Gumroad and Payhip.',
  logo: {
    '@type': 'ImageObject',
    '@id': `${SITE}/#logo`,
    url: `${SITE}/icon-512.png`,
    contentUrl: `${SITE}/icon-512.png`,
    width: 512,
    height: 512,
    caption: 'Calm Brain Co',
  },
  sameAs: ['https://www.pinterest.com/coops110110/', 'https://cooperhawk64.gumroad.com'],
};

export const websiteNode = {
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  url: `${SITE}/`,
  name: 'Calm Brain Co',
  inLanguage: 'en',
  publisher: { '@id': `${SITE}/#organization` },
};

export function breadcrumbNode(canonicalUrl: string, items: Array<{ name: string; url?: string }>) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl}#breadcrumb`,
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      ...(item.url ? { item: item.url } : {}),
    })),
  };
}

export function faqNode(canonicalUrl: string, faq: Array<{ q: string; a: string }>) {
  return {
    '@type': 'FAQPage',
    '@id': `${canonicalUrl}#faq`,
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function graph(nodes: unknown[]) {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) });
}

// Return policy and delivery for every Offer (added 2026-12-22 after Search Console
// flagged hasMerchantReturnPolicy and shippingDetails as missing). The refund is the
// real one shown on every Gumroad and Payhip listing: email within 30 days for a full
// refund. Delivery is an instant digital download, so it is free with no handling or
// transit time. Main audiences are the US and UK.
const offerCountries = ['US', 'GB'];
export const digitalOfferTerms = {
  hasMerchantReturnPolicy: {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: offerCountries,
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 30,
    returnFees: 'https://schema.org/FreeReturn',
    refundType: 'https://schema.org/FullRefund',
  },
  shippingDetails: offerCountries.map((country) => ({
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'USD' },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: country },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
      transitTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
    },
  })),
};
