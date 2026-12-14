import { SERVICES, type Service } from '../data/services';
import {
  SIGNAL_WEIGHT, FREEMAIL, PROVIDER_DOMAINS, matchServiceProduct, registrableDomain,
  type ParsedMessage, type Signal, type SkipReason,
} from './classify';
import { isMailLogin, type SavedLogin } from './sources';

export type Source = 'mail' | 'passwords' | 'linked';

export interface AccountFinding {
  key: string;
  name: string;
  domain: string;
  service?: Service;
  tier: 1 | 2 | 3 | 4;
  signals: Partial<Record<Signal, number>>;
  messages: number;
  firstSeen: number;
  lastSeen: number;
  sampleSubjects: string[];
  evidence: number;         // weighted signal score
  confidence: 'Strong' | 'Likely' | 'Possible';
  risk: number;             // higher = deal with it sooner
  viaSso: boolean;
  products: string[];       // included products seen, e.g. Prime Video under Amazon
  sources: Source[];        // which inputs found it (older saved results may lack this)
}

export interface AuditStats {
  scanned: number;
  counted: number;
  skipped: Record<SkipReason['reason'], number>;
  bytes: number;
  /** Mail files read, including ones streamed out of zips. */
  mailFiles: number;
  /** Rows in saved-password exports, and how many became accounts. */
  savedRows: number;
  savedUsed: number;
  /** Names pasted from the linked-apps page. */
  linkedApps: number;
}

const TIER_WEIGHT = { 1: 4, 2: 3, 3: 2, 4: 1 } as const;
const YEAR = 365 * 24 * 3600 * 1000;
const SSO_NAME_TO_SERVICE = new Map(SERVICES.map((s) => [s.name.toLowerCase(), s]));
const normName = (n: string) => n.toLowerCase().replace(/[,.]? (inc|ltd|llc|limited|corp|gmbh)\.?$/, '').replace(/\.(com|io|so|app|ai|co)$/, '').trim();
const SERVICE_BY_NAME = new Map<string, Service>();
for (const svc of SERVICES) {
  SERVICE_BY_NAME.set(normName(svc.name), svc);
  SERVICE_BY_NAME.set(svc.id, svc);
  for (const d of svc.domains) SERVICE_BY_NAME.set(d.split('.')[0], svc);
}
type Draft = Omit<AccountFinding, 'evidence' | 'confidence' | 'risk'>;

export class Aggregator {
  private map = new Map<string, Draft>();
  /** Addresses the mail was delivered to, counted, to tell which saved logins use this inbox. */
  private deliveredTo = new Map<string, number>();
  stats: AuditStats = {
    scanned: 0, counted: 0, bytes: 0, mailFiles: 0, savedRows: 0, savedUsed: 0, linkedApps: 0,
    skipped: { spam: 0, trash: 0, promotions: 0, sent: 0, personal: 0, nosender: 0 },
  };

  add(m: ParsedMessage | SkipReason): void {
    this.stats.scanned++;
    if ('skipped' in m) { this.stats.skipped[m.reason]++; return; }
    this.stats.counted++;
    let key: string, name: string, service = m.service, domain = m.domain, viaSso = false;
    if (m.signal === 'sso' && m.ssoApp) {
      service = SSO_NAME_TO_SERVICE.get(m.ssoApp.toLowerCase());
      key = service ? service.id : 'sso:' + m.ssoApp.toLowerCase();
      name = service ? service.name : m.ssoApp;
      domain = service?.domains[0] ?? '';
      viaSso = true;
    } else if (service) { key = service.id; name = service.name; }
    else { key = 'd:' + m.domain; name = prettyName(m.fromName, m.domain); }

    const f = this.entry(key, name, domain, service, 'mail');
    f.viaSso ||= viaSso;
    if (m.product && !f.products.includes(m.product)) f.products.push(m.product);
    f.messages++;
    f.signals[m.signal] = (f.signals[m.signal] ?? 0) + 1;
    if (m.date) { f.firstSeen = Math.min(f.firstSeen, m.date); f.lastSeen = Math.max(f.lastSeen, m.date); }
    if (m.signal !== 'mail' && f.sampleSubjects.length < 3 && !f.sampleSubjects.includes(m.subject)) {
      f.sampleSubjects.push(m.subject.slice(0, 120));
    }
  }

  private entry(key: string, name: string, domain: string, service: Service | undefined, source: Source): Draft {
    let f = this.map.get(key);
    if (!f) {
      f = { key, name, domain, service, tier: service?.tier ?? 4, signals: {}, messages: 0,
        firstSeen: Infinity, lastSeen: 0, sampleSubjects: [], viaSso: false, products: [], sources: [] };
      this.map.set(key, f);
    }
    if (!f.sources.includes(source)) f.sources.push(source);
    return f;
  }

  /** Counts a Delivered-To header (only the address, capped at 20 distinct addresses). */
  noteDeliveredTo(raw: string | undefined): void {
    const addr = raw?.match(/[^\s<>"]+@[^\s<>"]+/)?.[0]?.toLowerCase();
    if (!addr) return;
    if (!this.deliveredTo.has(addr) && this.deliveredTo.size >= 20) return;
    this.deliveredTo.set(addr, (this.deliveredTo.get(addr) ?? 0) + 1);
  }

  /** The inbox's own addresses: any Delivered-To seen on at least 5% of messages. */
  ownerAddresses(): Set<string> {
    const total = [...this.deliveredTo.values()].reduce((a, b) => a + b, 0);
    return new Set([...this.deliveredTo].filter(([, n]) => n >= Math.max(1, total * 0.05)).map(([a]) => a));
  }

  /** One saved login from a password-manager export. */
  addSaved(l: SavedLogin, owners: Set<string>): void {
    const domain = registrableDomain(l.host);
    if (PROVIDER_DOMAINS.has(domain) || PROVIDER_DOMAINS.has(l.host)) return; // the mail account itself
    const { service, product } = matchServiceProduct(l.host);
    if (!service && FREEMAIL.has(domain)) return;
    const key = service ? service.id : 'd:' + domain;
    const name = service ? service.name : prettyName('', domain);
    const f = this.entry(key, name, domain, service, 'passwords');
    if (product && !f.products.includes(product)) f.products.push(product);
    const sig: Signal = isMailLogin(l.username, owners) ? 'login' : 'saved';
    f.signals[sig] = (f.signals[sig] ?? 0) + 1;
    this.stats.savedUsed++;
  }

  /** One app name pasted from the mail account's linked-apps page. */
  addLinked(appName: string): void {
    this.stats.linkedApps++;
    const service = SSO_NAME_TO_SERVICE.get(appName.toLowerCase()) ?? SERVICE_BY_NAME.get(normName(appName));
    const key = service ? service.id : 'sso:' + appName.toLowerCase();
    const f = this.entry(key, service ? service.name : appName, service?.domains[0] ?? '', service, 'linked');
    f.viaSso = true;
    f.signals.sso = (f.signals.sso ?? 0) + 1;
  }

  results(now = Date.now()): AccountFinding[] {
    const out: AccountFinding[] = [];
    for (const f of this.map.values()) {
      let evidence = 0;
      for (const [sig, n] of Object.entries(f.signals) as [Signal, number][]) {
        // Capped counts: three receipts prove the account as well as thirty.
        evidence += SIGNAL_WEIGHT[sig] * Math.min(n, sig === 'mail' ? 25 : 3);
      }
      const accountSignals = Object.keys(f.signals).filter((k) => k !== 'mail').length;
      // Unknown senders need at least one account-type signal to count as an account.
      if (!f.service && accountSignals === 0) continue;
      if (f.service && accountSignals === 0 && (f.signals.mail ?? 0) < 3) continue;
      const confidence: AccountFinding['confidence'] = evidence >= 10 ? 'Strong' : evidence >= 4 ? 'Likely' : 'Possible';
      // Saved logins and linked apps carry no date: treat them as current.
      const age = f.lastSeen ? now - f.lastSeen : f.sources.includes('mail') ? 5 * YEAR : 2 * YEAR;
      const recency = age < YEAR ? 1.5 : age < 3 * YEAR ? 1 : 0.6;
      const ssoBoost = f.viaSso ? 1.3 : 1;
      const risk = Math.round(TIER_WEIGHT[f.tier] * Math.min(evidence, 20) * recency * ssoBoost);
      out.push({ ...f, firstSeen: Number.isFinite(f.firstSeen) ? f.firstSeen : 0, evidence, confidence, risk });
    }
    return out.sort((a, b) => a.tier - b.tier || b.risk - a.risk);
  }
}

function prettyName(fromName: string, domain: string): string {
  const base = domain.split('.')[0];
  const fallback = base.charAt(0).toUpperCase() + base.slice(1);
  if (!fromName || fromName.length > 40 || /no.?reply|notification|support|team|info|alert/i.test(fromName)) return fallback;
  return fromName;
}
