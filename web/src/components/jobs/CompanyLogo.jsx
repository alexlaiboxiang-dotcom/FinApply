import { useState } from 'react';
import { Building2 } from 'lucide-react';

// Domain overrides for companies whose name doesn't map cleanly to a domain
const DOMAIN_OVERRIDES = {
  'jp morgan': 'jpmorgan.com',
  'j.p. morgan': 'jpmorgan.com',
  'jpmorgan': 'jpmorgan.com',
  'goldman sachs': 'goldmansachs.com',
  'morgan stanley': 'morganstanley.com',
  'bank of america': 'bankofamerica.com',
  'deutsche bank': 'db.com',
  'credit suisse': 'credit-suisse.com',
  'wells fargo': 'wellsfargo.com',
  'ubs': 'ubs.com',
  'citigroup': 'citi.com',
  'citi': 'citi.com',
  'barclays': 'barclays.com',
  'hsbc': 'hsbc.com',
  'bnp paribas': 'bnpparibas.com',
  'societe generale': 'societegenerale.com',
  'lazard': 'lazard.com',
  'evercore': 'evercore.com',
  'moelis': 'moelis.com',
  'pjt partners': 'pjtpartners.com',
  'centerview': 'centerviewpartners.com',
  'centerview partners': 'centerviewpartners.com',
  'rothschild': 'rothschildandco.com',
  'rothschild & co': 'rothschildandco.com',
  'perella weinberg': 'pwpartners.com',
  'perella weinberg partners': 'pwpartners.com',
  'houlihan lokey': 'hl.com',
  'jefferies': 'jefferies.com',
  'rbc': 'rbc.com',
  'rbc capital markets': 'rbc.com',
  'nomura': 'nomura.com',
  'macquarie': 'macquarie.com',
  'td securities': 'tdsecurities.com',
  'bmo': 'bmo.com',
  'bmo capital markets': 'bmo.com',
  'scotiabank': 'scotiabank.com',
  'stifel': 'stifel.com',
  'raymond james': 'raymondjames.com',
  'william blair': 'williamblair.com',
  'guggenheim': 'guggenheimpartners.com',
  'guggenheim partners': 'guggenheimpartners.com',
  'blackstone': 'blackstone.com',
  'kkr': 'kkr.com',
  'carlyle': 'carlyle.com',
  'the carlyle group': 'carlyle.com',
  'apollo': 'apollo.com',
  'apollo global': 'apollo.com',
  'apollo global management': 'apollo.com',
  'tpg': 'tpg.com',
  'warburg pincus': 'warburgpincus.com',
  'blackrock': 'blackrock.com',
  'vanguard': 'vanguard.com',
  'fidelity': 'fidelity.com',
  'fidelity investments': 'fidelity.com',
  'state street': 'statestreet.com',
  'pimco': 'pimco.com',
  'citadel': 'citadel.com',
  'two sigma': 'twosigma.com',
  'de shaw': 'deshaw.com',
  'd.e. shaw': 'deshaw.com',
  'bridgewater': 'bridgewater.com',
  'bridgewater associates': 'bridgewater.com',
  'point72': 'point72.com',
  'millennium': 'mlp.com',
  'millennium management': 'mlp.com',
  'jane street': 'janestreet.com',
  'mckinsey': 'mckinsey.com',
  'mckinsey & company': 'mckinsey.com',
  'bcg': 'bcg.com',
  'boston consulting group': 'bcg.com',
  'bain': 'bain.com',
  'bain & company': 'bain.com',
  'oliver wyman': 'oliverwyman.com',
  'deloitte': 'deloitte.com',
  'pwc': 'pwc.com',
  'ey': 'ey.com',
  'ernst & young': 'ey.com',
  'kpmg': 'kpmg.com',
  'accenture': 'accenture.com',
  'robinhood': 'robinhood.com',
  'stripe': 'stripe.com',
  'square': 'squareup.com',
  'charles schwab': 'schwab.com',
  'northern trust': 'northerntrust.com',
  'standard chartered': 'sc.com',
  'credit agricole': 'credit-agricole.com',
  'crédit agricole': 'credit-agricole.com',
  'natwest': 'natwest.com',
  'lloyds': 'lloyds.com',
  'lloyds banking group': 'lloydsbankinggroup.com',
  'ing': 'ing.com',
  'abn amro': 'abnamro.com',
  'rabobank': 'rabobank.com',
  'sumitomo mitsui': 'smfg.co.jp',
  'mizuho': 'mizuho-fg.com',
  'mufg': 'mufg.jp',
  'mitsubishi ufj': 'mufg.jp',
  'citic': 'citic.com',
  'icbc': 'icbc.com.cn',
  'china construction bank': 'ccb.com',
  'agricultural bank of china': 'abchina.com',
  'bank of china': 'boc.cn',
  'baird': 'rwbaird.com',
  'robert w. baird': 'rwbaird.com',
  'cowen': 'cowen.com',
  'piper sandler': 'pipersandler.com',
  'greenhill': 'greenhill.com',
  'qatalyst': 'qatalyst.com',
  'qatalyst partners': 'qatalyst.com',
  'lincoln international': 'lincolninternational.com',
  'harris williams': 'harriswilliams.com',
  'solomon partners': 'solomonpartners.com',
  'mizuho securities': 'mizuho-fg.com',
  'societe generale cib': 'societegenerale.com',
  'td cowen': 'cowen.com',
  'cicc': 'cicc.com',
  'citic securities': 'citics.com',
  'clsa': 'clsa.com',
  'daiwa': 'daiwa.co.jp',
  'daiwa securities': 'daiwa.co.jp',
  'ares management': 'aresmgmt.com',
  'ares': 'aresmgmt.com',
  'advent international': 'adventinternational.com',
  'bain capital': 'baincapital.com',
  'general atlantic': 'generalatlantic.com',
  'hellman & friedman': 'hfriedman.com',
  'insight partners': 'insightpartners.com',
  'l catterton': 'lcatterton.com',
  'leonard green': 'leonardgreen.com',
  'leonard green & partners': 'leonardgreen.com',
  'silver lake': 'silverlake.com',
  'thoma bravo': 'thomabravo.com',
  'vista equity': 'vistaequitypartners.com',
  'vista equity partners': 'vistaequitypartners.com',
  'wellington management': 'wellington.com',
  'aqr': 'aqr.com',
  'aqr capital': 'aqr.com',
  'man group': 'man.com',
  'winton': 'winton.com',
  'renaissance technologies': 'rentec.com',
  'balyasny': 'balyasny.com',
  'balyasny asset management': 'balyasny.com',
  'elliott': 'elliottmgmt.com',
  'elliott management': 'elliottmgmt.com',
  'baupost': 'baupost.com',
  'baupost group': 'baupost.com',
  'third point': 'thirdpoint.com',
  'pershing square': 'pershingsquareholdings.com',
  'pgim': 'pgim.com',
  'invesco': 'invesco.com',
  't. rowe price': 'troweprice.com',
  'nuveen': 'nuveen.com',
  'franklin templeton': 'franklintempleton.com',
  'schroders': 'schroders.com',
  'amundi': 'amundi.com',
  'axa investment managers': 'axa-im.com',
  'legal & general': 'legalandgeneral.com',
  'aberdeen': 'abrdn.com',
  'abrdn': 'abrdn.com',
  'm&g': 'mandg.com',
  'rothesay': 'rothesay.com',
  'barings': 'barings.com',
  // Additional companies from actual job data
  'psp investments': 'investpsp.ca',
  'ethical capital partners': 'ethicalcapitalpartners.com',
  'equinor': 'equinor.com',
  'castleton commodities international': 'cci.com',
  'optiver': 'optiver.com',
  'regions bank': 'regions.com',
  'forvis mazars': 'forvismazars.com',
  "moody's": 'moodys.com',
  'moodys': 'moodys.com',
  'susquehanna': 'sig.com',
  'susquehanna international group': 'sig.com',
  'sig': 'sig.com',
  'imc trading': 'imc.com',
  'imc': 'imc.com',
  'drw': 'drw.com',
  'hudson river trading': 'hudsonrivertrading.com',
  'hrt': 'hudsonrivertrading.com',
  'flow traders': 'flowtraders.com',
  'virtu financial': 'virtu.com',
  'virtu': 'virtu.com',
  'akuna capital': 'akunacapital.com',
  'wolverine trading': 'wolve.com',
  'peak6': 'peak6.com',
  'belvedere trading': 'belvederetrading.com',
  'old mission': 'oldmissioncapital.com',
  'tower research': 'tower-research.com',
  'tower research capital': 'tower-research.com',
  'five rings': 'fiverings.com',
  'five rings capital': 'fiverings.com',
  'headlands technologies': 'headlandstech.com',
  'jump trading': 'jumptrading.com',
  'the d.e. shaw group': 'deshaw.com',
  'capital one': 'capitalone.com',
  'ally financial': 'ally.com',
  'fifth third': '53.com',
  'fifth third bank': '53.com',
  'pnc': 'pnc.com',
  'pnc financial': 'pnc.com',
  'us bank': 'usbank.com',
  'u.s. bank': 'usbank.com',
  'truist': 'truist.com',
  'citizens bank': 'citizensbank.com',
  'citizens financial': 'citizensbank.com',
  'td bank': 'td.com',
  'td': 'td.com',
  'cibc': 'cibc.com',
  'american express': 'americanexpress.com',
  'amex': 'americanexpress.com',
  'discover': 'discover.com',
  'synchrony': 'synchrony.com',
  'mastercard': 'mastercard.com',
  'visa': 'visa.com',
  'paypal': 'paypal.com',
  'sofi': 'sofi.com',
  'betterment': 'betterment.com',
  'wealthfront': 'wealthfront.com',
  'plaid': 'plaid.com',
  'marqeta': 'marqeta.com',
  'affirm': 'affirm.com',
  'coinbase': 'coinbase.com',
  'kraken': 'kraken.com',
  'gemini': 'gemini.com',
  'bloomberg': 'bloomberg.com',
  'reuters': 'reuters.com',
  'refinitiv': 'refinitiv.com',
  'lseg': 'lseg.com',
  's&p global': 'spglobal.com',
  'msci': 'msci.com',
  'ice': 'ice.com',
  'intercontinental exchange': 'ice.com',
  'cme group': 'cmegroup.com',
  'cme': 'cmegroup.com',
  'nasdaq': 'nasdaq.com',
  'nyse': 'nyse.com',
  'cboe': 'cboe.com',
  'ftse russell': 'ftserussell.com',
  'morningstar': 'morningstar.com',
  'fitch': 'fitchratings.com',
  'fitch ratings': 'fitchratings.com',
};

function getLogoDomain(companyName) {
  const lower = companyName.toLowerCase().trim();
  if (DOMAIN_OVERRIDES[lower]) return DOMAIN_OVERRIDES[lower];
  
  // Try common patterns: strip suffixes like "Inc", "LLC", "Group", "Partners", "Capital", etc.
  const cleaned = lower
    .replace(/\s*(inc\.?|llc|ltd\.?|plc|corp\.?|group|& co\.?|co\.?)$/i, '')
    .trim();
  if (DOMAIN_OVERRIDES[cleaned]) return DOMAIN_OVERRIDES[cleaned];

  // Build a domain from the name
  const domain = lower
    .replace(/&/g, 'and')
    .replace(/[''().,"]/g, '')
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9-]/g, '');
  return `${domain}.com`;
}

// Generate an initial-based colored avatar as a data URI
function getInitials(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function CompanyLogo({ company, size = 'md' }) {
  const [srcIndex, setSrcIndex] = useState(0);

  const sizeClasses = {
    sm: 'w-10 h-10',
    md: 'w-12 h-12',
    lg: 'w-14 h-14',
  };

  const iconSizes = {
    sm: 'w-5 h-5',
    md: 'w-6 h-6',
    lg: 'w-7 h-7',
  };

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base',
  };

  const cls = sizeClasses[size] || sizeClasses.md;
  const iconCls = iconSizes[size] || iconSizes.md;
  const textCls = textSizes[size] || textSizes.md;

  if (!company) {
    return (
      <div className={`${cls} rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0`}>
        <Building2 className={`${iconCls} text-primary`} />
      </div>
    );
  }

  const domain = getLogoDomain(company);

  // Try multiple logo sources in order
  const sources = [
    `https://img.logo.dev/${domain}?token=pk_anonymous&size=64`,
    `https://logo.clearbit.com/${domain}`,
    `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
  ];

  if (srcIndex >= sources.length) {
    // All sources failed - show initials
    return (
      <div className={`${cls} rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0`}>
        <span className={`${textCls} font-semibold text-primary`}>{getInitials(company)}</span>
      </div>
    );
  }

  return (
    <img
      src={sources[srcIndex]}
      alt={company}
      className={`${cls} rounded-xl object-contain bg-white border border-border p-1 flex-shrink-0`}
      onError={() => setSrcIndex(prev => prev + 1)}
    />
  );
}