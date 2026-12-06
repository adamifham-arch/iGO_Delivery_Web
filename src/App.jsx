import { Component, useEffect, useMemo, useRef, useState } from 'react';
import './index.css';
import WorkspaceGoToTop from './WorkspaceGoToTop';
import { packagesForWorkspace } from './workspacePackages';
import HistoricalInvoiceForm from './HistoricalInvoiceForm';
import './PartnerPackageDetails.css';
import AccountingWorkspace from './AccountingWorkspace';
import FinanceOverview from './FinanceOverview';
import RecordPartnerPayment from './RecordPartnerPayment';
import FinancialReportsCentre from './FinancialReportsCentre';
import { buildFinancialWorkbookModel, downloadFinancialReportWorkbook, summarizeFinancialPeriod } from './financialReportXlsx';
import PartnerInvoiceLedger from './PartnerInvoiceLedger';
import CodSettlementManagement from './CodSettlementManagement';
import {notificationVisible} from './notificationWorkspaces';
import AdminDailyOverview from './AdminDailyOverview';
import PartnerBillingFrequency from './PartnerBillingFrequency';
import PartnerAiQuickAsk from './PartnerAiQuickAsk';
import { PublicLandingSlideshow, SuperadminLandingSlideshowManager } from './LandingSlideshow';
import { supabase, supabaseConfigured, setAuthRememberMe } from './supabase';
import { StaffOperations } from './StaffOperations';
import { DayEndReport } from './DayEndReport';
import {
  createPackages,
  cancelPendingPartnerPackage,
  getDriverIdByName,
  getCurrentDriverId,
  getCurrentPartnerId,
  getCurrentPartnerIdOptional,
  ensureAdminDriverWorkspace,
  setupAdminPartnerWorkspace,
  getPrivateFileUrl,
  loadApprovalAccounts,
  loadManagedUserAccounts,
  loadCurrentRole,
  loadFinanceRecords,
  loadDriverSettings,
  loadDriverRoster,
  loadWithdrawalRequests,
  loadNotifications,
  markNotificationRead,
  loadManualNotificationRecipients,
  loadManualNotificationHistory,
  sendManualNotification,
  retryManualNotification,
  loadTelegramConnection,
  createTelegramLink,
  disconnectTelegram,
  loadPackages,
  createBusinessExpense,
  reviewPayment,
  recordPartnerPayment,
  reviewWithdrawal,
  savePaymentAccount,
  loadPartnerLogo,
  savePartnerLogo,
  saveDriverSettings,
  adminUpdateDriverSettings,
  setAccountApproval,
  requestWithdrawal as requestDatabaseWithdrawal,
  submitInvoicePayment,
  addInvoiceCharge,
  sendPaymentReceipt,
  uploadIgoFile,
  updatePackage,
  loadRiderCardVisibility,
  saveRiderCardVisibility,
  loadAiAssistantVisibility,
  saveAiAssistantVisibility,
  loadLandingSlideshowVisibility,
  loadLandingHeroCopy,
  saveLandingHeroCopy,
  loadLandingSlideshowTransition,
  loadPartnerDeliveryPricing,
  loadPartnerDeliveryPricingSettings,
  savePartnerDeliveryPricing,
  savePartnerPackageSizeRates,
  savePartnerRouteMatrixRates,
  savePartnerCodSetting,
} from './igoDatabase';

const validCodAmount = (value) => /^\d{1,6}(?:\.\d{1,2})?$/.test(String(value).trim()) && Number(value) > 0 && Number(value) <= 999999;

const partnerOperatingLocation = 'Malé'; // Admin-configured partner operating location
const deliveryRates = {
  Malé: {
    Malé: 25,
    'Hulhumalé Phase 1': 35,
    'Hulhumalé Phase 2': 45,
    Boat: 25,
  },
  'Phase 1': {
    Malé: 35,
    'Hulhumalé Phase 1': 25,
    'Hulhumalé Phase 2': 30,
    Boat: 35,
  },
  'Phase 2': {
    Malé: 45,
    'Hulhumalé Phase 1': 30,
    'Hulhumalé Phase 2': 25,
    Boat: 45,
  },
};
const getDeliveryFee = (destination) =>
  deliveryRates[partnerOperatingLocation]?.[destination] ?? 35;
const packageSizeLabels = { S: 'Small', M: 'Medium', L: 'Large', XL: 'Extra large' };
const bulkSampleMarker = 'SAMPLE - DO NOT IMPORT';
const PARTNER_SERVICE_AGREEMENT_VERSION = '2026-11-19-v1';
function PartnerServiceAgreement({ expanded = false } = {}) {
  return (
    <details className="partner-agreement" open={expanded || undefined}>
      <summary>Read Partner Service Agreement &amp; Prohibited Items Declaration</summary>
      <article className="partner-agreement-content">
        <p><strong>Service Provider:</strong> BAIRUHA INVESTMENTS PRIVATE LIMITED, operating as iGO Delivery (“iGO”)</p>
        <p><strong>Effective Date:</strong> Upon electronic acceptance by the Partner</p>
        <h3>1. Acceptance of Agreement</h3>
        <p>By registering as a Partner, accessing the Partner Portal, or requesting delivery services, the Partner confirms that they have read, understood, and agreed to this Agreement. The Partner confirms that they are authorised to enter into this Agreement on behalf of the business or individual account being registered.</p>
        <h3>2. Responsibility for Package Contents</h3>
        <p>The Partner is responsible for ensuring that every package submitted for collection or delivery contains only lawful items that may legally be transported in the Republic of Maldives. The Partner declares and warrants that:</p>
        <ul><li>All packages are free from illegal, prohibited or unlawfully restricted items.</li><li>Package descriptions provided to iGO are truthful and accurate.</li><li>The Partner has the legal right and necessary authorisation to send the items.</li><li>Packages do not contain concealed unlawful substances or materials.</li><li>The Partner will not use iGO Delivery to facilitate any unlawful activity.</li></ul>
        <p>These obligations apply whether the package is prepared by the Partner or by another person acting on the Partner’s behalf.</p>
        <h3>3. Prohibited Items</h3>
        <p>Partners must not submit packages containing:</p>
        <ul><li>Illegal drugs, narcotics or controlled substances without lawful authorisation.</li><li>Unlawful weapons, ammunition, explosives or dangerous devices.</li><li>Stolen, counterfeit or otherwise unlawfully possessed goods.</li><li>Hazardous, toxic or dangerous substances prohibited from transport.</li><li>Any other item whose possession, distribution or transportation would violate applicable Maldivian law.</li></ul>
        <p>Items requiring licences, permits or special handling must not be submitted without prior written approval from iGO and all legally required authorisations.</p>
        <h3>4. Sealed Packages and Inspection</h3>
        <p>iGO primarily operates as a collection and delivery service. Acceptance or collection of a sealed package does not constitute verification, approval or certification of its contents. The Partner acknowledges that iGO and its riders may not know the actual contents of a sealed package.</p>
        <p>iGO may refuse collection, request clarification or supporting documentation, and require a package to be opened by an authorised person for inspection where lawful and appropriate. iGO reserves the right to suspend or cancel a delivery where there are reasonable safety or legality concerns.</p>
        <h3>5. Police Investigations and Legal Proceedings</h3>
        <p>If any package is suspected or found to contain illegal or prohibited items, the Partner agrees to cooperate with lawful investigations by the Maldives Police Service, Maldives Customs Service and other competent authorities.</p>
        <p>iGO may, where legally permitted or required, provide relevant information, including Partner registration and identity details; delivery requests, package descriptions and transaction records; collection and delivery information; and relevant communications and available evidence.</p>
        <p>The Partner remains responsible for their own unlawful conduct, inaccurate declarations, and breaches of this Agreement. Nothing in this Agreement prevents any competent authority from investigating iGO, its riders or other involved parties, or determines criminal responsibility.</p>
        <h3>6. Indemnification and Allocation of Liability</h3>
        <p>To the extent permitted by applicable law, the Partner agrees to indemnify and hold harmless BAIRUHA INVESTMENTS PRIVATE LIMITED, iGO Delivery, its directors, officers, employees and delivery riders against reasonable losses, damages, third-party claims and legal costs arising directly from illegal or prohibited goods supplied by the Partner; false or misleading declarations about package contents; a Partner’s breach of applicable law; or the Partner’s breach of this Agreement.</p>
        <p>This indemnity shall not apply to the extent that a loss is caused by iGO’s own unlawful conduct, negligence, wilful misconduct or any liability that cannot legally be excluded or transferred.</p>
        <h3>7. Refusal, Suspension and Termination</h3>
        <p>iGO reserves the right to reject a package, suspend a delivery, restrict a Partner account, or terminate its business relationship with a Partner where there are reasonable grounds to suspect unlawful activity or a breach of this Agreement. Where a package has already been collected, iGO will handle it in accordance with applicable law and lawful instructions from competent authorities.</p>
        <h3>8. Partner’s Continuing Obligations</h3>
        <p>The Partner shall ensure that every employee, representative or other person submitting packages through the Partner account understands and complies with the requirements of this Agreement. The Partner agrees to provide accurate package descriptions and requested supporting information for each delivery.</p>
        <h3>9. Governing Law</h3>
        <p>This Agreement shall be governed by the applicable laws of the Republic of Maldives. Any contractual dispute shall be subject to the jurisdiction of the competent courts of the Maldives.</p>
        <h3>10. Electronic Acceptance</h3>
        <p>By selecting the acceptance checkbox and submitting the registration form, the Partner confirms:</p>
        <blockquote>“I have read and agree to the iGO Delivery Partner Service Agreement. I confirm that packages submitted through my Partner account will not contain illegal or prohibited items. I accept responsibility for the accuracy of package declarations and agree to cooperate with lawful investigations.”</blockquote>
        <p>The Partner acknowledges that this electronic acceptance may be recorded together with the account identity, date, time and Agreement version as evidence of acceptance.</p>
      </article>
    </details>
  );
}

const ROUTE_PRICING_AREAS = ['Malé', 'Hulhumalé Phase 1', 'Hulhumalé Phase 2', 'Boat'];
const DEFAULT_SMAKE_ROUTE_RATES = {
  'Malé': { 'Malé': 30, 'Hulhumalé Phase 1': 80, 'Hulhumalé Phase 2': 80, Boat: 30 },
  'Hulhumalé Phase 1': { 'Malé': 80, 'Hulhumalé Phase 1': 30, 'Hulhumalé Phase 2': 30, Boat: 80 },
  'Hulhumalé Phase 2': { 'Malé': 80, 'Hulhumalé Phase 1': 30, 'Hulhumalé Phase 2': 30, Boat: 80 },
  Boat: { 'Malé': 30, 'Hulhumalé Phase 1': 80, 'Hulhumalé Phase 2': 80, Boat: 30 },
};

const getPartnerDeliveryFee = (destination, pricing, packageSize = '', origin = '') => {
  if (pricing?.pricingMode === 'route_matrix') {
    const routeFee = Number(pricing?.routePricingRates?.[origin]?.[destination]);
    return Number.isFinite(routeFee) && routeFee > 0 ? routeFee : null;
  }
  if (pricing?.pricingMode === 'package_size') {
    const sizeFee = Number(pricing?.packageSizeRates?.[packageSize]);
    return Number.isFinite(sizeFee) && sizeFee > 0 ? sizeFee : null;
  }
  const agreedFee = Number(pricing?.agreedDeliveryFee);
  return pricing?.pricingMode === 'agreed_flat' && Number.isFinite(agreedFee) && agreedFee > 0
    ? agreedFee
    : getDeliveryFee(destination);
};

const normalizeMessageText = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();

// FollowMe public-vessel names checked against its public list (the list changes).
const knownVesselAliases = [
  'mathangee', 'orchid', 'fazaspeed', 'escape wing', 'dream speed', 'dream speed 1', 'dream speed 2', 'dream speed 3', 'aakko express',
  'aares cruiser', 'aares explorer', 'aqua blue 3', 'aqua gold', 'aqua lily',
  'astro ocean', 'atoll advisor', 'atoll cute', 'baby shark', 'bankaru speed',
  'blue speed', 'blue star', 'chill speed', 'coral cruiser', 'coral express',
  'coral speed', 'altec dash', 'altec keen', 'altec pace', 'altec race',
  'altec rush', 'altec scoot', 'altec woosh', 'altec zoom', 'ameera tours',
  'atoll cute king', 'atoll cute queen', 'atoll cute princess',
  'atoll cute crown', 'aqua dream', 'alira one', 'alioth', 'amilla odi',
  'angel malak', 'cocogiri eagle', 'cocogiri express', 'blue marine',
  'blue marlin', 'blue wave', 'black coral', 'black manta', 'beach cruiser',
  'sea pro', 'seapro express', 'marquis', 'sosun express', 'baadhushaah', 'baadhushaah boat',
];
const maldivianNameTokens = [
  'aadhil', 'aahil', 'aishath', 'aisha', 'aysha', 'ayesha', 'ali',
  'abdulla', 'abdullah', 'abdhulla', 'abdul', 'abdurrahman', 'adam',
  'adham', 'ahmed', 'ahsan', 'ameen', 'amin', 'aminath', 'amina', 'anwar',
  'arif', 'ashraf', 'aslam', 'asif', 'azeel', 'aseel', 'anees', 'aneesa',
  'anu', 'annuu', 'fathimath', 'fathima', 'fathuma', 'fathumath', 'fathmath',
  'faazil', 'faiz', 'faiza', 'faheem', 'fairooz', 'farish', 'farhan',
  'hameed', 'hameeda', 'hamza', 'hassan', 'hasan', 'hussain', 'hussein',
  'luqman', 'maisha', 'mariyam', 'maryam', 'mariya', 'mishka', 'moosa',
  'musa', 'mohamed', 'mohammed', 'muhammad', 'mohamad', 'munavvar',
  'naail', 'naaila', 'naila', 'nashid', 'naseer', 'naseema', 'nazia',
  'nazim', 'noora', 'nuzha', 'raheem', 'raashid', 'rashid', 'rasheed',
  'rishma', 'ruqayya', 'sarah', 'safa', 'safiyya', 'saeed', 'shakir',
  'shareef', 'shareefa', 'shaifa', 'shifa', 'shiyam', 'shiyama', 'shuaib',
  'sulaiman', 'umar', 'omar', 'yameen', 'yousuf', 'yusuf', 'zainab', 'zaina',
  'zuleikha', 'zifleen', 'azeema', 'afrah', 'aafath', 'faathin', 'ibna',
  'xaaitte', 'may', 'hali', 'khadheeja', 'sheeneez', 'faazil', 'niumaiy', 'chandima',
];
function extractMaldivianPersonName(line) {
  const words = Array.from(String(line).matchAll(/[\p{L}]+/gu), (match) => ({
    text: match[0],
    index: match.index,
    normalized: normalizeMessageText(match[0]),
  }));
  const known = new Set(maldivianNameTokens);
  const index = words.findIndex((word) => known.has(word.normalized));
  if (index < 0) return '';
  let start = index;
  let end = index;
  const joiners = new Set(['bin', 'ibn', 'bint', 'abd']);
  while (start > 0 && (known.has(words[start - 1].normalized) || joiners.has(words[start - 1].normalized)) && end - start < 3) start -= 1;
  while (end + 1 < words.length && (known.has(words[end + 1].normalized) || joiners.has(words[end + 1].normalized)) && end - start < 3) end += 1;
  return String(line).slice(words[start].index, words[end].index + words[end].text.length).trim();
}
const messageFieldLabels = 'name\\s*on\\s*package|customer\\s*name|recipient(?:\\s*name)?|your\\s*name|name|customer|recipient|phone(?:\\s*number)?|mobile|contact(?:\\s*(?:number|no\\.?|&\\s*sms\\s*number))?|receive\\s*contact|order\\s*contact|address(?:/building\\s*name)?|building\\s*name|delivery\\s*address|deliver\\s*to|road|street|near\\s*by\\s*(?:location|landmark)|nearby\\s*(?:location|landmark)|landmark|boat\\s*name|vessel\\s*name|boat\\s*location|boat\\s*contact|captain(?:\\s*number)?|departure\\s*time|destination|island(?:\\s*name)?|area|location|city|package(?:\\s*name|\\s*details)?|item(?:\\s*code)?|product|sku|order(?:\\s*(?:info|id|number|no|tracking))?|receive\\s*info|recipient\\s*info|instructions|delivery\\s*instructions|notes|more|time|price|pcs|pieces|qty|quantity|tracking\\s*(?:reference|number|no)|reference|tracking(?:\\s*(?:number|no))?|partner\\s*tracking(?:\\s*(?:reference|number|no))?|harbour|jetty|boat\\s*details';
const messageLabelLine = new RegExp('^(?:' + messageFieldLabels + ')\\s*[:=-]', 'i');
const messageInstructionLine = /\b(?:call|text|sms|whatsapp|before delivery|after delivery|customer before|deliver before|please deliver|call before|call customer|leave at|hand over|ring customer|inform customer|let me know|put(?:ting)? it in the ferry|handle with care|fragile|carefully handle)\b/i;
const messageAddressLine = /\b(?:magu|hingun|goalhi|goli|flat|flats|apartment|tower|block|villa|lot|plot|hiyaa?|hiyya?|hyyaa?|hyia|heeya|hiaya|sifco|sifko|sifkoo|sifcu|police|udhares?|udharas?|udhara|dhoadhi|dhoadhee|dhodhi|macl|vinares?|vinare|stelco|mpl|mwsc|amaan\s*(?:udhares?|dhoadhi|dhodhi)|maafannu|henveiru|galolhu|machchangolhi|vaijeheyge|vaijehey|near|next to|in front of|opposite|backside)\b/i;
const isVesselLine = (line) => {
  const normalized = normalizeMessageText(line);
  if (!normalized || /^(?:boat|vessel) details$/.test(normalized)) return false;
  return /\b(?:boat|dhoni|dhoani|ferry|launch|speed[ -]?boat|speed[ -]?launch)\b/.test(normalized)
    || knownVesselAliases.some((name) => normalized.includes(name));
};
const detectSinglePackageArea = (address, pricingMode) => {
  const text = normalizeMessageText(address);
  const hulhumale = /\b(?:hulhu?male(?:e)?|hml|h\s*mle|h\s*male)\b/.test(text);
  const phase2 = /\b(?:phase\s*(?:2|ii|two)|p2|hiyaa?|hyyaa?|vinares?|vinare)\b/.test(text);
  const phase1 = /\b(?:phase\s*(?:1|i|one)|p1)\b/.test(text);
  const male = /\b(?:male|mle|maafannu|henveiru|galolhu|machchangolhi)\b/.test(text);
  if (phase1 && phase2) return '';
  if (hulhumale || phase1 || phase2) {
    if (male && !hulhumale) return '';
    if (pricingMode === 'package_size') return 'Hulhumalé';
    return phase2 ? 'Hulhumalé Phase 2' : phase1 ? 'Hulhumalé Phase 1' : '';
  }
  return male ? 'Malé' : '';
};

const cleanImportedMessageLine = (line) =>
  String(line || '')
    .replace(/^\s*\[\d{1,2}[/-]\d{1,2}[^\]]*\]\s*/i, '')
    .replace(/^\s*(?:\+?960[\s-]*)?[79]\d{6}\s*:\s*/i, '')
    .replace(/^\s*[>•\-\s]+/, '')
    .replace(/[🟥🟩🛳️✅☑️]+/gu, '')
    .trim();

const initialPackages = [];

const statusClass = (status) => status.toLowerCase().replaceAll(' ', '-');
const financeRoles = ['department_requester', 'finance_approver', 'payment_officer', 'operations_manager'];
const roleCanUseFinance = (profile) => profile?.role === 'admin'
  ? (profile.allowedWorkspaces || ['Admin']).includes('Admin')
  : profile?.role === 'staff' && (profile.staffAssignments || []).some(item => financeRoles.includes(item.role));
const financePages = ['All Invoices','Settled Invoices','Outstanding Invoices','Historical Invoices','Customer Credits','Financial Overview','Invoices & Payments','Customer Accounts','Business Expenses','Payment Approvals','COD Collections','Financial Reports','Cash & Bank','Ledger Accounts','Rider Commissions','Finance Management','Accounts & Finance','Accounts'];
const getStaffLandingPage = (profile) => {
  const roles = new Set((profile?.staffAssignments || []).map((assignment) => assignment.role));
  return ['department_requester', 'finance_approver', 'payment_officer'].some((role) => roles.has(role))
    ? 'Finance Management'
    : 'Staff Operations';
};
const shortWithdrawalRequestId = (id) => {
  const value = String(id || '');
  const compact = value.replace(/[^a-z0-9]/gi, '');
  return compact.length > 18
    ? 'WR-' + compact.slice(0, 10).toUpperCase()
    : value;
};
const shortExpenseRecordId = (id) => {
  const compact = String(id || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
  const suffix = compact.startsWith('EXP') ? compact.slice(-8) : compact.slice(0, 8);
  return 'EXP-' + (suffix || 'RECORD');
};
const compactExpenseReference = (value) => {
  const text = String(value || '');
  return text.length > 18 ? text.slice(0, 10) + '…' + text.slice(-4) : text;
};
const formatPackageAddedAt = (value) => {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
};
const driverWithdrawalStorageKey = 'igo-driver-withdrawal-requests-v1';
const readDriverWithdrawalRequests = () => {
  try {
    const requests = JSON.parse(
      window.localStorage.getItem(driverWithdrawalStorageKey) || '[]'
    );
    return Array.isArray(requests) ? requests : [];
  } catch {
    return [];
  }
};
const saveDriverWithdrawalRequests = (requests) => {
  try {
    window.localStorage.setItem(
      driverWithdrawalStorageKey,
      JSON.stringify(requests)
    );
    window.dispatchEvent(new Event('igo-driver-withdrawals-updated'));
  } catch {}
};
const driverBankStorageKey = 'igo-driver-bank-details-v1';
const readDriverBankDetails = (driverName) => {
  try {
    const allDetails = JSON.parse(
      window.localStorage.getItem(driverBankStorageKey) || '{}'
    );
    return allDetails[driverName] || {};
  } catch {
    return {};
  }
};
const saveDriverBankDetails = (driverName, details) => {
  try {
    const allDetails = JSON.parse(
      window.localStorage.getItem(driverBankStorageKey) || '{}'
    );
    allDetails[driverName] = details;
    window.localStorage.setItem(driverBankStorageKey, JSON.stringify(allDetails));
    window.dispatchEvent(new Event('igo-driver-bank-updated'));
  } catch {}
};
const localDateKey = (value) => {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};


const getPartnerDueFromStorage = () => {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem('igo-finance-workflow-demo-v1') || '{}'
    );
    return (saved.invoices || [])
      .filter((invoice) => invoice.partner === 'Style Hub')
      .reduce((sum, invoice) => {
        const paid = (saved.payments || [])
          .filter(
            (payment) =>
              payment.invoiceId === invoice.id && payment.status === 'confirmed'
          )
          .reduce((total, payment) => total + Number(payment.amount || 0), 0);
        return sum + Math.max(0, Number(invoice.amount || 0) - paid);
      }, 0);
  } catch {
    return 0;
  }
};
const getPartnerSpentFromStorage = (period = 'all') => {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem('igo-finance-workflow-demo-v1') || '{}'
    );
    const now = new Date();
    const start = new Date(now);
    if (period === 'week') start.setDate(start.getDate() - 7);
    if (period === 'month') start.setDate(1), start.setHours(0, 0, 0, 0);
    if (period === 'last3') start.setMonth(start.getMonth() - 3);
    if (period === 'year') start.setMonth(0, 1), start.setHours(0, 0, 0, 0);
    return (saved.payments || [])
      .filter((payment) => {
        if (
          payment.status !== 'confirmed' ||
          (payment.partner && payment.partner !== 'Style Hub')
        )
          return false;
        if (period === 'all') return true;
        const date = new Date(
          payment.verifiedAt ||
            payment.transferDate ||
            payment.submittedAt ||
            ''
        );
        return !Number.isNaN(date.getTime()) && date >= start && date <= now;
      })
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  } catch {
    return 0;
  }
};

function BrandIcon({ size = 42 }) {
  return (
    <svg
      width={size}
      height={size * 0.7}
      viewBox="0 0 100 70"
      role="img"
      aria-label="iGO route and destination logo"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="15" cy="12" r="9" fill="#0d0d0d" />
      <path
        d="M15 31v30"
        stroke="#0d0d0d"
        strokeWidth="16"
        strokeLinecap="round"
      />
      <path
        d="M29 48c9-16 20-16 29 0s20 16 29 0c-9-16-20-16-29 0s-20 16-29 0Z"
        fill="none"
        stroke="#0d0d0d"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M80 18c-9 0-16 7-16 16 0 12 16 29 16 29s16-17 16-29c0-9-7-16-16-16Z"
        fill="#e10600"
      />
      <circle cx="80" cy="34" r="5" fill="#0d0d0d" />
    </svg>
  );
}

// Compare delivery details, not IDs or calculated fees.
const normalizePackageText = (value = '') =>
  String(value).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const packageDuplicateKey = (entry) => {
  let phone = String(entry.phone || '').replace(/\D/g, '');
  if (phone.length === 10 && phone.startsWith('960')) phone = phone.slice(3);
  return JSON.stringify([
    normalizePackageText(entry.customer),
    phone,
    ...[
      'address',
      'area',
      'item',
      'notes',
      'boatLocation',
      'departureTime',
      'landmark',
    ].map((field) =>
      normalizePackageText(
        field === 'address' && entry.area === 'Boat'
          ? entry.boatName || entry.address
          : entry[field]
      )
    ),
  ]);
};

const normalizeCustomerPhone = (value = '') =>
  String(value)
    .trim()
    .replace(/^\+960[\s-]*/, '')
    .replace(/[\s-]/g, '');
const isValidCustomerPhone = (value) =>
  /^[79]\d{6}$/.test(normalizeCustomerPhone(value));
const packageContactError = (entry = {}) => {
  const customer = String(entry.customer || '').trim();
  const phone = normalizeCustomerPhone(entry.phone || '');
  if (entry.area === 'Boat') {
    if (!customer) return 'Boat deliveries need a customer name.';
    if (!phone) return 'Boat deliveries need a customer phone number.';
    if (!isValidCustomerPhone(phone))
      return 'Customer phone must contain 7 digits and start with 7 or 9.';
    return '';
  }
  if (!customer && !phone)
    return 'Enter a customer name or phone number.';
  if (phone && !isValidCustomerPhone(phone))
    return 'Customer phone must contain 7 digits and start with 7 or 9.';
  return '';
};

const normalizeDepartureTime = (value = '') => {
  const text = String(value).trim();
  if (!text) return '';
  const match = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return text;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  if (minute > 59 || (match[3] ? hour < 1 || hour > 12 : hour > 23))
    return text;
  if (match[3]) hour = (hour % 12) + (match[3].toLowerCase() === 'pm' ? 12 : 0);
  return String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
};
const validDepartureTime = (value) =>
  !value || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const deliveryDetails = (entry) =>
  entry.area === 'Boat'
    ? {
        address: (entry.boatName || '').trim(),
        boatName: (entry.boatName || '').trim(),
        boatLocation: (entry.boatLocation || '').trim(),
        departureTime: normalizeDepartureTime(entry.departureTime),
        landmark: '',
      }
    : {
        address: (entry.address || '').trim(),
        landmark: (entry.landmark || '').trim(),
        boatName: '',
        boatLocation: '',
        departureTime: '',
      };

async function loadSuperadminLinkedProfiles(user, profile) {
  if (profile?.role !== 'admin') return { isSuperadmin: false, partner: null, driver: null };
  const { data: isSuperadmin, error: roleError } = await supabase.rpc('is_igo_superadmin');
  if (roleError) throw roleError;
  if (isSuperadmin !== true) return { isSuperadmin: false, partner: null, driver: null };
  const [partnerResult, driverResult] = await Promise.all([
    supabase.from('partners').select('id,name,contact_name,phone,email,approval_status,logo_data_url').eq('owner_id', user.id).maybeSingle(),
    supabase.from('drivers').select('id,name,phone,approval_status,active').eq('user_id', user.id).maybeSingle(),
  ]);
  if (partnerResult.error) throw partnerResult.error;
  if (driverResult.error) throw driverResult.error;
  return { isSuperadmin: true, partner: partnerResult.data, driver: driverResult.data };
}

class SectionErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Finance workspace render failed:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <section className="card" role="alert">
          <h2>Finance workspace could not load</h2>
          <p>Please refresh and try again.</p>
          <details>
            <summary>Technical details</summary>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {String(this.state.error?.message || this.state.error)}
            </pre>
          </details>
        </section>
      );
    }
    return this.props.children;
  }
}

function formFieldFingerprint(field, useDefault = false) {
  const type = String(field.type || '').toLowerCase();
  let value;
  if (type === 'checkbox' || type === 'radio') {
    value = useDefault ? field.defaultChecked : field.checked;
  } else if (type === 'file') {
    value = useDefault ? '' : Array.from(field.files || [])
      .map((file) => [file.name, file.size, file.lastModified].join(':'))
      .join('|');
  } else if (field.tagName === 'SELECT' && field.multiple) {
    value = useDefault
      ? Array.from(field.options).filter((option) => option.defaultSelected).map((option) => option.value).join('|')
      : Array.from(field.selectedOptions).map((option) => option.value).join('|');
  } else {
    value = useDefault ? field.defaultValue : field.value;
  }
  const text = String(value ?? '');
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return text.length + ':' + (hash >>> 0);
}

function readSavedIgoNavigation() {
  try {
    const historyRoute = window.history.state?.igoNavigation;
    if (historyRoute) return historyRoute;
    const savedRoute = window.sessionStorage.getItem('igo-navigation');
    return savedRoute ? JSON.parse(savedRoute) : null;
  } catch {
    return null;
  }
}

function saveIgoNavigation(route) {
  try {
    window.sessionStorage.setItem('igo-navigation', JSON.stringify(route));
  } catch {
    // Navigation still works for this session even if storage is unavailable.
  }
}


const readImageFileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(new Error('Could not read that image. Please choose it again.'));
  reader.readAsDataURL(file);
});

async function preparePartnerProfileImage(file, maxBytes = 256 * 1024) {
  if (file.size <= maxBytes) return readImageFileAsDataUrl(file);
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
    let scale = Math.min(1, 1200 / longestSide);
    let width = Math.max(1, Math.round(image.naturalWidth * scale));
    let height = Math.max(1, Math.round(image.naturalHeight * scale));
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image compression is unavailable in this browser.');
      context.drawImage(image, 0, 0, width, height);
      const quality = Math.max(0.42, 0.86 - Math.floor(attempt / 2) * 0.1);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
      if (blob && blob.size <= maxBytes) return readImageFileAsDataUrl(blob);
      if (attempt % 2 === 1) {
        width = Math.max(1, Math.round(width * 0.82));
        height = Math.max(1, Math.round(height * 0.82));
      }
    }
    throw new Error('Could not compress this image below 256 KB. Please choose a smaller image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const IGO_HELP_EMAIL = 'admin@igomv.com';
const IGO_HELP_PHONE = '+9607654999';

function IgoFooter({ workspace = false, onSignIn }) {
  const dialogRef = useRef(null);
  const [dialogTopic, setDialogTopic] = useState('');
  const openTopic = (topic) => {
    setDialogTopic(topic);
    dialogRef.current?.showModal();
  };
  return (
    <>
      {workspace ? (
        <footer className="igo-workspace-footer">
          <span>iGO Delivery</span>
          <nav aria-label="Workspace help and policies">
            <a href={'mailto:' + IGO_HELP_EMAIL}>Help</a>
            <button type="button" onClick={() => openTopic('policies')}>Policies</button>
          </nav>
        </footer>
      ) : (
        <footer className="public-footer igo-site-footer">
          <div className="igo-footer-grid">
            <section className="igo-footer-brand" aria-label="About iGO Delivery">
              <a href="#home" className="igo-footer-logo">
                <img src="/igo-logo-transparent-v2.png" width="44" height="44" alt="" />
                <span>iGO Delivery</span>
              </a>
              <p>Operated by Bairuha Investments Private Limited</p>
              <p>Maldives</p>
            </section>
            <section aria-label="Customer support">
              <h2>Customer support</h2>
              <a href={'tel:' + IGO_HELP_PHONE}>+960 765 4999</a>
              <a href={'mailto:' + IGO_HELP_EMAIL}>{IGO_HELP_EMAIL}</a>
            </section>
            <nav aria-label="Footer links">
              <h2>Quick links</h2>
              <button type="button" onClick={() => openTopic('tracking')}>Track a package</button>
              <button type="button" onClick={() => openTopic('policies')}>Partner Service Agreement</button>
              <button type="button" onClick={onSignIn}>Account sign in</button>
            </nav>
          </div>
          <p className="igo-footer-copyright">© {new Date().getFullYear()} Bairuha Investments Private Limited</p>
        </footer>
      )}
      <dialog className="igo-footer-dialog" ref={dialogRef} aria-labelledby="igo-footer-dialog-title" onClose={() => setDialogTopic('')}>
        {dialogTopic && (
          <>
            <div className="igo-footer-dialog-header">
              <h2 id="igo-footer-dialog-title">{dialogTopic === 'tracking' ? 'Track a package' : 'Partner policies'}</h2>
              <button type="button" className="secondary-btn" onClick={() => dialogRef.current?.close()}>Close</button>
            </div>
            {dialogTopic === 'tracking' ? (
              <>
                <p>Open the tracking link shared by your sender to see the latest status. If you don’t have the link, ask the sender to share it.</p>
                <p>Still need help? <a href={'mailto:' + IGO_HELP_EMAIL}>Contact iGO support</a>.</p>
              </>
            ) : <PartnerServiceAgreement expanded />}
          </>
        )}
      </dialog>
    </>
  );
}

const DISPATCH_QUEUE_PAGE = 'Dispatch & delivery queue';

function MainApp({ workspaceRootRef }) {
  const [partnerCodTab, setPartnerCodTab] = useState('summary');
  const [partnerInvoiceTab, setPartnerInvoiceTab] = useState('summary');
  const [dispatchFilter, setDispatchFilter] = useState('All');
  const openDispatchQueue = (status = 'All') => {
    setDispatchFilter(status);
    setPage(DISPATCH_QUEUE_PAGE);
  };
  const customerNameInputRef = useRef(null);
  const customerPhoneInputRef = useRef(null);
  const customerMessageInputRef = useRef(null);
  const [navigation, setNavigation] = useState(() => {
    const route = readSavedIgoNavigation();
    return {
      page: route?.page || 'Overview',
      history: Array.isArray(route?.pageHistory) ? route.pageHistory : [],
    };
  });
  const browserNavigationIndexRef = useRef(0);
  const browserHistoryAvailableRef = useRef(true);
  const page = navigation.page;
  const [activeUserManagementTab, setActiveUserManagementTab] = useState('admin-team-settings');
  const userManagementTabsRef = useRef(null);
  const userManagementTouchStartRef = useRef(null);
  const userManagementSwipeOccurredRef = useRef(false);
  const handleUserManagementPointerDown = (event) => {
    if (event.pointerType !== 'touch' || event.target.closest?.('[contenteditable="true"]')) return;
    userManagementTouchStartRef.current = { x: event.clientX, y: event.clientY };
  };
  const handleUserManagementPointerUp = (event) => {
    const start = userManagementTouchStartRef.current;
    userManagementTouchStartRef.current = null;
    if (!start || event.pointerType !== 'touch') return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    const tabs = Array.from(userManagementTabsRef.current?.querySelectorAll('[role="tab"]') || []);
    const current = tabs.findIndex((tab) => tab.dataset.target === activeUserManagementTab);
    const nextIndex = dx < 0 ? current + 1 : current - 1;
    const nextTab = tabs[nextIndex];
    if (!nextTab?.dataset.target) return;
    userManagementSwipeOccurredRef.current = true;
    window.setTimeout(() => { userManagementSwipeOccurredRef.current = false; }, 400);
    document.activeElement?.blur?.();
    setActiveUserManagementTab(nextTab.dataset.target);
    nextTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  };
  const handleUserManagementClickCapture = (event) => {
    if (!userManagementSwipeOccurredRef.current || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    userManagementSwipeOccurredRef.current = false;
  };
  const userManagementSwipeProps = {
    onPointerDown: handleUserManagementPointerDown,
    onPointerUp: handleUserManagementPointerUp,
    onPointerCancel: () => { userManagementTouchStartRef.current = null; },
    onClickCapture: handleUserManagementClickCapture,
  };
  const [notificationScrollRequest, setNotificationScrollRequest] = useState(null);
  const [workspace, setWorkspace] = useState(() => readSavedIgoNavigation()?.workspace || 'Partner');
  const workspaceRef = useRef('Partner');
  const activeUserIdRef = useRef(null);
  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);
  // These workspace pages are full destinations, not in-page scroll links.
  // Reset after the destination has rendered, including on mobile WebViews.
  useEffect(() => {
    const isPageDestination = workspace === 'Finance' ||
      (workspace === 'Partner' && page === 'COD Collections') ||
      (workspace === 'Admin' && ['Admin Operations', DISPATCH_QUEUE_PAGE].includes(page));
    if (!isPageDestination || notificationScrollRequest?.targetId) return undefined;
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
      const main = document.querySelector('.app > .main');
      if (main) main.scrollTop = 0;
      const content = document.querySelector('.app > .main > .content');
      if (content) content.scrollTop = 0;
      document.getElementById('workspace-page-heading')?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [page, workspace]);
  useEffect(() => {
    if (!notificationScrollRequest?.targetId) return undefined;
    let attempts = 0;
    let timer;
    const findAndScroll = () => {
      const target = document.getElementById(notificationScrollRequest.targetId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        target.classList.add('notification-scroll-target');
        window.setTimeout(() => target.classList.remove('notification-scroll-target'), 1800);
        setNotificationScrollRequest(null);
      } else if (attempts++ < 15) {
        timer = window.setTimeout(findAndScroll, 100);
      } else {
        setNotificationScrollRequest(null);
      }
    };
    timer = window.setTimeout(findAndScroll, 80);
    return () => window.clearTimeout(timer);
  }, [notificationScrollRequest, page, workspace]);
  const [databaseUser, setDatabaseUser] = useState(null);
  const [databaseProfile, setDatabaseProfile] = useState(null);
  const financeAllowed = roleCanUseFinance(databaseProfile);
  const baseWorkspaces = databaseProfile?.allowedWorkspaces || (databaseProfile?.role === 'admin' ? ['Admin', 'Partner', 'Driver'] : databaseProfile?.role === 'staff' ? ['Staff'] : []);
  const availableWorkspaces = [...new Set([...baseWorkspaces.filter(name=>name!=='Finance'), ...(financeAllowed ? ['Finance'] : [])])];
  const canShowWorkspaceSwitcher = ['admin','staff'].includes(databaseProfile?.role)
    && databaseProfile?.workspaceSwitcherVisible !== false
    && availableWorkspaces.length > 1;
  const [accountApprovalStatus, setAccountApprovalStatus] = useState(null);
  const [databaseLoading, setDatabaseLoading] = useState(Boolean(supabaseConfigured));
  const [databaseError, setDatabaseError] = useState('');
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [showRiderCard, setShowRiderCard] = useState(false);
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [showSlideshowCard, setShowSlideshowCard] = useState(false);
  const [heroTitle, setHeroTitle] = useState('Focus on your business. We’ll handle the deliveries.');
  const [heroSubtitle, setHeroSubtitle] = useState('Best rates. Fast delivery.');
  const [heroCopySaving, setHeroCopySaving] = useState(false);
  const [heroCopyFeedback, setHeroCopyFeedback] = useState('');
  const [slideshowTransition, setSlideshowTransition] = useState('fade');
  const [riderCardSaving, setRiderCardSaving] = useState(Boolean(supabaseConfigured));
  const [riderCardFeedback, setRiderCardFeedback] = useState('');
  const [aiAssistantSaving, setAiAssistantSaving] = useState(Boolean(supabaseConfigured));
  const [aiAssistantFeedback, setAiAssistantFeedback] = useState('');
  const [linkedPartnerProfile, setLinkedPartnerProfile] = useState(null);
  const [partnerDeliveryPricing, setPartnerDeliveryPricing] = useState({ pricingMode: 'route', agreedDeliveryFee: null, packageSizeRates: {}, codEnabled: false });
  const getCurrentDeliveryFee = (destination, packageSize = '', origin = '') => getPartnerDeliveryFee(destination, partnerDeliveryPricing, packageSize, origin);
  const [linkedDriverProfile, setLinkedDriverProfile] = useState(null);
  const [partnerSetupOpen, setPartnerSetupOpen] = useState(false);
  const [partnerBusinessName, setPartnerBusinessName] = useState('');
  const [partnerBusinessAddress, setPartnerBusinessAddress] = useState('');
  const [partnerSetupBusy, setPartnerSetupBusy] = useState(false);
  const [partnerLogo, setPartnerLogo] = useState('');
  const [logoSaving, setLogoSaving] = useState(false);
  const [logoFileSelected, setLogoFileSelected] = useState(false);
  const [logoFeedback, setLogoFeedback] = useState('');
  const [logoFeedbackKind, setLogoFeedbackKind] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => localStorage.getItem('igo-remember-me') === 'true');
  const [loginBusy, setLoginBusy] = useState(false);
  const [authMode, setAuthMode] = useState(() => {
    const recoveryParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (recoveryParams.get('type') === 'recovery') return 'reset-password';
    return readSavedIgoNavigation()?.authMode || 'landing';
  });
  const [authNotice, setAuthNotice] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [invitePasswordSetupRequired, setInvitePasswordSetupRequired] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  useEffect(() => {
    let active = true;
    if (!supabaseConfigured) {
      setRiderCardSaving(false);
      return () => { active = false; };
    }
    loadRiderCardVisibility()
      .then((visible) => { if (active) setShowRiderCard(visible); })
      .catch((error) => { if (active) setRiderCardFeedback(`Rider card setting unavailable: ${error.message}`); })
      .finally(() => { if (active) setRiderCardSaving(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    if (!supabaseConfigured) {
      setAiAssistantSaving(false);
      return () => { active = false; };
    }
    loadAiAssistantVisibility()
      .then(visible => { if (active) setShowAiAssistant(visible); })
      .catch(error => {
        if (active) setAiAssistantFeedback('AI assistant setting unavailable: ' + error.message);
      })
      .finally(() => { if (active) setAiAssistantSaving(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    if (!supabaseConfigured) return () => { active = false; };
    Promise.all([loadLandingSlideshowVisibility(), loadLandingHeroCopy(), loadLandingSlideshowTransition()])
      .then(([visible, copy, transition]) => {
        if (!active) return;
        setShowSlideshowCard(visible);
        setHeroTitle(copy.title);
        setHeroSubtitle(copy.subtitle);
        setSlideshowTransition(transition);
      })
      .catch((error) => console.error('Public website settings unavailable:', error));
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!showMobileNav && !showProfileMenu) return undefined;
    const closeOnOutsidePointer = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (showMobileNav && !target.closest('.mobile-nav-dropdown') && !target.closest('.mobile-nav-toggle')) {
        setShowMobileNav(false);
      }
      if (showProfileMenu && !target.closest('.profile-menu-container')) {
        setShowProfileMenu(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setShowMobileNav(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showMobileNav, showProfileMenu]);
  const [pendingWithdrawalCount, setPendingWithdrawalCount] = useState(() =>
    readDriverWithdrawalRequests().filter((request) => request.status === 'pending').length
  );
  useEffect(() => {
    const sync = () =>
      setPendingWithdrawalCount(
        readDriverWithdrawalRequests().filter((request) => request.status === 'pending').length
      );
    window.addEventListener('igo-driver-withdrawals-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('igo-driver-withdrawals-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const [packageRows, setPackages] = useState(initialPackages);
  const packages = useMemo(
    () => packagesForWorkspace(packageRows, workspace, databaseProfile?.role, linkedPartnerProfile?.id),
    [packageRows, workspace, databaseProfile?.role, linkedPartnerProfile?.id],
  );
  const [demoPartnerAmountDue, setDemoPartnerAmountDue] = useState(getPartnerDueFromStorage);
  const [partnerInvoiceSnapshot, setPartnerInvoiceSnapshot] = useState(null);
  const partnerInvoiceSummary = !supabaseConfigured
    ? { amountDue: demoPartnerAmountDue, pendingCount: 0, pendingAmount: 0 }
    : partnerInvoiceSnapshot?.accountId === databaseUser?.id &&
      (databaseProfile?.role === 'partner' ||
        (linkedPartnerProfile?.id && partnerInvoiceSnapshot?.partnerId === linkedPartnerProfile.id))
      ? partnerInvoiceSnapshot : null;
  const partnerAmountDue = partnerInvoiceSummary?.amountDue ?? null;
  const formatPartnerAmount = amount => amount === null ? '—' : 'MVR ' + amount.toLocaleString('en-MV', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const [partnerSpendPeriod, setPartnerSpendPeriod] = useState('all');
  const [partnerTotalSpent, setPartnerTotalSpent] = useState(() =>
    getPartnerSpentFromStorage('all')
  );
  const [invoicedPackageIds, setInvoicedPackageIds] = useState(() => {
    try {
      const saved = JSON.parse(
        window.localStorage.getItem('igo-finance-workflow-demo-v1') || '{}'
      );
      return [
        ...new Set(
          (saved.invoices || []).flatMap((invoice) =>
            (invoice.lines || []).map((line) => String(line.packageId))
          )
        ),
      ];
    } catch {
      return [];
    }
  });
  const [showEstimateList, setShowEstimateList] = useState(false);
  const [viewingInvoice, setViewingInvoice] = useState(null);
  useEffect(() => {
    if (databaseProfile) return undefined;
    const syncInvoicedPackages = () => {
      try {
        const saved = JSON.parse(
          window.localStorage.getItem('igo-finance-workflow-demo-v1') || '{}'
        );
        setInvoicedPackageIds([
          ...new Set(
            (saved.invoices || []).flatMap((invoice) =>
              (invoice.lines || []).map((line) => String(line.packageId))
            )
          ),
        ]);
        setDemoPartnerAmountDue(getPartnerDueFromStorage());
        setPartnerTotalSpent(getPartnerSpentFromStorage(partnerSpendPeriod));
      } catch {
        setInvoicedPackageIds([]);
      }
    };
    window.addEventListener('igo-finance-updated', syncInvoicedPackages);
    return () =>
      window.removeEventListener('igo-finance-updated', syncInvoicedPackages);
  }, [partnerSpendPeriod, databaseProfile]);
  const [search, setSearch] = useState(() => readSavedIgoNavigation()?.search || '');
  const [statusFilter, setStatusFilter] = useState(() => readSavedIgoNavigation()?.statusFilter || 'All');
  useEffect(() => {
    const savedRoute = readSavedIgoNavigation();
    const initialRoute = window.history.state?.igoNavigation;
    if (initialRoute) {
      browserNavigationIndexRef.current = Number(initialRoute.index) || 0;
    } else {
      const route = {
        index: Number(savedRoute?.index) || 0,
        page: savedRoute?.page || navigation.page,
        pageDepth: Number(savedRoute?.pageDepth) || navigation.history.length,
        pageHistory: Array.isArray(savedRoute?.pageHistory) ? savedRoute.pageHistory : navigation.history,
        search: savedRoute?.search || search,
        statusFilter: savedRoute?.statusFilter || statusFilter,
        workspace: savedRoute?.workspace || workspace,
        ...(savedRoute?.authMode ? { authMode: savedRoute.authMode } : { authMode }),
      };
      browserNavigationIndexRef.current = route.index;
      try { window.history.pushState({ igoNavigation: route }, '', window.location.href); }
      catch { browserHistoryAvailableRef.current = false; }
      saveIgoNavigation(route);
    }

    const restoreInternalRoute = (event) => {
      const route = event.state?.igoNavigation;
      if (!route) return;
      browserNavigationIndexRef.current = Number(route.index) || 0;
      saveIgoNavigation(route);
      if (typeof route.authMode === 'string') setAuthMode(route.authMode);
      if (typeof route.workspace === 'string') {
        setWorkspace(route.workspace);
        workspaceRef.current = route.workspace;
      }
      if (typeof route.page === 'string') {
        const restoredHistory = Array.isArray(route.pageHistory)
          ? route.pageHistory
          : [];
        setNavigation({
          page: route.page,
          history: restoredHistory.slice(0, Math.max(0, Number(route.pageDepth) || 0)),
        });
        setSearch(route.search || '');
        setStatusFilter(route.statusFilter || 'All');
        setShowForm(route.page === 'Register Package');
        setShowMobileNav(false);
        setNotice('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('popstate', restoreInternalRoute);
    return () => window.removeEventListener('popstate', restoreInternalRoute);
  }, []);
  useEffect(() => {
    const initialValues = new WeakMap();
    const isEditableField = (target) => target instanceof HTMLElement
      && target.matches('input, textarea, select')
      && !['button', 'submit', 'reset', 'image'].includes(String(target.type || '').toLowerCase());
    const captureInitialValues = (event) => {
      if (!isEditableField(event.target)) return;
      const target = event.target;
      if (!initialValues.has(target)) initialValues.set(target, formFieldFingerprint(target));
    };
    const captureDefaultIfNeeded = (event) => {
      if (!isEditableField(event.target)) return;
      const target = event.target;
      if (!initialValues.has(target)) initialValues.set(target, formFieldFingerprint(target, true));
    };
    const hasUnsavedChanges = () => Array.from(document.querySelectorAll('input, textarea, select'))
      .some((field) => initialValues.has(field) && initialValues.get(field) !== formFieldFingerprint(field));
    const confirmBeforeLeaving = (event) => {
      if (!hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const resetFormBaseline = (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      window.setTimeout(() => {
        form.querySelectorAll('input, textarea, select').forEach((field) => {
          initialValues.set(field, formFieldFingerprint(field));
        });
      }, 0);
    };

    document.addEventListener('focusin', captureInitialValues, true);
    document.addEventListener('beforeinput', captureInitialValues, true);
    document.addEventListener('input', captureDefaultIfNeeded, true);
    document.addEventListener('change', captureDefaultIfNeeded, true);
    document.addEventListener('reset', resetFormBaseline, true);
    window.addEventListener('beforeunload', confirmBeforeLeaving);
    return () => {
      document.removeEventListener('focusin', captureInitialValues, true);
      document.removeEventListener('beforeinput', captureInitialValues, true);
      document.removeEventListener('input', captureDefaultIfNeeded, true);
      document.removeEventListener('change', captureDefaultIfNeeded, true);
      document.removeEventListener('reset', resetFormBaseline, true);
      window.removeEventListener('beforeunload', confirmBeforeLeaving);
    };
  }, []);

  const [partnerFilter, setPartnerFilter] = useState('All');
  const [driverFilter, setDriverFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [showForm, setShowForm] = useState(() => (readSavedIgoNavigation()?.page || '') === 'Register Package');
  const [notice, setNotice] = useState('');
  const [bulkNotice, setBulkNotice] = useState('');
  const [messageDraft, setMessageDraft] = useState('');
  const [messageQueue, setMessageQueue] = useState([]);
  const [confirmBulkAdd, setConfirmBulkAdd] = useState(false);
  const [confirmClearQueue, setConfirmClearQueue] = useState(false);
  const [confirmRemoveQueueId, setConfirmRemoveQueueId] = useState('');
  const [messageNotice, setMessageNotice] = useState('');
  const [partnerTrackingFormat, setPartnerTrackingFormat] = useState('');
  const [partnerTrackingNext, setPartnerTrackingNext] = useState('1');
  const [partnerTrackingNotice, setPartnerTrackingNotice] = useState('');
  const [partnerTrackingSaving, setPartnerTrackingSaving] = useState(false);
  const [customerLookup, setCustomerLookup] = useState({key:'',status:'idle',rows:[]});
  const [dismissedCustomerLookup, setDismissedCustomerLookup] = useState('');
  const [form, setForm] = useState({
    customer: '',
    phone: '',
    address: '',
    boatName: '',
    boatLocation: '',
    departureTime: '',
    landmark: '',
    area: '',
    routeFrom: '',
    areaManual: false,
    packageSize: '',
    item: '',
    fee: '',
    notes: '',
    trackingReference: '',
    codRequested: false,
    codAmount: '',
  });

  // Search only the signed-in partner's own previous deliveries, never a global customer directory.
  const lookupPhone = normalizeCustomerPhone(form.phone);
  const lookupKey = [databaseUser?.id || '',linkedPartnerProfile?.id || '',workspace,lookupPhone].join('|');
  useEffect(() => {
    if (!supabase || !databaseUser || workspace !== 'Partner' || page !== 'Register Package' || !showForm ||
      !isValidCustomerPhone(lookupPhone) || !(databaseProfile?.role === 'partner' && accountApprovalStatus === 'approved' ||
      databaseProfile?.role === 'admin' && linkedPartnerProfile?.approval_status === 'approved')) return undefined;
    let active = true;
    setCustomerLookup({key:lookupKey,status:'loading',rows:[]});
    const timer = window.setTimeout(async () => {
      try {
        const partnerId = databaseProfile.role === 'admin' ? linkedPartnerProfile.id : await getCurrentPartnerId();
        if (!partnerId) return;
        const {data,error} = await supabase.from('packages')
          .select('customer_name,customer_phone,address,area,created_at')
          .eq('partner_id',partnerId).eq('customer_phone',lookupPhone).neq('area','Boat')
          .order('created_at',{ascending:false}).limit(30);
        if (error) throw error;
        const seen = new Set();
        const rows = (data || []).filter(row=>{
          const key=[row.customer_name,row.address,row.area].map(v=>String(v||'').trim().toLowerCase()).join('|');
          if(!row.address?.trim() || !row.customer_name?.trim() || seen.has(key)) return false;
          seen.add(key);return true;
        }).slice(0,4);
        if(active) setCustomerLookup({key:lookupKey,status:'ready',rows});
      }catch{
        if(active) setCustomerLookup({key:lookupKey,status:'unavailable',rows:[]});
      }
    },250);
    return ()=>{active=false;window.clearTimeout(timer);};
  },[databaseUser?.id,databaseProfile?.role,accountApprovalStatus,linkedPartnerProfile?.id,linkedPartnerProfile?.approval_status,workspace,page,showForm,lookupPhone,lookupKey]);
  const applyPreviousCustomer = (row) => {
    if(customerLookup.key!==lookupKey || workspaceRef.current!=='Partner' || customerLookup.status!=='ready') return;
    setForm(current=>{
      if(normalizeCustomerPhone(current.phone)!==lookupPhone || current.area==='Boat') return current;
      const next={...current,customer:current.customer.trim() || row.customer_name};
      if(!current.address.trim()){
        next.address=row.address;
        const allowed=partnerDeliveryPricing.pricingMode==='package_size'?['Malé','Hulhumalé']:['Malé','Hulhumalé Phase 1','Hulhumalé Phase 2'];
        const historyArea=partnerDeliveryPricing.pricingMode==='package_size' && String(row.area).startsWith('Hulhumalé')?'Hulhumalé':row.area;
        const detected=detectSinglePackageArea(row.address,partnerDeliveryPricing.pricingMode);
        next.area=detected && allowed.includes(historyArea) && detected!==historyArea?'':detected || (allowed.includes(historyArea)?historyArea:'');
        next.areaManual=false;
        next.fee=next.area?String(getCurrentDeliveryFee(next.area,next.packageSize)??''):'';
      }
      return next;
    });
    setDismissedCustomerLookup(lookupKey);
  };

  useEffect(() => {
    if (!supabase || !databaseUser || workspace !== 'Partner') return undefined;
    let active = true;
    const loadTrackingSettings = async () => {
      try {
        let query = supabase.from('partners')
          .select('id,tracking_reference_format,tracking_reference_next');
        if (databaseProfile?.role === 'admin' && linkedPartnerProfile?.id) {
          query = query.eq('id', linkedPartnerProfile.id);
        } else {
          query = query.eq('owner_id', databaseUser.id);
        }
        const { data, error } = await query.maybeSingle();
        if (error) throw error;
        if (!active) return;
        setPartnerTrackingFormat(data?.tracking_reference_format || '');
        setPartnerTrackingNext(String(data?.tracking_reference_next || 1));
      } catch (error) {
        if (active) setPartnerTrackingNotice(error.message || 'Could not load tracking settings.');
      }
    };
    void loadTrackingSettings();
    return () => { active = false; };
  }, [databaseUser?.id, databaseProfile?.role, linkedPartnerProfile?.id, workspace]);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    const activateSession = async (session) => {
      if (!session?.user) {
        setInvitePasswordSetupRequired(false);
        if (!active) return;
        activeUserIdRef.current = null;
        setDatabaseUser(null);
        setDatabaseProfile(null);
        setIsSuperadmin(false);
        setLinkedPartnerProfile(null);
        setLinkedDriverProfile(null);
        setPartnerDeliveryPricing({ pricingMode: 'route', agreedDeliveryFee: null, packageSizeRates: {}, codEnabled: false });
        setPartnerLogo('');
        setPackages([]);
        setDatabaseLoading(false);
        return;
      }
      try {
        if (session.user.invited_at && session.user.user_metadata?.password_setup_complete !== true) { if (!active) return; setDatabaseUser(null); setDatabaseProfile(null); setIsSuperadmin(false); setLinkedPartnerProfile(null); setLinkedDriverProfile(null); setPartnerLogo(''); setPackages([]); setInvitePasswordSetupRequired(true); setAuthMode('invite-password-setup'); setDatabaseLoading(false); return; }
        const { user, profile: baseProfile } = await loadCurrentRole();
        const staffResult = await supabase.from('staff_role_assignments').select('id,department_id,role,active,departments(name)').eq('user_id', user.id).eq('active', true);
        if (staffResult.error) throw staffResult.error;
        const profile = baseProfile.role === 'staff' ? { ...baseProfile, staffAssignments: staffResult.data || [] } : baseProfile;
        const isStaff = profile.role === 'staff';
        const additionalProfiles = isStaff ? { isSuperadmin: false, partner: null, driver: null } : await loadSuperadminLinkedProfiles(user, profile);
        const currentPartnerId = profile.role === 'partner'
          ? await getCurrentPartnerIdOptional()
          : profile.role === 'admin' ? additionalProfiles.partner?.id : null;
        const currentPartnerPricing = currentPartnerId
          ? await loadPartnerDeliveryPricing(currentPartnerId)
          : { pricingMode: 'route', agreedDeliveryFee: null };
        const canOperatePackages = (profile.staffAssignments || []).some((item) => ['operations_manager', 'operations_staff'].includes(item.role));
        const rows = isStaff ? (canOperatePackages ? await loadPackages() : []) : await loadPackages();
        let finance = null;
        let financePartnerId = null;
        if (profile.role === 'admin' || profile.role === 'partner') {
          try {
            financePartnerId = profile.role === 'partner' ? await getCurrentPartnerIdOptional() : null;
            finance = await loadFinanceRecords({ workspace: profile.role === 'partner' ? 'Partner' : 'Admin', partnerId: financePartnerId || undefined });
          } catch {}
        }
        if (!active) return;
        const roleWorkspace = { admin: 'Admin', partner: 'Partner', driver: 'Driver', staff: 'Staff' }[profile.role];
        if (!roleWorkspace) throw new Error('This account has no supported iGO role.');
        let approvalStatus = 'approved';
        if (profile.role === 'partner') {
          const { data: approvalRecord, error: approvalError } = await supabase.from('partners').select('approval_status,logo_data_url').eq('owner_id', user.id).maybeSingle();
          if (approvalError) throw approvalError;
          approvalStatus = approvalRecord?.approval_status || 'pending';
          setPartnerLogo(approvalRecord?.logo_data_url || '');
        } else if (profile.role === 'driver') {
          const { data: approvalRecord, error: approvalError } = await supabase.from('drivers').select('approval_status').eq('user_id', user.id).maybeSingle();
          if (approvalError) throw approvalError;
          approvalStatus = approvalRecord?.approval_status || 'pending';
        }
        setAccountApprovalStatus(approvalStatus);
        if (!roleWorkspace) throw new Error('This account has no supported iGO role.');
        setDatabaseUser(user);
        setDatabaseProfile(profile);
        setIsSuperadmin(additionalProfiles.isSuperadmin);
        setLinkedPartnerProfile(additionalProfiles.partner);
        if (profile.role === 'admin' && additionalProfiles.isSuperadmin) setPartnerLogo(additionalProfiles.partner?.logo_data_url || '');
        setLinkedDriverProfile(additionalProfiles.driver);
        setPartnerDeliveryPricing(currentPartnerPricing);
        setForm((current) => { const area = currentPartnerPricing.pricingMode === 'package_size' && current.area.startsWith('Hulhumalé Phase') ? 'Hulhumalé' : current.area; return { ...current, area, fee: String(getPartnerDeliveryFee(area, currentPartnerPricing, current.packageSize) ?? '') }; });
        const selectedWorkspace = workspaceRef.current;
        const savedRoute = readSavedIgoNavigation();
        const savedWorkspace = savedRoute?.workspace || roleWorkspace;
        // On a fresh sign-in or reload, start in the account's own workspace.
        // Superadmin-linked Partner/Driver workspaces are explicit in-session switches,
        // not a saved login destination.
        const savedWorkspaceAllowed = savedWorkspace === roleWorkspace || (savedWorkspace === 'Finance' && roleCanUseFinance(profile));
        const restoreSavedRoute = Boolean(savedRoute?.page && savedWorkspaceAllowed);
        const keepSelectedWorkspace = activeUserIdRef.current === user.id && (
          selectedWorkspace === roleWorkspace
          || (selectedWorkspace === 'Finance' && roleCanUseFinance(profile))
          || (additionalProfiles.isSuperadmin && selectedWorkspace === 'Partner' && additionalProfiles.partner?.approval_status === 'approved')
          || (additionalProfiles.isSuperadmin && selectedWorkspace === 'Driver' && additionalProfiles.driver?.approval_status === 'approved')
        );
        const nextWorkspace = keepSelectedWorkspace ? selectedWorkspace : restoreSavedRoute ? savedWorkspace : roleWorkspace;
        activeUserIdRef.current = user.id;
        workspaceRef.current = nextWorkspace;
        setWorkspace(nextWorkspace);
        setPackages(rows);
        if (finance) applyDatabaseFinanceSnapshot(finance, user.id, financePartnerId);
        if (!keepSelectedWorkspace && !restoreSavedRoute) setNavigation({ page: nextWorkspace === 'Admin' ? 'Admin Operations' : nextWorkspace === 'Driver' ? 'Driver Overview' : nextWorkspace === 'Staff' ? getStaffLandingPage(profile) : 'Overview', history: [] });
        setDatabaseError('');
      } catch (error) {
        if (!active) return;
        setDatabaseUser(session.user);
        setDatabaseProfile(null);
        setIsSuperadmin(false);
        setLinkedPartnerProfile(null);
        setLinkedDriverProfile(null);
        setPartnerDeliveryPricing({ pricingMode: 'route', agreedDeliveryFee: null, packageSizeRates: {}, codEnabled: false });
        setPartnerLogo('');
        setPackages([]);
        setDatabaseError(error.message || 'Could not load this iGO account.');
      } finally {
        if (active) setDatabaseLoading(false);
      }
    };
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setDatabaseError(error.message);
      void activateSession(data?.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('reset-password');
        setDatabaseLoading(false);
        return;
      }
      // Initial session and token refreshes do not change the signed-in account.
      // Re-running activateSession for those events would reset a superadmin's
      // selected linked workspace back to the account's default Admin workspace.
      if (!['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED', 'USER_DELETED'].includes(event)) return;
      // Supabase can re-emit SIGNED_IN for the session already open (e.g. on focus).
      // Package/finance polling handles resume; don't bootstrap the page again.
      if (event === 'SIGNED_IN' && session?.user?.id && activeUserIdRef.current === session.user.id) return;
      void activateSession(session);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const isDriverWorkspace =
      databaseProfile?.role === 'driver'
      || (isSuperadmin && workspace === 'Driver' && linkedDriverProfile?.approval_status === 'approved');
    if (!isDriverWorkspace || !databaseUser?.id) return undefined;
    let active = true;
    const heartbeat = async () => {
      try {
        const settings = await loadDriverSettings();
        if (!active || !settings.online) return;
        await saveDriverSettings({
          online: true,
          online_updated_at: new Date().toISOString(),
        });
      } catch {
        // A missed heartbeat naturally expires the driver's online status.
      }
    };
    void heartbeat();
    const timer = window.setInterval(() => void heartbeat(), 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [databaseProfile?.role, databaseUser?.id, isSuperadmin, workspace, linkedDriverProfile?.approval_status]);

  const savePartnerLogoFromProfile = async (event) => {
    event.preventDefault();
    setNotice('');
    const formElement = event.currentTarget;
    const file = formElement.elements.partner_logo.files?.[0];
    if (!file) {
      setLogoFeedbackKind('error');
      setLogoFeedback('Choose a profile image before saving.');
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setLogoFeedbackKind('error');
      setLogoFeedback('Choose a PNG, JPEG, or WebP image.');
      return;
    }
    setLogoSaving(true);
    setLogoFeedback('');
    try {
      const imageDataUrl = await preparePartnerProfileImage(file);
      await savePartnerLogo(imageDataUrl);
      setPartnerLogo(imageDataUrl);
      setLogoFeedbackKind('success');
      setLogoFeedback('Profile image saved. It now appears in your workspace and on driver job tiles.');
      formElement.reset();
      setLogoFileSelected(false);
    } catch (error) {
      setLogoFeedbackKind('error');
      setLogoFeedback(error.message || 'Could not save the profile image. Please try again.');
    } finally {
      setLogoSaving(false);
    }
  };

  const removePartnerLogoFromProfile = async () => {
    setLogoSaving(true);
    setLogoFeedback('');
    try {
      await savePartnerLogo(null);
      setPartnerLogo('');
      setLogoFeedbackKind('success');
      setLogoFeedback('Profile image removed.');
      setLogoFileSelected(false);
      document.querySelector('.profile-logo-editor')?.reset();
    } catch (error) {
      setLogoFeedbackKind('error');
      setLogoFeedback(error.message || 'Could not remove the profile image. Please try again.');
    } finally {
      setLogoSaving(false);
    }
  };

  const signInToDatabase = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setLoginBusy(true);
    setDatabaseError('');
    setAuthRememberMe(rememberMe);
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword });
    if (error) {
      setDatabaseError(error.message);
      setLoginBusy(false);
      return;
    }
    setLoginPassword('');
    if (data.user?.invited_at && data.user.user_metadata?.password_setup_complete !== true) { setInvitePasswordSetupRequired(true); setAuthMode('invite-password-setup'); setLoginBusy(false); return; }
    if (data.session) {
      try {
        const { profile: baseProfile } = await loadCurrentRole();
        const staffResult = await supabase.from('staff_role_assignments').select('id,department_id,role,active,departments(name)').eq('user_id', data.user.id).eq('active', true);
        if (staffResult.error) throw staffResult.error;
        const profile = baseProfile.role === 'staff' ? { ...baseProfile, staffAssignments: staffResult.data || [] } : baseProfile;
        const isStaff = profile.role === 'staff';
        const additionalProfiles = isStaff ? { isSuperadmin: false, partner: null, driver: null } : await loadSuperadminLinkedProfiles(data.user, profile);
        const canOperatePackages = (profile.staffAssignments || []).some((item) => ['operations_manager', 'operations_staff'].includes(item.role));
        const rows = isStaff ? (canOperatePackages ? await loadPackages() : []) : await loadPackages();
        let finance = null;
        let financePartnerId = null;
        if (profile.role === 'admin' || profile.role === 'partner') {
          try {
            financePartnerId = profile.role === 'partner' ? await getCurrentPartnerIdOptional() : null;
            finance = await loadFinanceRecords({ workspace: profile.role === 'partner' ? 'Partner' : 'Admin', partnerId: financePartnerId || undefined });
          } catch {}
        }
        const roleWorkspace = { admin: 'Admin', partner: 'Partner', driver: 'Driver', staff: 'Staff' }[profile.role];
        if (!roleWorkspace) throw new Error('This account has no supported iGO role.');
        setDatabaseUser(data.user);
        setDatabaseProfile(profile);
        setIsSuperadmin(additionalProfiles.isSuperadmin);
        setLinkedPartnerProfile(additionalProfiles.partner);
        if (profile.role === 'admin' && additionalProfiles.isSuperadmin) setPartnerLogo(additionalProfiles.partner?.logo_data_url || '');
        setLinkedDriverProfile(additionalProfiles.driver);
        setPackages(rows);
        if (finance) applyDatabaseFinanceSnapshot(finance, data.user.id, financePartnerId);
        setWorkspace(roleWorkspace);
        setNavigation({ page: roleWorkspace === 'Admin' ? 'Admin Operations' : roleWorkspace === 'Driver' ? 'Driver Overview' : roleWorkspace === 'Staff' ? getStaffLandingPage(profile) : 'Overview', history: [] });
      } catch (loadError) {
        await supabase.auth.signOut();
        setDatabaseError(loadError.message || 'This account is not linked to an iGO profile.');
      }
    }
    setLoginBusy(false);
  };

  const switchWorkspace = async (next) => {
    if (['admin','staff'].includes(databaseProfile?.role) && !availableWorkspaces.includes(next)) {
      setNotice('This account does not have access to that workspace.');
      return;
    }
    setNotice('');
    setDatabaseError('');
    setShowForm(false);
    setShowMobileNav(false);
    setStatusFilter('All');
    setSearch('');
    const persistWorkspaceRoute = (workspaceName, pageName) => {
      const currentRoute = readSavedIgoNavigation() || {};
      const index = Number(
        window.history.state?.igoNavigation?.index
        ?? currentRoute.index
        ?? browserNavigationIndexRef.current
      ) || 0;
      const route = {
        index,
        page: pageName,
        pageDepth: 0,
        pageHistory: [],
        search: '',
        statusFilter: 'All',
        workspace: workspaceName,
        authMode,
      };
      try { window.history.replaceState({ igoNavigation: route }, '', window.location.href); }
      catch { browserHistoryAvailableRef.current = false; }
      saveIgoNavigation(route);
      workspaceRef.current = workspaceName;
    };
    if (databaseProfile?.role === 'admin' && next === 'Partner') {
      try {
        const partnerId = await getCurrentPartnerIdOptional();
        setPartnerDeliveryPricing({ pricingMode: 'route', agreedDeliveryFee: null, packageSizeRates: {}, codEnabled: false });
        setWorkspace('Partner');
        setNavigation({ page: 'Overview', history: [] });
        persistWorkspaceRoute('Partner', 'Overview');
        if (!partnerId) {
          setPackages([]);
          setPartnerBusinessName('');
          setPartnerBusinessAddress('');
          setPartnerSetupOpen(true);
        } else {
          const { data: partner, error } = await supabase.from('partners').select('id,name,contact_name,phone,email,approval_status').eq('id', partnerId).single();
          if (error) throw error;
          setLinkedPartnerProfile(partner);
          setPartnerDeliveryPricing(await loadPartnerDeliveryPricing(partnerId));
          setPackages(await loadPackages({ partnerId }));
          applyDatabaseFinanceSnapshot(await loadFinanceRecords({ workspace: 'Partner', partnerId }), databaseUser?.id, partnerId);
        }
      } catch (error) { setNotice(error.message || 'Could not open the partner workspace.'); }
      return;
    }
    if (databaseProfile?.role === 'admin' && next === 'Driver') {
      try {
        const driverId = await ensureAdminDriverWorkspace();
        const { data: driver, error } = await supabase.from('drivers').select('id,name,phone,approval_status,active').eq('id', driverId).single();
        if (error) throw error;
        setLinkedDriverProfile(driver);
        setPackages(await loadPackages({ driverId }));
      } catch (error) { setNotice(error.message || 'Could not open the driver workspace.'); return; }
    }
    if (databaseProfile?.role === 'admin' && ['Admin','Finance'].includes(next)) {
      try {
        setPackages(await loadPackages());
        applyDatabaseFinanceSnapshot(await loadFinanceRecords({ workspace: 'Admin' }));
      } catch (error) { setNotice(error.message || 'Could not load admin operations.'); }
    }
    const nextPage = next === 'Finance' ? 'Financial Overview' : next === 'Staff' ? getStaffLandingPage(databaseProfile) : next === 'Admin' ? 'Admin Operations' : next === 'Driver' ? 'Driver Overview' : 'Overview';
    setWorkspace(next);
    setNavigation({ page: nextPage, history: [] });
    persistWorkspaceRoute(next, nextPage);
  };

  const saveAdminPartnerSetup = async (event) => {
    event.preventDefault();
    if (!partnerBusinessName.trim() || !partnerBusinessAddress.trim()) return;
    setPartnerSetupBusy(true);
    setNotice('');
    try {
      const partnerId = await setupAdminPartnerWorkspace({ businessName: partnerBusinessName, address: partnerBusinessAddress });
      const { data: partner, error } = await supabase.from('partners').select('id,name,contact_name,phone,email,approval_status').eq('id', partnerId).single();
      if (error) throw error;
      setLinkedPartnerProfile(partner);
      setPackages(await loadPackages({ partnerId }));
      applyDatabaseFinanceSnapshot(await loadFinanceRecords({ workspace: 'Partner', partnerId }), databaseUser?.id, partnerId);
      setPartnerSetupOpen(false);
      setNotice('Partner workspace is ready.');
    } catch (error) { setNotice(error.message || 'Could not save partner details.'); }
    finally { setPartnerSetupBusy(false); }
  };

  const completeInvitedPasswordSetup = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    if (newPassword !== confirmNewPassword) { setDatabaseError('The passwords do not match.'); return; }
    setLoginBusy(true); setDatabaseError('');
    const { data: currentUserData, error: currentUserError } = await supabase.auth.getUser();
    if (currentUserError || !currentUserData.user) { setDatabaseError(currentUserError?.message || 'Your invitation session expired. Open the invitation link again.'); setLoginBusy(false); return; }
    const { data, error } = await supabase.auth.updateUser({ password: newPassword, data: { ...(currentUserData.user.user_metadata || {}), password_setup_complete: true } });
    if (error) { setDatabaseError(error.message); setLoginBusy(false); return; }
    if (data.user?.user_metadata?.password_setup_complete !== true) { setDatabaseError('Password saved, but account setup could not be confirmed. Please sign in again.'); setLoginBusy(false); return; }
    window.location.reload();
  };

  const registerPublicAccount = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    const values = new FormData(event.currentTarget);
    const role = authMode === 'register-driver' ? 'driver' : 'partner';
    const fullName = String(values.get('full_name') || '').trim();
    const phone = String(values.get('phone') || '').trim();
    const email = String(values.get('email') || '').trim();
    const password = String(values.get('password') || '');
    const confirmPassword = String(values.get('confirm_password') || '');
    if (password !== confirmPassword) {
      setDatabaseError('Passwords do not match.');
      return;
    }
    if (role === 'partner' && values.get('partner_service_agreement_accepted') !== 'on') {
      setDatabaseError('Please read and accept the Partner Service Agreement to continue.');
      return;
    }
    const logoFile = role === 'partner' ? values.get('logo') : null;
    let logoDataUrl = '';
    if (logoFile?.size) {
      const allowedLogoTypes = ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowedLogoTypes.includes(logoFile.type) || logoFile.size > 256 * 1024) {
        setDatabaseError('Choose a PNG, JPEG, or WebP logo no larger than 256 KB.');
        return;
      }
      try {
        logoDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('The logo could not be read.'));
          reader.readAsDataURL(logoFile);
        });
      } catch (logoError) {
        setDatabaseError(logoError.message || 'The logo could not be read.');
        return;
      }
    }
    setLoginBusy(true);
    setDatabaseError('');
    setAuthNotice('');
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            igo_self_registration: true,
            role,
            full_name: fullName,
            phone,
            business_name: String(values.get('business_name') || '').trim(),
            address: String(values.get('address') || '').trim(),
            logo_data_url: logoDataUrl || null,
            partner_service_agreement_accepted: role === 'partner' && values.get('partner_service_agreement_accepted') === 'on',
            partner_service_agreement_version: role === 'partner' ? PARTNER_SERVICE_AGREEMENT_VERSION : null,
          },
        },
      });
      if (error) {
        setDatabaseError(error.message);
      } else {
        setLoginEmail(email);
        setLoginPassword('');
        setAuthMode('signin');
        setAuthNotice('Your request has been submitted. Check your email to confirm the address. ' + (role === 'partner' ? 'A partner account needs admin approval before you can use the workspace.' : 'A rider account needs admin approval before you can use the workspace.'));
      }
    } catch (registrationError) {
      setDatabaseError(registrationError.message || 'Your application could not be submitted. Please try again.');
    } finally {
      setLoginBusy(false);
    }
  };

  const requestPasswordReset = async (event) => {
    event.preventDefault();
    if (!supabase || !loginEmail.trim()) return;
    setLoginBusy(true);
    setDatabaseError('');
    setAuthNotice('');
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail.trim(), {
      redirectTo: window.location.origin,
    });
    if (error) setDatabaseError(error.message);
    else setAuthNotice('If an account uses that email, a password reset link is on its way.');
    setLoginBusy(false);
  };

  const saveRecoveredPassword = async (event) => {
    event.preventDefault();
    if (!supabase || loginBusy) return;
    if (newPassword.length < 8) {
      setDatabaseError('Use at least 8 characters for your new password.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setDatabaseError('The passwords do not match. Please enter the same password in both fields.');
      return;
    }
    setLoginBusy(true);
    setDatabaseError('');
    setAuthNotice('');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) setDatabaseError(error.message);
    else {
      setNewPassword('');
      setConfirmNewPassword('');
      setShowNewPassword(false);
      setShowConfirmNewPassword(false);
      setAuthNotice('Your password has been updated.');
      setAuthMode('signin');
    }
    setLoginBusy(false);
  };

  const signOutFromDatabase = async () => {
    if (supabase) await supabase.auth.signOut();
    setDatabaseUser(null);
    setDatabaseProfile(null);
    setIsSuperadmin(false);
    setLinkedPartnerProfile(null);
    setLinkedDriverProfile(null);
    setPackages(supabaseConfigured ? [] : initialPackages);
    setPartnerPendingPaymentCount(0);
    setDatabaseError('');
    setAuthNotice('');
    setAuthMode('landing');
  };

  const applyDatabaseFinanceSnapshot = (records, accountId = null, partnerId = null) => {
    const packageIds = records.invoices.flatMap((invoice) => invoice.lines.map((line) => String(line.packageId)));
    setInvoicedPackageIds([...new Set(packageIds)]);
    // Never use the Admin-wide snapshot for a partner's balance.
    if (accountId && partnerId) {
      const cents = value => Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0;
      const invoiceCents = records.invoices
        .filter(invoice => invoice.partnerId === partnerId && String(invoice.status || '').toLowerCase() !== 'void')
        .reduce((sum, invoice) => sum + Math.max(0, cents(invoice.amount) - cents(invoice.paidAmount)), 0);
      const pending = (records.payments || [])
        .filter(payment => payment.partnerId === partnerId && payment.status === 'pending_verification');
      setPartnerInvoiceSnapshot({
        accountId, partnerId, amountDue: invoiceCents / 100, pendingCount: pending.length,
        pendingAmount: pending.reduce((sum, payment) => sum + cents(payment.amount), 0) / 100,
      });
    }
    const now = new Date();
    const start = new Date(now);
    if (partnerSpendPeriod === 'week') start.setDate(start.getDate() - 7);
    if (partnerSpendPeriod === 'month') start.setDate(1), start.setHours(0, 0, 0, 0);
    if (partnerSpendPeriod === 'last3') start.setMonth(start.getMonth() - 3);
    if (partnerSpendPeriod === 'year') start.setMonth(0, 1), start.setHours(0, 0, 0, 0);
    setPartnerTotalSpent(records.payments.filter((payment) => payment.status === 'confirmed').filter((payment) => {
      if (partnerSpendPeriod === 'all') return true;
      const paidAt = new Date(payment.verifiedAt || payment.transferDate || payment.submittedAt || '');
      return !Number.isNaN(paidAt.getTime()) && paidAt >= start && paidAt <= now;
    }).reduce((sum, payment) => sum + Number(payment.amount || 0), 0));
  };

  useEffect(() => {
    if (!supabase || !databaseUser) return undefined;
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (!active || refreshing || document.visibilityState !== 'visible') return;
      refreshing = true;
      try {
        const partnerId = workspace === 'Partner' && ['admin', 'partner'].includes(databaseProfile?.role) ? await getCurrentPartnerIdOptional() : undefined;
        if (workspace === 'Partner') {
          try {
            const pricing = await loadPartnerDeliveryPricing(partnerId);
            if (active) setPartnerDeliveryPricing(pricing);
          } catch (error) {
            // Keep an already open view on transient errors. A successful response
            // with no partner/COD access still disables it, as does an access denial.
            if (active && isWorkspaceAccessError(error)) setPartnerDeliveryPricing(current => ({ ...current, codEnabled: false }));
          }
        }
        if (workspace === 'Partner' && !partnerId) {
          if (active) {
            setPackages([]);
            setInvoicedPackageIds([]);
            setPartnerInvoiceSnapshot(null);
            window.dispatchEvent(new Event('igo-live-data-refreshed'));
          }
          return;
        }
        const driverId = databaseProfile?.role === 'admin' && workspace === 'Driver' ? await getCurrentDriverId() : null;
        const rows = await loadPackages({ partnerId: partnerId || undefined, driverId: driverId || undefined });
        if (active) setPackages(rows);
        try {
          if (workspace === 'Admin' || workspace === 'Partner' || (workspace === 'Finance' && databaseProfile?.role === 'admin')) { const finance = await loadFinanceRecords({ workspace: workspace === 'Finance' ? 'Admin' : workspace, partnerId: partnerId || undefined });
          if (active) {
            applyDatabaseFinanceSnapshot(finance, databaseUser.id, workspace === 'Partner' ? partnerId : null);
            window.dispatchEvent(new Event('igo-live-data-refreshed'));
          }
        } } catch {}
      } catch (error) {
        if (active) {
          if (workspace === 'Partner' && isWorkspaceAccessError(error)) {
            setPartnerDeliveryPricing(current => ({ ...current, codEnabled: false }));
          }
          setDatabaseError(error.message || 'Could not refresh iGO records.');
        }
      } finally { refreshing = false; }
    };
    const refreshOnResume = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('igo-live-finance-updated', refresh);
    window.addEventListener('focus', refreshOnResume);
    document.addEventListener('visibilitychange', refreshOnResume);
    const interval = window.setInterval(refresh, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('igo-live-finance-updated', refresh);
      window.removeEventListener('focus', refreshOnResume);
      document.removeEventListener('visibilitychange', refreshOnResume);
    };
  }, [databaseUser, databaseProfile, workspace, partnerSpendPeriod]);

  const updatePackageRecord = async (id, rawChanges) => {
    const current = packages.find((item) => item.id === id);
    if (supabaseConfigured) {
      if (!current?.dbId) {
        setNotice('This package is not connected to a saved database record.');
        return false;
      }
      try {
        const changes = { ...rawChanges };
        if (Object.hasOwn(changes, 'driver')) {
          changes.assignedDriverId = !changes.driver?.trim()
            ? null
            : workspace === 'Driver'
              ? await getCurrentDriverId()
              : await getDriverIdByName(changes.driver);
          delete changes.driver;
        }
        if (workspace === 'Admin' && changes.companionDriverId) {
          if (!changes.assignedDriverId) throw new Error('Choose a primary rider first.');
          if (changes.assignedDriverId === changes.companionDriverId) throw new Error('Choose two different riders.');
        }
        if (changes.proofPhoto) {
          const imageFile = await (async () => {
            const response = await fetch(changes.proofPhoto);
            const blob = await response.blob();
            return new File([blob], `pod-${current.id}.jpg`, { type: blob.type || 'image/jpeg' });
          })();
          changes.proofOfDeliveryPath = await uploadIgoFile(imageFile, 'proof', current.dbId);
          delete changes.proofPhoto;
        }
        if (changes.handoverPhoto) {
          const response = await fetch(changes.handoverPhoto);
          const blob = await response.blob();
          const imageFile = new File([blob], `pod-${current.id}.jpg`, { type: blob.type || 'image/jpeg' });
          changes.proofOfDeliveryPath = await uploadIgoFile(imageFile, 'proof', current.dbId);
          delete changes.handoverPhoto;
        }
        if (changes.status === 'Picked Up' || changes.status === 'Out for Delivery') {
          changes.pickedUpAt ||= new Date().toISOString();
        }
        if (changes.status === 'Delivered') changes.deliveredAt ||= new Date().toISOString();
        if (changes.failureReason) {
          changes.failedAttemptReason = changes.failureReason;
          delete changes.failureReason;
        }
        delete changes.returnedToGodown;
        delete changes.driverReturnConfirmed;
        const saved = await updatePackage(current.dbId, changes);
        setPackages((list) => list.map((item) => item.dbId === saved.dbId ? saved : item));
        setNotice('Package saved.');
        return true;
      } catch (error) {
        setNotice(error.message || 'Could not update this package.');
        return false;
      }
    }
    setPackages((list) => list.map((item) => item.id === id ? { ...item, ...rawChanges } : item));
    setNotice('Demo status updated in this preview.');
    return true;
  };

  const cancelPartnerPackage = async (p) => {
    const updated = await cancelPendingPartnerPackage(p.dbId);
    setPackages((list) => list.map((item) => item.dbId === updated.dbId ? updated : item));
    setNotice(updated.id + ' cancelled.');
  };
  const canCancelPartnerPackages = workspace === 'Partner' &&
    (databaseProfile?.role === 'partner' ||
      (databaseProfile?.role === 'admin' && linkedPartnerProfile?.approval_status === 'approved'));

  function handleNotificationNavigate(item) {
    if (!notificationVisible(item, workspace === 'Finance' ? databaseProfile?.role === 'admin' ? 'Admin' : 'Staff' : workspace)) return;
    const explicitPage = [item.target_page, item.related_page, item.page, item.destination]
      .find((value) => typeof value === 'string' && value.trim());
    const explicitTarget = [
      item.target_element_id,
      item.target_anchor,
      item.anchor_id,
      item.related_section,
      item.target_section,
    ].find((value) => typeof value === 'string' && value.trim());
    const pages = ['Admin Operations', DISPATCH_QUEUE_PAGE, 'Add Package', 'User Management', 'Approvals', 'Packages', 'Register Package', 'Finance Management', 'Invoices & Payments', 'COD Collections', 'Overview', 'Website controls', 'Profile', 'About', 'Driver Overview', 'My Deliveries', 'Staff Operations', 'Ledger Accounts'];
    let destination = pages.find((page) => page.toLowerCase() === String(explicitPage || '').trim().toLowerCase());
    const notificationText = [item.type, item.category, item.entity_type, item.related_type, item.title, item.message]
      .filter(Boolean).join(' ');
    const details = notificationText.toLowerCase();
    const title = String(item.title || '').toLowerCase();
    let packageReference = item.package_number || item.tracking_number || item.tracking_code || item.package_code || item.package_id ||
      (/(package|delivery)/.test(String(item.entity_type || item.related_type || '').toLowerCase()) ? item.related_id || item.entity_id : '');
    if (!packageReference) {
      const match = notificationText.match(/\bpackage\s+(?:igo[-\s]?)?(\d+)\b/i);
      if (match) packageReference = 'IGO-' + match[1];
    }

    let targetId = explicitTarget;
    let targetWorkspace = '';
    // COD settlement notifications are financial review tasks, not new-partner
    // approval requests. Handle them before the generic "partner request" rule.
    if (/^cod payout (requested|transferred|rejected)$/.test(title)) {
      destination = 'COD Collections';
      targetId = 'cod-payout-requests';
      targetWorkspace = title === 'cod payout requested' ? 'Admin' : 'Partner';
    } else if (/\bcod\b.*\b(?:settlement|invoice offset)\b|\b(?:settlement|invoice offset)\b.*\bcod\b/.test(title)) {
      destination = 'COD Collections';
      targetId = 'cod-settlement-requests';
      targetWorkspace = /requested/.test(title) ? 'Admin' : 'Partner';
    } else if (/new user awaiting approval/.test(title)) {
      destination = destination || 'Approvals';
      targetId = targetId || 'pending-account-approvals';
      targetWorkspace = 'Admin';
    } else if (/new delivery available/.test(title)) {
      destination = destination || 'Driver Overview';
      targetId = targetId || 'driver-new-jobs';
      targetWorkspace = 'Driver';
    } else if (/withdrawal request updated/.test(title)) {
      destination = destination || 'Driver Overview';
      targetId = targetId || 'driver-earnings';
      targetWorkspace = 'Driver';
    } else if (/driver withdrawal request/.test(title)) {
      destination = destination || 'Finance Management';
      targetId = targetId || 'admin-withdrawal-requests';
      targetWorkspace = databaseProfile?.role === 'staff' ? 'Staff' : 'Admin';
      if (databaseProfile?.role === 'staff') { destination = 'Staff Operations'; targetId = 'staff-payment-status'; }
    } else if (/partner payment submitted/.test(title)) {
      destination = destination || 'Finance Management';
      targetId = targetId || 'admin-payment-review';
      targetWorkspace = 'Admin';
    } else if (title === 'payment approved' && !notificationVisible(item, 'Partner')) {
      destination = 'Finance Management';
      targetWorkspace = 'Admin';
    } else if (/invoice available|payment approved|payment needs attention/.test(title)) {
      destination = destination || 'Invoices & Payments';
      targetId = targetId || 'partner-invoice-payment-options';
      targetWorkspace = 'Partner';
    } else if (/package status updated/.test(title)) {
      destination = destination || 'Packages';
      targetId = targetId || 'package-list';
      targetWorkspace = 'Partner';
    }

    if (!destination && packageReference) {
      destination = workspace === 'Driver' ? 'Driver Overview' : 'Packages';
      targetId = targetId || (workspace === 'Driver' ? 'driver-new-jobs' : 'package-list');
    }
    if (!destination && /(approval|application|pending account|partner request|rider request)/.test(details)) {
      destination = workspace === 'Admin' ? 'Approvals' : 'Profile';
      targetId = targetId || (workspace === 'Admin' ? 'pending-account-approvals' : 'profile-details');
      if (workspace === 'Admin') targetWorkspace = 'Admin';
    } else if (!destination && (workspace === 'Staff' || (workspace === 'Finance' && databaseProfile?.role==='staff')) && /(payment|withdrawal|expense|financial|finance)/.test(details)) {
      destination = 'Staff Operations'; targetId = targetId || 'staff-payment-status'; targetWorkspace = 'Staff';
    } else if (!destination && /(invoice|payment|withdrawal|expense|financial|finance|billing)/.test(details)) {
      destination = ['Admin','Finance'].includes(workspace) ? 'Finance Management' : 'Invoices & Payments';
      targetId = targetId || (['Admin','Finance'].includes(workspace) ? 'admin-payment-review' : 'partner-invoice-payment-options');
      if (['Admin','Finance'].includes(workspace)) targetWorkspace = 'Admin';
      else if (workspace === 'Driver') {
        destination = 'Driver Overview';
        targetId = 'driver-earnings';
        targetWorkspace = 'Driver';
      } else targetWorkspace = 'Partner';
    } else if (!destination && /(package|delivery|tracking|shipment|pickup)/.test(details)) {
      destination = workspace === 'Driver' ? 'Driver Overview' : 'Packages';
      targetId = targetId || (workspace === 'Driver' ? 'driver-new-jobs' : 'package-list');
    } else if (!destination && /(profile|account|user)/.test(details)) {
      destination = workspace === 'Admin' ? 'User Management' : 'Profile';
      targetId = targetId || (workspace === 'Admin' ? 'user-management' : 'profile-details');
      if (workspace === 'Admin') targetWorkspace = 'Admin';
    }

    if (!destination && workspace === 'Staff' && /(payment|withdrawal|expense|finance|approval)/.test(details)) { destination = 'Staff Operations'; targetId = targetId || 'staff-payment-status'; targetWorkspace = 'Staff'; }
    destination = destination || (workspace === 'Admin' ? 'Admin Operations' : workspace === 'Driver' ? 'Driver Overview' : workspace === 'Staff' ? 'Staff Operations' : 'Overview');
    if (destination === 'Admin Operations' && targetId === 'dispatch-queue-heading') destination = DISPATCH_QUEUE_PAGE;
    if (!targetId) {
      targetId = destination === DISPATCH_QUEUE_PAGE ? 'dispatch-queue-heading'
        : destination === 'Packages' ? 'package-list'
        : destination === 'Driver Overview' || destination === 'My Deliveries' ? 'driver-new-jobs'
        : destination === 'Approvals' ? 'pending-account-approvals'
        : destination === 'User Management' ? 'user-management'
        : destination === 'Profile' ? 'profile-details'
        : destination === 'Finance Management' ? 'admin-payment-review'
        : destination === 'Invoices & Payments' ? (workspace === 'Driver' ? 'driver-earnings' : 'partner-invoice-payment-options')
        : '';
    }
    if (!targetWorkspace) {
      if (['Admin Operations', DISPATCH_QUEUE_PAGE, 'Add Package', 'User Management', 'Approvals', 'Finance Management'].includes(destination)) targetWorkspace = 'Admin';
      else if (destination === 'Driver Overview' || destination === 'My Deliveries' || destination === 'About') targetWorkspace = 'Driver';
      else if (destination === 'Invoices & Payments' || destination === 'Register Package') targetWorkspace = 'Partner';
      else if (destination === 'Staff Operations') targetWorkspace = 'Staff';
    }

    // Keep finance notifications inside the authorised finance workspace.
    if(financeAllowed && databaseProfile?.role==='admin' && targetWorkspace==='Admin' && financePages.includes(destination)){
      targetWorkspace='Finance';
      if(destination==='Finance Management')destination=targetId==='admin-withdrawal-requests'?'Rider Commissions':'Payment Approvals';
    }
    if(financeAllowed && databaseProfile?.role==='staff' && targetId==='staff-payment-status'){
      destination='Payment Approvals';targetWorkspace='Finance';
    }
    const navigate = async () => {
      if (targetWorkspace && ['admin','staff'].includes(databaseProfile?.role) && !availableWorkspaces.includes(targetWorkspace)) return;
      if (['admin','staff'].includes(databaseProfile?.role) && targetWorkspace && workspace !== targetWorkspace && availableWorkspaces.includes(targetWorkspace)) {
        await switchWorkspace(targetWorkspace);
      }
      if (destination === 'Packages' && packageReference) setSearch(String(packageReference));
      if (destination === DISPATCH_QUEUE_PAGE) openDispatchQueue();
      else setPage(destination, ['cod-payout-requests', 'cod-settlement-requests'].includes(targetId) ? 'balance' : 'summary');
      if (destination === 'Invoices & Payments' && targetWorkspace === 'Partner') {
        if (/invoice available/.test(title) || ['partner-invoices-list', 'igo-invoice-list'].includes(targetId)) {
          setPartnerInvoiceTab('invoices');
          targetId = 'partner-invoices-list';
        } else if (targetId === 'delivery-fee-estimates') {
          setPartnerInvoiceTab('summary');
          setShowEstimateList(true);
        } else {
          setPartnerInvoiceTab('payments');
          targetId = 'partner-invoice-payment-options';
        }
      }
      if (targetId) setNotificationScrollRequest({ targetId, requestId: Date.now() + Math.random() });
    };
    void navigate();
  }

  function pushInternalRoute(route) {
    const index = (Number(window.history.state?.igoNavigation?.index) || browserNavigationIndexRef.current || 0) + 1;
    browserNavigationIndexRef.current = index;
    const nextRoute = {
      index,
      page: navigation.page,
      pageDepth: navigation.history.length,
      pageHistory: route.page
        ? [...navigation.history, { page: navigation.page, search, statusFilter }]
        : navigation.history,
      search,
      statusFilter,
      workspace,
      authMode,
      ...route,
    };
    // A restricted browser history API must never prevent the React page change.
    try { window.history.pushState({ igoNavigation: nextRoute }, '', window.location.href); }
    catch { browserHistoryAvailableRef.current = false; }
    saveIgoNavigation(nextRoute);
  }

  function navigateAuthMode(nextMode) {
    if (authMode === nextMode) return;
    pushInternalRoute({ authMode: nextMode });
    setAuthMode(nextMode);
  }

  function setPage(nextPage, codTab = 'summary') {
    if (nextPage === 'COD Collections') setPartnerCodTab(codTab === 'balance' ? 'balance' : 'summary');
    if (navigation.page === nextPage) return;
    if (nextPage === 'Invoices & Payments') setPartnerInvoiceTab('summary');
    setShowMobileNav(false);
    setNotice('');
    pushInternalRoute({
      page: nextPage,
      workspace: workspaceRef.current || workspace,
      pageDepth: navigation.history.length + 1,
    });
    setNavigation((current) => ({
      page: nextPage,
      history: [
        ...current.history,
        { page: current.page, search, statusFilter },
      ],
    }));
  }

  function goBack() {
    const previous = navigation.history[navigation.history.length - 1];
    if (!previous) return;
    if (browserHistoryAvailableRef.current && window.history.state?.igoNavigation) {
      window.history.back();
      return;
    }
    setNavigation({
      page: previous.page,
      history: navigation.history.slice(0, -1),
    });
    setSearch(previous.search);
    setStatusFilter(previous.statusFilter);
    setShowForm(previous.page === 'Register Package');
    setShowMobileNav(false);
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const updateForm = (e) => {
    const { name, value } = e.target;
    setForm((current) => {
      const next = { ...current, [name]: name === 'phone' ? normalizeCustomerPhone(value) : value };
      if (name === 'area') {
        next.areaManual = Boolean(value);
        if (partnerDeliveryPricing.pricingMode === 'package_size' && value.startsWith('Hulhumalé Phase')) next.area = 'Hulhumalé';
      }
      if (name === 'address' && !current.areaManual) next.area = detectSinglePackageArea(value, partnerDeliveryPricing.pricingMode);
      if (['area','address','packageSize','routeFrom'].includes(name)) next.fee = next.area ? String(getCurrentDeliveryFee(next.area, next.packageSize, next.routeFrom) ?? '') : '';
      return next;
    });
  };

  async function savePartnerTrackingSettings(event) {
    event.preventDefault();
    setPartnerTrackingNotice('');
    const format = partnerTrackingFormat.trim().toUpperCase();
    const nextNumber = Number(partnerTrackingNext);
    if (!/^[A-Z0-9][A-Z0-9/-]*0{1,8}$/.test(format) || /^0+$/.test(format)) {
      setPartnerTrackingNotice('Use a prefix followed by 1–8 zeros, such as BBD/0000 or TCMV000.');
      return;
    }
    if (!Number.isSafeInteger(nextNumber) || nextNumber < 1) {
      setPartnerTrackingNotice('Enter a next number of 1 or higher.');
      return;
    }
    setPartnerTrackingSaving(true);
    try {
      if (supabaseConfigured) {
        let partnerId = '';
        if (databaseProfile?.role === 'admin') partnerId = linkedPartnerProfile?.id || '';
        else partnerId = await getCurrentPartnerId();
        if (!partnerId) throw new Error('No partner account is linked to this workspace.');
        const { error } = await supabase.from('partners')
          .update({ tracking_reference_format: format, tracking_reference_next: nextNumber })
          .eq('id', partnerId);
        if (error) throw error;
      } else {
        localStorage.setItem('igo-demo-partner-tracking-settings', JSON.stringify({ format, nextNumber }));
      }
      setPartnerTrackingFormat(format);
      setPartnerTrackingNext(String(nextNumber));
      setPartnerTrackingNotice('Tracking format saved. New packages will get the next reference automatically.');
    } catch (error) {
      setPartnerTrackingNotice(error.code === '23505' ? 'This tracking prefix is already in use. Choose a different prefix; changing the number of zeros is not enough.' : error.message || 'Could not save tracking settings.');
    } finally {
      setPartnerTrackingSaving(false);
    }
  }

  async function registerPackage(e) {
    e.preventDefault();
    if (form.codRequested && (!partnerDeliveryPricing.codEnabled || !validCodAmount(form.codAmount))) {
      setNotice('Enter a valid cash-on-delivery amount between MVR 0.01 and 999,999.00.');
      return;
    }

    if (!form.customer.trim() || !isValidCustomerPhone(form.phone)) {
      setNotice('Enter the customer name and a valid 7-digit contact number.');
      return;
    }
    if (!form.area) {
      setNotice('Confirm the delivery area before adding the package.');
      return;
    }
    const contactError = packageContactError(form);
    if (contactError) {
      setNotice(contactError);
      return;
    }
    if (partnerDeliveryPricing.pricingMode === 'package_size' && (!form.packageSize || !getCurrentDeliveryFee(form.area, form.packageSize))) {
      setNotice('Choose a package size with a rate set by the admin.');
      return;
    }
    if (partnerDeliveryPricing.pricingMode === 'route_matrix' && (!form.routeFrom || !getCurrentDeliveryFee(form.area, form.packageSize, form.routeFrom))) {
      setNotice('Choose the route origin and destination to calculate the delivery fee.');
      return;
    }
    const deliveryAddress = (
      form.area === 'Boat' ? form.boatName : form.address
    ).trim();
    if (!deliveryAddress) {
      setNotice(
        form.area === 'Boat'
          ? 'Please enter the boat name.'
          : 'Please enter the delivery address.'
      );
      return;
    }
    const nextPackage = {
      ...form,
      routeFrom: partnerDeliveryPricing.pricingMode === 'route_matrix' ? form.routeFrom : '',
      address: deliveryAddress,
      boatName: form.area === 'Boat' ? form.boatName.trim() : '',
      boatLocation: form.area === 'Boat' ? form.boatLocation.trim() : '',
      departureTime: form.area === 'Boat' ? form.departureTime : '',
      landmark: form.area === 'Boat' ? '' : form.landmark.trim(),
      phone: normalizeCustomerPhone(form.phone),
      id: `IGO-${1001 + packages.length}`,
      fee: Number(form.fee),
      codAmount: partnerDeliveryPricing.codEnabled && form.codRequested ? Number(form.codAmount) : null,
      packageSize: form.packageSize || '',
      status: 'Pending',
    };

    if (supabaseConfigured) {
      if (!databaseUser || databaseProfile?.role !== 'partner' && !(databaseProfile?.role === 'admin' && workspace === 'Partner' && linkedPartnerProfile?.approval_status === 'approved')) {
        setNotice('Sign in to an approved partner account before registering packages.');
        return;
      }
      try {
        const partnerId = await getCurrentPartnerId();
        const [created] = await createPackages([nextPackage], partnerId);
        setPackages((current) => [created, ...current]);
      } catch (error) {
        setNotice(error.message || 'Could not save the package.');
        return;
      }
    } else {
      setPackages((current) => [nextPackage, ...current]);
    }

    const addMore = window.confirm(
      'Package added successfully!\n\n' +
        'Do you want to add another package?\n\n' +
        'OK = Add another package\n' +
        'Cancel = Go to package list'
    );

    if (addMore) {
      setForm({
        customer: '',
        phone: '',
        address: '',
        boatName: '',
        boatLocation: '',
        departureTime: '',
        landmark: '',
        area: '',
        areaManual: false,
        packageSize: '',
        item: '',
        fee: '',
        trackingReference: '',
        notes: '',
        codRequested: false,
        codAmount: '',
      });

      setMessageDraft('');
      setMessageNotice('');
      setNotice('');
      setShowForm(true);
      setPage('Register Package');
      setDismissedCustomerLookup('');
      window.requestAnimationFrame(() => customerPhoneInputRef.current?.focus());
    } else {
      setShowForm(false);
      setPage('Packages');
    }
  }

  function parseCsv(text) {
    const rows = [];
    let row = [],
      cell = '',
      quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (char === '"') quoted = false;
        else cell += char;
      } else if (char === '"') quoted = true;
      else if (char === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (char === '\n') {
        row.push(cell.trim());
        if (row.some((value) => value)) rows.push(row);
        row = [];
        cell = '';
      } else if (char !== '\r') cell += char;
    }
    row.push(cell.trim());
    if (row.some((value) => value)) rows.push(row);
    return rows;
  }

  function downloadBulkTemplate() {
    const mode = partnerDeliveryPricing.pricingMode;
    const headers = [
      'Customer name',
      'Phone number',
      'Destination',
      ...(mode === 'route_matrix' ? ['Origin location'] : []),
      'Delivery address',
      'Nearby landmark',
      'Boat name',
      'Boat location',
      'Departure time',
      'Delivery instructions',
      'Package description',
      'Partner tracking reference',
      ...(mode === 'package_size' ? ['Package size'] : []),
      'Template row',
    ];
    const sampleSize = mode === 'package_size'
      ? Object.keys(packageSizeLabels).find(size => getCurrentDeliveryFee('Malé', size)) || ''
      : '';
    const sample = {
      'Customer name': bulkSampleMarker,
      'Phone number': '7000000',
      Destination: 'Malé',
      'Origin location': mode === 'route_matrix' ? 'Malé' : '',
      'Delivery address': 'Example Building, Sample Street, Malé',
      'Package description': 'Example clothing order',
      'Package size': sampleSize,
      'Template row': bulkSampleMarker,
    };
    const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const csv = [headers, headers.map(header => sample[header])].map(row => row.map(quote).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv + '\r\n'], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const templateType = { package_size: 'package-size', route_matrix: 'directional-rates', agreed_flat: 'flat-rate' }[mode] || 'standard-rates';
    link.download = 'igo-bulk-packages-' + templateType + '-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleBulkUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBulkNotice('');
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2)
        throw new Error('Include a header row and at least one package row.');
      const headers = rows[0].map((value) =>
        value
          .replace(/^\uFEFF/, '')
          .trim()
          .toLowerCase()
      );
      const column = (name) => headers.indexOf(name.toLowerCase());
      if (column('Destination') < 0)
        throw new Error('Include a Destination column.');
      if (column('Customer name') < 0 && column('Phone number') < 0)
        throw new Error('Include a Customer name or Phone number column.');
      if (
        column('Delivery address / boat name') < 0 &&
        column('Delivery address') < 0 &&
        column('Boat name') < 0
      )
        throw new Error('Include Delivery address and/or Boat name columns.');
      const sizePriced = partnerDeliveryPricing.pricingMode === 'package_size';
      if (sizePriced && column('Package size') < 0)
        throw new Error('Include a Package size column. Download the latest template for an example.');
      if (partnerDeliveryPricing.pricingMode === 'route_matrix' && column('Origin location') < 0)
        throw new Error('Include an Origin location column. Download the directional-rates template for an example.');
      const allowedDestinations = sizePriced ? [...ROUTE_PRICING_AREAS, 'Hulhumalé'] : ROUTE_PRICING_AREAS;
      const canonicalArea = (value, options) => options.find(option => normalizeMessageText(option) === normalizeMessageText(value)) || '';
      const validRows = [];
      let skipped = 0;
      let samplesSkipped = 0;
      let rateErrors = 0;
      for (const cells of rows.slice(1)) {
        if (!cells.some((value) => value.trim())) continue;
        const cell = (name) => (cells[column(name)] || '').trim();
        if (cell('Template row').toUpperCase() === bulkSampleMarker || cell('Customer name').toUpperCase() === bulkSampleMarker) {
          samplesSkipped += 1;
          continue;
        }
        const destination = canonicalArea(cell('Destination'), allowedDestinations);
        const area = sizePriced && destination.startsWith('Hulhumalé Phase') ? 'Hulhumalé' : destination;
        const sizeValue = cell('Package size').toLowerCase();
        const packageSize = sizePriced
          ? Object.keys(packageSizeLabels).find(size => size.toLowerCase() === sizeValue || packageSizeLabels[size].toLowerCase() === sizeValue) || ''
          : '';
        const entry = {
          customer: cell('Customer name'),
          phone: normalizeCustomerPhone(cell('Phone number')),
          area,
          routeFrom: partnerDeliveryPricing.pricingMode === 'route_matrix'
            ? canonicalArea(cell('Origin location'), ROUTE_PRICING_AREAS)
            : cell('Origin location'),
          ...(sizePriced ? { packageSize } : {}),
          address:
            cell('Delivery address') || cell('Delivery address / boat name'),
          boatName:
            cell('Boat name') ||
            (area === 'Boat' ? cell('Delivery address / boat name') : ''),
          boatLocation: cell('Boat location'),
          departureTime: normalizeDepartureTime(cell('Departure time')),
          landmark: cell('Nearby landmark'),
          notes: cell('Delivery instructions'),
          item: cell('Package description'),
          trackingReference: cell('Partner tracking reference') || cell('Tracking reference'),
        };
        Object.assign(entry, deliveryDetails(entry));
        if (
          packageContactError(entry) ||
          !(area === 'Boat' ? entry.boatName : entry.address) ||
          !area ||
          !validDepartureTime(entry.departureTime)
        ) {
          skipped += 1;
          continue;
        }
        const fee = getCurrentDeliveryFee(entry.area, entry.packageSize, entry.routeFrom);
        if (!Number.isFinite(fee) || fee <= 0) {
          rateErrors += 1;
          continue;
        }
        validRows.push({ ...entry, fee });
      }
      const sampleNotice = samplesSkipped ? ' Sample row ignored.' : '';
      const rateNotice = rateErrors
        ? ' ' + rateErrors + ' row(s) skipped: ' + (sizePriced ? 'use a package size with an active rate.' : 'check the delivery rate for the route.')
        : '';
      if (!validRows.length) {
        if (samplesSkipped && !skipped && !rateErrors) {
          setBulkNotice('Sample row ignored. Add your own package rows before uploading.');
          return;
        }
        if (!skipped && rateErrors) throw new Error('No packages added.' + sampleNotice + rateNotice);
        throw new Error(
          'No valid rows. Land deliveries need a name or phone; boat deliveries need both and a boat name. Check the address and departure time.' + sampleNotice + rateNotice
        );
      }
      const added = validRows.map((entry, index) => ({
          ...entry,
          id: 'IGO-' + (1001 + packages.length + index),
          status: 'Pending',
        }));
      if (supabaseConfigured) {
        if (databaseProfile?.role !== 'partner' && !(databaseProfile?.role === 'admin' && workspace === 'Partner' && linkedPartnerProfile?.approval_status === 'approved')) throw new Error('Sign in to an approved partner account to add packages.');
        const partnerId = await getCurrentPartnerId();
        const saved = await createPackages(added, partnerId);
        setPackages((current) => [...saved, ...current]);
      } else setPackages((current) => [...added, ...current]);
      setBulkNotice(
        validRows.length +
          ' package(s) added.' + sampleNotice + rateNotice +
          (skipped
            ? ' ' +
              skipped +
              ' row(s) skipped: land deliveries need a name or phone; boat deliveries need both and a boat name. Check destination, address, and departure time.'
            : '')
      );
    } catch (error) {
      setBulkNotice(error.message || 'Could not read that CSV.');
    } finally {
      event.target.value = '';
    }
  }

  function readMessageField(text, labelPattern) {
    const expression = new RegExp(
      '(?:^|\\n)\\s*(?:' + labelPattern + ')\\s*[:=-]\\s*([^\\n]*?)(?=\\s+(?:' + messageFieldLabels + ')\\s*[:=-]|\\s*$)',
      'im'
    );
    const match = String(text || '').match(expression);
    return match ? match[1].trim() : '';
  }

  async function reservePartnerTrackingReference() {
    const defaultFormat = 'IGO-0000';
    let format = String(partnerTrackingFormat || defaultFormat).trim().toUpperCase();
    let nextNumber = Number(partnerTrackingNext) || 1;

    if (supabaseConfigured) {
      if (!databaseUser) throw new Error('Sign in before adding packages.');
      let query = supabase.from('partners')
        .select('id,tracking_reference_format,tracking_reference_next');
      if (databaseProfile?.role === 'admin' && linkedPartnerProfile?.id) {
        query = query.eq('id', linkedPartnerProfile.id);
      } else {
        query = query.eq('owner_id', databaseUser.id);
      }
      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      if (!data?.id) throw new Error('No partner account is linked to this workspace.');
      if (!data.tracking_reference_format) return '';
      format = String(data.tracking_reference_format).trim().toUpperCase();
      nextNumber = Number(data.tracking_reference_next) || 1;
      const zeroes = format.match(/0+$/)?.[0]?.length || 4;
      const normalizedFormat = /0+$/.test(format) ? format : defaultFormat;
      const reference = normalizedFormat.slice(0, -zeroes) + String(nextNumber).padStart(zeroes, '0');
      const { error: saveError } = await supabase.from('partners')
        .update({
          tracking_reference_format: normalizedFormat,
          tracking_reference_next: nextNumber + 1,
        })
        .eq('id', data.id);
      if (saveError) throw saveError;
      setPartnerTrackingFormat(normalizedFormat);
      setPartnerTrackingNext(String(nextNumber + 1));
      return reference;
    }

    const zeroes = format.match(/0+$/)?.[0]?.length || 4;
    if (!/0+$/.test(format)) format = defaultFormat;
    const reference = format.slice(0, -zeroes) + String(nextNumber).padStart(zeroes, '0');
    const next = nextNumber + 1;
    setPartnerTrackingFormat(format);
    setPartnerTrackingNext(String(next));
    localStorage.setItem('igo-demo-partner-tracking-settings', JSON.stringify({ format, nextNumber: next }));
    return reference;
  }

  async function fillFromMessage() {
    const text = messageDraft.trim();
    if (!text) {
      setMessageNotice('Please paste a customer message before filling the package details.');
      return;
    }

    const cleanLines = text.split(/\r?\n/).map(cleanImportedMessageLine).filter(Boolean);
    const cleanMessageText = cleanLines.join('\n');
    const packageSectionStart = text.search(/(?:package\s*details|recipient\s*details|customer\s*details)\s*[:=-]?/i);
    const rawCustomerText = packageSectionStart >= 0
      ? text.slice(packageSectionStart).replace(/^(?:package\s*details|recipient\s*details|customer\s*details)\s*[:=-]?/i, '')
      : text;
    const customerLines = rawCustomerText.split(/\r?\n/).map(cleanImportedMessageLine).filter(Boolean);
    const customerText = customerLines.join('\n');
    const customer = readMessageField(
      customerText,
      'name\\s*on\\s*package|customer\\s*name|recipient\\s*name|your\\s*name|package\\s*name|name|customer|recipient'
    );
    const receiveInfo = readMessageField(customerText, 'receive\\s*info|recipient\\s*info');
    const orderInfo = readMessageField(customerText, 'order\\s*info');
    const structuredInfo = receiveInfo || orderInfo;
    const structuredName = structuredInfo
      ? structuredInfo.split(/[.,;|]/)[0].trim()
      : '';
    const receiveContact = readMessageField(customerText, 'receive\\s*contact|recipient\\s*contact');
    const labeledPhone = receiveContact || readMessageField(
      customerText,
      'phone|phone\\s*number|mobile|contact(?:\\s*(?:number|no\\.?|&\\s*sms\\s*number))?|order\\s*contact'
    );
    const phoneMatch = customerText.match(/(?<![\d+])(?:\+?960[ -]*)?[79]\d{6}(?!\d)/)
      || text.match(/(?<![\d+])(?:\+?960[ -]*)?[79]\d{6}(?!\d)/);
    const phone = labeledPhone || phoneMatch?.[0] || '';

    const address = readMessageField(
      customerText,
      'delivery\\s*address|address(?:/building\\s*name)?|building\\s*name|deliver\\s*to'
    );
    const road = readMessageField(customerText, 'road|street');
    const landmark = readMessageField(customerText, 'nearby\\s*landmark|near\\s*by\\s*(?:location|landmark)|landmark') || customerLines.find((line) => /^(?:near|nearby|near by|next to|opposite|in front of|behind)\\b/i.test(line)) || '';
    const itemCodeIndex = customerLines.findIndex((line) => /^[A-Z]{2,}\s*-\s*\d{3,}$/i.test(line));
    const inlineItemLine = customerLines.find((line) => /^(?:item|package|product)\s+(?:is|:|-)\s*.+/i.test(line)) || '';
    const itemFromCodeLine = customerLines.map((line) => line.match(/^([A-Z]{2,}\s*-\s*\d{3,})\s+(.+)$/i)?.[2]?.trim()).find(Boolean) || '';
    const itemAfterCode = itemCodeIndex >= 0 ? customerLines.slice(itemCodeIndex + 1).find((line) => !messageLabelLine.test(line) && !/(?:\+?960[\s-]*)?[79]\d{6}/.test(line) && !isVesselLine(line) && !messageAddressLine.test(line)) || '' : '';
    const inlineItem = inlineItemLine.match(/^(?:item|package|product)\s+(?:is|:|-)\s*(.+)$/i)?.[1]?.trim()
      || itemFromCodeLine
      || itemAfterCode
      || customerLines.find((line) => /^\s*\d+\s+[\p{L}]/u.test(line) && !messageAddressLine.test(line) && !isVesselLine(line))?.trim()
      || '';
    const item = readMessageField(customerText, 'package|item|order') || inlineItem;
    const labeledNotes = readMessageField(
      customerText,
      'delivery\\s*instructions|instructions|notes|more'
    );
    const explicitArea = readMessageField(
      customerText,
      'destination|island(?:\\s*name)?|area|location|city'
    );

    const boatSectionMatch = cleanMessageText.match(/(?:boat|ferry)\s*details\b([\s\S]*?)(?=package\s*details|recipient\s*details|customer\s*details|$)/i);
    const boatSection = boatSectionMatch?.[1] || '';
    const boatLine = cleanLines.find((line) =>
      isVesselLine(line)
      && !messageLabelLine.test(line)
      && !/^(?:boat|ferry|vessel)\s*details\b/i.test(line)
    ) || '';
    const explicitBoatField = readMessageField(cleanMessageText, 'boat\s*name|vessel\s*name');
    const sectionBoatField = readMessageField(boatSection, 'vessel\s*name|boat\s*name');
    const boatTimingSource = [boatSection, boatLine, cleanMessageText].join('\n');
    const boatTimingMatch = boatTimingSource.match(/\b(?:before|by|at|around|after)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)(?:\s+today)?\b/i);
    const boatTimingNote = boatTimingSource.match(/\b(?:before|by|at|around|after)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?(?:\s+today)?\b/i)?.[0] || '';
    const labeledDeparture = readMessageField(text, 'departure\s*time|departure') || readMessageField(boatSection, 'time');
    const labeledDeliveryTime = readMessageField(customerText, 'time');
    const labeledDepartureClock = labeledDeparture.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i)?.[1] || '';
    const boatCandidates = [explicitBoatField, sectionBoatField, isVesselLine(explicitArea) ? explicitArea : '', boatLine]
      .map((value) => String(value || '')
        .replace(/^(?:location|destination|boat|boat\s*name|vessel|deliver\s*to)\s*[:=-]?\s*/i, '')
        .replace(/^.*?(?:would it be possible to )?(?:deliver|drop)(?: it)? (?:to|at) (?:the )+/i, '')
        .replace(/\s+(?:or|\/|,)\s+.+$/i, '')
        .replace(/\b(?:before|by|at|around|after)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?(?:\s+today)?\b.*$/i, '')
        .replace(/\s+(?:boat|vessel|ferry|speed launch|speedboat)$/i, '')
        .trim())
      .filter(Boolean);
    const detectedBoat = boatCandidates[0] || '';
    const candidateLines = customerLines.map((line) => line.replace(/(?<![\d+])(?:\+?960[ -]*)?[79]\d{6}(?!\d)/g, '').trim()).filter(Boolean).filter((line) =>
      !messageLabelLine.test(line)
      && !/^(?:item|package|product)\s+(?:is|:|-)\s*/i.test(line)
      && line !== inlineItem
      && !/(?:\+?960[\s-]*)?[79]\d{6}/.test(line)
      && !/^\s*(?:[A-Z]{2,}\s*[/#-]\s*\d{2,}|[A-Z]{2,}-\d{3,})\s*$/i.test(line)
    );
    const isAddressCandidate = (line) =>
      messageAddressLine.test(line)
      || /^[MGH]\.\s*[A-Z][\w'-]+(?:\s+[A-Z][\w'-]+)*$/i.test(line)
      || /\b(?:male|hulhumale|hml|mle)\b/i.test(line);
    const customerNameCodeLine = candidateLines.find((line) =>
      /^\s*[\p{L}][\p{L}.'’ -]*\s*(?:\/\s*|\s+)[A-Z]{1,4}\s*-?\s*\d[\w-]*\s*$/iu.test(line)
    ) || '';
    const slashCustomerNameLine = candidateLines.find((line) =>
      /^\s*[\p{L}][\p{L}.'’ -]*\s*\/\s*(?:[A-Z]\.\s*)?[\p{L}][\p{L}.'’ -]*\s*$/u.test(line)
    ) || '';
    const isNameCandidate = (line) => {
      const slashSeparatedCustomerName = line === customerNameCodeLine
        || line === slashCustomerNameLine
        || (
          /^\s*[^/]+\s*\/\s*[^/]+\s*$/.test(line)
          && Boolean(extractMaldivianPersonName(line.split('/')[0]))
        );
      return slashSeparatedCustomerName || (
        line.length <= 72
        && !isVesselLine(line)
        && !isAddressCandidate(line)
        && !messageInstructionLine.test(line)
        && !/^\s*(?:boat|captain|departure|jetty|time|island|location|package|order)\b/i.test(line)
        && /^[\p{L}][\p{L}.'’ -]*$/u.test(line)
        && line.split(/\s+/).length <= 5
      );
    };
    const inferredName = candidateLines.find(isNameCandidate) || '';
    const knownNameLine = candidateLines.find((line) =>
      isNameCandidate(line)
      && maldivianNameTokens.some((name) => new RegExp('(?:^|\\b)' + name + '(?:$|\\b)', 'i').test(normalizeMessageText(line)))
    ) || '';
    const safeKnownNameLines = candidateLines.filter((line) =>
      !isVesselLine(line) && !isAddressCandidate(line)
    );
    const knownNameFromMessage = safeKnownNameLines
      .map(extractMaldivianPersonName)
      .find(Boolean) || '';
    // Prefer a recognized person name to an unlabelled first line, which can be a vessel or address.
    const nameFromLine = customerNameCodeLine || slashCustomerNameLine || knownNameLine || knownNameFromMessage || inferredName;
    const customerName = customer || structuredName || customerNameCodeLine || slashCustomerNameLine || nameFromLine || knownNameFromMessage;
    const trackingReference = readMessageField(customerText, 'partner\\s*tracking(?:\\s*(?:number|no))?|tracking\\s*(?:reference|number|no)|order\\s*tracking(?:\\s*(?:number|no))?|reference') || customerText.match(/\b[A-Z]{2,5}\/\d{2,6}\b/i)?.[0] || '';
    const instructionLines = customerLines.filter((line) => line !== boatLine && (messageInstructionLine.test(line) || /\b(?:before|after|by|around|at)\s+\d{1,2}(?::|\.)?\d{0,2}\s*(?:am|pm)?\b/i.test(line)));
    const notes = [...new Set([labeledNotes, ...instructionLines, boatTimingNote, /^(?:before|by|after|around)\b/i.test(labeledDeparture) ? labeledDeparture : '', labeledDeliveryTime ? 'Delivery time: ' + labeledDeliveryTime : ''].filter(Boolean))].join('; ');
    const addressCandidates = candidateLines.filter((line) =>
      line !== nameFromLine && line !== inferredName && !isVesselLine(line)
      && !messageInstructionLine.test(line)
      && !/^(?:near|nearby|near by|next to|opposite|in front of|behind)\b/i.test(line)
      && isAddressCandidate(line)
    );
    const addressCandidate = addressCandidates.join(', ')
      || candidateLines.find((line) => line !== nameFromLine && line !== inferredName && !isVesselLine(line) && !messageInstructionLine.test(line))
      || '';
    const inferredAddress = [...new Set([address, road, addressCandidate].filter(Boolean))].join(', ');

    const updates = {};
    if (customerName) updates.customer = customerName.replace(/^(?:hi|hello|assalamu alaikum)[,!. ]+/i, '').trim();
    if (phone) updates.phone = normalizeCustomerPhone(phone);
    if (inferredAddress) updates.address = inferredAddress;
    if (item) updates.item = item;
    if (notes) updates.notes = notes;

    const normalizedAreaText = normalizeMessageText([explicitArea, inferredAddress, detectedBoat].join(' '));
    const hasHulhumale = /\bhulhu?male(?:e)?\b|\bhml\b|\bh\s*mle\b|\bh\s*male\b/.test(normalizedAreaText);
    const phase2 = /\bphase\s*(?:2|ii|two)\b|\bp2\b/.test(normalizedAreaText)
      || /\b(?:lot|plot)\s*20\d{3}\b/.test(normalizedAreaText);
    const phase1 = /\bphase\s*(?:1|i|one)\b|\bp1\b/.test(normalizedAreaText)
      || /\b(?:lot|plot)\s*1\d{4}\b/.test(normalizedAreaText);
    const knownHulhumaleFlat = /\b(?:hiyaa?|hyyaa?|sifco|sifko|sifkoo|police\s*flats?|amaan\s*(?:udhares?|dhoadhi|dhodhi)|udhares?|udhara|dhoadhi|dhodhi|macl|vinares?|vinare|stelco|mpl|mwsc)\b|\b(?:ud|dh)\s*\+?\s*\d{1,5}\b|\b(?:lot|plot|lott)\s*[#/-]?\s*\d{1,5}\b/.test(normalizedAreaText);
    const explicitHml = /\bhulhu?male(?:e)?\b|\bhml\b|\bh\s*mle\b|\bh\s*male\b/.test(normalizeMessageText(explicitArea));
    const explicitMale = /\b(?:male|mle|maale)\b/.test(normalizeMessageText(explicitArea))
      && !/\bh\s*(?:mle|male)\b/.test(normalizeMessageText(explicitArea));
    const isBoatDelivery = Boolean(detectedBoat) || /\b(?:boat|dhoni|dhoani|ferry|launch|speed boat|speed launch)\b/.test(normalizedAreaText);

    const detectedArea = detectSinglePackageArea([explicitArea, inferredAddress].join(' '), partnerDeliveryPricing.pricingMode);
    if (isBoatDelivery) updates.area = 'Boat';
    else if (detectedArea) updates.area = detectedArea;
    else if (explicitHml || hasHulhumale || knownHulhumaleFlat) {
      if (phase1 && phase2) updates.area = '';
      else if (partnerDeliveryPricing.pricingMode === 'package_size') updates.area = 'Hulhumalé';
      else if (phase2) updates.area = 'Hulhumalé Phase 2';
      else if (phase1) updates.area = 'Hulhumalé Phase 1';
    } else if (explicitMale) updates.area = 'Malé';

    if (!Object.keys(updates).length) {
      setMessageNotice('No customer details recognized. Use labels such as Name:, Phone:, Address:, and Destination:.');
      return;
    }

    const draftArea = updates.area || '';
    const boatName = draftArea === 'Boat'
      ? (detectedBoat || (inferredAddress && isVesselLine(inferredAddress) ? inferredAddress : ''))
      : '';
    if (draftArea === 'Boat' && boatName) {
      updates.address = boatName;
      if (!updates.customer && nameFromLine) updates.customer = nameFromLine;
    }
    const draft = {
      customer: updates.customer || '',
      phone: updates.phone || '',
      trackingReference,
      address: draftArea === 'Boat' ? boatName : updates.address || '',
      area: draftArea,
      packageSize: '',
      item: updates.item || '',
      notes: updates.notes || '',
      boatName,
      boatLocation: readMessageField(text, 'boat\\s*location|harbour|jetty'),
      departureTime: normalizeDepartureTime((labeledDepartureClock || boatTimingMatch?.[1] || '').replace(/^(\d{1,2})\.(\d{2})$/, '$1:$2')),
      landmark: landmark || readMessageField(customerText, 'nearby\\s*landmark|landmark'),
      areaManual: false,
      routeFrom: '',
      fee: draftArea ? String(getCurrentDeliveryFee(draftArea, '', '') ?? '') : '',
    };
    Object.assign(draft, deliveryDetails(draft));
    const duplicateKey = packageDuplicateKey(draft);
    if (messageQueue.some((entry) => packageDuplicateKey(entry) === duplicateKey)) {
      setMessageNotice('This package is already in the review list. It was not added again.');
      return;
    }
    if (packages.some((entry) => packageDuplicateKey(entry) === duplicateKey)) {
      setMessageNotice('This package is already registered. It was not added again.');
      return;
    }
    // Leave empty references for the database to assign atomically at registration.
    // Never claim a shared default format or advance a counter for an unconfirmed draft.
    if (!draft.trackingReference && !supabaseConfigured) {
      draft.trackingReference = await reservePartnerTrackingReference();
    }
    setMessageQueue((current) => [...current, { ...draft, queueId: Date.now() + Math.random() }]);
    setConfirmBulkAdd(false);
    setMessageDraft('');
    const labels = { customer: 'name', phone: 'phone', address: 'address', area: 'destination', item: 'description', notes: 'instructions' };
    setMessageNotice('Added to review list: ' + Object.keys(updates).map((key) => labels[key]).filter(Boolean).join(', ') + '. Check the list before adding packages.');
    window.requestAnimationFrame(() => customerMessageInputRef.current?.focus());
  }

  function updateQueuedPackage(queueId, field, value) {
    setMessageQueue(current => current.map(entry => {
      if (entry.queueId !== queueId) return entry;
      const next = {...entry, [field]: field === 'phone' ? normalizeCustomerPhone(value) : value};
      if (field === 'area') {
        next.areaManual = Boolean(value);
        if (partnerDeliveryPricing.pricingMode === 'package_size' && value.startsWith('Hulhumalé Phase')) next.area = 'Hulhumalé';
        if (next.area === 'Boat' && !next.boatName && entry.address) next.boatName = entry.address;
      }
      if (field === 'address' && !entry.areaManual) next.area = detectSinglePackageArea(value, partnerDeliveryPricing.pricingMode);
      if (field === 'codRequested') next.codAmount = value ? entry.codAmount || '' : '';
      if (['area','address','packageSize','routeFrom'].includes(field)) next.fee = next.area ? String(getCurrentDeliveryFee(next.area,next.packageSize,next.routeFrom) ?? '') : '';
      return next;
    }));
    setConfirmBulkAdd(false);
  }

  async function confirmAddQueuedPackages() {
    const incomplete = messageQueue.filter(
      (entry) =>
        !String(entry.customer || '').trim() || !isValidCustomerPhone(entry.phone || '') || !entry.area ||
        packageContactError(entry) ||
        (entry.codRequested && (!partnerDeliveryPricing.codEnabled || !validCodAmount(entry.codAmount))) ||
        (partnerDeliveryPricing.pricingMode === 'package_size' && (!entry.packageSize || !getCurrentDeliveryFee(entry.area, entry.packageSize))) ||
        (partnerDeliveryPricing.pricingMode === 'route_matrix' && (!entry.routeFrom || !getCurrentDeliveryFee(entry.area, entry.packageSize, entry.routeFrom))) ||
        !(entry.area === 'Boat' ? entry.boatName : entry.address)?.trim() ||
        !validDepartureTime(
          entry.area === 'Boat'
            ? normalizeDepartureTime(entry.departureTime)
            : ''
        )
    );
    if (incomplete.length) {
      setMessageNotice(
        'Check the customer name, contact number, address and delivery area for each package. Confirm package size and COD amount where applicable.'
      );
      setConfirmBulkAdd(false);
      return;
    }
    if (!messageQueue.length) return;
    const seen = new Set(packages.map(packageDuplicateKey));
    const duplicateRows = [];
    messageQueue.forEach((entry, index) => {
      const key = packageDuplicateKey(entry);
      if (seen.has(key)) duplicateRows.push(index + 1);
      seen.add(key);
    });
    if (duplicateRows.length) {
      setMessageNotice(
        'Duplicate package(s) at review row(s) ' +
          duplicateRows.join(', ') +
          '. Remove the duplicate rows or correct their details before confirming. No packages were added.'
      );
      setConfirmBulkAdd(false);
      return;
    }
    const count = messageQueue.length;
    const added = messageQueue.map((entry, index) => ({
        ...entry,
        ...deliveryDetails(entry),
        phone: normalizeCustomerPhone(entry.phone),
        id: 'IGO-' + (1001 + packages.length + index),
        routeFrom: partnerDeliveryPricing.pricingMode === 'route_matrix' ? entry.routeFrom : '',
        fee: getCurrentDeliveryFee(entry.area, entry.packageSize, entry.routeFrom),
        codAmount: partnerDeliveryPricing.codEnabled && entry.codRequested ? Number(entry.codAmount) : null,
        packageSize: entry.packageSize || '',
        status: 'Pending',
      }));
    if (supabaseConfigured) {
      if (databaseProfile?.role !== 'partner' && !(databaseProfile?.role === 'admin' && workspace === 'Partner' && linkedPartnerProfile?.approval_status === 'approved')) {
        setMessageNotice('Sign in to an approved partner account to add packages.');
        return;
      }
      try {
        const partnerId = await getCurrentPartnerId();
        const saved = await createPackages(added, partnerId);
        setPackages((current) => [...saved, ...current]);
      } catch (error) {
        setMessageNotice(error.message || 'Could not save these packages.');
        return;
      }
    } else setPackages((current) => [...added, ...current]);
    setMessageQueue([]);
    setConfirmBulkAdd(false);
    setMessageNotice('Added ' + count + ' packages to your package list.');
  }

  // Historical backfills can have lower iGO numbers than newer records, so list by record date.
  const newestPackages = [...packages].sort((a, b) => {
    const dateDifference = (Date.parse(b.createdAt || b.created_at || '') || 0) -
      (Date.parse(a.createdAt || a.created_at || '') || 0);
    return dateDifference || Number(b.packageNumber || String(b.id).slice(4)) -
      Number(a.packageNumber || String(a.id).slice(4));
  });
  const openPackageSummary = (status = 'All') => {
    setSearch('');
    setStatusFilter(status);
    setPartnerFilter('All');
    setDriverFilter('All');
    setAreaFilter('All');
    setShowForm(false);
    setShowMobileNav(false);
    setPage('Packages');
    window.setTimeout(() => {
      document.getElementById('dispatch-queue-heading')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 700);
  };
  const filtered = newestPackages.filter((p) => {
    const partnerKey = String(p.partnerId || p.partnerName || p.partner || 'Unknown partner');
    const driverName = p.driver || '';
    const searchable = `${p.id} ${p.trackingReference || ''} ${p.customer} ${p.phone} ${p.area} ${p.address} ${p.status} ${p.partnerName || p.partner || ''} ${driverName}`;
    return (
      (statusFilter === 'All' ||
        (statusFilter === 'Active'
          ? !['Delivered', 'Cancelled'].includes(p.status)
          : p.status === statusFilter)) &&
      (workspace !== 'Admin' || partnerFilter === 'All' || partnerKey === partnerFilter) &&
      (driverFilter === 'All' ||
        (driverFilter === '__unassigned__' ? !driverName : driverName === driverFilter)) &&
      (areaFilter === 'All' || p.area === areaFilter) &&
      searchable.toLowerCase().includes(search.trim().toLowerCase())
    );
  });

  const total = packages.length;
  const delivered = packages.filter((p) => p.status === 'Delivered').length;
  const pending = packages.filter((p) => p.status === 'Pending').length;
  const estimatedPackages = packages.filter(
    (p) =>
      p.status !== 'Cancelled' && !invoicedPackageIds.includes(String(p.id))
  );
  const outstanding = estimatedPackages.reduce(
    (sum, p) => sum + Number(p.fee || 0),
    0
  );

  // Only the current partner's explicit COD permission enables COD UI.
  const partnerHasCodAccess = partnerDeliveryPricing.codEnabled === true;
  const isPartnerCodPage = workspace === 'Partner' && page === 'COD Collections' && partnerHasCodAccess;
  const isFinanceOverviewPage = workspace === 'Finance' && page === 'Financial Overview' && databaseProfile?.role === 'admin';
  const isPartnerInvoicesPage = workspace === 'Partner' && page === 'Invoices & Payments';
  const compactWorkspaceHeading = isFinanceOverviewPage || isPartnerCodPage || isPartnerInvoicesPage || ['User Management', 'Packages'].includes(page);

  const staffRoles = new Set((databaseProfile?.staffAssignments || []).map((item) => item.role));
  const canAdministerFinance = isSuperadmin || databaseProfile?.financeAdmin === true;
  const hasAccountingAccess = (['Admin','Finance'].includes(workspace) && databaseProfile?.role === 'admin' && canAdministerFinance) || (['Staff','Finance'].includes(workspace) && databaseProfile?.role === 'staff' && (databaseProfile?.staffAssignments || []).some(item => item.role === 'finance_approver' && item.department_id == null));
  const hasFinanceAccess = ['department_requester', 'finance_approver', 'payment_officer', 'operations_manager'].some((role) => staffRoles.has(role));
  const hasStaffOperationsAccess = ['operations_manager', 'operations_staff', 'customer_support', 'people_manager'].some((role) => staffRoles.has(role));
  const navItems =
    workspace === 'Finance'
      ? financeAllowed ? [
          ['Financial Overview','⌂'],
          ...(databaseProfile?.role === 'admin' ? [
            ['Invoices & Payments','▣'],['Customer Accounts','♙'],['Business Expenses','▤'],['Payment Approvals','✓'],['Rider Commissions','↗'],['COD Collections','▥'],['Cash & Bank','▧','Payment account'],['Financial Reports','▤']
          ] : [['Payment Approvals','✓'],...(hasAccountingAccess ? [['Financial Reports','▤']] : [])]),
          ...(hasAccountingAccess ? [['Ledger Accounts','▤']] : []),
        ] : []
      : workspace === 'Staff'
      ? [
          ...(hasStaffOperationsAccess ? [['Staff Operations', '▣']] : []),
          ...(hasFinanceAccess ? [['Open Finance Workspace', '♙', 'Finance Workspace']] : []),
        ]
      : workspace === 'Driver'
      ? [
          ['Driver Overview', '⌂'],
          ['My Deliveries', '▤'],
          ['About', '♙'],
        ]
      : workspace === 'Admin'
      ? [
          ['Admin Operations', '⌂'],
          [DISPATCH_QUEUE_PAGE, '▣'],
          ['Add Package', '+'],
          ['Packages', '▤'],
          ...(financeAllowed ? [['Open Finance Workspace','♙','Finance Workspace']] : [['Finance Management','♙']]),
          ['Approvals', '✓', 'Pending user approvals'],
          ['User Management', '♙'],
          ['Send Notifications', '✉'],
          ...(isSuperadmin ? [['Website controls', '▧']] : []),
        ]
      : [
          ['Overview', '⌂'],
          ['Register Package', '+'],
          ['Packages', '▤'],
          ['Invoices & Payments', '▣'],
          ...(partnerHasCodAccess ? [['COD Collections', '▥']] : []),
          ['Tracking Settings', '↗'],
        ];

  if (supabaseConfigured && databaseProfile && accountApprovalStatus && accountApprovalStatus !== 'approved') {
    const isPending = accountApprovalStatus === 'pending';
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#f4f6f7' }}>
        <section className="card" style={{ width: 'min(100%, 520px)', padding: 32, textAlign: 'center' }}>
          <p className="eyebrow">iGO DELIVERY</p>
          <h1>{isPending ? 'Account awaiting approval' : 'Account access is unavailable'}</h1>
          <p>{isPending ? 'Your account is set up. An admin must approve it before you can access the partner or driver workspace.' : 'Your account is not approved for the iGO workspace. Contact an admin for help.'}</p>
          <p className="muted">Status: {accountApprovalStatus}</p>
          <p>To use a different account, sign out here, then log in with the other account’s email and password.</p>
          <button
            type="button"
            className="primary-btn"
            style={{ marginTop: 8 }}
            onClick={() => { void signOutFromDatabase(); }}
          >Sign out and switch account</button>
        </section>
      </main>
    );
  }

  const activeLinkedProfile = databaseProfile?.role === 'admin' ? (workspace === 'Partner' ? linkedPartnerProfile : workspace === 'Driver' ? linkedDriverProfile : null) : null;
  const viewedProfileName = activeLinkedProfile?.name || databaseProfile?.full_name || (workspace === 'Admin' ? 'Operations' : workspace === 'Driver' ? 'Ahmed Rasheed' : 'Style Hub');
  const viewedProfileType = activeLinkedProfile ? workspace.toLowerCase() : databaseProfile?.role || workspace + ' preview';

  if (supabaseConfigured && authMode === 'reset-password') {
    return (
      <main className="public-auth-page">
        <section className="public-auth-card">
          <p className="approval-kicker">iGO DELIVERY · ACCOUNT ACCESS</p>
          <h1>Choose a new password</h1>
          <p>Use at least 8 characters for your new password.</p>
          {databaseError && <p className="notice" role="alert">{databaseError}</p>}
          {authNotice && <p className="notice" role="status">{authNotice}</p>}
          <form onSubmit={saveRecoveredPassword}>
            <div className="public-password-field">
              <label htmlFor="recovery-new-password">New password</label>
              <div className="public-password-control">
                <input
                  id="recovery-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="public-password-toggle"
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  aria-pressed={showNewPassword}
                  onClick={() => setShowNewPassword(visible => !visible)}
                >{showNewPassword ? 'Hide' : 'Show'}</button>
              </div>
            </div>
            <div className="public-password-field">
              <label htmlFor="recovery-confirm-password">Confirm new password</label>
              <div className="public-password-control">
                <input
                  id="recovery-confirm-password"
                  type={showConfirmNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmNewPassword}
                  onChange={event => setConfirmNewPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="public-password-toggle"
                  aria-label={showConfirmNewPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                  aria-pressed={showConfirmNewPassword}
                  onClick={() => setShowConfirmNewPassword(visible => !visible)}
                >{showConfirmNewPassword ? 'Hide' : 'Show'}</button>
              </div>
            </div>
            <button className="primary-btn" type="submit" disabled={loginBusy}>
              {loginBusy ? 'Saving…' : 'Save new password'}
            </button>
          </form>
        </section>
      </main>
    );
  }

  if (supabaseConfigured && (databaseLoading || !databaseProfile)) {
    if (databaseLoading) {
      return <main className="public-loading"><section className="public-auth-card"><p className="approval-kicker">iGO DELIVERY</p><h1>Connecting to iGO</h1><p>Loading your account…</p></section></main>;
    }

    if (authMode === 'landing') {
      return (
        <div className="public-site" data-theme={localStorage.getItem('igo-theme') === 'night' ? 'night' : 'day'}>
          <header className="public-header">
            <a className="public-brand" href="#home" aria-label="iGO Delivery home"><img src="/igo-logo-transparent-v2.png" alt="iGO Delivery" /><span>iGO Delivery</span></a>
            <nav aria-label="Main navigation"><button className="theme-toggle" type="button" aria-label="Switch to night mode" title="Switch to night mode" aria-pressed="false" onClick={(event) => { const site = event.currentTarget.closest('.public-site'); const night = site.dataset.theme !== 'night'; site.dataset.theme = night ? 'night' : 'day'; localStorage.setItem('igo-theme', night ? 'night' : 'day'); event.currentTarget.setAttribute('aria-pressed', String(night)); event.currentTarget.setAttribute('aria-label', night ? 'Switch to day mode' : 'Switch to night mode'); event.currentTarget.setAttribute('title', night ? 'Switch to day mode' : 'Switch to night mode'); event.currentTarget.textContent = night ? '☀' : '☾'; }}>{localStorage.getItem('igo-theme') === 'night' ? '☀' : '☾'}</button><button className="secondary-btn" type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('register-partner'); }}>Register as a partner</button><button className="primary-btn" type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('signin'); }}>Log in</button></nav>
          </header>
          <main id="home">
            <section className="public-hero">
              <div className="public-hero-copy"><h1>{heroTitle}</h1><p>{heroSubtitle}</p><button className="primary-btn" type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('register-partner'); }}>Become a partner <span aria-hidden="true">→</span></button><small>Partner applications are reviewed before account access is enabled.</small></div>
              <div className="public-hero-art">
                <PublicLandingSlideshow
                  visible={showSlideshowCard}
                  placement="hero"
                  transition={slideshowTransition}
                  fallback={(
                    <div className="public-route-card" aria-hidden="true">
                      <div className="public-route-heading"><img className="public-route-pin-logo" src="/igo-logo-transparent-v2.png" alt="" /></div>
                      <ol className="public-journey">
                        <li className="journey-order"><span>01</span><strong>Package registered</strong></li>
                        <li className="journey-pickup"><span>02</span><strong>Picked up</strong></li>
                        <li className="journey-delivered"><span>03</span><strong>Delivered</strong></li>
                      </ol>
                    </div>
                  )}
                />
              </div>
            </section>
            <section className="public-how" id="how-it-works"><h2>Why choose iGO?</h2><p className="public-section-intro">Great rates, fast delivery, and easy package tracking.</p><div className="public-feature-grid"><article><span>01</span><h3>Best rates</h3><p>Keep delivery costs low as your business grows.</p></article><article><span>02</span><h3>Fast delivery</h3><p>We pick up and deliver your packages promptly.</p></article><article><span>03</span><h3>Easy tracking</h3><p>Check each package’s status whenever you need.</p></article></div><div className="public-delivery-coverage"><h3>Where we deliver</h3><p>Malé · Hulhumalé Phase 1 · Hulhumalé Phase 2 · Boat deliveries</p></div></section>
            
            {showRiderCard && (
              <section className="public-rider"><div><p className="approval-kicker">FOR RIDERS</p><h2>Interested in delivering with iGO?</h2><p>Join the rider network. Rider applications are reviewed by the iGO team.</p></div><button className="secondary-btn" type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('register-driver'); }}>Become a rider</button></section>
            )}
          </main>
          <IgoFooter onSignIn={() => navigateAuthMode('signin')} />
        </div>
      );
    }

    if (authMode === 'register-partner' || authMode === 'register-driver') {
      const isPartnerRegistration = authMode === 'register-partner';
      return (
        <main className="public-auth-page" data-theme={localStorage.getItem('igo-theme') === 'night' ? 'night' : 'day'}><button className="auth-theme-toggle" type="button" aria-label="Switch theme" title="Switch theme" onClick={(event) => { const page = event.currentTarget.closest('.public-auth-page'); const night = page.dataset.theme !== 'night'; page.dataset.theme = night ? 'night' : 'day'; localStorage.setItem('igo-theme', night ? 'night' : 'day'); event.currentTarget.textContent = night ? '☀' : '☾'; }}>{localStorage.getItem('igo-theme') === 'night' ? '☀' : '☾'}</button><button className="public-back-link" type="button" onClick={() => { setDatabaseError(''); navigateAuthMode('landing'); }}>← Back to iGO</button><form className="public-auth-card" onSubmit={registerPublicAccount}><h1>{isPartnerRegistration ? 'Register as a partner' : 'Become an iGO rider'}</h1><p>{isPartnerRegistration ? 'Apply to join iGO as a delivery partner.' : 'Apply to deliver with iGO.'}</p>{databaseError && <p className="notice" role="alert">{databaseError}</p>}<label>Full name *<input name="full_name" autoComplete="name" required /></label><label>Email *<input name="email" type="email" autoComplete="email" required /></label><label>Registered phone number *<input name="phone" type="tel" autoComplete="tel" required /></label>{isPartnerRegistration && <><label>Business name *<input name="business_name" autoComplete="organization" required /></label><label>Business address *<input name="address" autoComplete="street-address" required /></label></>}{isPartnerRegistration && <><PartnerServiceAgreement /><label className="partner-agreement-acceptance"><input type="checkbox" name="partner_service_agreement_accepted" required /><span>I have read and agree to the iGO Delivery Partner Service Agreement. I confirm packages will not contain illegal or prohibited items, and I accept responsibility for accurate declarations.</span></label></>}<label>Create password *<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label><label>Confirm password *<input name="confirm_password" type="password" autoComplete="new-password" minLength={8} required /></label><p className="public-form-note">Every account must have a registered phone number. Partner and rider accounts need admin approval.</p><button className="primary-btn" type="submit" disabled={loginBusy}>{loginBusy ? 'Sending application…' : 'Submit application'}</button><p className="public-auth-switch">Already have an account? <button type="button" onClick={() => { setDatabaseError(''); navigateAuthMode('signin'); }}>Log in</button></p></form></main>
      );
    }

    if (authMode === 'invite-password-setup' || invitePasswordSetupRequired) {
      return (
        <main className="public-auth-page">
          <section className="public-auth-card">
            <p className="approval-kicker">iGO DELIVERY · ACCOUNT ACCESS</p>
            <h1>Set up your password</h1>
            <p>Your account is ready. Choose a password to enter your workspace.</p>
            {databaseError && <p className="notice" role="alert">{databaseError}</p>}
            <form onSubmit={completeInvitedPasswordSetup}>
              <div className="public-password-field">
                <label htmlFor="invite-new-password">New password</label>
                <div className="public-password-control">
                  <input id="invite-new-password" type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password" minLength={8} required value={newPassword}
                    onChange={event => setNewPassword(event.target.value)} />
                  <button type="button" className="public-password-toggle"
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    aria-pressed={showNewPassword}
                    onClick={() => setShowNewPassword(visible => !visible)}
                  >{showNewPassword ? 'Hide' : 'Show'}</button>
                </div>
              </div>
              <div className="public-password-field">
                <label htmlFor="invite-confirm-password">Confirm password</label>
                <div className="public-password-control">
                  <input id="invite-confirm-password" type={showConfirmNewPassword ? 'text' : 'password'}
                    autoComplete="new-password" minLength={8} required value={confirmNewPassword}
                    onChange={event => setConfirmNewPassword(event.target.value)} />
                  <button type="button" className="public-password-toggle"
                    aria-label={showConfirmNewPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                    aria-pressed={showConfirmNewPassword}
                    onClick={() => setShowConfirmNewPassword(visible => !visible)}
                  >{showConfirmNewPassword ? 'Hide' : 'Show'}</button>
                </div>
              </div>
              <button className="primary-btn" type="submit" disabled={loginBusy}>
                {loginBusy ? 'Setting up…' : 'Set password and continue'}
              </button>
            </form>
          </section>
        </main>
      );
    }

  if (authMode === 'forgot-password') {
      return <main className="public-auth-page"><section className="public-auth-card"><button className="public-back-link" type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('signin'); }}>← Back to sign in</button><p className="approval-kicker">iGO DELIVERY · ACCOUNT ACCESS</p><h1>Reset your password</h1><p>Enter the email address on your iGO account and we’ll send a reset link.</p>{databaseError && <p className="notice" role="alert">{databaseError}</p>}{authNotice && <p className="notice" role="status">{authNotice}</p>}<form onSubmit={requestPasswordReset}><label>Email<input type="email" autoComplete="email" required value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} /></label><button className="primary-btn" type="submit" disabled={loginBusy}>{loginBusy ? 'Sending link…' : 'Send reset link'}</button></form></section></main>;
    }

    return (
      <main className="public-auth-page" data-theme={localStorage.getItem('igo-theme') === 'night' ? 'night' : 'day'}><button className="auth-theme-toggle" type="button" aria-label="Switch theme" title="Switch theme" onClick={(event) => { const page = event.currentTarget.closest('.public-auth-page'); const night = page.dataset.theme !== 'night'; page.dataset.theme = night ? 'night' : 'day'; localStorage.setItem('igo-theme', night ? 'night' : 'day'); event.currentTarget.textContent = night ? '☀' : '☾'; }}>{localStorage.getItem('igo-theme') === 'night' ? '☀' : '☾'}</button><button className="public-back-link" type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('landing'); }}>← Back to iGO</button><form className="public-auth-card" onSubmit={signInToDatabase}><p className="approval-kicker">iGO DELIVERY · ACCOUNT ACCESS</p><h1>Sign in</h1><p>Use your approved partner, rider, or admin account.</p>{authNotice && <p className="notice" role="status">{authNotice}</p>}{databaseError && <p className="notice" role="alert">{databaseError}</p>}<label>Email<input type="email" autoComplete="username" required value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} /></label><label className="public-password-field">Password<div className="public-password-control"><input type={showLoginPassword ? 'text' : 'password'} autoComplete="current-password" required value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} /><button type="button" className="public-password-toggle" aria-label={showLoginPassword ? 'Hide password' : 'Show password'} aria-pressed={showLoginPassword} onClick={() => setShowLoginPassword((visible) => !visible)}>{showLoginPassword ? 'Hide' : 'Show'}</button></div></label><label className="public-remember-option"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />Remember me</label><button className="public-forgot-link" type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('forgot-password'); }}>Forgot password?</button><button className="primary-btn" type="submit" disabled={loginBusy}>{loginBusy ? 'Signing in…' : 'Sign in'}</button><p className="public-auth-switch">Need a partner account? <button type="button" onClick={() => { setDatabaseError(''); setAuthNotice(''); navigateAuthMode('register-partner'); }}>Register as a partner</button></p></form></main>
    );
  }

  const invoiceOverviewContent = (
    <>
      <div className={isPartnerInvoicesPage ? 'stats-grid partner-invoice-summary-grid' : 'stats-grid'}>
        {workspace !== 'Admin' && <Stat
          label="Estimated delivery fees"
          value={`MVR ${outstanding.toLocaleString()}`}
          detail={`${estimatedPackages.length} package(s) not yet invoiced`}
          scrollTarget="delivery-fee-estimates"
          onClick={() => setShowEstimateList(true)}
        />}
        {workspace === 'Partner' && (
          <Stat
            label="Amount due"
            value={formatPartnerAmount(partnerAmountDue)}
            detail={`${delivered} delivered · invoice & payment options`}
            scrollTarget={null}
            onClick={() => setPartnerInvoiceTab(partnerAmountDue > 0 ? 'payments' : 'invoices')}
          />
        )}
        {workspace === 'Partner' && (
          <div className="stat-card" aria-label="Total spent">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span className="stat-label">Total spent</span>
              <select
                aria-label="Total spent duration"
                value={partnerSpendPeriod}
                onChange={(event) => {
                  const period = event.target.value;
                  setPartnerSpendPeriod(period);
                  if (!databaseProfile) setPartnerTotalSpent(getPartnerSpentFromStorage(period));
                }}
                style={{
                  maxWidth: 106,
                  padding: '4px 6px',
                  border: '1px solid #dfe5e1',
                  borderRadius: 6,
                  background: '#fff',
                  color: '#566157',
                  fontSize: 11,
                }}
              >
                <option value="all">All time</option>
                <option value="week">Last 7 days</option>
                <option value="month">This month</option>
                <option value="last3">Last 3 months</option>
                <option value="year">This year</option>
              </select>
            </div>
            <strong>MVR {partnerTotalSpent.toLocaleString()}</strong>
            <small>{databaseProfile ? 'Confirmed payments' : 'Confirmed payments · demo'}</small>
          </div>
        )}
      </div>
      {showEstimateList && (
        <section
          id="delivery-fee-estimates"
          className="simple-list"
          aria-label="Delivery fee estimates"
          style={{ marginTop: 16 }}
        >
          <h2 style={{ fontSize: 18, marginBottom: 6 }}>
            Delivery fee estimates
          </h2>
          <p style={{ fontSize: 12 }}>
            Packages not yet invoiced · {estimatedPackages.length}{' '}
            package(s)
          </p>
          {estimatedPackages.length ? (
            Object.entries(
              estimatedPackages.reduce((groups, p) => {
                const partner =
                  p.partnerName || p.partner || 'Style Hub';
                (groups[partner] ||= []).push(p);
                return groups;
              }, {})
            ).map(([partner, partnerPackages]) => (
              <div
                key={partner}
                style={{
                  borderTop: '1px solid #e7e9e5',
                  paddingTop: 12,
                  marginTop: 12,
                }}
              >
                <h3 style={{ display: 'inline-block', margin: '0 0 8px', fontSize: 15 }}>{partner}</h3>
                {partnerPackages.map((p) => (
                  <article
                    key={p.id}
                    className="application-card"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 16,
                      alignItems: 'center',
                      padding: 14,
                      marginBottom: 8,
                      fontSize: 13,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 14 }}>
                        {p.id} ·{' '}
                        {p.customer || p.customer_name || 'Customer'}
                      </strong>
                      <div style={{ fontSize: 12, color: '#65736c', overflowWrap: 'anywhere' }}>
                        Partner ref · {p.trackingReference || 'Not recorded'}
                      </div>
                      <div style={{ fontSize: 12, color: '#65736c', overflowWrap: 'anywhere' }}>
                        Item · {p.item || p.item_description || 'Not recorded'}
                      </div>
                      <div style={{ fontSize: 12 }}>{p.status}</div>
                    </div>
                    <strong style={{ fontSize: 13 }}>
                      MVR{' '}
                      {Number(
                        p.fee || p.delivery_fee || 0
                      ).toLocaleString()}
                    </strong>
                  </article>
                ))}
              </div>
            ))
          ) : (
            <p>No packages are currently awaiting an invoice.</p>
          )}
        </section>
      )}
    </>
  );
  const workspaceNavigationActions = (
    <div className="workspace-page-actions">
      {navigation.history.length > 0 && (
        <button type="button" className="secondary-btn" onClick={goBack}
          aria-label={`Go back to ${navigation.history[navigation.history.length - 1].page}`}>
          <span aria-hidden="true">←</span> Back
        </button>
      )}
    </div>
  );

  return (
    <div className="app" ref={workspaceRootRef} data-theme={localStorage.getItem('igo-theme') === 'night' ? 'night' : 'day'}>
      <aside className="sidebar">
        <div className="brand">
          <div>
            <h2>iGO Delivery</h2>
            <span>
              {workspace === 'Finance' ? 'FINANCE WORKSPACE' : workspace === 'Staff' ? 'STAFF WORKSPACE' : workspace === 'Admin' ? 'ADMIN WORKSPACE' : workspace === 'Driver' ? (activeLinkedProfile ? 'DRIVER PROFILE' : 'DRIVER DEMO') : activeLinkedProfile ? 'PARTNER PROFILE' : 'PARTNER PORTAL'}
            </span>
          </div>
        </div>

        <div className="partner-profile">
          <div className="partner-avatar">
            {viewedProfileName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'OP'}
          </div>
          <div>
            <strong>{viewedProfileName}</strong>
            <p>
              {activeLinkedProfile ? workspace + ' profile' : workspace === 'Admin' ? (databaseProfile ? '' : 'Operations account · Demo') : databaseProfile ? '' : 'Partner account · Demo'}
            </p>
          </div>
        </div>

        <p className="nav-label">MY WORKSPACE</p>

        {navItems.map(([name, icon, label = name]) => (
          <button
            key={name}
            className={`nav-item ${page === name ? 'selected' : ''}`}
            onClick={() => {
              if(name === 'Open Finance Workspace'){void switchWorkspace('Finance');return;}
              if (name === DISPATCH_QUEUE_PAGE) openDispatchQueue();
              else setPage(name);
              if (name === 'Packages') {
                setStatusFilter('All');
                setSearch('');
              }
              setNotice('');
              if (name === 'Register Package') setShowForm(true);
              else setShowForm(false);
            }}
          >
            <span>{icon}</span>
            {label}
            {((workspace === 'Admin' && name === 'Open Finance Workspace') || (workspace === 'Finance' && name === 'Rider Commissions')) && pendingWithdrawalCount > 0 && (
              <span className="withdrawal-alert-badge" aria-label={pendingWithdrawalCount + ' pending driver withdrawals'}>
                {pendingWithdrawalCount}
              </span>
            )}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="status-dot" />
          <div>
            <strong>{viewedProfileName}</strong>
            <p>{activeLinkedProfile ? workspace + ' profile' : workspace + ' workspace'}</p>
          </div>
        </div>
      </aside>

      <main
        className="main"
        style={{ touchAction: page === 'User Management' && workspace === 'Admin' ? 'pan-y' : undefined }}
        {...(page === 'User Management' && workspace === 'Admin' ? userManagementSwipeProps : {})}
      >
        <header className="topbar">
          <button
            type="button"
            className="dashboard-logo"
            aria-label="iGO Delivery dashboard"
            onClick={() => {
              setPage(workspace === 'Finance' ? 'Financial Overview' : workspace === 'Admin' ? 'Admin Operations' : workspace === 'Staff' ? 'Staff Operations' : 'Overview');
              setShowForm(false);
              setShowMobileNav(false);
              setNotice('');
            }}
          >
            <img
              src="/igo-logo-transparent-v2.png"
              alt="iGO Delivery"
              width="46"
              height="36"
              style={{ display: 'block', objectFit: 'contain' }}
            />
          </button>
          <button
            type="button"
            className="mobile-nav-toggle"
            aria-expanded={showMobileNav}
            aria-controls="mobile-primary-navigation"
            onClick={() => setShowMobileNav((open) => !open)}
          >
            ☰ Menu
          </button>

          {showMobileNav && (
            <div className="mobile-nav-dropdown" id="mobile-primary-navigation">
              {navItems.map(([name, icon, displayLabel = name]) => (
                <button
                  key={name}
                  onClick={() => {
                    if(name === 'Open Finance Workspace'){void switchWorkspace('Finance');return;}
                    if (name === DISPATCH_QUEUE_PAGE) openDispatchQueue();
                    else setPage(name);
                    if (name === 'Packages') {
                      setStatusFilter('All');
                      setSearch('');
                    }
                    setNotice('');
                    setShowForm(name === 'Register Package');
                    setShowMobileNav(false);
                  }}
                >
                  {icon} {displayLabel}
                </button>
              ))}
            </div>
          )}
          {databaseProfile ? (
            canShowWorkspaceSwitcher ? (
              <label className="workspace-switch">
                <span>View workspace</span>
                <select
                  aria-label="View workspace"
                  value={workspace}
                  onChange={(event) => void switchWorkspace(event.target.value)}
                >
                  {availableWorkspaces.map((name) => <option key={name} value={name}>{name === 'Admin' ? 'Admin workspace' : name + ' workspace'}</option>)}
                </select>
              </label>
            ) : (
              <div className="workspace-switch"><span></span><strong>{workspace} · {databaseProfile.full_name || databaseUser?.email}</strong></div>
            )
          ) : (
            <label className="workspace-switch">
              <span>Demo workspace</span>
              <select
                aria-label="Demo workspace"
                value={workspace}
                onChange={(e) => {
                  const next = e.target.value;
                  setWorkspace(next);
                  setNavigation({ page: next === 'Admin' ? 'Admin Operations' : next === 'Driver' ? 'Driver Overview' : 'Overview', history: [] });
                  setShowForm(false); setShowMobileNav(false); setNotice(''); setStatusFilter('All'); setSearch('');
                }}
              >
                <option value="Partner">Partner</option>
                <option value="Admin">Admin / Operations</option>
                <option value="Driver">Driver</option>
              </select>
            </label>
          )}
          <span className="breadcrumb">
            {workspace} / {page}
          </span>
          <button className="workspace-theme-toggle" type="button" aria-label="Switch theme" title="Switch theme" onClick={(event) => { const app = event.currentTarget.closest('.app'); const night = app.dataset.theme !== 'night'; app.dataset.theme = night ? 'night' : 'day'; localStorage.setItem('igo-theme', night ? 'night' : 'day'); event.currentTarget.textContent = night ? '☀' : '☾'; }}>{localStorage.getItem('igo-theme') === 'night' ? '☀' : '☾'}</button>{databaseProfile && <NotificationCenter key={(databaseUser?.id || '') + ':' + workspace} workspace={workspace} onNavigate={handleNotificationNavigate} currentPage={page} />}
<div className="profile-menu-container">
            <button
              type="button"
              className="profile-trigger"
              aria-label="Open profile menu"
              aria-haspopup="menu"
              aria-expanded={showProfileMenu}
              onClick={() => setShowProfileMenu((open) => !open)}
            >
              <span className="profile-avatar">
                {workspace === 'Partner' && partnerLogo
                  ? <img src={partnerLogo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                  : databaseProfile?.full_name?.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || (workspace === 'Admin' ? 'OP' : workspace === 'Driver' ? 'DR' : 'SH')}
              </span>
              <span className="profile-trigger-name">
                {''}
              </span>
              <span className="profile-chevron" aria-hidden="true">⌄</span>
            </button>
            {showProfileMenu && (
              <div className="profile-dropdown" role="menu">
                <div className="profile-dropdown-heading">
                  <strong>{viewedProfileName}</strong>
                  <span>{databaseUser?.email || workspace + ' profile'}</span>
                </div>
                {canShowWorkspaceSwitcher && (
                  <label className="profile-workspace-switch">
                    <span>View workspace</span>
                    <select
                      aria-label="Switch workspace"
                      value={workspace}
                      onChange={(event) => {
                        setShowProfileMenu(false);
                        void switchWorkspace(event.target.value);
                      }}
                    >
                      {availableWorkspaces.map((name) => <option key={name} value={name}>{name === 'Admin' ? 'Admin workspace' : name + ' workspace'}</option>)}
                    </select>
                  </label>
                )}
                {databaseProfile && <button type="button" role="menuitem" onClick={async () => {
                  try {
                    const connection = await loadTelegramConnection();
                    if (!connection) {
                      setShowProfileMenu(false);
                      window.alert('No Telegram account is connected. Turn on Telegram notifications from the Notifications menu first.');
                      return;
                    }
                    if (!window.confirm('Disconnect the current Telegram account? You can then turn notifications back on and connect a different account.')) return;
                    await disconnectTelegram();
                    setShowProfileMenu(false);
                    window.alert('Telegram account disconnected. Turn Telegram notifications back on to connect another account.');
                  } catch (accountError) {
                    setShowProfileMenu(false);
                    window.alert(accountError.message || 'Could not change the Telegram account.');
                  }
                }}>Change Telegram account</button>}
                <button type="button" role="menuitem" onClick={() => {
                  setPage(workspace === 'Driver' ? 'About' : 'Profile');
                  setShowProfileMenu(false);
                }}>Profile</button>
                {databaseProfile && <button type="button" className="profile-signout" role="menuitem" onClick={() => {
                  setShowProfileMenu(false);
                  void signOutFromDatabase();
                }}>Sign out / switch account</button>}
              </div>
            )}
          </div>
          
        </header>

        <section className={page === DISPATCH_QUEUE_PAGE && workspace === 'Admin' ? 'content admin-dispatch-content' : 'content'}>
          {partnerSetupOpen && databaseProfile?.role === 'admin' && (
            <div className="workspace-setup-backdrop">
              <form className="workspace-setup-card" role="dialog" aria-modal="true" aria-labelledby="partner-workspace-setup-title" onSubmit={saveAdminPartnerSetup}>
                <p className="approval-kicker">PARTNER WORKSPACE SETUP</p>
                <h2 id="partner-workspace-setup-title">Add your partner details</h2>
                <p>Use the usual partner application process for partner accounts. This setup creates the partner workspace linked to your admin account.</p>
                <label>Business or partner name<input autoComplete="organization" required maxLength={120} value={partnerBusinessName} onChange={(event) => setPartnerBusinessName(event.target.value)} /></label>
                <label>Business address<textarea autoComplete="street-address" required maxLength={500} rows={3} value={partnerBusinessAddress} onChange={(event) => setPartnerBusinessAddress(event.target.value)} /></label>
                {notice && <p className="notice" role="alert">{notice}</p>}
                <div className="workspace-setup-actions">
                  <button className="primary-btn" type="submit" disabled={partnerSetupBusy}>{partnerSetupBusy ? 'Saving details…' : 'Save partner details'}</button>
                  <button className="secondary-btn" type="button" disabled={partnerSetupBusy} onClick={() => { setPartnerSetupOpen(false); setWorkspace('Admin'); setNavigation({ page: 'Admin Operations', history: [] }); }}>Back to admin workspace</button>
                </div>
              </form>
            </div>
          )}
          {!isPartnerCodPage && <div className="eyebrow" style={compactWorkspaceHeading ? { fontSize: 9, letterSpacing: 1.4, lineHeight: 1 } : undefined}>
            {workspace === 'Finance' ? 'FINANCE WORKSPACE' : workspace === 'Admin'
              ? 'OPERATIONS WORKSPACE'
              : workspace === 'Staff'
              ? 'STAFF WORKSPACE'
              : workspace === 'Driver'
              ? 'DRIVER WORKSPACE'
              : 'PARTNER WORKSPACE'}
          </div>}
          <h1 id="workspace-page-heading" tabIndex={-1} style={compactWorkspaceHeading ? { fontSize: 'clamp(24px, 2.5vw, 30px)', margin: isFinanceOverviewPage ? '3px 0 8px' : '3px 0 0', letterSpacing: '-0.8px' } : undefined}>{page === 'Register Package' && workspace === 'Admin' ? 'Add Package for a Partner' : page === 'Register Package' ? 'Register a package' : page === 'Staff Operations' ? 'Delivery Management Room' : page}</h1>
          {!isFinanceOverviewPage && <p className="subtitle" style={compactWorkspaceHeading ? { margin: '2px 0 8px', fontSize: 12, lineHeight: 1.2 } : undefined}>
            {isPartnerCodPage ? 'Cash collected for your orders. Delivery fees are separate.'
              : workspace === 'Finance' ? 'Accounts, payments and financial controls.' : workspace === 'Admin'
              ? 'Admin workspace.'
              : workspace === 'Driver'
              ? page === 'About'
                ? 'Profile and bank details.'
                : 'Assigned deliveries.'
              : workspace === 'Staff'
              ? page === 'Finance Management' ? 'Payment requests, approvals, and payouts.' : 'Tools depend on your assigned staff role.'
              : 'Packages and payments.'}
          </p>}

          {notice && <div className="notice">{notice}</div>}

          {page === 'Profile' && (
            <section id="profile-details" className="profile-details-card">
              <h2>Profile</h2>
              <dl>
              <div><dt>Name</dt><dd>{viewedProfileName}</dd></div>
                {workspace === 'Partner' && linkedPartnerProfile?.contact_name && <div><dt>Contact name</dt><dd>{linkedPartnerProfile.contact_name}</dd></div>}
                {workspace === 'Driver' && linkedDriverProfile?.phone && <div><dt>Phone</dt><dd>{linkedDriverProfile.phone}</dd></div>}
                <div><dt>Email</dt><dd>{databaseUser?.email || 'Demo profile'}</dd></div>
                <div><dt>Profile</dt><dd>{viewedProfileType}</dd></div>
                </dl>
                {workspace === 'Partner' && (databaseProfile?.role === 'partner' || (isSuperadmin && linkedPartnerProfile?.id)) && (
                  <form className="profile-logo-editor" onSubmit={savePartnerLogoFromProfile}>
                    <h3>Profile image</h3>
                    <p>Add or change the image shown in your partner workspace. It also helps drivers recognize your packages. PNG, JPEG, or WebP · up to 256 KB after automatic compression.</p>
                    {partnerLogo && <img src={partnerLogo} alt="Current profile image" className="profile-logo-preview" />}
                    <label>Choose profile image<input name="partner_logo" type="file" accept="image/png,image/jpeg,image/webp" required onChange={(event) => { setLogoFileSelected(Boolean(event.currentTarget.files?.[0])); setLogoFeedback(''); setNotice(''); }} /></label>
                    <p className="profile-logo-hint">{logoFileSelected ? 'Image selected. Save to apply it.' : 'Choose an image above to enable the save button.'}</p>
                    <div className="profile-logo-actions">
                      <button className="secondary-btn" type="submit" disabled={logoSaving || !logoFileSelected}>{logoSaving ? 'Saving…' : partnerLogo ? 'Save profile image' : 'Add profile image'}</button>
                      {partnerLogo && <button className="secondary-btn" type="button" onClick={() => { void removePartnerLogoFromProfile(); }} disabled={logoSaving}>{logoSaving ? 'Saving…' : 'Remove image'}</button>}
                    </div>
                    {logoFeedback && <p className={'profile-logo-feedback ' + logoFeedbackKind} role={logoFeedbackKind === 'error' ? 'alert' : 'status'}>{logoFeedback}</p>}
                  </form>
                )}
                {databaseProfile?.role !== 'admin' && <ProfileChangeRequests profile={databaseProfile} user={databaseUser} workspace={workspace} setNotice={setNotice} />}
            </section>
          )}

          {databaseProfile?.role === 'admin' && ['Partner','Driver'].includes(workspace) && !activeLinkedProfile && !partnerSetupOpen && (
            <div className="profile-preview-note" role="status">Set up your {workspace.toLowerCase()} workspace to use its account-specific features.</div>
          )}

          {workspace === 'Driver' && page === 'About' && (
            <DriverAbout driverName={viewedProfileName} liveMode={Boolean(databaseProfile)} />
          )}

          {workspace === 'Driver' &&
            ['Driver Overview', 'My Deliveries'].includes(page) && (
              <DriverWorkflowDashboard
                packages={newestPackages}
                driverName={viewedProfileName}
                actorId={databaseUser?.id || ''}
                liveMode={Boolean(databaseProfile)}
                onUpdate={updatePackageRecord}
              />
            )}

          {workspace === 'Finance' && financeAllowed && (
            <SectionErrorBoundary key={'finance-'+page}>
              {page === 'Financial Overview' && (databaseProfile?.role === 'admin'
                ? <FinanceOverview key="overview" isSuperadmin={canAdministerFinance} onNavigate={setPage}/>
                : <section className="accounting-workspace"><h2>Finance tasks</h2><p>Review and submit requests according to your assigned role. Company-wide accounting is restricted to authorised finance approvers.</p><button type="button" onClick={()=>setPage('Payment Approvals')}>Open payment requests</button>{hasAccountingAccess&&<button type="button" onClick={()=>setPage('Ledger Accounts')}>Open ledger accounts</button>}</section>)}
              {databaseProfile?.role === 'admin' && ['Customer Accounts','Customer Credits'].includes(page) && <FinanceOverview key={page} view={page==='Customer Credits'?'credits':'customers'} isSuperadmin={canAdministerFinance}/>}
              {databaseProfile?.role === 'admin' && ['All Invoices','Settled Invoices','Outstanding Invoices','Historical Invoices','Invoices & Payments','Business Expenses','Rider Commissions','Cash & Bank','Finance Management','Accounts & Finance','Accounts'].includes(page) && <FinanceManagement key={page} packages={packages} workspace="Admin" liveMode isSuperadmin={canAdministerFinance} staffUser={databaseUser} staffProfile={databaseProfile} invoiceFilter={({ 'All Invoices':'all','Settled Invoices':'settled','Outstanding Invoices':'outstanding','Historical Invoices':'historical' })[page]} sectionOnly={({ 'All Invoices':'invoices','Settled Invoices':'invoices','Outstanding Invoices':'invoices','Historical Invoices':'invoices','Invoices & Payments':'invoices','Business Expenses':'expenses','Cash & Bank':'bank','Rider Commissions':'riders','Financial Reports':'reports' })[page]}/>}
              {page==='Financial Reports'&&(databaseProfile?.role==='admin'||hasAccountingAccess)&&<FinancialReportsCentre canAccessLedger={hasAccountingAccess} isAdmin={databaseProfile?.role==='admin'} operationalReports={databaseProfile?.role==='admin'?<FinanceManagement packages={packages} workspace="Admin" liveMode isSuperadmin={canAdministerFinance} sectionOnly="reports"/>:null}/>}
              {(page === 'Payment Approvals' || (databaseProfile?.role==='staff' && ['Finance Management','Accounts & Finance','Accounts'].includes(page))) && <>{databaseProfile?.role==='admin'&&<FinanceManagement key="approval-review" packages={packages} workspace="Admin" liveMode isSuperadmin={canAdministerFinance} sectionOnly="approvals"/>}{databaseProfile?.role==='staff'&&(databaseProfile?.staffAssignments||[]).some(item=>['finance_approver','payment_officer'].includes(item.role)&&item.departments?.name==='Finance')&&<RecordPartnerPayment adminUser={databaseUser}/>}<StaffOperations user={databaseUser} profile={databaseProfile} isOwner={isSuperadmin} view="finance"/></>}
              {databaseProfile?.role==='admin' && page==='COD Collections' && <><CodCollectionsDashboard packages={newestPackages} workspace="Admin"/><CodSettlementManagement workspace="Admin"/></>}
            </SectionErrorBoundary>
          )}
          {workspace === 'Finance' && !financeAllowed && <p role="alert">This account does not have finance workspace access. Sign in with an authorised account.</p>}

          {(page === 'Finance Management' ||
            page === 'Accounts & Finance' ||
            page === 'Accounts') &&
            (workspace === 'Admin' || workspace === 'Staff') && (
              <SectionErrorBoundary>
                {workspace === 'Admin' && <FinanceManagement packages={packages} workspace={workspace} liveMode={Boolean(databaseProfile)} isSuperadmin={canAdministerFinance} staffUser={databaseUser} staffProfile={databaseProfile} />}
                {workspace === 'Staff' && <StaffOperations user={databaseUser} profile={databaseProfile} isOwner={isSuperadmin} view="finance" />}
              </SectionErrorBoundary>
            )}

          {page === 'Ledger Accounts' && hasAccountingAccess && <SectionErrorBoundary><AccountingWorkspace /></SectionErrorBoundary>}

          {page === 'Approvals' && workspace === 'Admin' && (
            <ApprovalDashboard />
          )}

          {page === 'User Management' && workspace === 'Admin' && (
            <section id="user-management" style={{ display: 'grid', gap: 16 }}>
              <nav ref={userManagementTabsRef} className="admin-settings-shortcuts" role="tablist" aria-label="User management sections">
                {[
                  ['User accounts', 'admin-user-accounts'],
                  ...(isSuperadmin ? [['Partner Rates', 'admin-agreed-rates']] : []),
                  ['Driver Rates', 'admin-team-settings'],
                  ['Pending Approvals', 'admin-pending-approvals'],
                  ['Admin access', 'admin-access-settings'],
                  ['Profile requests', 'admin-profile-requests'],
                  ['Staff roles', 'admin-staff-access'],
                ].map(([label, target]) => (
                  <button
                    key={target}
                    id={target + '-tab'}
                    type="button"
                    role="tab"
                    aria-selected={activeUserManagementTab === target}
                    aria-controls={target + '-panel'}
                    tabIndex={activeUserManagementTab === target ? 0 : -1}
                    data-target={target}
                    onClick={() => setActiveUserManagementTab(target)}
                    onKeyDown={(event) => {
                      const tabs = Array.from(event.currentTarget.parentElement?.querySelectorAll('[role="tab"]') || []);
                      const current = tabs.indexOf(event.currentTarget);
                      let next = current;
                      if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
                      else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
                      else if (event.key === 'Home') next = 0;
                      else if (event.key === 'End') next = tabs.length - 1;
                      else return;
                      event.preventDefault();
                      const nextTab = tabs[next];
                      nextTab?.focus();
                      if (nextTab?.dataset.target) setActiveUserManagementTab(nextTab.dataset.target);
                    }}
                  >{label}</button>
                ))}
              </nav>
              <div id="admin-team-settings-panel" role="tabpanel" {...userManagementSwipeProps} aria-labelledby="admin-team-settings-tab" className="admin-settings-target" hidden={activeUserManagementTab !== 'admin-team-settings'}><AdminDriverRoster packages={newestPackages} liveMode={Boolean(databaseProfile)} /></div>
              <div id="admin-user-accounts-panel" role="tabpanel" {...userManagementSwipeProps} aria-labelledby="admin-user-accounts-tab" className="admin-settings-target" hidden={activeUserManagementTab !== 'admin-user-accounts'}><ManagedIgoAccounts /></div>
              {isSuperadmin && <div id="admin-agreed-rates-panel" role="tabpanel" {...userManagementSwipeProps} aria-labelledby="admin-agreed-rates-tab" className="admin-settings-target" hidden={activeUserManagementTab !== 'admin-agreed-rates'}><PartnerDeliveryPricingManagement /></div>}
              <div id="admin-pending-approvals-panel" role="tabpanel" {...userManagementSwipeProps} aria-labelledby="admin-pending-approvals-tab" className="admin-settings-target" hidden={activeUserManagementTab !== 'admin-pending-approvals'}><PendingIgoUserApprovals /></div>
              <div id="admin-access-settings-panel" role="tabpanel" {...userManagementSwipeProps} aria-labelledby="admin-access-settings-tab" className="admin-settings-target" hidden={activeUserManagementTab !== 'admin-access-settings'}><SuperadminUserManagementAccess /></div>
              <div id="admin-profile-requests-panel" role="tabpanel" {...userManagementSwipeProps} aria-labelledby="admin-profile-requests-tab" className="admin-settings-target" hidden={activeUserManagementTab !== 'admin-profile-requests'}><ProfileChangeRequests profile={databaseProfile} user={databaseUser} workspace={workspace} setNotice={setNotice} /></div>
              <div id="admin-staff-access-panel" role="tabpanel" {...userManagementSwipeProps} aria-labelledby="admin-staff-access-tab" className="admin-settings-target" hidden={activeUserManagementTab !== 'admin-staff-access'}><StaffOperations user={databaseUser} profile={databaseProfile} isOwner={isSuperadmin} view="people" /></div>
            </section>
          )}


          {page === 'Send Notifications' && workspace === 'Admin' && databaseProfile?.role === 'admin' && (
            <ManualNotificationsManagement />
          )}

          {page === 'Staff Operations' && workspace === 'Staff' && (
            <>
              {['operations_manager', 'operations_staff'].some((role) => staffRoles.has(role)) && <AdminOperations packages={newestPackages} liveMode={Boolean(databaseProfile)} staffMode onUpdate={updatePackageRecord} />}
              <StaffOperations user={databaseUser} profile={databaseProfile} view="staff" />
            </>
          )}

          {page === 'Admin Operations' && workspace === 'Admin' && (
            <>
              <DispatchStatusCards packages={newestPackages} onSelect={openDispatchQueue} scrollTarget={null} />
              {databaseProfile?.role === 'admin' && <AdminDailyOverview key={databaseUser?.id} onNavigate={setPage} />}
              <CodCollectionsDashboard packages={newestPackages} workspace="Admin" compact onOpen={() => setPage('COD Collections')} />
            </>
          )}
          {page === DISPATCH_QUEUE_PAGE && workspace === 'Admin' && (
            <AdminOperations
              packages={newestPackages}
              liveMode={Boolean(databaseProfile)}
              onUpdate={updatePackageRecord}
              statusFilter={dispatchFilter}
              onStatusFilterChange={setDispatchFilter}
            />
          )}
          {isPartnerCodPage && (
            <PartnerCodTabs
              packages={newestPackages}
              tab={partnerCodTab}
              onTabChange={setPartnerCodTab}
              canUseBalance={Boolean(databaseProfile)}
            />
          )}
          {page === 'COD Collections' && workspace === 'Admin' && (
            <>
              <CodCollectionsDashboard packages={newestPackages} workspace="Admin" />
              {databaseProfile && <CodSettlementManagement workspace="Admin" />}
            </>
          )}
          {page === 'Add Package' && workspace === 'Admin' && (
            <AdminCustomerPackageCreator onCreated={(created) => setPackages((current) => [created, ...current])} />
          )}
          {page === 'Overview' && (
            <>
              {workspace === 'Partner' && <PartnerAiQuickAsk />}
              {workspace === 'Partner' && partnerHasCodAccess && <CodCollectionsDashboard packages={newestPackages} workspace="Partner" compact onOpen={() => setPage('COD Collections')} />}

              <div className="welcome-card">
                <div>
                  <h2>Packages at a glance</h2>
                  <button
                    className="primary-btn"
                    onClick={() => {
                      setPage('Register Package');
                      setShowForm(true);
                    }}
                  >
                    Register package
                  </button>
                </div>
              </div>

              <div
                className="stats-grid overview-summary"
                aria-label="Delivery summary"
              >
                <Stat
                  label="Pending deliveries"
                  value={
                    packages.filter(
                      (p) => !['Delivered', 'Cancelled'].includes(p.status)
                    ).length
                  }
                  detail="Undelivered"
                  onClick={() => openPackageSummary('Active')}
                />
                <Stat
                  label="Out for delivery"
                  value={
                    packages.filter((p) => p.status === 'Out for Delivery')
                      .length
                  }
                  detail="Currently on the way"
                  onClick={() => openPackageSummary('Out for Delivery')}
                />
                <Stat
                  label="Delivered"
                  value={delivered}
                  detail="Delivered"
                  onClick={() => openPackageSummary('Delivered')}
                />
                <Stat
                  label="Total packages"
                  value={total}
                  detail="All packages"
                  onClick={() => openPackageSummary()}
                />
                <Stat
                  label="Estimated delivery fees"
                  value={`MVR ${outstanding.toLocaleString()}`}
                  detail="Estimate only"
                  scrollTarget="delivery-fee-estimates"
                  onClick={() => {
                    setShowEstimateList(true);
                    setPage('Invoices & Payments');
                    setShowForm(false);
                  }}
                />
                <Stat
                  label="Invoices & payments"
                  value={formatPartnerAmount(partnerAmountDue)}
                  detail={<>
                    <span>Amount due</span><br />
                    {partnerInvoiceSummary
                      ? (partnerInvoiceSummary.pendingCount
                        ? `${partnerInvoiceSummary.pendingCount} payment${partnerInvoiceSummary.pendingCount === 1 ? '' : 's'} awaiting review · ${formatPartnerAmount(partnerInvoiceSummary.pendingAmount)}`
                        : 'No payments awaiting review')
                      : 'Payments awaiting review: —'}
                  </>}
                  onClick={() => {
                    setPage('Invoices & Payments');
                    setShowForm(false);
                  }}
                />
              </div>

              <div className="section-heading">
                <div>
                  <h2>Recent packages</h2>
                </div>
                <button
                  className="primary-btn"
                  onClick={() => openPackageSummary()}
                >
                  View packages
                </button>
              </div>
              <PackageTable packages={newestPackages.slice(0, 5)} partnerView={workspace === 'Partner'} showCod={workspace !== 'Partner' || partnerHasCodAccess} invoicedPackageIds={invoicedPackageIds} onEditPackage={(id, changes) => updatePackageRecord(id, changes)} partnerPricing={partnerDeliveryPricing} onCancelPackage={canCancelPartnerPackages ? cancelPartnerPackage : undefined} />
            </>
          )}

          {page === 'Website controls' && workspace === 'Admin' && isSuperadmin && (
            <div style={{ display: 'grid', gap: 18, marginTop: 20 }}>

              <section className="card" style={{ padding: 20, display: 'grid', gap: 12 }}>
                <div>
                  <p className="eyebrow">PUBLIC WEBSITE</p>
                  <h2 style={{ margin: '4px 0 6px' }}>Landing page hero text</h2>
                  <p style={{ margin: 0, color: '#748094' }}>Edit the main heading and supporting line shown on the landing page.</p>
                </div>
                <form style={{ display: 'grid', gap: 12 }} onSubmit={async (event) => {
                  event.preventDefault();
                  setHeroCopySaving(true);
                  setHeroCopyFeedback('');
                  try {
                    await saveLandingHeroCopy({ title: heroTitle, subtitle: heroSubtitle });
                    setHeroCopyFeedback('Landing page text saved.');
                  } catch (error) {
                    setHeroCopyFeedback(error.message || 'Could not save landing page text.');
                  } finally {
                    setHeroCopySaving(false);
                  }
                }}>
                  <label>Main heading<input value={heroTitle} maxLength={120} required onChange={(event) => setHeroTitle(event.target.value)} /></label>
                  <label>Supporting line<input value={heroSubtitle} maxLength={180} required onChange={(event) => setHeroSubtitle(event.target.value)} /></label>
                  <button className="primary-btn" type="submit" disabled={heroCopySaving}>{heroCopySaving ? 'Saving…' : 'Save landing page text'}</button>
                </form>
                {heroCopyFeedback && <p role="status" style={{ margin: 0 }}>{heroCopyFeedback}</p>}
              </section>
              <SuperadminLandingSlideshowManager visible={showSlideshowCard} onVisibilityChange={setShowSlideshowCard} transition={slideshowTransition} onTransitionChange={setSlideshowTransition} />
              <section className="card" style={{ padding: 20, display: 'grid', gap: 12 }}>
                <div>
                  <p className="eyebrow">PUBLIC WEBSITE</p>
                  <h2 style={{ margin: '4px 0 6px' }}>Rider application card</h2>
                  <p style={{ margin: 0, color: '#748094' }}>Choose whether visitors can see the rider application card on the landing page.</p>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                  <input type="checkbox" checked={showRiderCard} disabled={riderCardSaving} onChange={async (event) => {
                    const visible = event.target.checked;
                    setRiderCardSaving(true);
                    setRiderCardFeedback('');
                    try {
                      await saveRiderCardVisibility(visible);
                      setShowRiderCard(visible);
                      setRiderCardFeedback(visible ? 'Rider card is visible on the public landing page.' : 'Rider card is hidden from the public landing page.');
                    } catch (error) {
                      setRiderCardFeedback(error.message || 'Could not update rider card visibility.');
                    } finally {
                      setRiderCardSaving(false);
                    }
                  }} />
                  Show rider card
                </label>
                {riderCardFeedback && <p role="status" style={{ margin: 0 }}>{riderCardFeedback}</p>}
              </section>
              <section className="card" style={{ padding: 20, display: 'grid', gap: 12 }}>
                <div>
                  <p className="eyebrow">AI ASSISTANT</p>
                  <h2 style={{ margin: '4px 0 6px' }}>AI bot visibility</h2>
                  <p style={{ margin: 0, color: '#748094' }}>
                    Show or hide the Ask iGO assistant for everyone, including public visitors,
                    partners, drivers and admins. When hidden, chat requests are also disabled.
                    Your existing delivery features continue working normally.
                  </p>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                  <input type="checkbox" checked={showAiAssistant} disabled={aiAssistantSaving} onChange={async event => {
                    const visible = event.target.checked;
                    setAiAssistantSaving(true);
                    setAiAssistantFeedback('');
                    try {
                      await saveAiAssistantVisibility(visible);
                      setShowAiAssistant(visible);
                      setAiAssistantFeedback(visible
                        ? 'AI assistant is visible on the website and workspaces.'
                        : 'AI assistant is hidden and new AI requests are disabled.');
                    } catch (error) {
                      setAiAssistantFeedback(error.message || 'Could not update AI assistant visibility.');
                    } finally {
                      setAiAssistantSaving(false);
                    }
                  }} />
                  Show AI assistant on iGO
                </label>
                {aiAssistantFeedback && <p role="status" style={{ margin: 0 }}>{aiAssistantFeedback}</p>}
              </section>
            </div>
          )}

          {page === 'Tracking Settings' && workspace === 'Partner' && (
            <section className="simple-list partner-tracking-settings">
              <h2>Partner tracking reference</h2>
              <p>Set the format and next number for your customer tracking references.</p>
              <form className="message-queue-fields" onSubmit={savePartnerTrackingSettings}>
                <label>
                  Tracking format
                  <input value={partnerTrackingFormat} onChange={(event) => setPartnerTrackingFormat(event.target.value)} placeholder="BBD/0000 or TCMV000" />
                </label>
                <label>
                  Next number
                  <input type="number" min="1" step="1" value={partnerTrackingNext} onChange={(event) => setPartnerTrackingNext(event.target.value)} />
                </label>
                <button className="primary-btn" type="submit" disabled={partnerTrackingSaving}>{partnerTrackingSaving ? 'Saving…' : 'Save format'}</button>
                {partnerTrackingNotice && <p role="status">{partnerTrackingNotice}</p>}
                <small>For example, BBD/0000 starts at BBD/0001. Each partner needs a unique prefix, regardless of letter case or number of zeros. The number advances as packages are added.</small>
              </form>
            </section>
          )}

          {page === 'Register Package' && workspace === 'Admin' && (
            <AdminCustomerPackageCreator onCreated={(created) => setPackages((current) => [created, ...current])} />
          )}

          {page === 'Register Package' && workspace !== 'Admin' && (
            <>
                            <div className="package-import-actions">
                {showForm && (
                  <details className="bulk-upload-panel message-import-panel">
                    <summary>Fill from customer message</summary>
                    <div className="message-import-body">
                      <p>
                        Paste a message from WhatsApp, Instagram, or Facebook to
                        create a draft. Review the details, add more packages,
                        then confirm them all together.
                      </p>
                      <textarea
                        ref={customerMessageInputRef}
                        value={messageDraft}
                        onChange={(event) =>
                          setMessageDraft(event.target.value)
                        }
                        rows="4"
                        placeholder={
                          'Name: ...\nContact: ...\nAddress: ...\nInstructions: ...'
                        }
                      />
                      <button
                        type="button"
                        onClick={fillFromMessage}
                        className="primary-btn"
                      >
                        Add package to list
                      </button>
                      {messageNotice && (
                        <p className="bulk-notice" role="status">
                          {messageNotice}
                        </p>
                      )}
                    </div>
                  </details>
                )}
                {showForm && messageQueue.length > 0 && (
                  <section className="message-queue-panel">
                    <div className="message-queue-heading">
                      <strong>Packages to add ({messageQueue.length})</strong>
                      <button
                        type="button"
                        onClick={() => setConfirmClearQueue((current) => !current)}
                      >
                        {confirmClearQueue ? 'Cancel' : 'Clear list'}
                      </button>
                      {confirmClearQueue && (
                        <div className="message-queue-action-confirm" role="group" aria-label="Confirm clearing the review list">
                          <span>Clear all {messageQueue.length} packages?</span>
                          <button type="button" className="message-queue-confirm-danger" onClick={() => {
                            setMessageQueue([]);
                            setConfirmBulkAdd(false);
                            setConfirmClearQueue(false);
                            setConfirmRemoveQueueId('');
                          }}>Clear</button>
                          <button type="button" onClick={() => setConfirmClearQueue(false)}>Keep</button>
                        </div>
                      )}
                    </div>
                    <div className="message-queue-list">
                      {messageQueue.map((entry, index) => (
                        <div className="message-queue-row" key={entry.queueId}>
                          <div className="message-queue-row-title">
                            <div className="message-queue-row-summary">
                              <strong>Package {index + 1} · {entry.customer || 'Name needed'}</strong>
                              <span>{entry.phone || 'Phone needed'} · {entry.area === 'Boat' ? (entry.boatName || 'Boat needed') : (entry.address || 'Address needed')} · {entry.fee ? 'MVR ' + entry.fee : 'Fee needed'}</span>
                            </div>
                            {confirmRemoveQueueId === entry.queueId ? (
                              <div className="message-queue-action-confirm message-queue-remove-confirm" role="group" aria-label="Confirm removing package">
                                <span>Remove this package?</span>
                                <button type="button" className="message-queue-confirm-danger" onClick={() => {
                                  setMessageQueue((current) => current.filter((item) => item.queueId !== entry.queueId));
                                  setConfirmRemoveQueueId('');
                                }}>Remove</button>
                                <button type="button" onClick={() => setConfirmRemoveQueueId('')}>Keep</button>
                              </div>
                            ) : (
                              <button type="button" onClick={() => setConfirmRemoveQueueId(entry.queueId)}>
                                Remove
                              </button>
                            )}
                          </div>
                          <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',fontSize:13}}>
                            <span className="muted">{partnerDeliveryPricing.pricingMode === 'route_matrix' ? `${entry.routeFrom || 'Choose origin'} → ${entry.area || 'Choose destination'}` : (entry.area || 'Confirm delivery area')}</span>
                            {entry.notes && <span className="muted">· Instructions: {entry.notes}</span>}
                          </div>
                          {(!entry.customer?.trim() || !isValidCustomerPhone(entry.phone || '') || !entry.area || !(entry.area==='Boat'?entry.boatName:entry.address)?.trim() || (partnerDeliveryPricing.pricingMode === 'route_matrix' && (!entry.routeFrom || !getCurrentDeliveryFee(entry.area, entry.packageSize, entry.routeFrom)))) && <small role="status" style={{color:'#952d20'}}>Check customer details, delivery area, and route origin below.</small>}
                          {partnerDeliveryPricing.pricingMode === 'package_size' && <label style={{display:'grid',gap:4}}>Package size *
                            <select value={entry.packageSize || ''} onChange={event=>updateQueuedPackage(entry.queueId,'packageSize',event.target.value)}>
                              <option value="">Select package size</option>
                              {Object.entries(packageSizeLabels).filter(([size])=>Number(partnerDeliveryPricing.packageSizeRates?.[size])>0).map(([size,label])=><option key={size} value={size}>{label} · MVR {partnerDeliveryPricing.packageSizeRates[size]}</option>)}
                            </select>
                          </label>}
                          {partnerDeliveryPricing.codEnabled && <div style={{display:'grid',gap:6}}>
                            <label style={{display:'flex',alignItems:'center',gap:8,flexDirection:'row',justifyContent:'flex-start'}}><input style={{width:18,height:18,minHeight:0,margin:0,flex:'0 0 auto'}} type="checkbox" checked={Boolean(entry.codRequested)} onChange={event=>updateQueuedPackage(entry.queueId,'codRequested',event.target.checked)}/>Cash on delivery</label>
                            {entry.codRequested&&<label>COD amount (MVR) *<input type="number" min="0.01" max="999999" step="0.01" inputMode="decimal" value={entry.codAmount || ''} onChange={event=>updateQueuedPackage(entry.queueId,'codAmount',event.target.value)} /></label>}
                          </div>}
                          <details className="message-queue-edit" open={!entry.customer?.trim() || !isValidCustomerPhone(entry.phone || '') || !entry.area || !(entry.area==='Boat'?entry.boatName:entry.address)?.trim() || (partnerDeliveryPricing.pricingMode === 'route_matrix' && (!entry.routeFrom || !getCurrentDeliveryFee(entry.area, entry.packageSize, entry.routeFrom)))}>
                            <summary>Edit package details</summary>
                            <div className="message-queue-fields" style={{gap:12}}>
                              <label>Customer name *<input value={entry.customer} onChange={event=>updateQueuedPackage(entry.queueId,'customer',event.target.value)} required /></label>
                              <label>Customer contact number *<input type="tel" inputMode="tel" pattern="[79][0-9]{6}" title="Enter 7 digits starting with 7 or 9." value={entry.phone} onChange={event=>updateQueuedPackage(entry.queueId,'phone',event.target.value)} required /></label>
                              <label>{entry.area==='Boat'?'Boat name *':'Customer address *'}<input value={(entry.area==='Boat'?entry.boatName:entry.address)||''} onChange={event=>updateQueuedPackage(entry.queueId,entry.area==='Boat'?'boatName':'address',event.target.value)} required /></label>
                              <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                                <small className="muted">{entry.area && !entry.areaManual ? 'Detected location' : 'Delivery location'}</small>
                                <select aria-label="Delivery location" value={entry.area || ''} onChange={event=>updateQueuedPackage(entry.queueId,'area',event.target.value)} style={{width:'auto',maxWidth:'100%',minHeight:34,padding:'5px 10px',fontSize:13}}>
                                  <option value="">Confirm area</option><option>Malé</option>
                                  {partnerDeliveryPricing.pricingMode==='package_size'?<option>Hulhumalé</option>:<><option>Hulhumalé Phase 1</option><option>Hulhumalé Phase 2</option></>}
                                  <option>Boat</option>
                                </select>
                              </div>
                              {partnerDeliveryPricing.pricingMode === 'route_matrix' && <label>From location *<select value={entry.routeFrom || ''} onChange={event=>updateQueuedPackage(entry.queueId,'routeFrom',event.target.value)} required><option value="">Choose origin</option>{ROUTE_PRICING_AREAS.map((area) => <option key={area}>{area}</option>)}</select></label>}
                              <label className="message-queue-instructions">Delivery instructions<textarea rows={2} value={entry.notes || ''} placeholder="Optional instructions for the rider" onChange={event=>updateQueuedPackage(entry.queueId,'notes',event.target.value)} /></label>
                              <details style={{gridColumn:'1 / -1',borderTop:'1px solid #e5e7eb',paddingTop:8}}>
                                <summary>Additional details (optional)</summary>
                                <div style={{display:'grid',gap:10,marginTop:10}}>
                                  {entry.area==='Boat'?<><label>Boat location<input value={entry.boatLocation || ''} onChange={event=>updateQueuedPackage(entry.queueId,'boatLocation',event.target.value)} /></label><label>Departure time<input value={entry.departureTime || ''} placeholder="HH:MM or 2:30 PM" onChange={event=>updateQueuedPackage(entry.queueId,'departureTime',event.target.value)} /></label></>:<label>Nearby landmark<input value={entry.landmark || ''} onChange={event=>updateQueuedPackage(entry.queueId,'landmark',event.target.value)} /></label>}
                                  <label>Partner tracking reference<input value={entry.trackingReference || ''} onChange={event=>updateQueuedPackage(entry.queueId,'trackingReference',event.target.value)} /></label>
                                  <label>Package description<input value={entry.item || ''} onChange={event=>updateQueuedPackage(entry.queueId,'item',event.target.value)} /></label>
                                </div>
                              </details>
                              <p className="message-queue-fee">{entry.area && entry.fee ? 'Delivery fee: MVR '+entry.fee : 'Delivery fee calculated after confirming details'}</p>
                            </div>
                          </details>
                        </div>
                      ))}
                    </div>
                    {!confirmBulkAdd ? (
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => setConfirmBulkAdd(true)}
                      >
                        Review and confirm {messageQueue.length} packages
                      </button>
                    ) : (
                      <div className="message-queue-confirm">
                        <p>
                          Confirm adding {messageQueue.length} packages to the
                          package list?
                        </p>
                        <button
                          type="button"
                          className="primary-btn"
                          onClick={confirmAddQueuedPackages}
                        >
                          Confirm and add all
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBulkAdd(false)}
                        >
                          Back to review
                        </button>
                      </div>
                    )}
                  </section>
                )}
                
              </div>
              {showForm && (
                <details className="bulk-upload-panel single-package-panel">
                  <summary>Register a single package</summary>
                  <div className="single-package-panel-body">
                <form
                  className="package-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    registerPackage(e);
                  }}
                  onInput={(e) => e.target.setCustomValidity?.('')}
                  onKeyDown={(e) => {
                    if (
                      e.key !== 'Enter' ||
                      e.nativeEvent.isComposing ||
                      e.altKey ||
                      e.ctrlKey ||
                      e.metaKey ||
                      e.shiftKey ||
                      !e.target.matches('input, select')
                    )
                      return;
                    e.preventDefault();
                    const field = e.target;
                    field.setCustomValidity(
                      field.required && !field.value.trim()
                        ? 'Please fill in this field before continuing.'
                        : ''
                    );
                    if (!field.reportValidity()) return;
                    const fields = Array.from(
                      e.currentTarget.querySelectorAll(
                        'input:not([readonly]):not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button[type="submit"]'
                      )
                    );
                    const visibleFields = fields.filter(field => field.getClientRects().length > 0);
                    const index = visibleFields.indexOf(e.target);
                    if (index >= 0) visibleFields[index + 1]?.focus();
                  }}
                >
                  {' '}
                  <div className="form-grid" style={{gap:12}}>
                    <label className="full-width">Customer contact number *
                      <input ref={customerPhoneInputRef} type="tel" inputMode="tel" pattern="[79][0-9]{6}" title="Enter 7 digits starting with 7 or 9." name="phone" value={form.phone} onChange={event=>{setDismissedCustomerLookup('');updateForm(event);}} required placeholder="Phone number" />
                    </label>
                    {workspace==='Partner' && form.area!=='Boat' && isValidCustomerPhone(lookupPhone) && customerLookup.key===lookupKey && dismissedCustomerLookup!==lookupKey && (!form.customer.trim() || !form.address.trim()) && <>
                      {customerLookup.status==='loading' && <small className="full-width muted" role="status">Checking previous deliveries…</small>}
                      {customerLookup.status==='ready' && customerLookup.rows.length>0 && <div className="full-width" style={{border:'1px solid var(--border,#d8dee8)',borderRadius:8,padding:10,display:'grid',gap:8}}>
                        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><strong style={{fontSize:13}}>Previous customer details</strong><button type="button" className="secondary-btn" style={{fontSize:12,padding:'4px 8px'}} onClick={()=>setDismissedCustomerLookup(lookupKey)}>Dismiss</button></div>
                        {customerLookup.rows.map((row,index)=><button key={index} type="button" className="secondary-btn" style={{textAlign:'left',display:'grid',gap:3,padding:8,whiteSpace:'normal'}} onClick={()=>applyPreviousCustomer(row)}><strong>{row.customer_name}</strong><small>{row.address} · {row.area}</small><small>Use previous details</small></button>)}
                        <small className="muted">Only empty fields will be filled. Confirm the delivery address.</small>
                      </div>}
                    </>}
                    <label className="full-width">Customer name *
                      <input ref={customerNameInputRef} name="customer" value={form.customer} onChange={updateForm} required placeholder="Full name" />
                    </label>
                    {form.area === 'Boat' ? (
                      <label className="full-width">Boat name *
                        <input name="boatName" value={form.boatName} onChange={updateForm} required placeholder="Name of the boat" />
                      </label>
                    ) : (
                      <label className="full-width">Customer address *
                        <input name="address" value={form.address} onChange={updateForm} required placeholder="House, street, building and area" />
                      </label>
                    )}
                    {(form.address.trim() || form.area) ? <div className="full-width" style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                      <small className="muted">{form.area && !form.areaManual ? 'Detected location' : 'Delivery location'}</small>
                      <select name="area" aria-label="Delivery location" value={form.area} onChange={updateForm} required style={{width:'auto',maxWidth:'100%',minHeight:34,padding:'5px 10px',fontSize:13}}>
                        <option value="">Confirm area</option><option>Malé</option>
                        {partnerDeliveryPricing.pricingMode === 'package_size' ? <option>Hulhumalé</option> : <><option>Hulhumalé Phase 1</option><option>Hulhumalé Phase 2</option></>}
                        {(partnerDeliveryPricing.pricingMode !== 'package_size' || form.area === 'Boat') && <option>Boat</option>}
                      </select>
                    </div> : <div className="full-width" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}>
                      <small className="muted">Location is detected from the address.</small>
                      {partnerDeliveryPricing.pricingMode !== 'package_size' && <button type="button" className="secondary-btn" style={{padding:'5px 10px',fontSize:12}} onClick={()=>updateForm({target:{name:'area',value:'Boat'}})}>Boat delivery</button>}
                    </div>}
                    {partnerDeliveryPricing.pricingMode === 'route_matrix' && <label className="full-width">From location *<select name="routeFrom" value={form.routeFrom} onChange={updateForm} required><option value="">Choose origin</option>{ROUTE_PRICING_AREAS.map((area) => <option key={area}>{area}</option>)}</select></label>}
                    <label className="full-width">Delivery instructions
                      <textarea name="notes" value={form.notes} onChange={updateForm} placeholder="Optional instructions for the driver" rows="2" />
                    </label>
                    {partnerDeliveryPricing.pricingMode === 'package_size' && <label className="full-width">Package size *
                      <select name="packageSize" value={form.packageSize} onChange={updateForm} required>
                        <option value="">Select package size</option>
                        {Object.entries(packageSizeLabels).filter(([size])=>Number(partnerDeliveryPricing.packageSizeRates?.[size])>0).map(([size,label])=><option key={size} value={size}>{label} · MVR {partnerDeliveryPricing.packageSizeRates[size]}</option>)}
                      </select>
                    </label>}
                    <label className="full-width">Package description
                      <input name="item" value={form.item} onChange={updateForm} placeholder="e.g. Clothing order" />
                    </label>
                    {partnerDeliveryPricing.codEnabled && <div className="full-width">
                      <label style={{display:'flex',alignItems:'center',gap:8,flexDirection:'row',justifyContent:'flex-start'}}><input style={{width:18,height:18,minHeight:0,margin:0,flex:'0 0 auto'}} type="checkbox" checked={Boolean(form.codRequested)} onChange={event=>setForm(current=>({...current,codRequested:event.target.checked,codAmount:event.target.checked?current.codAmount:''}))}/>Cash on delivery</label>
                      {form.codRequested&&<label>COD amount (MVR) *<input name="codAmount" type="number" min="0.01" max="999999" step="0.01" inputMode="decimal" required value={form.codAmount} onChange={updateForm} placeholder="Customer pays"/></label>}
                    </div>}
                    <details className="full-width" style={{borderTop:'1px solid #e5e7eb',paddingTop:8}}>
                      <summary style={{cursor:'pointer',fontSize:13}}>Additional details (optional)</summary>
                      <div style={{display:'grid',gap:10,marginTop:10}}>
                        {partnerDeliveryPricing.pricingMode === 'package_size' && form.area !== 'Boat' && <button type="button" className="secondary-btn" style={{justifySelf:'start'}} onClick={event => {
                          const packageForm = event.currentTarget.form;
                          updateForm({target:{name:'area',value:'Boat'}});
                          window.requestAnimationFrame(() => packageForm?.elements.namedItem('boatName')?.focus());
                        }}>Boat delivery</button>}
                        {form.area==='Boat' ? <><label>Boat location<input name="boatLocation" value={form.boatLocation} onChange={updateForm} placeholder="Harbour or jetty"/></label><label>Departure time<input type="time" name="departureTime" value={form.departureTime} onChange={updateForm}/></label></> : <label>Nearby landmark<input name="landmark" value={form.landmark} onChange={updateForm} placeholder="Nearby landmark"/></label>}
                        <label>Partner tracking reference<input name="trackingReference" value={form.trackingReference} onChange={updateForm} placeholder="Auto-generated if configured"/></label>
                      </div>
                    </details>
                    <div className="full-width" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,padding:'8px 0'}}><span>Delivery fee</span><strong>{Number(form.fee) > 0 ? 'MVR '+Number(form.fee).toFixed(2) : partnerDeliveryPricing.pricingMode === 'route_matrix' ? (form.area && form.routeFrom ? 'Rate not set for this route' : 'Enter address and choose origin') : partnerDeliveryPricing.pricingMode === 'package_size' ? (form.packageSize ? 'Rate not set' : 'Choose a package size') : 'Calculated automatically'}</strong></div>
                  </div>
                  <div className="form-actions">
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        setShowForm(false);
                        setPage(
                          workspace === 'Admin'
                            ? 'Admin Operations'
                            : 'Overview'
                        );
                      }}
                    >
                      Cancel
                    </button>
                    <button className="primary-btn" type="submit">
                      Add package
                    </button>
                  </div>
                </form>
                  </div>
                </details>
              )}
              {showForm && (
                  <details className="bulk-upload-panel">
                    <summary>
                      <span aria-hidden="true">▤</span> Bulk
                    </summary>
                    <div>
                      <h3>Add packages in bulk</h3>
                      <p>
                        Download the template, fill in one row per package in
                        Excel, then save it as CSV and upload it here. Add your rows below the sample; the marked sample row is ignored. For Boat,
                        fill Boat name; location and departure time are
                        optional. For other destinations, fill Delivery address;
                        Nearby landmark is optional. Use HH:MM or AM/PM for
                        departure times. Fees are calculated automatically.
                      </p>
                    </div>
                    {partnerDeliveryPricing.pricingMode === 'package_size' && <p className="muted">Include a Package size with an active rate, such as Small (S), Medium (M), Large (L), or Extra large (XL).</p>}
                    {partnerDeliveryPricing.pricingMode === 'route_matrix' && <p className="muted">For directional pricing, include an Origin location column using Malé, Hulhumalé Phase 1, Hulhumalé Phase 2, or Boat.</p>}
                  <div className="bulk-upload-actions">
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={downloadBulkTemplate}
                      >
                        Download spreadsheet template
                      </button>
                      <label className="bulk-file-label">
                        Upload completed spreadsheet (.csv)
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={handleBulkUpload}
                        />
                      </label>
                    </div>
                    {bulkNotice && (
                      <p className="bulk-notice" role="status">
                        {bulkNotice}
                      </p>
                    )}
                  </details>
                )}
            </>
          )}

          {page === 'Packages' && (
            <>
              <div className="toolbar package-page-toolbar">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, reference, customer, phone or area..."
                />
                <button
                  className="primary-btn"
                  onClick={() => {
                    setPage(workspace === 'Admin' ? 'Add Package' : 'Register Package');
                    setShowForm(workspace !== 'Admin');
                  }}
                >
                  + Register
                </button>
              </div>
              <div id="package-list" className="package-filter-bar">
                <label htmlFor="package-status-filter">Show</label>
                <select
                  id="package-status-filter"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="All">All packages</option>
                  <option value="Active">Pending deliveries</option>
                  {[...new Set(packages.map((p) => p.status))].map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                {workspace === 'Admin' && (
                  <>
                    <label htmlFor="package-partner-filter">Partner</label>
                    <select
                      id="package-partner-filter"
                      value={partnerFilter}
                      onChange={(event) => setPartnerFilter(event.target.value)}
                    >
                      <option value="All">All partners</option>
                      {[...new Map(packages.map((p) => [
                        String(p.partnerId || p.partnerName || p.partner || 'Unknown partner'),
                        p.partnerName || p.partner || 'Unknown partner',
                      ])).entries()].map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </>
                )}
                <label htmlFor="package-driver-filter">Driver</label>
                <select
                  id="package-driver-filter"
                  value={driverFilter}
                  onChange={(event) => setDriverFilter(event.target.value)}
                >
                  <option value="All">All drivers</option>
                  <option value="__unassigned__">Unassigned</option>
                  {[...new Set(packages.map((p) => p.driver).filter(Boolean))].sort().map((driver) => (
                    <option key={driver} value={driver}>{driver}</option>
                  ))}
                </select>
                <label htmlFor="package-area-filter">Area</label>
                <select
                  id="package-area-filter"
                  value={areaFilter}
                  onChange={(event) => setAreaFilter(event.target.value)}
                >
                  <option value="All">All areas</option>
                  {[...new Set(packages.map((p) => p.area).filter(Boolean))].sort().map((area) => (
                    <option key={area} value={area}>{area}</option>
                  ))}
                </select>
                <span aria-live="polite">{filtered.length} package(s)</span>
              </div>
              <PackageTable key={JSON.stringify([workspace, linkedPartnerProfile?.id, statusFilter, workspace === 'Admin' ? partnerFilter : 'All', driverFilter, areaFilter, search.trim().toLowerCase()])} packages={filtered} partnerView={workspace === 'Partner'} showCod={workspace !== 'Partner' || partnerHasCodAccess} invoicedPackageIds={invoicedPackageIds} onEditPackage={(id, changes) => updatePackageRecord(id, changes)} partnerPricing={partnerDeliveryPricing} onCancelPackage={canCancelPartnerPackages ? cancelPartnerPackage : undefined} />
            </>
          )}

          {isPartnerInvoicesPage && (
            <SectionErrorBoundary>
              <FinanceManagement key={JSON.stringify([databaseUser?.id, linkedPartnerProfile?.id])} packages={packages} workspace="Partner" liveMode={Boolean(databaseProfile)}
                mode="invoices" showCod={partnerHasCodAccess}
                partnerInvoiceTab={partnerInvoiceTab} onPartnerInvoiceTabChange={setPartnerInvoiceTab}
                partnerInvoiceSummary={invoiceOverviewContent}
                partnerInvoicePaymentExtra={databaseProfile && partnerHasCodAccess && (
                  <button className="secondary-btn" type="button" onClick={() => setPage('COD Collections', 'balance')}>Use COD Balance</button>
                )} />
            </SectionErrorBoundary>
          )}
          {page === 'Invoices & Payments' && ['Admin','Driver'].includes(workspace) && (
            <>
              {invoiceOverviewContent}
              <div className="simple-list">
                <h2>Invoices and payments</h2>
                <p>{databaseProfile ? 'Official invoices and payment status from your account.' : 'Official records appear after database setup.'}</p>
                <SectionErrorBoundary><FinanceManagement packages={packages} workspace={workspace} liveMode={Boolean(databaseProfile)} mode="invoices" showCod /></SectionErrorBoundary>
              </div>
              {databaseProfile && workspace === 'Admin' && <CodSettlementManagement workspace="Admin" />}
            </>
          )}

          {workspaceNavigationActions}
          <IgoFooter workspace />
        </section>
      </main>
      {workspace !== 'Finance' && <WorkspaceGoToTop key={workspace + ':' + page} />}
    </div>
  );
}


function RiderCashHandover({actorId,packages}) {
  const [rows,setRows]=useState([]);
  const [load,setLoad]=useState('loading');
  const [page,setPage]=useState(1);
  const pageSize=25;
  useEffect(()=>{
    if(!supabase||!actorId)return undefined;
    let active=true;
    const refresh=async()=>{
      try {
        const data=[];
        for(let offset=0;;offset+=500){
          const {data:batch,error}=await supabase.from('packages').select('id,package_number,cod_collected_amount,cod_collected_at,cod_received_by_igo_at').eq('cod_collected_by',actorId).eq('status','delivered').not('cod_collected_at','is',null).order('cod_collected_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+499);
          if(error)throw error;
          data.push(...(batch||[]));
          if(!batch||batch.length<500)break;
        }
        if(active){setLoad('ready');setRows(data);}
      } catch {
        if(active)setLoad('error');
      }
    };
    void refresh();
    const interval=window.setInterval(refresh,30000);
    window.addEventListener('focus',refresh);
    window.addEventListener('igo-live-finance-updated',refresh);
    return()=>{active=false;window.clearInterval(interval);window.removeEventListener('focus',refresh);window.removeEventListener('igo-live-finance-updated',refresh);};
  },[actorId,packages]);
  const money=n=>'MVR '+Number(n||0).toFixed(2);
  const pending=rows.filter(r=>!r.cod_received_by_igo_at);
  const received=rows.filter(r=>r.cod_received_by_igo_at);
  const pageCount=Math.max(1,Math.ceil(pending.length/pageSize));
  const currentPage=Math.min(page,pageCount);
  const visiblePending=pending.slice((currentPage-1)*pageSize,currentPage*pageSize);
  const sum=list=>list.reduce((n,r)=>n+Number(r.cod_collected_amount||0),0);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Indian/Maldives',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const isToday=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Indian/Maldives',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t))===today;
  return <section className="card" aria-label="My COD cash handover" style={{padding:14,display:'grid',gap:8,marginBottom:12}}>
    <strong>My COD cash handover</strong>
    {load==='loading'?<small className="muted">Loading cash records…</small>:load==='error'?<small role="alert">Could not refresh cash records. Check with iGO before handing over cash.</small>:<>
    <span className="muted">Cash still to hand over (all dates)</span><strong style={{fontSize:23}}>{money(sum(pending))}</strong>
    <small>Collected today: {money(sum(rows.filter(r=>isToday(r.cod_collected_at))))} · Confirmed received today: {money(sum(received.filter(r=>isToday(r.cod_received_by_igo_at))))}</small>
    <small className="muted">Separate from your delivery earnings. iGO confirms receipt after physical handover.</small>
    {pending.length>0&&<details><summary>{pending.length} packages awaiting handover</summary>{visiblePending.map(r=><div key={r.id} style={{display:'flex',justifyContent:'space-between',padding:'7px 0'}}><span>IGO-{r.package_number}</span><strong>{money(r.cod_collected_amount)}</strong></div>)}{pending.length>pageSize&&<div className="package-list-pagination"><button type="button" disabled={currentPage<=1} onClick={()=>setPage(value=>Math.max(1,value-1))}>Previous</button><span>Page {currentPage} of {pageCount}</span><button type="button" disabled={currentPage>=pageCount} onClick={()=>setPage(value=>Math.min(pageCount,value+1))}>Next</button></div>}</details>}
    </>}
  </section>;
}

const PARTNER_COD_TABS = [
  ['summary', 'Summary'],
  ['orders', 'COD Orders'],
  ['balance', 'Use COD Balance'],
];

function PartnerWorkspaceTabs({ idPrefix, label, tabs, tab, onTabChange, renderPanel }) {
  const tabListRef = useRef(null);
  const suppressClickUntil = useRef(0);
  useEffect(() => {
    const surface = tabListRef.current?.closest('.main');
    if (!surface) return undefined;
    let start = null;
    const begin = event => {
      start = null;
      suppressClickUntil.current = 0;
      if (event.pointerType !== 'touch' || !event.isPrimary || !(event.target instanceof Element)) return;
      const target = event.target;
      if (target.closest('.topbar, [role="dialog"], dialog, [contenteditable], input[type="range"], input[type="file"]')) return;
      if (event.clientX < 18 || event.clientX > window.innerWidth - 18) return;
      // A table or other horizontal scroller keeps its own native gesture.
      for (let element = target; element && element !== surface; element = element.parentElement) {
        if (element.scrollWidth > element.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(element).overflowX)) return;
      }
      const field = target.closest('input, textarea');
      if (field && document.activeElement === field && field.selectionStart !== field.selectionEnd) return;
      start = {
        id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(),
        field, control: Boolean(target.closest('input, textarea, select, summary, button, a, label, [role="button"]')),
      };
    };
    const finish = event => {
      const gesture = start;
      start = null;
      if (!gesture || gesture.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      // Use a stronger threshold on controls, leaving taps and short selection drags alone.
      if (Math.abs(dx) < (gesture.control ? 76 : 55) ||
          Math.abs(dx) <= Math.abs(dy) * (gesture.control ? 1.7 : 1.5)) return;
      if (gesture.field && (performance.now() - gesture.time > 750 ||
          (document.activeElement === gesture.field && gesture.field.selectionStart !== gesture.field.selectionEnd))) return;
      const index = tabs.findIndex(([key]) => key === tab);
      if (index < 0) return;
      suppressClickUntil.current = performance.now() + 500;
      const destination = tabs[index + (dx < 0 ? 1 : -1)];
      if (destination) onTabChange(destination[0]);
    };
    const cancel = () => { start = null; };
    const avoidSwipeClick = event => {
      if (!event.detail || performance.now() >= suppressClickUntil.current) return;
      suppressClickUntil.current = 0;
      event.preventDefault();
      event.stopPropagation();
    };

    surface.addEventListener('pointerdown', begin, true);
    surface.addEventListener('pointerup', finish, true);
    surface.addEventListener('pointercancel', cancel, true);
    surface.addEventListener('click', avoidSwipeClick, true);
    return () => {
      surface.removeEventListener('pointerdown', begin, true);
      surface.removeEventListener('pointerup', finish, true);
      surface.removeEventListener('pointercancel', cancel, true);
      surface.removeEventListener('click', avoidSwipeClick, true);
    };
  }, [tab, tabs, onTabChange]);
  const tabId = (key) => idPrefix + '-tab-' + key;
  const panelId = (key) => idPrefix + '-panel-' + key;
  const handleKeyDown = (event, index) => {
    const count = tabs.length;
    const next = event.key === 'ArrowRight' ? (index + 1) % count
      : event.key === 'ArrowLeft' ? (index + count - 1) % count
      : event.key === 'Home' ? 0
      : event.key === 'End' ? count - 1 : null;
    if (next == null) return;
    event.preventDefault();
    const [key] = tabs[next];
    onTabChange(key);
    document.getElementById(tabId(key))?.focus();
  };
  return (
    <>
      <div ref={tabListRef} className="partner-cod-tabs" role="tablist" aria-label={label}>
        {tabs.map(([key, label], index) => (
          <button key={key} type="button" role="tab" id={tabId(key)}
            aria-selected={tab === key} aria-controls={panelId(key)} tabIndex={tab === key ? 0 : -1}
            className="partner-cod-tab"
            onKeyDown={(event) => handleKeyDown(event, index)} onClick={() => onTabChange(key)}>
            {label}
          </button>
        ))}
      </div>
      {tabs.map(([key]) => (
        <div key={key} id={panelId(key)} role="tabpanel"
          aria-labelledby={tabId(key)} hidden={tab !== key} tabIndex={0}>
          {renderPanel(key)}
        </div>
      ))}
    </>
  );
}

function PartnerCodTabs({ packages, tab, onTabChange, canUseBalance }) {
  return <PartnerWorkspaceTabs idPrefix="partner-cod" label="COD Collections sections"
    tabs={PARTNER_COD_TABS} tab={tab} onTabChange={onTabChange}
    renderPanel={key => key === 'balance'
      ? (canUseBalance ? <CodSettlementManagement workspace="Partner" compactPartner />
        : <p className="muted">Sign in to request a transfer or apply COD to an invoice.</p>)
      : (tab === key && <CodCollectionsDashboard packages={packages} workspace="Partner" showIntro={false}
        view={key} onOpenBalance={key === 'summary' ? () => onTabChange('balance') : undefined} />)} />;
}

function CodCollectionsDashboard({ packages = [], workspace = 'Admin', compact = false, onOpen, showIntro = true, view = 'all', onOpenBalance }) {
  const [orderQuery, setOrderQuery] = useState('');
  const summaryVisible = view === 'all' || view === 'summary';
  const ordersVisible = view === 'all' || view === 'orders';
  const isPartner = workspace === 'Partner';
  const driversVisible = !isPartner && view === 'all';
  const moneyCod = (value) => 'MVR ' + Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const orders = packages.filter((p) => p.codAmount != null && Number(p.codAmount) > 0);
  const paymentStatus = (p) => p.codCollectedAt && p.codCollectedAmount != null ? 'Customer paid'
    : ['Delivered', 'Cancelled', 'Failed Delivery', 'Returned to Godown'].includes(p.status) ? 'Not collected'
    : 'Awaiting customer payment';
  const searchTerm = orderQuery.trim().toLowerCase();
  const shownOrders = view === 'orders' && searchTerm
    ? orders.filter((p) => [p.id, p.trackingReference, p.customer, p.status, paymentStatus(p)]
      .some((field) => String(field ?? '').toLowerCase().includes(searchTerm)))
    : orders;
  const collected = orders.filter((p) => p.codCollectedAt && p.codCollectedAmount != null);
  const waiting = orders.filter((p) => !p.codCollectedAt && !['Cancelled', 'Delivered', 'Failed Delivery', 'Returned to Godown'].includes(p.status));
  const collectedTotal = collected.reduce((total, p) => total + Number(p.codCollectedAmount || 0), 0);
  const receivedTotal = collected.filter(p=>p.codReceivedByIgoAt).reduce((n,p)=>n+Number(p.codCollectedAmount||0),0);
  const awaitingHandover = collectedTotal-receivedTotal;
  const pendingTotal = waiting.reduce((total, p) => total + Number(p.codAmount || 0), 0);
  // Dashboard previews must stay small enough that normal package actions remain above the fold.
  // Full totals, collection evidence and partner/driver breakdowns live on COD Collections.
  if (compact) {
    return (
      <section className="card cod-collections-dashboard cod-collections-compact"
        aria-label="Cash on delivery summary"
        style={{ padding: 14, marginBottom: 12, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'grid', gap: 3 }}>
            <span className="muted" style={{ fontWeight: 700, fontSize: 11, letterSpacing: '0.08em' }}>CASH ON DELIVERY</span>
            <strong style={{ fontSize: 23, lineHeight: 1.15 }}>{moneyCod(collectedTotal)} <span className="muted" style={{ fontWeight: 500, fontSize: 12 }}>{isPartner ? 'collected by iGO' : 'collected'}</span></strong>
          </div>
          {onOpen && <button className="secondary-btn" type="button" onClick={onOpen} style={{ padding: '8px 12px', fontSize: 13 }}>Details</button>}
        </div>
        <div className="muted" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12 }}>
          <span>{isPartner ? 'Awaiting customer payment' : 'To collect'}: <strong>{moneyCod(pendingTotal)}</strong></span>
          {!isPartner && <>
            <span>Awaiting cash handover: <strong>{moneyCod(awaitingHandover)}</strong></span>
            <span>Received by iGO: <strong>{moneyCod(receivedTotal)}</strong></span>
          </>}
          <span>{orders.length} COD {orders.length === 1 ? 'order' : 'orders'}</span>
        </div>
      </section>
    );
  }

  const groupRows = (keyFn) => {
    const groups = new Map();
    for (const p of collected) {
      const key = keyFn(p) || 'Unassigned';
      const row = groups.get(key) || { label: key, amount: 0, count: 0 };
      row.amount += Number(p.codCollectedAmount || 0);
      row.count++;
      groups.set(key, row);
    }
    return [...groups.values()].sort((a,b) => b.amount-a.amount || a.label.localeCompare(b.label));
  };
  const groupTitle = workspace === 'Admin' ? 'Collected by partner' : workspace === 'Partner' ? 'Collected by driver' : 'Collected for partner';
  const groupValue = workspace === 'Admin' || workspace === 'Driver'
    ? (p) => p.partnerName || 'Unknown partner'
    : (p) => p.driver || 'Unassigned driver';
  const groupByDriver = workspace === 'Admin' ? groupRows((p) => p.driver || 'Unassigned driver') : [];
  return (
    <section className="card cod-collections-dashboard" aria-label="COD cash collections" style={{ padding: showIntro ? 18 : 0, marginBottom: 16 }}>
      {showIntro && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>CASH ON DELIVERY</p>
          <h2 style={{ margin: '0 0 5px' }}>{compact ? 'COD cash collected' : 'COD Collections'}</h2>
          <p className="muted" style={{ margin: 0 }}>Money collected from customers for partner orders. Not iGO delivery-fee revenue.</p>
        </div>
        {compact && onOpen && <button className="secondary-btn" type="button" onClick={onOpen}>View COD details</button>}
        {compact && workspace === 'Admin' && <span className="muted">Open COD Collections for the full breakdown</span>}
      </div>}
      {summaryVisible && <>
      <div className="stats-grid" style={{ marginBottom: view === 'summary' ? 8 : 12, gap: view === 'summary' ? 8 : undefined }}>
        <div className="stat-card" style={view === 'summary' ? { padding: 10, gap: 5 } : undefined}><span className="stat-label">{isPartner ? 'Collected by iGO' : 'Total cash collected'}</span><strong>{moneyCod(collectedTotal)}</strong><small>{collected.length} confirmed COD deliveries</small></div>
        <div className="stat-card" style={view === 'summary' ? { padding: 10, gap: 5 } : undefined}><span className="stat-label">{isPartner ? 'Awaiting customer payment' : 'Awaiting collection'}</span><strong>{moneyCod(pendingTotal)}</strong><small>{waiting.length} active COD deliveries</small></div>
        <div className="stat-card" style={view === 'summary' ? { padding: 10, gap: 5 } : undefined}><span className="stat-label">COD orders registered</span><strong>{orders.length}</strong><small>Only orders marked COD are counted</small></div>
        {!isPartner && <>
          <div className="stat-card" style={view === 'summary' ? { padding: 10, gap: 5 } : undefined}><span className="stat-label">Awaiting physical cash handover</span><strong>{moneyCod(awaitingHandover)}</strong></div>
          <div className="stat-card" style={view === 'summary' ? { padding: 10, gap: 5 } : undefined}><span className="stat-label">Cash received by iGO</span><strong>{moneyCod(receivedTotal)}</strong></div>
        </>}
      </div>
      <small className="muted">{view === 'summary'
        ? 'Collected payments may still be processing. Check your available balance before requesting a transfer or invoice deduction.'
        : 'Cash is recorded when the driver confirms collection and delivery. These figures do not establish that cash has been remitted to iGO or paid to partners.'}</small>
      {onOpenBalance && <div style={{ marginTop: 8 }}>
        <button type="button" className="secondary-btn" onClick={onOpenBalance}>Check available balance</button>
      </div>}
      </>}
      {(driversVisible || ordersVisible) && (
        <div style={{ marginTop: view === 'all' ? 16 : 0, display: 'grid', gap: 12 }}>
          {driversVisible && <div className="card" style={{ padding: 14 }}>
            <h3 style={{ margin: '0 0 10px' }}>{groupTitle}</h3>
            {groupRows(groupValue).length
              ? groupRows(groupValue).map((row) => (
                <p key={row.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, margin: '8px 0' }}>
                  <span>{row.label} <small>({row.count})</small></span><strong>{moneyCod(row.amount)}</strong>
                </p>
              )) : <p className="muted">No COD cash collected yet.</p>}
          </div>}
          {driversVisible && workspace === 'Admin' && <div className="card" style={{ padding: 14 }}>
            <h3 style={{ margin: '0 0 10px' }}>Collected by driver</h3>
            {groupByDriver.length ? groupByDriver.map((row) => (
              <p key={row.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, margin: '8px 0' }}>
                <span>{row.label} <small>({row.count})</small></span><strong>{moneyCod(row.amount)}</strong>
              </p>
            )) : <p className="muted">No COD cash collected yet.</p>}
          </div>}
          {ordersVisible && <div className="card" style={{ padding: 14 }}>
            <h3 style={{ margin: '0 0 10px' }}>Package collection records</h3>
            {view === 'orders' && orders.length > 0 && (
              <label style={{ display: 'grid', gap: 4, marginBottom: 10 }}>
                Search COD orders
                <input type="search" value={orderQuery} onChange={(event) => setOrderQuery(event.target.value)}
                  placeholder="Order ID, reference, name or status" />
              </label>
            )}
            {shownOrders.length ? (
              <div style={{ display: 'grid', gap: 9 }}>
                {shownOrders.map((p) => <article key={p.dbId || p.id} style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: 9, display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
                  <div><strong>{p.id} · {p.customer || 'Customer'}</strong>
                    <div className="muted">{workspace === 'Admin' ? (p.partnerName || 'Partner') + ' · ' : ''}{!isPartner && (p.driver || 'Driver unassigned') + ' · '}{p.status}</div>
                    {p.codCollectedAt && <small className="muted">{isPartner ? 'Payment recorded' : 'Cash recorded'} {new Date(p.codCollectedAt).toLocaleString()}</small>}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong>{moneyCod(p.codCollectedAt ? p.codCollectedAmount : p.codAmount)}</strong>
                    <div style={{ fontSize: 12 }}>{isPartner ? paymentStatus(p) : p.codCollectedAt ? 'Cash collected' : 'Not collected'}</div>
                  </div>
                </article>)}
              </div>
            ) : <p className="muted">{orders.length ? 'No COD orders match your search.' : 'No cash-on-delivery packages have been registered in this workspace.'}</p>}
          </div>}
        </div>
      )}
    </section>
  );
}

function PartnerDeliveryPricingManagement() {
  const [partners, setPartners] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await loadPartnerDeliveryPricingSettings();
      setPartners(rows);
      setDrafts(Object.fromEntries(rows.map((partner) => [partner.id, {
        pricingMode: partner.pricingMode || 'route',
        agreedDeliveryFee: partner.agreedDeliveryFee == null ? '' : String(partner.agreedDeliveryFee),
        codEnabled: Boolean(partner.codEnabled),
        packageSizeRates: Object.fromEntries(['S', 'M', 'L', 'XL'].map((size) => [
          size,
          partner.packageSizeRates?.[size] == null ? '' : String(partner.packageSizeRates[size]),
        ])),
        routePricingRates: Object.fromEntries(ROUTE_PRICING_AREAS.map((from) => [from, Object.fromEntries(ROUTE_PRICING_AREAS.map((to) => [to, String(partner.routePricingRates?.[from]?.[to] ?? (partner.name.toLowerCase().includes('smake') ? DEFAULT_SMAKE_ROUTE_RATES[from]?.[to] : ''))]))])),
      }])));
    } catch (loadError) {
      const detail = String(loadError.message || '').toLowerCase();
      setError(
        detail.includes('delivery_pricing_mode') || detail.includes('agreed_delivery_fee') || detail.includes('package_size_rates') || detail.includes('route_pricing_rates')
          ? 'Partner pricing needs the Supabase migration before rates can load.'
          : loadError.message || 'Could not load customer delivery rates.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);

  const updateDraft = (id, changes) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...changes } }));
    setMessage('');
    setError('');
  };

  const save = async (partner) => {
    const draft = drafts[partner.id] || {};
    const agreedDeliveryFee = Number(draft.agreedDeliveryFee);
    const rates = Object.fromEntries(Object.entries(draft.packageSizeRates || {})
      .filter(([, value]) => value !== '' && value != null)
      .map(([size, value]) => [size, Number(value)]));
    if (draft.pricingMode === 'agreed_flat' && (!Number.isFinite(agreedDeliveryFee) || agreedDeliveryFee <= 0)) {
      setError('Enter an agreed delivery amount greater than MVR 0.');
      return;
    }
    if (draft.pricingMode === 'route_matrix') {
      const routeValues = ROUTE_PRICING_AREAS.flatMap((from) => ROUTE_PRICING_AREAS.map((to) => Number(draft.routePricingRates?.[from]?.[to])));
      if (routeValues.some((rate) => !Number.isFinite(rate) || rate <= 0)) { setError('Enter a positive price for every route.'); return; }
    }
    if (draft.pricingMode === 'package_size' && (!Object.keys(rates).length || Object.values(rates).some((rate) => !Number.isFinite(rate) || rate <= 0))) {
      setError('Enter a positive price for each size you want this partner to use. Leave unused sizes blank.');
      return;
    }
    setSavingId(partner.id);
    setError('');
    setMessage('');
    try {
      if (draft.pricingMode === 'route_matrix') {
        await savePartnerRouteMatrixRates({ partnerId: partner.id, routePricingRates: Object.fromEntries(ROUTE_PRICING_AREAS.map((from) => [from, Object.fromEntries(ROUTE_PRICING_AREAS.map((to) => [to, Number(draft.routePricingRates[from][to])]))])) });
      } else if (draft.pricingMode === 'package_size') {
        await savePartnerPackageSizeRates({ partnerId: partner.id, packageSizeRates: rates });
      } else {
        await savePartnerDeliveryPricing({
          partnerId: partner.id,
          pricingMode: draft.pricingMode,
          agreedDeliveryFee: draft.pricingMode === 'agreed_flat' ? agreedDeliveryFee : null,
        });
      }
      setMessage('Saved delivery pricing for ' + partner.name + '. New packages use the updated rate.');
      await refresh();
    } catch (saveError) {
      setError(saveError.message || 'Could not save this customer rate.');
    } finally {
      setSavingId('');
    }
  };

  const saveCodPermission = async (partner) => {
    const enabled = Boolean(drafts[partner.id]?.codEnabled);
    setSavingId('cod:' + partner.id);
    setError('');
    setMessage('');
    try {
      await savePartnerCodSetting({ partnerId: partner.id, enabled });
      setMessage((enabled ? 'Enabled' : 'Disabled') + ' optional cash-on-delivery requests for ' + partner.name + '. Existing COD package records are unchanged.');
      await refresh();
    } catch (saveError) {
      setError(saveError.message || 'Could not save the COD permission.');
    } finally {
      setSavingId('');
    }
  };

  const visiblePartners = partners.filter((partner) => partner.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <section id="partner-delivery-pricing" className="card" style={{ padding: 20, display: 'grid', gap: 16 }}>
      <style>{`.partner-route-pricing-mobile{display:none}.partner-route-pricing-scroll{overflow-x:auto}.partner-route-origin-card{border:1px solid var(--border,#d8dee8);border-radius:10px;padding:10px}.partner-route-destination-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:8px}.partner-route-destination-grid label{font-size:12px}.partner-route-destination-grid input{width:100%;min-width:0}@media(max-width:600px){.partner-route-pricing-desktop{display:none}.partner-route-pricing-mobile{display:grid;gap:8px}.partner-route-destination-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}`}</style>
      <div>
        <p className="eyebrow">CUSTOMER BILLING</p>
        <h2 style={{ margin: '4px 0 6px' }}>Partner delivery rates &amp; COD permissions</h2>
        <p style={{ margin: 0, color: '#748094' }}>
          Choose standard destination fees, custom From → To location prices, one agreed rate, or package-size rates.
        </p>
      </div>
      {partners.length > 1 && <label>Find partner
        <input value={search} onChange={(event) => { setSearch(event.target.value); setError(''); setMessage(''); }} placeholder="Search partner name…" />
      </label>}
      {message && <p role="status" className="notice">{message}</p>}
      {error && <p role="alert" style={{ margin: 0, padding: 12, borderRadius: 8, background: '#fff0ed', color: '#952d20' }}>{error}</p>}
      {loading ? <p>Loading partner rates…</p> : visiblePartners.length ? visiblePartners.map((partner) => {
        const draft = drafts[partner.id] || { pricingMode: 'route', agreedDeliveryFee: '', packageSizeRates: {}, routePricingRates: {} };
        return (
          <details key={partner.id} style={{ border: '1px solid var(--border, #d8dee8)', borderRadius: 12, padding: 14 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{partner.name}</summary>
            <article style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end', marginTop: 12 }}>
            <label>Rate type
              <select value={draft.pricingMode} onChange={(event) => updateDraft(partner.id, { pricingMode: event.target.value })}>
                <option value="route">By delivery location · standard fees</option>
                <option value="agreed_flat">Agreed amount per delivery</option>
                <option value="package_size">By package size</option>
                <option value="route_matrix">By delivery location · custom From → To prices</option>
              </select>
            </label>
            {draft.pricingMode === 'agreed_flat' && <label>Agreed amount (MVR)
              <input type="number" min="0.01" step="0.01" inputMode="decimal" value={draft.agreedDeliveryFee} onChange={(event) => updateDraft(partner.id, { agreedDeliveryFee: event.target.value })} placeholder="e.g. 25" />
            </label>}
            {draft.pricingMode === 'route_matrix' && <div className="partner-route-pricing" style={{ gridColumn: '1 / -1' }}>
              <strong>Custom location prices (MVR) · From → To</strong>
              <div className="partner-route-pricing-scroll partner-route-pricing-desktop">
                <table className="data-table" style={{ marginTop: 8, minWidth: 560 }}>
                  <thead><tr><th>From / to</th>{ROUTE_PRICING_AREAS.map((to) => <th key={to}>{to}</th>)}</tr></thead>
                  <tbody>{ROUTE_PRICING_AREAS.map((from) => <tr key={from}><th>{from}</th>{ROUTE_PRICING_AREAS.map((to) => <td key={to}><input aria-label={`${from} to ${to} price`} type="number" min="0.01" step="0.01" inputMode="decimal" value={draft.routePricingRates?.[from]?.[to] || ''} onChange={(event) => updateDraft(partner.id, { routePricingRates: { ...draft.routePricingRates, [from]: { ...draft.routePricingRates?.[from], [to]: event.target.value } } })} /></td>)}</tr>)}</tbody>
                </table>
              </div>
              <div className="partner-route-pricing-mobile">
                {ROUTE_PRICING_AREAS.map((from) => <section className="partner-route-origin-card" key={from}>
                  <strong>From {from}</strong>
                  <div className="partner-route-destination-grid">
                    {ROUTE_PRICING_AREAS.map((to) => <label key={to}>{to}
                      <input aria-label={`${from} to ${to} price`} type="number" min="0.01" step="0.01" inputMode="decimal" value={draft.routePricingRates?.[from]?.[to] || ''} onChange={(event) => updateDraft(partner.id, { routePricingRates: { ...draft.routePricingRates, [from]: { ...draft.routePricingRates?.[from], [to]: event.target.value } } })} />
                    </label>)}
                  </div>
                </section>)}
              </div>
            </div>}
            {draft.pricingMode === 'package_size' && (
              <div className="partner-size-rate-grid" style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 10 }}>
                {Object.entries(packageSizeLabels).map(([size, label]) => (
                  <label key={size}>{label} (MVR)
                    <input type="number" min="0.01" step="0.01" inputMode="decimal" value={draft.packageSizeRates?.[size] || ''} onChange={(event) => updateDraft(partner.id, { packageSizeRates: { ...(draft.packageSizeRates || {}), [size]: event.target.value } })} placeholder="Leave blank to hide" />
                  </label>
                ))}
              </div>
            )}
            <label className="cod-toggle" style={{ gridColumn: '1 / -1' }}><input type="checkbox" checked={Boolean(draft.codEnabled)} onChange={event => updateDraft(partner.id, { codEnabled: event.target.checked })} />Allow this partner to request cash on delivery (optional per package)</label>
            <button className="secondary-btn" type="button" disabled={Boolean(savingId)} onClick={() => void saveCodPermission(partner)}>{savingId === 'cod:' + partner.id ? 'Saving COD setting…' : 'Save COD permission'}</button>
            <button className="primary-btn" type="button" onClick={() => void save(partner)} disabled={Boolean(savingId)}>{savingId === partner.id ? 'Saving…' : 'Save rate'}</button>
            </article>
          </details>
        );
      }) : <div><p>{partners.length ? 'No matching partner.' : error ? 'Partner rates could not be loaded.' : 'No partner accounts yet.'}</p>{!partners.length && <button type="button" className="secondary-btn" onClick={()=>void refresh()}>Refresh partner rates</button>}</div>}
      <p style={{ margin: 0, color: '#748094' }}>Only sizes with a saved price appear when registering packages. Rate changes apply to new packages; registered package fees stay unchanged.</p>
    </section>
  );
}

function ManagedIgoAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [canPromoteAdmins, setCanPromoteAdmins] = useState(false);
  const [superadminIds, setSuperadminIds] = useState([]);
  const [accessDrafts, setAccessDrafts] = useState({});

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      const loadedAccounts = await loadManagedUserAccounts();
      setAccounts(loadedAccounts);
      setAccessDrafts(Object.fromEntries(loadedAccounts.filter((account) => account.type === 'Admin').map((account) => [account.accountId, {
        role: account.adminRole || 'admin',
        workspaces: account.workspaceAccess || (account.adminRole === 'staff' ? ['Staff'] : ['Admin', 'Partner', 'Driver']),
        workspaceSwitcherVisible: account.workspaceSwitcherVisible !== false,
      }])));
      const { data: isSuperadmin, error: roleError } = await supabase.rpc('is_igo_superadmin');
      if (roleError) throw roleError;
      setCanPromoteAdmins(isSuperadmin === true);
      if (isSuperadmin === true) {
        const { data: ids, error: idsError } = await supabase.rpc('list_igo_superadmin_user_ids');
        if (idsError) throw idsError;
        setSuperadminIds((ids || []).map((row) => row.user_id));
      } else {
        setSuperadminIds([]);
      }
    } catch (loadError) {
      setError(loadError.message || 'Could not load user accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);

  const changeStatus = async (account) => {
    const nextStatus = account.status === 'approved' ? 'suspended' : 'approved';
    setBusyId(account.accountId);
    setMessage('');
    setError('');
    try {
      await setAccountApproval(account.type, account.accountId, nextStatus);
      await refresh();
      setMessage(`${account.type === 'Driver' ? 'Rider' : 'Partner'} account ${nextStatus === 'approved' ? 'reactivated' : 'suspended'}.`);
    } catch (changeError) {
      setError(changeError.message || 'Could not update this account.');
    } finally {
      setBusyId('');
    }
  };

  const updateAccessDraft = (accountId, patch) => setAccessDrafts((current) => ({
    ...current,
    [accountId]: { ...(current[accountId] || {}), ...patch },
  }));

  const saveAdminAccess = async (account) => {
    const draft = accessDrafts[account.accountId];
    if (!draft) return;
    setBusyId(account.accountId);
    setMessage('');
    setError('');
    try {
      const { error: saveError } = await supabase.rpc('set_igo_managed_admin_access', {
        p_user_id: account.accountId,
        p_role: draft.role,
        p_workspace_access: draft.workspaces,
        p_workspace_switcher_visible: draft.workspaceSwitcherVisible,
      });
      if (saveError) throw saveError;
      await refresh();
      setMessage(`${account.name || 'Account'} access updated.`);
    } catch (saveError) {
      setError(saveError.message || 'Could not update this account access.');
    } finally {
      setBusyId('');
    }
  };

  const promoteAdmin = async (account) => {
    setBusyId(account.accountId);
    setMessage('');
    setError('');
    try {
      const { error: promoteError } = await supabase.rpc('promote_igo_admin_to_superadmin', {
        p_user_id: account.accountId,
      });
      if (promoteError) throw promoteError;
      await refresh();
      setMessage(`${account.name || 'Admin'} was promoted to superadmin.`);
    } catch (promoteError) {
      setError(promoteError.message || 'Could not promote this admin account.');
    } finally {
      setBusyId('');
    }
  };

  const managed = accounts.filter((account) =>
    account.type === 'Admin' || account.status === 'approved' || account.status === 'suspended'
  );
  const visible = managed.filter((account) => {
    const matchesType = typeFilter === 'all' ||
      (typeFilter === 'partners' && account.type === 'Partner') ||
      (typeFilter === 'riders' && account.type === 'Driver') ||
      (typeFilter === 'admins' && account.type === 'Admin');
    const matchesStatus = filter === 'all' || account.status === filter;
    const query = search.trim().toLowerCase();
    const searchable = [account.name, account.contact_name, account.phone, account.email, account.type === 'Driver' ? 'Rider' : account.type]
      .filter(Boolean).join(' ').toLowerCase();
    return matchesType && matchesStatus && (!query || searchable.includes(query));
  });

  return (
    <section className="card managed-account-panel" style={{ marginBottom: 0, padding: 14 }}>
      <div className="ops-heading managed-account-heading" style={{ margin: 0, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <h2>User accounts</h2>
        <button type="button" className="secondary-btn" style={{ padding: '8px 12px', minHeight: 38 }} onClick={refresh} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', alignItems: 'end', gap: 8, margin: '8px 0' }}>
        <label style={{ minWidth: 0, fontSize: 12 }}>Search accounts
          <input
            style={{ marginTop: 4, minHeight: 40, padding: '8px 10px' }}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, phone, or email"
            aria-label="Search partner, rider, and admin accounts by name, phone, or email"
          />
        </label>
        <label style={{ minWidth: 0, fontSize: 12 }}>Status<select style={{ marginTop: 4, minHeight: 40, padding: '8px 10px' }} value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">All</option>
          <option value="approved">Approved</option>
          <option value="suspended">Suspended</option>
        </select></label>
      </div>
      <div role="group" aria-label="Quick filter by account type" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
        {[
          ['all', 'All'],
          ['partners', 'Partners'],
          ['riders', 'Riders'],
          ['admins', 'Admins'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={typeFilter === value ? 'primary-btn' : 'secondary-btn'}
            aria-pressed={typeFilter === value}
            style={{ padding: '7px 11px', fontSize: 12, minHeight: 36 }}
            onClick={() => setTypeFilter(value)}
          >{label}</button>
        ))}
      </div>
      {message && <p role="status" className="notice">{message}</p>}
      {error && <p role="alert" className="notice">{error}</p>}
      {loading ? <p>Loading accounts…</p> : visible.length ? (
        <div className="managed-account-list">
          {visible.map((account) => {
            const isAdmin = account.type === 'Admin';
            const approved = account.status === 'approved';
            return (
              <article
                key={`managed-${account.type}-${account.accountId}`}
                className="managed-account-row"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', borderTop: '1px solid #64748b', padding: '12px 0' }}
              >
                <div className="managed-account-info" style={{ flex: '1 1 230px', minWidth: 0 }}>
                  <strong>{account.name || account.contact_name || 'Unnamed account'}</strong>
                  <p style={{ margin: '4px 0 0' }}>{account.type === 'Driver' ? 'Rider' : account.type}</p>
                  <p style={{ margin: '4px 0 0', overflowWrap: 'anywhere' }}>Email: {account.email || 'Not provided'}</p>
                  <p style={{ margin: '4px 0 0', overflowWrap: 'anywhere' }}>Phone: {account.phone || 'Not provided'}</p>
                  {isAdmin && <small style={{ display: 'block', marginTop: 4, color: '#94a3b8' }}>
                    {account.addedByName
                      ? `Added by ${account.addedByName}${account.addedByEmail ? ` · ${account.addedByEmail}` : ''}`
                      : 'Inviter not recorded'}
                    {account.invitedAt ? ` · ${new Date(account.invitedAt).toLocaleDateString()}` : ''}
                  </small>}
                </div>
                <span
                  className={`status status-${statusClass(account.status)}`}
                  style={{
                    flex: '0 0 auto',
                    background: isAdmin ? '#1d4ed8' : approved ? '#166534' : '#9a3412',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 12,
                    padding: '5px 10px',
                  }}
                >{isAdmin && superadminIds.includes(account.accountId) ? 'Superadmin' : isAdmin ? (account.adminRole === 'staff' ? 'Staff' : 'Admin') : account.status}</span>
                {isAdmin && canPromoteAdmins && !superadminIds.includes(account.accountId) && !account.workspaceAccessReady && <p style={{ flex: '1 1 100%' }}>Apply the admin workspace access database update to manage this account.</p>}
                {isAdmin && canPromoteAdmins && !superadminIds.includes(account.accountId) && account.workspaceAccessReady && <details className="managed-admin-access" style={{ flex: '1 1 100%', border: '1px solid #64748b', borderRadius: 12, padding: 12 }}>
                  <summary style={{ cursor: 'pointer' }}><strong>Admin and staff access</strong></summary>
                  <p style={{ margin: '6px 0' }}>Staff mode keeps only assigned staff tools. Admin mode restores admin functions.</p>
                  <label style={{ display: 'block', marginTop: 8 }}>Account mode
                    <select value={accessDrafts[account.accountId]?.role || account.adminRole || 'admin'} onChange={(event) => {
                      const role = event.target.value;
                      updateAccessDraft(account.accountId, { role, workspaces: role === 'staff' ? ['Staff'] : ['Admin', 'Partner', 'Driver'], workspaceSwitcherVisible: role === 'admin' });
                    }}>
                      <option value="admin">Admin functions</option>
                      <option value="staff">Staff roles only</option>
                    </select>
                  </label>
                  <fieldset style={{ display: 'flex', gap: 12, flexWrap: 'wrap', border: 0, padding: '8px 0 0' }}>
                    <legend>Workspaces they can use</legend>
                    {(accessDrafts[account.accountId]?.role === 'staff'
                      ? [['Staff', true]]
                      : [['Admin', true], ['Partner', false], ['Driver', false]]
                    ).map(([name, required]) => {
                      const draft = accessDrafts[account.accountId] || {};
                      const checked = (draft.workspaces || []).includes(name);
                      return <label key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <input type="checkbox" checked={checked} disabled={required} onChange={(event) => updateAccessDraft(account.accountId, { workspaces: event.target.checked ? [...(draft.workspaces || []), name] : (draft.workspaces || []).filter((item) => item !== name) })} />
                        {name}{required ? ' (required)' : ''}
                      </label>;
                    })}
                  </fieldset>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                    <input type="checkbox" checked={accessDrafts[account.accountId]?.workspaceSwitcherVisible !== false} disabled={accessDrafts[account.accountId]?.role === 'staff'} onChange={(event) => updateAccessDraft(account.accountId, { workspaceSwitcherVisible: event.target.checked })} />
                    Show workspace switcher
                  </label>
                  <button type="button" className="primary-btn" style={{ marginTop: 8 }} disabled={busyId === account.accountId} onClick={() => saveAdminAccess(account)}>
                    {busyId === account.accountId ? 'Saving…' : 'Save access'}
                  </button>
                </details>}
                {isAdmin && canPromoteAdmins && account.adminRole === 'admin' && !superadminIds.includes(account.accountId) && <button
                  type="button"
                  className="primary-btn"
                  disabled={busyId === account.accountId}
                  onClick={() => promoteAdmin(account)}
                  title="Grant this admin superadmin access"
                >
                  {busyId === account.accountId ? 'Promoting…' : 'Promote to superadmin'}
                </button>}
                {!isAdmin && <button
                  type="button"
                  className={approved ? 'secondary-btn' : 'primary-btn'}
                  disabled={busyId === account.accountId}
                  onClick={() => changeStatus(account)}
                >
                  {busyId === account.accountId ? 'Saving…' : approved ? 'Suspend' : 'Reactivate'}
                </button>}
              </article>
            );
          })}
        </div>
      ) : <p>{search.trim() ? 'No accounts match that search.' : 'No accounts match the selected filters.'}</p>}
    </section>
  );
}

function ApprovalDashboard() {
  const [accounts, setAccounts] = useState([]);
  const [status, setStatus] = useState('pending');
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    setLoading(true);
    try {
      setAccounts(await loadApprovalAccounts());
      setMessage('');
    } catch (error) {
      setMessage(error.message || 'Could not load account applications.');
    } finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);
  const decide = async (account, nextStatus) => {
    setBusyId(account.accountId); setMessage('');
    try {
      await setAccountApproval(account.type, account.accountId, nextStatus);
      await refresh();
      setMessage(`${account.type} ${nextStatus}.`);
    } catch (error) { setMessage(error.message || 'Could not update approval.'); }
    finally { setBusyId(''); }
  };
  const visible = accounts.filter((account) => status === 'all' || account.status === status);
  return (
    <section id="pending-account-approvals" className="accounts-dashboard" style={{ padding: 24 }}>
      <p className="approval-kicker">ADMIN WORKSPACE · LIVE</p>
      <h2>Pending user approvals</h2>
      <label>Show<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="suspended">Suspended</option><option value="all">All</option></select></label>
      {message && <p role="status" className="notice">{message}</p>}
      {loading ? <p>Loading accounts…</p> : visible.length ? visible.map((account) => (
        <article className="application-card" key={`${account.type}-${account.accountId}`} style={{ padding: 16, marginTop: 12 }}>
          <div>
            <strong>{account.name}</strong>
            {account.contact_name && <p>Contact: {account.contact_name}</p>}
            <p>{account.type}</p>
            <p>Email: {account.email || 'Not provided'}</p>
            <p>Phone: {account.phone || 'Not provided'}</p>
            <span className={`status status-${statusClass(account.status)}`}>{account.status}</span>
          </div>
          <div className="finance-report-actions">
            {account.status === 'suspended'
              ? <button className="primary-btn" disabled={busyId === account.accountId} onClick={() => decide(account, 'approved')}>Reactivate</button>
              : account.status !== 'approved' && <button className="primary-btn" disabled={busyId === account.accountId} onClick={() => decide(account, 'approved')}>Approve</button>}
            {account.status !== 'rejected' && account.status !== 'suspended' && <button className="secondary-btn" disabled={busyId === account.accountId} onClick={() => decide(account, 'rejected')}>Reject</button>}
            {account.status === 'approved' && <button className="secondary-btn" disabled={busyId === account.accountId} onClick={() => decide(account, 'suspended')}>Suspend</button>}
          </div>
        </article>
      )) : <p>{status === 'pending' ? 'No pending accounts.' : 'No accounts in this status.'}</p>}
    </section>
  );
}


function AdminCustomerPackageCreator({ onCreated }) {
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [form, setForm] = useState({ customer: '', phone: '', area: "Malé", routeFrom: '', address: '', boatName: '', boatLocation: '', departureTime: '', landmark: '', packageSize: '', item: '', notes: '', codRequested: false, codAmount: '' });

  useEffect(() => {
    let active = true;
    const loadPartners = async () => {
      setLoading(true);
      setError('');
      try {
        const { data, error: loadError } = await supabase.from('partners')
          .select('id,name,approval_status,delivery_pricing_mode,agreed_delivery_fee,package_size_rates,route_pricing_rates,cod_enabled')
          .eq('approval_status', 'approved').order('name', { ascending: true });
        if (loadError) throw loadError;
        if (active) {
          const rows = (data || []).map((row) => ({
            id: row.id, name: row.name || 'Partner',
            pricingMode: row.delivery_pricing_mode || 'route',
            agreedDeliveryFee: row.agreed_delivery_fee == null ? null : Number(row.agreed_delivery_fee),
            packageSizeRates: row.package_size_rates || {},
            routePricingRates: row.route_pricing_rates || {},
            codEnabled: row.cod_enabled === true,
          }));
          setPartners(rows);
          setPartnerId((current) => current || rows[0]?.id || '');
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Could not load approved partner accounts.');
      } finally { if (active) setLoading(false); }
    };
    void loadPartners();
    return () => { active = false; };
  }, []);

  const partner = partners.find((row) => row.id === partnerId);
  const sizeRates = partner?.packageSizeRates || {};
  const fee = partner ? getPartnerDeliveryFee(form.area, partner, form.packageSize, form.routeFrom) : null;
  const areaOptions = partner?.pricingMode === 'package_size'
    ? ["Malé", "Hulhumalé", "Boat"]
    : ["Malé", "Hulhumalé Phase 1", "Hulhumalé Phase 2", "Boat"];
  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: name === 'phone' ? normalizeCustomerPhone(value) : value, ...(name === 'area' ? { packageSize: '' } : {}) }));
    setError(''); setMessage('');
  };
  const submit = async (event) => {
    event.preventDefault(); setError(''); setMessage('');
    if (!partner) { setError('Choose an approved partner.'); return; }
    const address = form.area === 'Boat' ? form.boatName.trim() : form.address.trim();
    if (!address) { setError(form.area === 'Boat' ? 'Enter the boat name.' : 'Enter the delivery address.'); return; }
    const contactError = packageContactError(form);
    if (contactError) { setError(contactError); return; }
    if (partner.pricingMode === 'package_size' && (!form.packageSize || !(Number(sizeRates[form.packageSize]) > 0))) {
      setError('Choose a package size with a saved rate for this partner.'); return;
    }
    if (partner.pricingMode === 'route_matrix' && !form.routeFrom) { setError('Choose the route origin.'); return; }
    if (!(Number(fee) > 0)) { setError('A delivery rate is not set for this package.'); return; }
    if (form.codRequested && (!partner.codEnabled || !validCodAmount(form.codAmount))) {
      setError('Enter a valid COD amount between MVR 0.01 and 999,999.00.'); return;
    }
    setSaving(true);
    try {
      const [created] = await createPackages([{
        customer: form.customer.trim(), phone: normalizeCustomerPhone(form.phone), area: form.area, routeFrom: partner.pricingMode === 'route_matrix' ? form.routeFrom : '', address,
        boatName: form.area === 'Boat' ? form.boatName.trim() : '',
        boatLocation: form.area === 'Boat' ? form.boatLocation.trim() : '',
        departureTime: form.area === 'Boat' ? form.departureTime : '',
        landmark: form.area === 'Boat' ? '' : form.landmark.trim(),
        packageSize: form.packageSize, fee: Number(fee), codAmount: partner.codEnabled && form.codRequested ? Number(form.codAmount) : null, item: form.item.trim(), notes: form.notes.trim(), status: 'Pending',
      }], partner.id);
      onCreated?.(created);
      setMessage((created?.id || 'Package') + ' added for ' + partner.name + '.');
      setForm({ customer: '', phone: '', area: "Malé", routeFrom: '', address: '', boatName: '', boatLocation: '', departureTime: '', landmark: '', packageSize: '', item: '', notes: '', codRequested: false, codAmount: '' });
    } catch (saveError) { setError(saveError.message || 'Could not add the package.'); }
    finally { setSaving(false); }
  };

  return (
    <section className="application-card admin-customer-package-creator" aria-label="Add package for a customer">
      <p className="muted">Choose a partner and enter the customer’s delivery details.</p>
      {loading ? <p className="muted">Loading approved partners…</p> : partners.length ? (
        <form className="package-form" onSubmit={submit}>
          <div className="form-grid">
            <label className="full-width">Partner
              <select value={partnerId} onChange={(event) => { setPartnerId(event.target.value); setForm((current) => ({ ...current, packageSize: '', codRequested: false, codAmount: '' })); setError(''); setMessage(''); }} required>
                {partners.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </label>
            <label>Customer name {form.area === 'Boat' ? '*' : '(optional)'}
              <input name="customer" value={form.customer} onChange={update} required={form.area === 'Boat'} placeholder="Customer name" />
            </label>
            <label>Customer phone {form.area === 'Boat' ? '*' : '(optional)'}
              <input name="phone" type="tel" inputMode="tel" pattern="[79][0-9]{6}" title="Enter 7 digits starting with 7 or 9." value={form.phone} onChange={update} required={form.area === 'Boat'} placeholder="Phone number" />
            </label>
            <label>Destination<select name="area" value={form.area} onChange={update}>{areaOptions.map((option) => <option key={option}>{option}</option>)}</select></label>
            {partner?.pricingMode === 'route_matrix' && <label>From location *<select name="routeFrom" value={form.routeFrom} onChange={update}><option value="">Choose origin</option>{ROUTE_PRICING_AREAS.map((area) => <option key={area}>{area}</option>)}</select></label>}
            {partner?.pricingMode === 'package_size' && <div className="full-width"><span className="field-label">Package size *</span><div className="package-size-chips" role="group" aria-label="Package size">
              {Object.entries(packageSizeLabels).filter(([size]) => Number(sizeRates[size]) > 0).map(([size, label]) => <button key={size} type="button" className={form.packageSize === size ? 'selected' : ''} aria-pressed={form.packageSize === size} onClick={() => { setForm((current) => ({ ...current, packageSize: size })); setError(''); }}><span className="package-size-initial">{size}</span><span className="package-size-label">{label} · MVR {sizeRates[size]}</span></button>)}
              {!Object.values(sizeRates).some((rate) => Number(rate) > 0) && <span className="muted">No package size rates are set for this partner.</span>}
            </div></div>}
            {form.area === 'Boat' ? <>
              <label className="full-width">Boat name *<input name="boatName" value={form.boatName} onChange={update} required placeholder="Boat or launch name" /></label>
              <label>Boat location (optional)<input name="boatLocation" value={form.boatLocation} onChange={update} placeholder="Jetty or handover point" /></label>
              <label>Departure time (optional)<input name="departureTime" type="time" value={form.departureTime} onChange={update} /></label>
            </> : <>
              <label className="full-width">Delivery address *<input name="address" value={form.address} onChange={update} required placeholder="House, flat, or street" /></label>
              <label className="full-width">Nearby landmark (optional)<input name="landmark" value={form.landmark} onChange={update} placeholder="Nearby landmark" /></label>
            </>}
            <label>Package description (optional)<input name="item" value={form.item} onChange={update} placeholder="Item or order details" /></label>
            <label>Delivery fee<input value={fee ? 'MVR ' + fee : partner?.pricingMode === 'package_size' ? 'Choose a package size' : partner?.pricingMode === 'route_matrix' ? 'Choose route' : 'Rate unavailable'} readOnly /></label>
            {partner?.codEnabled && <div className="full-width cod-request-fields">
              <label className="cod-toggle"><input type="checkbox" checked={Boolean(form.codRequested)} onChange={event => setForm(current => ({ ...current, codRequested: event.target.checked, codAmount: event.target.checked ? current.codAmount : '' }))} />Collect cash on delivery for this package</label>
              {form.codRequested && <label>Customer pays on delivery (MVR) *<input name="codAmount" type="number" min="0.01" max="999999" step="0.01" inputMode="decimal" required value={form.codAmount} onChange={update} placeholder="e.g. 250.00" /></label>}
              <small>Customer cash amount is separate from iGO's delivery fee.</small>
            </div>}
            <label className="full-width">Delivery instructions (optional)<textarea name="notes" value={form.notes} onChange={update} rows="2" placeholder="Instructions for the driver" /></label>
          </div>
          <div className="form-actions"><button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add package for customer'}</button></div>
          {error && <p className="bulk-notice" role="alert">{error}</p>}
          {message && <p className="bulk-notice" role="status">{message}</p>}
        </form>
      ) : <p className="muted">No approved partner accounts are available.</p>}
    </section>
  );
}

const isOpenDispatchPackage = (p) => !['Delivered', 'Cancelled'].includes(p.status);
const matchesDispatchStatus = (p, value) => {
  switch (value) {
    case 'All': return true;
    case 'Active': return ['Picked Up', 'Out for Delivery'].includes(p.status);
    case 'Pending Pickup': return p.status === 'Pending' && Boolean(p.driver?.trim());
    case 'Unassigned': return isOpenDispatchPackage(p) && !p.driver?.trim();
    case 'Boat': return isOpenDispatchPackage(p) && p.area === 'Boat';
    default: return p.status === value;
  }
};

function DispatchStatusCards({ packages, onSelect, scrollTarget }) {
  return (
    <div className="stats-grid overview-summary">
      {[
        ['Needs assignment', 'Unassigned', 'Waiting for a driver'],
        ['Pending pickup', 'Pending Pickup', 'Assigned and awaiting collection'],
        ['Ongoing deliveries', 'Active', 'Picked up or on the way'],
        ['Delivered', 'Delivered', 'Delivered'],
        ['Failed deliveries', 'Failed Delivery', 'Needs review'],
        ['Total packages', 'All', 'All packages'],
      ].map(([label, value, detail]) => (
        <Stat
          key={value}
          label={label}
          value={packages.filter((p) => matchesDispatchStatus(p, value)).length}
          detail={detail}
          onClick={() => onSelect(value)}
          scrollTarget={scrollTarget}
        />
      ))}
    </div>
  );
}

function AdminOperations({ packages, onUpdate, onCreated, liveMode = false, staffMode = false, statusFilter, onStatusFilterChange }) {
  const [driverRoster, setDriverRoster] = useState([]);
  const [activeDriverField, setActiveDriverField] = useState('');
  const [savingPackage, setSavingPackage] = useState(false);
  const driverNames = [...new Set(driverRoster.map((driver) => driver.name).filter(Boolean))];
  const companionRoster = driverRoster.filter((driver) => driver.id && driver.active && driver.approval_status === 'approved');
  useEffect(() => {
    if (!liveMode) return undefined;
    let active = true;
    const refreshDrivers = async () => {
      try {
        const rows = staffMode
          ? (await supabase.from('drivers').select('name').eq('active', true).eq('approval_status', 'approved').order('name')).data || []
          : await loadDriverRoster();
        if (active) setDriverRoster(rows);
      } catch {}
    };
    void refreshDrivers();
    const timer = window.setInterval(() => void refreshDrivers(), 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [liveMode, staffMode]);
  const [query, setQuery] = useState('');
  const [packagePage, setPackagePage] = useState(1);
  const [localFilter, setLocalFilter] = useState('All');
  const filter = statusFilter ?? localFilter;
  const setFilter = onStatusFilterChange ?? setLocalFilter;
  const [area, setArea] = useState('All');
  const [drafts, setDrafts] = useState({});
  const [paymentReviewDrafts, setPaymentReviewDrafts] = useState({});
  const [feedback, setFeedback] = useState('');
  const statuses = [
    'Pending',
    'Picked Up',
    'Out for Delivery',
    'Delivered',
    'Failed Delivery',
    'Returned to Godown',
    'Cancelled',
  ];
  const count = (value) =>
    packages.filter((p) => matchesDispatchStatus(p, value)).length;
  const packageSearch = query.trim().toLowerCase();
  const referenceRange = packageSearch.match(/(?:[a-z]+\s*)?0*(\d{1,4})\s*[-–]\s*(?:[a-z]+\s*)?0*(\d{1,4})/i);
  const referenceNumberQuery = packageSearch.match(/[a-z]+\s*[/\s-]*0*(\d{1,6})/i);
  const filtered = packages.filter((p) => {
    const referenceNumber = Number(String(p.trackingReference || '').replace(/\D/g, ''));
    const textMatch = [p.id, p.packageNumber, p.trackingReference, p.partnerName, p.customer, p.phone, p.address, p.area, p.boatName, p.driver]
      .join(' ')
      .toLowerCase()
      .includes(packageSearch);
    const rangeMatch = referenceRange && referenceNumber >= Number(referenceRange[1]) && referenceNumber <= Number(referenceRange[2]);
    const normalizedReferenceMatch = referenceNumberQuery && referenceNumber === Number(referenceNumberQuery[1]);
    return matchesDispatchStatus(p, filter) &&
      (area === 'All' || p.area === area) &&
      (textMatch || rangeMatch || normalizedReferenceMatch);
  });
  const packagePageSize = 25;
  const packagePageCount = Math.max(1, Math.ceil(filtered.length / packagePageSize));
  const currentPackagePage = Math.min(packagePage, packagePageCount);
  const pagePackages = filtered.slice((currentPackagePage - 1) * packagePageSize, currentPackagePage * packagePageSize);
  useEffect(() => setPackagePage(1), [query, filter, area]);
  const change = (p, field, value) => {
    setDrafts((current) => ({
      ...current,
      [p.id]: {
        ...(current[p.id] || {
          driver: p.driver || '',
            companionDriverId: p.companionDriverId || '',
          status: p.status,
          failureReason: p.failureReason || '',
          handoverPhoto: p.handoverPhoto || '',
        }),
        [field]: value,
      },
    }));
    setFeedback('');
  };
  const selectPhoto = (p, file) => {
    if (!file) {
      change(p, 'handoverPhoto', '');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setFeedback('Please choose an image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => change(p, 'handoverPhoto', reader.result);
    reader.readAsDataURL(file);
  };
  const selectSummary = (value) => {
    setFilter(value);
    setArea('All');
    setQuery('');
  };
  const boatHandovers = (
    <button type="button" className="secondary-btn" onClick={() => selectSummary('Boat')}>
      Boat handovers ({count('Boat')})
    </button>
  );
  return (
    <div className="operations-dashboard">
      {staffMode && (
        <>
          <DispatchStatusCards packages={packages} onSelect={selectSummary} />
          <div className="ops-heading">
            <div>
              <h2 id="dispatch-queue-heading">{DISPATCH_QUEUE_PAGE}</h2>
              <p>Assign drivers and update statuses.</p>
            </div>
            {boatHandovers}
          </div>
        </>
      )}
      {feedback && (
        <p className="notice" role="status">
          {feedback}
        </p>
      )}
      <div className="ops-filters" id={staffMode ? undefined : 'dispatch-queue-heading'}>
        <label>
          Search packages
          <input
            type="search"
            placeholder={staffMode ? 'ID, customer, phone, address or driver' : 'ID, name or phone'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Status
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="All">All packages</option>
            <option value="Active">Active deliveries</option>
            <option value="Unassigned">Needs assignment</option>
            <option value="Pending Pickup">Pending pickup</option>
            <option value="Boat">Boat handovers</option>
            {[...new Set([...statuses, ...packages.map((p) => p.status)])].map(
              (status) => (
                <option key={status}>{status}</option>
              )
            )}
          </select>
        </label>
        <label>
          Destination
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="All">All destinations</option>
            {[...new Set(packages.map((p) => p.area))].map((destination) => (
              <option key={destination}>{destination}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="secondary-btn"
          onClick={() => selectSummary('All')}
        >
          Reset filters
        </button>
      </div>
      <div className={staffMode ? undefined : 'admin-dispatch-results'}>
        <p className="ops-count" aria-live="polite">
          {filtered.length} of {packages.length} packages
        </p>
        {!staffMode && boatHandovers}
      </div>
      <div className="ops-queue">
        {!filtered.length && (
          <p className="empty">No packages match these filters.</p>
        )}
        {pagePackages.map((p) => {
          const draft = drafts[p.id] || {
            driver: p.driver || '',
            companionDriverId: p.companionDriverId || '',
            status: p.status,
            failureReason: p.failureReason || '',
          };
          const companionLocked = ['Delivered', 'Paid', 'Cancelled'].includes(p.status);
          const companionId = draft.companionDriverId || '';
          const companionName = p.companionDriver || driverRoster.find((driver) => driver.id === p.companionDriverId)?.name;
          const primaryName = draft.driver.trim();
          const companionOptions = companionRoster.filter((driver) => driver.name !== primaryName);
          return (
            <details className="ops-package" key={p.id}>
              <summary>
                <div>
                  <strong>{p.id}</strong>
                  <span>{p.customer}</span>
                  <span className="ops-package-registered">Registered · {formatPackageAddedAt(p.createdAt || p.created_at)}</span>
                </div>
                <div className="ops-destination">
                  <strong>{p.area}</strong>
                  <span>
                    {p.area === 'Boat'
                      ? p.boatName || p.address || 'Boat name not recorded'
                      : p.address || 'Address not recorded'}
                  </span>
                </div>
                <div>
                  <span className={p.driver ? 'ops-driver' : 'ops-unassigned'}>
                    {p.driver ||
                      (isOpenDispatchPackage(p) ? 'Needs assignment' : 'Driver not recorded')}
                  </span>
                  {!staffMode && p.companionDriverId && <span>With {companionName || 'another rider'}</span>}
                  <span className={`status status-${statusClass(p.status)}`}>
                    {p.status}
                  </span>
                </div>
                <span className="ops-manage">
                  Manage <span aria-hidden="true">⌄</span>
                </span>
              </summary>
              <div className="ops-package-body">
                <dl className="ops-delivery-details">
                  <div>
                    <dt>Customer phone</dt>
                    <dd>
                      <a href={`tel:${p.phone}`}>{p.phone}</a>
                    </dd>
                  </div>
                  <div>
                    <dt>Partner</dt>
                    <dd>{p.partnerName || 'Not recorded'}</dd>
                  </div>
                  {p.area === 'Boat' && (
                    <>
                      <div>
                        <dt>Boat location</dt>
                        <dd>{p.boatLocation || 'Not provided'}</dd>
                      </div>
                      <div>
                        <dt>Departure time</dt>
                        <dd>{p.departureTime || 'Not provided'}</dd>
                      </div>
                    </>
                  )}
                  {p.landmark && (
                    <div>
                      <dt>Landmark</dt>
                      <dd>{p.landmark}</dd>
                    </div>
                  )}
                  {p.item && (
                    <div>
                      <dt>Package</dt>
                      <dd>{p.item}</dd>
                    </div>
                  )}
                  {p.publicTrackingToken && (
                    <div>
                      <dt>Customer tracking link</dt>
                      <dd><TrackingLinkActions token={p.publicTrackingToken} phone={p.phone} /></dd>
                    </div>
                  )}
                  {p.notes && (
                    <div>
                      <dt>Delivery instructions</dt>
                      <dd>{p.notes}</dd>
                    </div>
                  )}
                  {p.area === 'Boat' && (p.handoverPhoto || p.proofOfDeliveryPath) && (
                    <div className="ops-photo-detail">
                      <dt>Proof of delivery</dt>
                      <dd>
                        {p.proofOfDeliveryPath ? <PackageProofLink path={p.proofOfDeliveryPath} /> : <img src={p.handoverPhoto} alt={`Boat delivery proof for ${p.id}`} />}
                      </dd>
                    </div>
                  )}
                  {p.failureReason && (
                    <div>
                      <dt>Failed delivery reason</dt>
                      <dd>{p.failureReason}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Delivery fee</dt>
                    <dd>MVR {p.fee}</dd>
                  </div>
                  {p.codAmount != null && <div className="cod-request-summary"><dt>Cash on delivery</dt><dd>MVR {Number(p.codAmount).toFixed(2)} · {p.codCollectedAt ? 'Cash collected' : 'Awaiting collection'}</dd></div>}
                </dl>
                <form
                  className="ops-assignment"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (savingPackage) return;
                    if (!staffMode && companionId && !companionLocked) {
                      if (!primaryName) {
                        setFeedback('Choose a primary rider first.');
                        return;
                      }
                      if (driverRoster.some((driver) => driver.id === companionId && driver.name === primaryName)) {
                        setFeedback('Choose two different riders.');
                        return;
                      }
                    }
                    if (p.codAmount != null && draft.status === 'Delivered' && p.status !== 'Delivered' && !draft.codConfirmed) {
                      setFeedback('Confirm customer cash was actually received before marking this COD package delivered.');
                      return;
                    }
                    setSavingPackage(true);
                    const saved = await onUpdate(p.id, {
                      ...(p.codAmount != null && draft.status === 'Delivered' && p.status !== 'Delivered' ? { codCollectedAmount: Number(p.codAmount) } : {}),
                      driver: primaryName,
                      ...(!staffMode && !companionLocked && companionId !== (p.companionDriverId || '')
                        ? { companionDriverId: companionId || null }
                        : {}),
                      status: draft.status,
                      failureReason:
                        draft.status === 'Failed Delivery'
                          ? draft.failureReason.trim()
                          : '',
                      handoverPhoto:
                        p.area === 'Boat' && draft.status === 'Delivered'
                          ? draft.handoverPhoto
                          : p.handoverPhoto || '',
                    });
                    setSavingPackage(false);
                    if (!saved) {
                      setFeedback('The package was not updated. Your changes are still in the form.');
                      return;
                    }
                    setDrafts((current) => {
                      const next = { ...current };
                      delete next[p.id];
                      return next;
                    });
                    setFeedback(p.id + ' updated.');
                  }}
                >
                  <label>
                    Driver name <div className="ops-driver-picker"><input autoComplete="off" value={draft.driver} disabled={!staffMode && companionLocked && Boolean(p.companionDriverId)} onFocus={() => setActiveDriverField(p.id)} onChange={(e) => { change(p, 'driver', e.target.value); setActiveDriverField(p.id); }} required={['Picked Up', 'Out for Delivery'].includes(draft.status)} placeholder={driverNames.length ? 'Type to search drivers' : 'No drivers found'} aria-label={`Driver for ${p.id}`} />{activeDriverField === p.id && <div className="ops-driver-suggestions" role="listbox">{driverNames.filter((name) => name.toLowerCase().includes((draft.driver || '').trim().toLowerCase())).map((name) => <button key={name} type="button" className="secondary-btn" role="option" aria-selected={draft.driver === name} onMouseDown={(e) => e.preventDefault()} onClick={() => { change(p, 'driver', name); setActiveDriverField(''); }}>{name}</button>)}{!driverNames.some((name) => name.toLowerCase().includes((draft.driver || '').trim().toLowerCase())) && <span>No matching drivers</span>}</div>}</div>
                  </label>
                  {!staffMode && (!companionLocked || p.companionDriverId) && (
                    <label>
                      Accompanying rider (optional)
                      <select
                        aria-label={`Accompanying rider for ${p.id}`}
                        value={companionId}
                        disabled={companionLocked || !primaryName}
                        onChange={(event) => change(p, 'companionDriverId', event.target.value)}
                      >
                        <option value="">None (solo delivery)</option>
                        {companionId && !companionOptions.some((driver) => driver.id === companionId) && (
                          <option value={companionId} disabled>{driverRoster.find((driver) => driver.id === companionId)?.name || companionName || 'Previously assigned rider'}</option>
                        )}
                        {companionOptions.map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
                      </select>
                    </label>
                  )}
                  <label>
                    Delivery status
                    <select
                      value={draft.status}
                      onChange={(e) => change(p, 'status', e.target.value)}
                      aria-label={`Status for ${p.id}`}
                    >
                      {[...new Set([...statuses, p.status])].map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </label>
                  {p.codAmount != null && draft.status === 'Delivered' && p.status !== 'Delivered' && (staffMode
                    ? <p className="cod-notice">COD amount MVR {Number(p.codAmount).toFixed(2)}: only an assigned driver or admin can confirm the cash collection.</p>
                    : <label className="cod-toggle"><input type="checkbox" required checked={Boolean(draft.codConfirmed)} onChange={event => change(p, 'codConfirmed', event.target.checked)} />I verified that MVR {Number(p.codAmount).toFixed(2)} was collected from the customer</label>
                  )}
                  {p.area === 'Boat' && draft.status === 'Delivered' && (
                    <label className="ops-photo-upload">
                      Boat handover photo *
                      <input
                        type="file"
                        accept="image/*"
                        required={!draft.handoverPhoto}
                        onChange={(e) => selectPhoto(p, e.target.files?.[0])}
                        aria-label={`Boat handover photo for ${p.id}`}
                      />
                      <small>
                        Take or choose a clear photo showing the package handed
                        over at the boat.
                      </small>
                      {draft.handoverPhoto && (
                        <img
                          src={draft.handoverPhoto}
                          alt="Boat handover preview"
                        />
                      )}
                    </label>
                  )}
                  {draft.status === 'Failed Delivery' && (
                    <label className="ops-failure">
                      Reason for failed delivery *
                      <input
                        required
                        pattern=".*\S.*"
                        value={draft.failureReason}
                        onChange={(e) =>
                          change(p, 'failureReason', e.target.value)
                        }
                        placeholder="e.g. Customer unavailable"
                        aria-label={`Failure reason for ${p.id}`}
                      />
                    </label>
                  )}
                  <button type="submit" className="primary-btn" disabled={savingPackage}>
                    Save {p.id}
                  </button>
                </form>
              </div>
            </details>
          );
        })}
      </div>
      {filtered.length > packagePageSize && <div className="package-list-pagination" aria-label="Package list pagination">
        <button type="button" disabled={currentPackagePage <= 1} onClick={() => setPackagePage((page) => Math.max(1, page - 1))}>Previous</button>
        <span>Showing {(currentPackagePage - 1) * packagePageSize + 1}–{Math.min(currentPackagePage * packagePageSize, filtered.length)} of {filtered.length} · page {currentPackagePage} of {packagePageCount}</span>
        <button type="button" disabled={currentPackagePage >= packagePageCount} onClick={() => setPackagePage((page) => Math.min(packagePageCount, page + 1))}>Next</button>
      </div>}
      <p className="ops-footnote">
        {liveMode ? 'Assignments and delivery updates are saved to the database.' : 'Tracking and invoice balances are demo-only.'}
      </p>
    </div>
  );
}

function Stat({
  label,
  value,
  detail,
  onClick,
  scrollTarget = 'dispatch-queue-heading',
}) {
  const content = (
    <>
      <span className="stat-label">{label}</span>
      <strong
        className={
          typeof value === 'string' && !value.startsWith('MVR')
            ? 'stat-text-value'
            : ''
        }
      >
        {value}
      </strong>
      {detail && <small>{detail}</small>}
      {onClick && (
        <span className="stat-link">
          View details <span aria-hidden="true">→</span>
        </span>
      )}
    </>
  );
  return onClick ? (
    <button
      type="button"
      className="stat-card stat-action"
      onClick={(event) => {
        onClick(event);
        if (onClick) {
          if (scrollTarget) {
            window.setTimeout(() => {
              document.getElementById(scrollTarget)?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            }, 100);
          }
        }
      }}
    >
      {content}
    </button>
  ) : (
    <div className="stat-card">{content}</div>
  );
}
function TrackingLinkActions({ token, phone }) {
  const [feedback, setFeedback] = useState('');
  const link = 'https://igomv.com/?track=' + encodeURIComponent(token);
  const customerNumber = String(phone || '').replace(/\D/g, '');
  const whatsappNumber = customerNumber.length === 7 ? '960' + customerNumber : customerNumber.replace(/^\+/, '');
  const whatsappText = encodeURIComponent('Track your package: ' + link);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback('Link copied');
      window.setTimeout(() => setFeedback(''), 2200);
    } catch {
      setFeedback('Copy unavailable');
      window.setTimeout(() => setFeedback(''), 2500);
    }
  };
  return <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
    <button type="button" className="secondary-btn" style={{ padding: '7px 10px', fontSize: 12 }} onClick={copyLink}>
      {feedback || 'Copy tracking link'}
    </button>
    {whatsappNumber && <a className="secondary-btn" style={{ padding: '7px 10px', fontSize: 12 }} target="_blank" rel="noreferrer" href={'https://wa.me/' + whatsappNumber + '?text=' + whatsappText}>WhatsApp</a>}
  </div>;
}

function PartnerPackageDetails({ packages, showCod = false, invoicedPackageIds = [], onEditPackage, onCancelPackage, partnerPricing = null }) {
  const [page, setPage] = useState(1);
  const [now, setNow] = useState(Date.now());
  const [editingId, setEditingId] = useState('');
  const [editDraft, setEditDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [cancellingId, setCancellingId] = useState('');
  const [cancelError, setCancelError] = useState(null);
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(packages.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visiblePackages = packages.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  useEffect(() => setPage(previous => Math.min(previous, pageCount)), [pageCount]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  const canEdit = p => {
    const created = Date.parse(p.createdAt || p.created_at || '');
    return Boolean(onEditPackage && p.dbId && p.status === 'Pending' && !p.assignedDriverId
      && !invoicedPackageIds.includes(String(p.id)) && Number.isFinite(created)
      && now >= created && now - created <= 24 * 60 * 60 * 1000);
  };
  const canCancel = (p) => Boolean(onCancelPackage && p.dbId && p.status === 'Pending' &&
    !p.assignedDriverId && !p.companionDriverId && !p.driver &&
    !p.pickedUpAt && !p.deliveredAt && !p.codCollectedAt &&
    !invoicedPackageIds.includes(String(p.id)));
  const cancelPackage = async (p) => {
    if (cancellingId || saving || !canCancel(p) ||
      !window.confirm('Cancel package ' + p.id + '? This will stop the delivery.')) return;
    setCancellingId(p.dbId);
    setCancelError(null);
    try {
      await onCancelPackage(p);
      if (editingId === String(p.dbId)) {
        setEditingId('');
        setEditDraft(null);
      }
    } catch (error) {
      setCancelError({ id: p.dbId, message: error.message || 'Could not cancel this package. Please try again.' });
    } finally {
      setCancellingId('');
    }
  };
  const beginEdit = p => {
    setEditingId(String(p.dbId));
    setEditError('');
    setEditDraft({
      customer: p.customer || '', phone: p.phone || '', address: p.address || '',
      boatName: p.boatName || '', boatLocation: p.boatLocation || '',
      departureTime: p.departureTime || '', landmark: p.landmark || '',
      item: p.item || '', notes: p.notes || '', packageSize: p.packageSize || '',
    });
  };
  const saveEdit = async event => {
    event.preventDefault();
    if (!editDraft) return;
    const p = packages.find(item => String(item.dbId) === editingId);
    if (!p) return;
    setSaving(true);
    setEditError('');
    const changes = {
      customer: editDraft.customer.trim(),
      phone: editDraft.phone.trim().replace(/^\\+960[\\s-]*/, '').replace(/[\\s-]/g, ''),
      address: p.area === 'Boat' ? editDraft.boatName.trim() : editDraft.address.trim(),
      item: editDraft.item.trim(),
      notes: editDraft.notes.trim(),
      landmark: p.area === 'Boat' ? p.landmark || '' : editDraft.landmark.trim(),
      ...(p.area === 'Boat' ? {
        boatName: editDraft.boatName.trim(),
        boatLocation: editDraft.boatLocation.trim(),
        departureTime: editDraft.departureTime.trim(),
      } : {}),
      ...(partnerPricing?.pricingMode === 'package_size' ? {
        packageSize: editDraft.packageSize,
        fee: Number(partnerPricing.packageSizeRates?.[editDraft.packageSize] || 0),
      } : {}),
    };
    try {
      const saved = await onEditPackage(p.id, changes);
      if (saved) { setEditingId(''); setEditDraft(null); }
      else setEditError('Could not save the changes. Please try again.');
    } catch (error) {
      setEditError(error.message || 'Could not save the changes.');
    } finally {
      setSaving(false);
    }
  };
  if (!packages.length) return <p className="empty">No packages found.</p>;
  return (
    <>
    <div className="ops-queue partner-package-list" aria-label="Partner packages, newest first">
      {visiblePackages.map(p => (
        <div className="partner-package-card" key={p.dbId || p.id}>
        <details id={'partner-package-' + p.dbId} className="ops-package partner-package">
          <summary>
            <div>
              <strong>{p.id}{p.trackingReference && <> · {p.trackingReference}</>}</strong>
              <span>{p.customer || 'Customer not recorded'}</span>
              <span className="partner-package-date">{formatPackageAddedAt(p.createdAt || p.created_at)}</span>
              <span className="partner-package-date">Registered by · {p.registeredBy || 'Not recorded'}</span>
            </div>
            <div className="partner-package-meta">
              <span className={'status status-' + statusClass(p.status)}>{p.status}</span>
              <strong>MVR {p.fee}</strong>
            </div>
            <div className="partner-package-location">
              <strong>{p.area}</strong><span> · {(p.area === 'Boat' ? p.boatName || p.address : p.address) || 'Address not recorded'}</span>
            </div>
            <span className="ops-manage">View details <span className="partner-package-chevron" aria-hidden="true">⌄</span></span>
          </summary>
          <div className="ops-package-body">
            <dl className="ops-delivery-details partner-package-details">
              <div><dt>Customer phone</dt><dd>{p.phone ? <a href={'tel:' + p.phone}>{p.phone}</a> : 'Not recorded'}</dd></div>
              {p.packageSize && <div><dt>Package size</dt><dd>{packageSizeLabels[p.packageSize] || p.packageSize}</dd></div>}
              {p.driver && <div><dt>Assigned driver</dt><dd>{p.driver}</dd></div>}
              {p.area === 'Boat' && <>
                <div><dt>Boat location</dt><dd>{p.boatLocation || 'Not provided'}</dd></div>
                <div><dt>Departure time</dt><dd>{p.departureTime || 'Not provided'}</dd></div>
              </>}
              {p.item && <div className="partner-package-wide"><dt>Package description</dt><dd>{p.item}</dd></div>}
              {p.publicTrackingToken && <div className="partner-package-wide"><dt>Customer tracking link</dt><dd><TrackingLinkActions token={p.publicTrackingToken} phone={p.phone} /></dd></div>}
              {p.landmark && <div className="partner-package-wide"><dt>Landmark</dt><dd>{p.landmark}</dd></div>}
              {p.notes && <div className="partner-package-wide"><dt>Delivery instructions</dt><dd>{p.notes}</dd></div>}
              {showCod && Number(p.codAmount) > 0 && <div className="partner-package-wide"><dt>Cash on delivery</dt><dd>MVR {Number(p.codAmount).toFixed(2)} · {p.codCollectedAt ? 'Cash collected' : 'Awaiting collection'}</dd></div>}
              {p.pickedUpAt && <div><dt>Picked up</dt><dd>{formatPackageAddedAt(p.pickedUpAt)}</dd></div>}
              {p.deliveredAt && <div><dt>Delivered</dt><dd>{formatPackageAddedAt(p.deliveredAt)}</dd></div>}
              {p.failureReason && <div className="partner-package-wide"><dt>Failed delivery reason</dt><dd>{p.failureReason}</dd></div>}
              {p.proofOfDeliveryPath && <div className="partner-package-wide"><dt>Proof of delivery</dt><dd><PackageProofLink path={p.proofOfDeliveryPath} /></dd></div>}
            </dl>
            {canEdit(p) && (editingId === String(p.dbId) && editDraft ? (
              <form className="partner-package-edit-form" onSubmit={saveEdit}>
                <strong>Edit package details</strong>
                <label>Recipient name<input required maxLength={100} value={editDraft.customer} onChange={e => setEditDraft(d => ({ ...d, customer: e.target.value }))} /></label>
                <label>Recipient phone<input required type="tel" inputMode="numeric" pattern="[79][0-9]{6}" title="Enter a 7-digit Maldives mobile number." value={editDraft.phone} onChange={e => setEditDraft(d => ({ ...d, phone: e.target.value }))} /></label>
                {p.area === 'Boat' ? <>
                  <label>Boat name<input required value={editDraft.boatName} onChange={e => setEditDraft(d => ({ ...d, boatName: e.target.value }))} /></label>
                  <label>Boat location<input value={editDraft.boatLocation} onChange={e => setEditDraft(d => ({ ...d, boatLocation: e.target.value }))} /></label>
                  <label>Departure time<input type="time" value={editDraft.departureTime} onChange={e => setEditDraft(d => ({ ...d, departureTime: e.target.value }))} /></label>
                </> : <>
                  <label>Delivery address<input required value={editDraft.address} onChange={e => setEditDraft(d => ({ ...d, address: e.target.value }))} /></label>
                  <label>Landmark<input value={editDraft.landmark} onChange={e => setEditDraft(d => ({ ...d, landmark: e.target.value }))} /></label>
                </>}
                {partnerPricing?.pricingMode === 'package_size' && <label>Package size *<select required value={editDraft.packageSize} onChange={e => setEditDraft(d => ({ ...d, packageSize: e.target.value }))}><option value="">Choose package size</option>{Object.entries(packageSizeLabels).filter(([size]) => Number(partnerPricing.packageSizeRates?.[size]) > 0).map(([size, label]) => <option key={size} value={size}>{label} · MVR {partnerPricing.packageSizeRates[size]}</option>)}</select><small>{Number(partnerPricing.packageSizeRates?.[editDraft.packageSize]) > 0 ? 'Updated delivery fee: MVR ' + Number(partnerPricing.packageSizeRates[editDraft.packageSize]).toFixed(2) : 'Choose a size to see the updated delivery fee.'}</small></label>}
                <label>Package description<input value={editDraft.item} onChange={e => setEditDraft(d => ({ ...d, item: e.target.value }))} /></label>
                <label>Delivery instructions<textarea rows="2" value={editDraft.notes} onChange={e => setEditDraft(d => ({ ...d, notes: e.target.value }))} /></label>
                {editError && <small role="alert">{editError}</small>}
                <div className="partner-package-edit-actions">
                  <button type="submit" className="primary-btn" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
                  <button type="button" className="secondary-btn" disabled={saving} onClick={() => { setEditingId(''); setEditDraft(null); }}>Cancel</button>
                </div>
                <small>{partnerPricing?.pricingMode === 'package_size' ? 'Changing package size recalculates the delivery fee using the partner rate.' : 'Only recipient and package details can be changed. The delivery fee and status stay the same.'}</small>
              </form>
            ) : (
              <div className="partner-package-edit-availability">
                <small>You can edit for 24 hours after registration while the package is pending, unassigned, and not invoiced.</small>
              </div>
            ))}
            {canCancel(p) && <div className="partner-package-edit-actions" style={{ marginTop: 10 }}>
              <button type="button" className="secondary-btn" disabled={Boolean(cancellingId) || saving}
                onClick={() => void cancelPackage(p)}>{cancellingId === p.dbId ? 'Cancelling…' : 'Cancel package'}</button>
            </div>}
            {cancelError?.id === p.dbId && <p className="notice" role="alert">{cancelError.message}</p>}
          </div>
        </details>
        {canEdit(p) && editingId !== String(p.dbId) && <button type="button" className="partner-package-edit-card-action secondary-btn" onClick={() => { const card = document.getElementById('partner-package-' + p.dbId); if (card) card.open = true; beginEdit(p); }}>Edit</button>}
        </div>
      ))}
    </div>
    {packages.length > pageSize && <div className="package-list-pagination" aria-label="Partner package pagination">
      <button type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
      <span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, packages.length)} of {packages.length} · page {currentPage} of {pageCount}</span>
      <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Next</button>
    </div>}
    </>
  );
}

function PackageTable({ packages, partnerView = false, showCod = !partnerView, invoicedPackageIds = [], onEditPackage, onCancelPackage, partnerPricing = null }) {
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(packages.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visiblePackages = packages.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  useEffect(() => setPage(previous => Math.min(previous, pageCount)), [pageCount]);
  if (partnerView) return <PartnerPackageDetails packages={packages} showCod={showCod} invoicedPackageIds={invoicedPackageIds} onEditPackage={onEditPackage} onCancelPackage={onCancelPackage} partnerPricing={partnerPricing} />;
  return (
    <div className="table-wrap">
      <table className="package-desktop-table">
        <thead>
          <tr>
            <th>Package ID</th>
            <th>Added</th>
            <th>Registered by</th>
            <th>Customer</th>
            <th>Partner</th>
            <th>Phone</th>
            <th>Area</th>
            <th>Fee</th>
            <th>COD customer cash</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {visiblePackages.map((p) => (
            <tr key={p.id}>
              <td>
                <strong>{p.id}</strong>
              </td>
              <td><time dateTime={p.createdAt || p.created_at || undefined}>{formatPackageAddedAt(p.createdAt || p.created_at)}</time></td>
              <td>{p.registeredBy || 'Not recorded'}</td>
              <td>{p.customer}</td>
              <td>{p.partnerName || p.partner || 'Partner not linked'}</td>
              <td>{p.phone}</td>
              <td>{p.area}</td>
              <td>MVR {p.fee}</td>
              <td>{p.codAmount != null ? <span className="cod-status">MVR {Number(p.codAmount).toFixed(2)} · {p.codCollectedAt ? 'Collected' : 'Pending'}</span> : '—'}</td>
              <td>
                <span className={`status status-${statusClass(p.status)}`}>
                  {p.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {packages.length > 0 && (
        <ul
          className="package-mobile-list"
          aria-label="Packages, newest first"
          tabIndex={0}
        >
          {visiblePackages.map((p) => (
            <li className="package-mobile-row" key={p.id}>
              <details className="package-mobile-card">
                <summary className="package-mobile-summary">
                  <div className="package-mobile-heading">
                    <strong>{p.id}{p.trackingReference && <> · {p.trackingReference}</>}</strong>
                    <span className={`status status-${statusClass(p.status)}`}>{p.status}</span>
                    <span className="package-mobile-chevron" aria-hidden="true">⌄</span>
                  </div>
                  <div className="package-mobile-contact">
                    <span>Added · {formatPackageAddedAt(p.createdAt || p.created_at)}</span>
                    <span>Registered by · {p.registeredBy || 'Not recorded'}</span>
                  </div>
                  <div className="package-mobile-details">
                    <strong>{p.customer || 'Customer not recorded'}</strong>
                    <span>Delivery fee MVR {p.fee}</span>
                  </div>
                  <div className="package-mobile-contact">
                    <span>Partner · {p.partnerName || p.partner || 'Partner not linked'}</span>
                    <span>{p.area}</span>
                  </div>
                </summary>
                <dl className="package-mobile-expanded">
                  <div><dt>Customer phone</dt><dd>{p.phone ? <a href={`tel:${p.phone}`}>{p.phone}</a> : 'Not recorded'}</dd></div>
                  <div><dt>Delivery address</dt><dd>{p.area === 'Boat' ? p.boatName || p.address || 'Not recorded' : p.address || 'Not recorded'}</dd></div>
                  {p.routeFrom && <div><dt>From location</dt><dd>{p.routeFrom}</dd></div>}
                  {p.packageSize && <div><dt>Package size</dt><dd>{packageSizeLabels[p.packageSize] || p.packageSize}</dd></div>}
                  {p.item && <div><dt>Package description</dt><dd>{p.item}</dd></div>}
                  {p.driver && <div><dt>Assigned driver</dt><dd>{p.driver}</dd></div>}
                  {p.area === 'Boat' && <>
                    <div><dt>Boat location</dt><dd>{p.boatLocation || 'Not provided'}</dd></div>
                    <div><dt>Departure time</dt><dd>{p.departureTime || 'Not provided'}</dd></div>
                  </>}
                  {p.landmark && <div><dt>Landmark</dt><dd>{p.landmark}</dd></div>}
                  {p.notes && <div><dt>Delivery instructions</dt><dd>{p.notes}</dd></div>}
                  {p.codAmount != null && <div><dt>Cash on delivery</dt><dd>MVR {Number(p.codAmount).toFixed(2)} · {p.codCollectedAt ? 'Cash collected' : 'To collect'}</dd></div>}
                  {p.pickedUpAt && <div><dt>Picked up</dt><dd>{formatPackageAddedAt(p.pickedUpAt)}</dd></div>}
                  {p.deliveredAt && <div><dt>Delivered</dt><dd>{formatPackageAddedAt(p.deliveredAt)}</dd></div>}
                  {p.failureReason && <div><dt>Failed delivery reason</dt><dd>{p.failureReason}</dd></div>}
                  {p.proofOfDeliveryPath && <div><dt>Proof of delivery</dt><dd><PackageProofLink path={p.proofOfDeliveryPath} /></dd></div>}
                </dl>
              </details>
            </li>
          ))}
        </ul>
      )}
      {packages.length === 0 && <p className="empty">No packages found.</p>}
      {packages.length > pageSize && <div className="package-list-pagination" aria-label="Package list pagination">
        <button type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
        <span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, packages.length)} of {packages.length} · page {currentPage} of {pageCount}</span>
        <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Next</button>
      </div>}
    </div>
  );
}

function PackageProofLink({ path, label = 'View proof of delivery' }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    let active = true;
    getPrivateFileUrl(path).then((signed) => active && setUrl(signed)).catch((loadError) => active && setError(loadError.message || 'Could not load proof image.'));
    return () => { active = false; };
  }, [path]);
  const openLatestFile = async (event) => {
    event.preventDefault();
    setOpening(true);
    setError('');
    const popup = window.open('about:blank', '_blank');
    if (!popup) {
      setError('Your browser blocked the receipt window. Allow pop-ups for this site and try again.');
      setOpening(false);
      return;
    }
    try {
      const signed = await getPrivateFileUrl(path);
      setUrl(signed);
      popup.location.href = signed;
    } catch (loadError) {
      popup.close();
      setError(loadError.message || 'Could not open this file. Try again.');
    } finally {
      setOpening(false);
    }
  };
  if (!url) return <small>{error || 'Loading file…'}</small>;
  return <><a href={url} target="_blank" rel="noreferrer" onClick={openLatestFile}>{opening ? 'Opening…' : label}</a>{error && <small role="alert"> {error}</small>}</>;
}

function PaymentSlipLink({ path, name }) {
  if (!path) return <span>{name || 'No receipt attached'}</span>;
  return <PackageProofLink path={path} label="View payment slip" />;
}

function AdminDriverRoster({ packages, liveMode = false }) {
  const names = [
    ...new Set([
      'Ahmed Rasheed',
      ...packages.map((p) => p.driver).filter(Boolean),
    ]),
  ];
  const readJson = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}');
    } catch {
      return {};
    }
  };
  const [presence, setPresence] = useState(() =>
    readJson('igo-driver-presence-v1')
  );
  const [rates, setRates] = useState(() =>
    readJson('igo-driver-share-percent-v1')
  );
  const [liveDrivers, setLiveDrivers] = useState([]);
  const [rosterError, setRosterError] = useState('');
  const refreshRoster = async () => {
    if (!liveMode) return;
    try {
      const rows = await loadDriverRoster();
      setLiveDrivers(rows);
      setRosterError('');
    } catch (error) {
      setRosterError(error.message || 'Could not load drivers.');
    }
  };
  useEffect(() => {
    if (liveMode) {
      void refreshRoster();
      const timer = window.setInterval(() => void refreshRoster(), 30000);
      return () => window.clearInterval(timer);
    }
    const sync = () => {
      setPresence(readJson('igo-driver-presence-v1'));
      setRates(readJson('igo-driver-share-percent-v1'));
    };
    window.addEventListener('igo-driver-presence', sync);
    window.addEventListener('igo-driver-rate', sync);
    return () => {
      window.removeEventListener('igo-driver-presence', sync);
      window.removeEventListener('igo-driver-rate', sync);
    };
  }, [liveMode]);
  const liveNames = liveDrivers.map((driver) => driver.name);
  const displayNames = liveMode ? liveNames : names;
  const updateRate = async (name, value) => {
    const next = {
      ...rates,
      [name]: Math.min(100, Math.max(0, Number(value) || 0)),
    };
    setRates(next);
    if (liveMode) {
      const driver = liveDrivers.find((item) => item.name === name);
      if (!driver) return;
      try {
        await adminUpdateDriverSettings(driver.user_id, { share_percent: next[name] });
        await refreshRoster();
      } catch (error) {
        setRosterError(error.message || 'Could not save the driver share.');
      }
      return;
    }
    localStorage.setItem('igo-driver-share-percent-v1', JSON.stringify(next));
    window.dispatchEvent(new Event('igo-driver-rate'));
  };
  const online = (name) => liveMode
    ? liveDrivers.find((driver) => driver.name === name)?.online
    : presence[name]?.online;
  const shareRate = (name) => liveMode
    ? liveDrivers.find((driver) => driver.name === name)?.sharePercent ?? 0
    : rates[name] ?? 0;
  const onlineCount = displayNames.filter(online).length;
  return (
    <section className="driver-section">
      <div className="driver-section-heading">
        <div>
          <p className="driver-kicker">TEAM</p>
          <h3>Drivers</h3>
        </div>
        <span>{onlineCount} online</span>
        {liveMode && <button type="button" className="secondary-btn" onClick={refreshRoster}>Refresh</button>}
      </div>
      {rosterError && <p role="alert" className="notice">{rosterError}</p>}
      <div className="driver-delivery-list">
        {displayNames.map((name) => (
          <article
            className="driver-delivery-card driver-rate-card"
            key={name}
          >
            <div>
              <strong>{name}</strong>
              <div>{online(name) ? '🟢 Online' : 'Offline'}</div>
            </div>
            <label>
              Driver share (% of fee)
              <input
                aria-label={'Driver share percentage for ' + name}
                type="number"
                min="0"
                max="100"
                value={shareRate(name)}
                onChange={(e) => updateRate(name, e.target.value)}
              />
            </label>
          </article>
        ))}
      </div>
    </section>
  );
}

function DriverWorkflowDashboard({
  packages,
  onUpdate,
  driverName = 'Ahmed Rasheed',
  actorId = '',
  liveMode = false,
}) {
  const [online, setOnline] = useState(() => {
    try {
      return !!JSON.parse(
        localStorage.getItem('igo-driver-presence-v1') || '{}'
      )[driverName]?.online;
    } catch {
      return false;
    }
  });
  const [selected, setSelected] = useState([]);
  const [codConfirmed, setCodConfirmed] = useState({});
  const [activePartner, setActivePartner] = useState(''); const [routeTab, setRouteTab] = useState('pickup'); const [deferredPickupIds, setDeferredPickupIds] = useState([]);
  const [proofs, setProofs] = useState({});
  const [reasons, setReasons] = useState({});
  const [rate, setRate] = useState(() => {
    try {
      return Number(
        JSON.parse(localStorage.getItem('igo-driver-share-percent-v1') || '{}')[
          driverName
        ] || 0
      );
    } catch {
      return 0;
    }
  });
  const [withdrawalRequests, setWithdrawalRequests] = useState(() =>
    readDriverWithdrawalRequests().filter((request) => request.driver === driverName)
  );
  const [liveDriverSettings, setLiveDriverSettings] = useState(null);
  const [driverId, setDriverId] = useState('');
  const [driverRoster, setDriverRoster] = useState([]);
  const [companionDriverId, setCompanionDriverId] = useState('');
  const [savingCompanion, setSavingCompanion] = useState(false);
  const [workflowError, setWorkflowError] = useState('');
  useEffect(() => {
    if (liveMode) {
      let active = true;
      Promise.all([loadDriverSettings(), loadWithdrawalRequests(), getCurrentDriverId(), loadDriverRoster()]).then(([settings, requests, currentDriverId, roster]) => {
        if (!active) return;
        setLiveDriverSettings(settings);
        setOnline(Boolean(settings.online));
        setRate(Number(settings.share_percent || 0));
        setWithdrawalRequests(requests);
        setDriverId(currentDriverId);
        setDriverRoster(roster.filter((driver) => driver.id !== currentDriverId && driver.active && driver.approval_status === 'approved'));
        setCompanionDriverId(settings.companion_driver_id || '');
      }).catch((error) => active && setWorkflowError(error.message || 'Could not load driver details.'));
      return () => { active = false; };
    }
    try {
      const companionByDriver = JSON.parse(localStorage.getItem('igo-driver-companion-v1') || '{}');
      setCompanionDriverId(companionByDriver[driverName] || '');
    } catch { setCompanionDriverId(''); }
    setDriverRoster(['Mohamed Rasheed', 'Ali Naseer', 'Hassan Shareef'].filter((name) => name !== driverName).map((name) => ({ id: name, name })));
    const sync = () =>
      setWithdrawalRequests(
        readDriverWithdrawalRequests().filter((request) => request.driver === driverName)
      );
    window.addEventListener('igo-driver-withdrawals-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('igo-driver-withdrawals-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, [driverName, liveMode]);
  const isPrimaryRider = (p) => p.driver === driverName || (driverId && p.driverId === driverId);
  const companionForPackage = (p) => (p.driverId || p.assignedDriverId) ? p.companionDriverId : companionDriverId;
  const isPackageRider = (p) => isPrimaryRider(p) || (driverId && p.companionDriverId === driverId);
  const companionNameForPackage = (p) => p.companionDriver || driverRoster.find((rider) => rider.id === companionForPackage(p))?.name || '';
  const assigned = packages.filter((p) => isPrimaryRider(p) || (driverId && p.companionDriverId === driverId));
  const waiting = packages.filter(
    (p) => !p.driver && !['Delivered', 'Cancelled'].includes(p.status)
  );
  const partnerGroups = [...waiting.reduce((groups, p) => {
    const name = p.partnerName || p.partner || 'Unknown partner';
    const id = String(p.partnerId || name);
    const group = groups.get(id) || { id, name, logoUrl: p.partnerLogo || '', packages: [] };
    if (!group.logoUrl && p.partnerLogo) group.logoUrl = p.partnerLogo;
    group.packages.push(p);
    groups.set(id, group);
    return groups;
  }, new Map()).values()];
  const visibleWaiting = activePartner
    ? waiting.filter((p) => String(p.partnerId || p.partnerName || p.partner || 'Unknown partner') === activePartner)
    : [];
  const active = assigned.filter(
    (p) => !['Delivered', 'Cancelled'].includes(p.status)
  );
  const delivered = assigned.filter((p) => p.status === 'Delivered'); const pendingPickups = active.filter((p) => p.status === 'Pending' && !deferredPickupIds.includes(p.id)); const inDelivery = active.filter((p) => p.status !== 'Pending'); const deferredPending = active.filter((p) => p.status === 'Pending' && deferredPickupIds.includes(p.id)); useEffect(() => { if (routeTab === 'pickup' && pendingPickups.length === 0 && inDelivery.length > 0) setRouteTab('delivery'); }, [routeTab, pendingPickups.length, inDelivery.length]); const routePackages = routeTab === 'delivered' ? delivered : routeTab === 'delivery' ? inDelivery : pendingPickups;
  const useCompactRouteList = routeTab === 'delivery' || routeTab === 'delivered';
  const RoutePackageRow = useCompactRouteList ? 'details' : 'article';
  const earningsForPackage = (p) => {
    if (driverId && p.companionDriverId === driverId) return Number(p.companionDriverEarnings || 0);
    if (p.primaryDriverEarnings != null) return Number(p.primaryDriverEarnings || 0);
    return ((Number(p.fee) || 0) * rate) / 100 / (p.companionDriverId ? 2 : 1);
  };
  const earned = delivered.reduce((total, p) => total + earningsForPackage(p), 0);
  const reservedWithdrawal = withdrawalRequests
    .filter((request) => ['pending', 'approved', 'paid'].includes(request.status))
    .reduce((total, request) => total + Number(request.amount || 0), 0);
  const withdrawable = Math.max(0, earned - reservedWithdrawal);
  const bankDetails = liveMode
    ? { bankName: liveDriverSettings?.bank_name, accountHolder: liveDriverSettings?.account_holder, accountNumber: liveDriverSettings?.account_number, branch: liveDriverSettings?.branch }
    : readDriverBankDetails(driverName);
  const hasBankDetails = Boolean(
    bankDetails.bankName && bankDetails.accountHolder && bankDetails.accountNumber
  );
  const madeRequestToday = withdrawalRequests.some(
    (request) => localDateKey(request.requestedAt) === localDateKey(new Date())
  );
  const requestWithdrawal = async () => {
    if (withdrawable <= 0 || !hasBankDetails || madeRequestToday) return;
    if (liveMode) {
      try {
        await requestDatabaseWithdrawal(Number(withdrawable.toFixed(2)), bankDetails);
        setWithdrawalRequests(await loadWithdrawalRequests());
        setWorkflowError('');
      } catch (error) {
        setWorkflowError(error.message || 'Could not submit withdrawal request.');
      }
      return;
    }
    const request = {
      id: 'WD-' + Date.now(),
      driver: driverName,
      amount: Number(withdrawable.toFixed(2)),
      status: 'pending',
      bankDetails: { ...bankDetails },
      requestedAt: new Date().toISOString(),
    };
    const next = [...readDriverWithdrawalRequests(), request];
    saveDriverWithdrawalRequests(next);
    setWithdrawalRequests(next.filter((entry) => entry.driver === driverName));
  };
  const changeCompanion = async (nextId) => {
    const previous = companionDriverId;
    setCompanionDriverId(nextId);
    setWorkflowError('');
    if (!liveMode) {
      try {
        const companionByDriver = JSON.parse(localStorage.getItem('igo-driver-companion-v1') || '{}');
        companionByDriver[driverName] = nextId;
        localStorage.setItem('igo-driver-companion-v1', JSON.stringify(companionByDriver));
      } catch {}
      return;
    }
    setSavingCompanion(true);
    try {
      const saved = await saveDriverSettings({ companion_driver_id: nextId || null });
      setLiveDriverSettings(saved);
    } catch (error) {
      setCompanionDriverId(previous);
      setWorkflowError(error.message || 'Could not save the accompanying rider.');
    } finally {
      setSavingCompanion(false);
    }
  };
  const changeOnline = async () => {
    const next = !online;
    setOnline(next);
    if (liveMode) {
      try {
        const saved = await saveDriverSettings({ online: next, online_updated_at: new Date().toISOString() });
        setLiveDriverSettings(saved);
        setWorkflowError('');
      } catch (error) {
        setOnline(!next);
        setWorkflowError(error.message || 'Could not update online status.');
      }
      return;
    }
    try {
      const presence = JSON.parse(
        localStorage.getItem('igo-driver-presence-v1') || '{}'
      );
      presence[driverName] = {
        online: next,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('igo-driver-presence-v1', JSON.stringify(presence));
      window.dispatchEvent(new Event('igo-driver-presence'));
    } catch {}
  };
  useEffect(() => {
    if (liveMode) return undefined;
    const sync = () => {
      try {
        setRate(
          Number(
            JSON.parse(
              localStorage.getItem('igo-driver-share-percent-v1') || '{}'
            )[driverName] || 0
          )
        );
      } catch {
        setRate(0);
      }
    };
    window.addEventListener('igo-driver-rate', sync);
    return () => window.removeEventListener('igo-driver-rate', sync);
  }, [liveMode]);
  const scrollToTask = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const handleMetricKeyDown = (event, id) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      scrollToTask(id);
    }
  };
  const acceptSelected = () => {
    selected.forEach((id) => onUpdate(id, { driver: driverName, ...(companionDriverId ? { companionDriverId } : {}) }));
    setSelected([]);
  };
  const mapLink = (address) =>
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(address);
  const recordFailed = (p) => {
    if (!reasons[p.id]) return;
    onUpdate(p.id, {
      status: 'Failed Delivery',
      failureReason: reasons[p.id],
      returnedToGodown: false,
    });
  };
  const confirmBoatDelivery = (p) => {
    if (!proofs[p.id] || (p.codAmount != null && !codConfirmed[p.id])) return;
    onUpdate(p.id, {
      status: 'Delivered',
      proofPhoto: proofs[p.id],
      ...(companionForPackage(p) ? { companionDriverId: companionForPackage(p) } : {}),
      ...(p.codAmount != null ? { codCollectedAmount: Number(p.codAmount) } : {}),
    });
  };
  return (
    <div className="driver-dashboard">
      {liveMode && actorId && <RiderCashHandover actorId={actorId} packages={packages} />}
      {!liveMode && assigned.some((p) => p.codAmount != null && Number(p.codAmount) > 0) && <CodCollectionsDashboard packages={assigned} workspace="Driver" compact />}
      <div className="driver-banner">
        <div>
          <p className="driver-kicker">DRIVER WORKSPACE</p>
          <h2>Good day, {driverName.split(' ')[0]}</h2>
          <p>
            {online
              ? 'Available for delivery jobs.'
              : 'Go online to see and accept jobs.'}
          </p>
        </div>
        <button
          type="button"
          id="driver-availability-switch"
          className={`driver-availability-switch ${online ? 'is-online' : 'is-offline'}`}
          onClick={changeOnline}
          role="switch"
          aria-checked={online}
          aria-label={online ? 'Online, switch to go offline' : 'Offline, switch to go online'}
        >
          <span className="driver-availability-label">{online ? 'Online' : 'Offline'}</span>
          <span className="driver-switch-track" aria-hidden="true">
            <span className="driver-switch-thumb" />
          </span>
        </button>
      </div>
      <div className="driver-metrics">
        <article role="button" tabIndex={0} onClick={() => scrollToTask('driver-new-jobs')} onKeyDown={(event) => handleMetricKeyDown(event, 'driver-new-jobs')}>
          <span>New packages</span>
          <strong>{waiting.length}</strong>
          <small>Waiting for a driver</small>
        </article>
        <article role="button" tabIndex={0} onClick={() => scrollToTask('driver-my-route')} onKeyDown={(event) => handleMetricKeyDown(event, 'driver-my-route')}>
          <span>Assigned to me</span>
          <strong>{assigned.length}</strong>
          <small>My packages</small>
        </article>
        <article role="button" tabIndex={0} onClick={() => scrollToTask('driver-my-route')} onKeyDown={(event) => handleMetricKeyDown(event, 'driver-my-route')}>
          <span>To complete</span>
          <strong>{active.length}</strong>
          <small>Open tasks</small>
        </article>
        <article role="button" tabIndex={0} onClick={() => scrollToTask('driver-earnings')} onKeyDown={(event) => handleMetricKeyDown(event, 'driver-earnings')}>
          <span>Earned</span>
          <strong>MVR {earned.toFixed(2)}</strong>
          <small>Solo share · {rate}% · joint delivery is split equally</small>
        </article>
      </div>
      <section id="driver-new-jobs" className="driver-section">
        <div className="driver-section-heading">
          <div>
            <p className="driver-kicker">NEW JOBS</p>
            <h3>
              Available packages{' '}
              <span
                className="driver-notification-badge"
                aria-label={waiting.length + ' packages waiting'}
              >
                {waiting.length}
              </span>
            </h3>
          </div>
          <span className="driver-count">{waiting.length} waiting</span>
        </div>
        {!online && (
          <button
            type="button"
            className="notice driver-online-notice"
            onClick={() => document.getElementById('driver-availability-switch')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            aria-label="Go to the online control"
            style={{ display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer' }}
          >
            Go online to accept delivery jobs.
          </button>
        )}
        {waiting.length ? (
          <>
            <div className="driver-partner-grid" aria-label="New jobs by partner">
              {partnerGroups.map((group) => (
                <button
                  type="button"
                  key={group.id}
                  className={'driver-partner-tile' + (activePartner === group.id ? ' is-selected' : '')}
                  onClick={() => {
                    setActivePartner(activePartner === group.id ? '' : group.id);
                    setSelected([]);
                  }}
                  aria-pressed={activePartner === group.id}
                >
                  {group.logoUrl && <img className="driver-partner-logo" src={group.logoUrl} alt="" loading="lazy" />}
                  <span className="driver-partner-tile-name">{group.name}</span>
                  <span className="driver-partner-count" aria-label={group.packages.length + ' packages'}>{group.packages.length}</span>
                </button>
              ))}
            </div>
            <p className="driver-partner-filter-label">
              {activePartner ? 'Showing ' + (partnerGroups.find((group) => group.id === activePartner)?.name || 'partner') + ' jobs' : 'Select a partner to view available packages'}
            </p>
            <label className="driver-select-all">
              <input
                type="checkbox"
                checked={visibleWaiting.length > 0 && visibleWaiting.every((p) => selected.includes(p.id))}
                onChange={(e) =>
                  setSelected((current) =>
                    e.target.checked
                      ? [...new Set([...current, ...visibleWaiting.map((p) => p.id)])]
                      : current.filter((id) => !visibleWaiting.some((p) => p.id === id))
                  )
                }
              />
              <span>Select all packages</span>
            </label>
            <div className="driver-delivery-list">
            {visibleWaiting.map((p) => (
                <label
                  className="driver-delivery-card"
                  key={p.id}
                  style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}
                >
                  <input
                    type="checkbox"
                    disabled={!online}
                    checked={selected.includes(p.id)}
                    onChange={(e) =>
                      setSelected((current) =>
                        e.target.checked
                          ? [...current, p.id]
                          : current.filter((id) => id !== p.id)
                      )
                    }
                  />
                  <span>
                    <strong>
                      {p.id} · {p.customer}
                    </strong>
                    <br />
                    {p.area || 'Destination not recorded'} · Delivery fee MVR {p.fee}
                    {p.codAmount != null && <><br /><strong className="cod-status">COD · collect MVR {Number(p.codAmount).toFixed(2)}</strong></>}
                  </span>
                </label>
              ))}
            </div>
            <button
              type="button"
              className="driver-action"
              disabled={!online || !selected.length || savingCompanion}
              onClick={acceptSelected}
            >
              Accept {selected.length || ''} selected package
              {selected.length === 1 ? '' : 's'}
            </button>
          </>
        ) : (
          <p>No new packages right now.</p>
        )}
      </section>
      <section id="driver-my-route" className="driver-section">
        <div className="driver-section-heading">
          <div>
            <p className="driver-kicker">MY ROUTE</p>
            <h3>Assigned packages</h3>
          </div>
          <span className="driver-count">{active.length} active</span>
        </div>
        <div className="driver-companion-picker">
          <div>
            <strong>Riding with another rider?</strong>
            <p>Your selection stays for future deliveries until you change it.</p>
          </div>
          <label>Accompanying rider
            <select value={companionDriverId} disabled={savingCompanion} onChange={(event) => void changeCompanion(event.target.value)}>
              <option value="">Delivered alone</option>
              {driverRoster.map((rider) => <option key={rider.id} value={rider.id}>{rider.name}</option>)}
            </select>
          </label>
          {savingCompanion && <small role="status">Saving rider…</small>}
        </div>
        <div role="tablist" aria-label="Package trip stages" style={{ display: 'flex', gap: 8, margin: '12px 0', flexWrap: 'wrap' }}><button type="button" role="tab" aria-selected={routeTab === 'pickup'} className="secondary-btn" onClick={() => setRouteTab('pickup')}>Pickups ({pendingPickups.length})</button><button type="button" role="tab" aria-selected={routeTab === 'delivery'} className="secondary-btn" onClick={() => setRouteTab('delivery')}>Deliveries ({inDelivery.length})</button><button type="button" role="tab" aria-selected={routeTab === 'delivered'} className="secondary-btn" onClick={() => setRouteTab('delivered')}>Delivered ({delivered.length})</button></div>{routeTab === 'delivery' && pendingPickups.length > 0 && <button type="button" className="secondary-btn" onClick={() => setRouteTab('pickup')}>Return to pickups ({pendingPickups.length})</button>}{routeTab === 'pickup' && inDelivery.length > 0 && <button type="button" className="driver-action" onClick={() => setRouteTab('delivery')}>Start delivery run ({inDelivery.length})</button>}{deferredPending.length > 0 && <button type="button" className="secondary-btn" onClick={() => setDeferredPickupIds([])}>Restore {deferredPending.length} skipped package(s)</button>}{routeTab === 'delivery' && inDelivery.length > 0 && <p className="driver-collected-list-caption">Collected packages · tap a row to view delivery details and actions</p>}{routePackages.length ? (
          <div className={useCompactRouteList ? 'driver-collected-list' : 'driver-delivery-list'}>
            {routePackages.map((p) => (
              <RoutePackageRow className={useCompactRouteList ? 'driver-collected-row' : 'driver-delivery-card'} key={p.id}>
                {useCompactRouteList && (
                  <summary className="driver-collected-summary">
                    <span className="driver-collected-identity">
                      <span className="driver-collected-id">{p.id}</span>
                      <strong>{p.customer || 'Customer'}</strong>
                    </span>
                    <span className="driver-collected-destination">
                      {p.area === 'Boat' ? p.boatName || p.address || 'Boat destination' : p.address || p.area || 'Destination not recorded'}
                    </span>
                    {p.item && <span className="driver-collected-item"><strong>Package:</strong> {p.item}</span>}
                    <span className="driver-collected-meta">
                      <span>{p.partnerName || p.partner || 'Partner'}</span>
                      <span className={'driver-collected-status status-' + statusClass(p.status)}>{p.status}</span>
                      {p.codAmount != null && <strong className="driver-collected-cod">{p.codCollectedAt ? 'COD collected' : 'Collect COD'} · MVR {Number(p.codAmount).toFixed(2)}</strong>}
                    </span>
                    {typeof p.notes === 'string' && p.notes.trim() && <span className="driver-collected-note"><strong>Instructions:</strong> {p.notes.trim()}</span>}
                    <span className="driver-collected-chevron" aria-hidden="true">⌄</span>
                  </summary>
                )}
                <div className={useCompactRouteList ? 'driver-collected-expanded' : undefined}>
                {!useCompactRouteList && <div className="driver-delivery-top">
                  <div>
                    <span className="driver-package-id">{p.id}</span>
                    <h4>{p.customer}</h4>
                  </div>
                  <span className={'status status-' + statusClass(p.status)}>
                    {p.status}
                  </span>
                </div>}
                {p.status === 'Pending' ? <p className="driver-next-step" style={{ margin: '0 0 14px', padding: '10px 12px', borderRadius: 10, background: '#fff7d6', color: '#664f00', fontWeight: 700 }}><strong>Next step:</strong> Go to {p.partnerName || p.partner || 'the partner'} to collect this package.</p> : ['Picked Up', 'Out for Delivery'].includes(p.status) ? <p className="driver-next-step" style={{ margin: '0 0 14px', padding: '10px 12px', borderRadius: 10, background: '#eaf6ef', color: '#155b43', fontWeight: 700 }}><strong>Next step:</strong> Deliver to {p.area === 'Boat' ? p.boatName || p.address || 'the boat' : p.address || p.area || 'the customer address'}.</p> : null}
                {typeof p.notes === 'string' && p.notes.trim() && (
                  <section
                    className="driver-partner-instructions"
                    aria-label="Partner delivery instructions"
                    style={{
                      margin: '0 0 14px',
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: '#fff6d7',
                      border: '1px solid #e8cd73',
                      color: '#584716',
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: 5 }}>Delivery instructions</strong>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.notes.trim()}</p>
                  </section>
                )}
                <details className="driver-route-details"><summary>Partner &amp; delivery details</summary><div className="driver-delivery-details">
                  <section className="driver-stop-group" aria-label="Partner pickup">
                    <strong>Partner pickup</strong>
                    <span>{p.partnerName || p.partner || 'Partner'}{p.partnerPhone ? ' · ' + p.partnerPhone : ''}</span>
                    {p.partnerAddress && <span>{p.partnerAddress}</span>}
                    <div className="driver-stop-actions">
                      {p.partnerPhone && <a href={'tel:' + p.partnerPhone}>Call partner</a>}
                      {p.partnerAddress && (
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href={mapLink(p.partnerAddress)}
                        >
                          Navigate to pickup
                        </a>
                      )}
                    </div>
                  </section>
                  <section className="driver-stop-group" aria-label="Customer delivery">
                    <strong>Customer delivery</strong>
                    <span>{p.customer || 'Customer'}{p.phone ? ' · ' + p.phone : ''}</span>
                    {p.routeFrom && <small>Route: {p.routeFrom} → {p.area}</small>}
                    <span>
                      {p.area === 'Boat'
                        ? p.boatName || p.address || 'Boat address not recorded'
                        : p.address || p.area || 'Customer address not recorded'}
                    </span>
                    {!useCompactRouteList && p.item && <span><strong>Package:</strong> {p.item}</span>}
                    <div className="driver-stop-actions">
                      {p.phone && <a href={'tel:' + p.phone}>Call customer</a>}
                      {(p.address || p.area || p.boatName) && (
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href={mapLink(p.address || p.boatName || p.area)}
                        >
                          Navigate to customer
                        </a>
                      )}
                    </div>
                  </section>
                </div></details>
                {p.codAmount != null && <div className="cod-driver-alert" role="note">
                  <strong>{p.codCollectedAt ? 'COD collected' : 'CASH TO COLLECT'} · MVR {Number(p.codAmount).toFixed(2)}</strong>
                  <small>Customer payment for the partner. Separate from delivery fee MVR {p.fee}.</small>
                  {p.codCollectedAt && <small>Recorded {new Date(p.codCollectedAt).toLocaleString()}</small>}
                </div>}
                <div className="driver-delivery-footer">
                  <span>
                    {companionNameForPackage(p) ? `Your share · ${companionNameForPackage(p)}` : 'Your pay'}{' '}
                    <strong>
                      MVR {(((Number(p.fee) || 0) * rate) / (companionForPackage(p) ? 200 : 100)).toFixed(2)}
                    </strong>{' '}
                    <small>
                      ({companionForPackage(p) ? rate / 2 : rate}% of MVR {p.fee}{companionForPackage(p) ? ' · each rider' : ''})
                    </small>
                  </span>
                  {isPackageRider(p) && p.status === 'Pending' && (<><button type="button" className="driver-action" onClick={() => onUpdate(p.id, { status: 'Picked Up', pickedUpAt: new Date().toISOString() })}>Confirm package collected</button>{isPrimaryRider(p) && <button type="button" className="secondary-btn" onClick={() => setDeferredPickupIds((ids) => ids.includes(p.id) ? ids : [...ids, p.id])}>Leave for next trip</button>}</>)}
                  {isPackageRider(p) && p.status === 'Picked Up' && (
                    <button
                      type="button"
                      className="driver-action"
                      onClick={() =>
                        onUpdate(p.id, { status: 'Out for Delivery' })
                      }
                    >
                      Start delivery
                    </button>
                  )}
                  {isPackageRider(p) && p.status === 'Out for Delivery' && p.codAmount != null && (
                    <label className="cod-toggle cod-driver-confirm">
                      <input type="checkbox" checked={Boolean(codConfirmed[p.id])} onChange={event => setCodConfirmed(current => ({ ...current, [p.id]: event.target.checked }))} />
                      I collected MVR {Number(p.codAmount).toFixed(2)} cash from the customer
                    </label>
                  )}
                  {isPackageRider(p) && p.status === 'Out for Delivery' &&
                    (p.area === 'Boat' ? (
                      <div>
                        <label>
                          Proof of delivery image
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file && file.type.startsWith('image/')) {
                                const reader = new FileReader();
                                reader.onload = () =>
                                  setProofs((v) => ({
                                    ...v,
                                    [p.id]: reader.result,
                                  }));
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="driver-action"
                          disabled={!proofs[p.id] || (p.codAmount != null && !codConfirmed[p.id])}
                          onClick={() => confirmBoatDelivery(p)}
                        >
                          Deliver with proof
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="driver-action"
                        disabled={p.codAmount != null && !codConfirmed[p.id]}
                        onClick={() =>
                          onUpdate(p.id, {
                            status: 'Delivered',
                            deliveredAt: new Date().toISOString(),
                            ...(companionForPackage(p) ? { companionDriverId: companionForPackage(p) } : {}),
                            ...(p.codAmount != null ? { codCollectedAmount: Number(p.codAmount) } : {}),
                          })
                        }
                      >
                        Mark delivered
                      </button>
                    ))}
                  {isPackageRider(p) && p.status === 'Failed Delivery' && (
                    <button
                      type="button"
                      className="driver-action"
                      onClick={() =>
                        onUpdate(p.id, {
                          status: 'Returned to Godown',
                          driverReturnConfirmed: true,
                        })
                      }
                    >
                      Confirm returned to godown
                    </button>
                  )}
                  {!isPackageRider(p) && p.status !== 'Delivered' && <small>Shared delivery · the assigned rider or accompanying rider can update its status.</small>}
                </div>
                {['Pending', 'Picked Up', 'Out for Delivery'].includes(
                  p.status
                ) && (
                  <details className="driver-failed-attempt">
                    <summary>Last option · record failed attempt</summary>
                    <label>
                      Reason
                      <select
                        value={reasons[p.id] || ''}
                        onChange={(e) =>
                          setReasons((v) => ({ ...v, [p.id]: e.target.value }))
                        }
                      >
                        <option value="">Choose reason</option>
                        <option value="Customer did not answer after calling">
                          Customer did not answer after calling
                        </option>
                        <option value="Boat departed before arrival">
                          Boat departed
                        </option>
                        <option value="Other">Other</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={!reasons[p.id]}
                      onClick={() => recordFailed(p)}
                    >
                      Record attempt
                    </button>
                  </details>
                )}
                </div>
              </RoutePackageRow>
            ))}
          </div>
        ) : (
          <p>{routeTab === 'delivered' ? 'No delivered packages yet.' : routeTab === 'delivery' ? (pendingPickups.length || deferredPending.length ? 'No deliveries in this batch. Return to pickups when ready.' : 'No deliveries in progress.') : deferredPending.length ? 'No packages remain in this pickup run. Restore skipped packages to continue.' : 'No packages waiting for pickup.'}</p>
        )}
      </section>
      {inDelivery.length > 0 && <button type="button" className="driver-delivery-fab" aria-label={`Open deliveries, ${inDelivery.length} packages awaiting delivery`} title="Open pending deliveries" onClick={() => { setRouteTab('delivery'); document.getElementById('driver-my-route')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} style={{position:'fixed',right:16,bottom:82,zIndex:30,display:'flex',alignItems:'center',gap:9,padding:'10px 14px',border:'none',borderRadius:999,background:'#155b43',color:'#fff',boxShadow:'0 8px 24px rgba(0,0,0,.2)',fontWeight:700,cursor:'pointer'}}><span>Deliveries</span><span aria-hidden="true" style={{width:10,height:10,borderRadius:'50%',background:'#ef4444',boxShadow:'0 0 0 2px #155b43'}} /></button>}<section id="driver-earnings" className="driver-section">
        <div className="driver-section-heading">
          <div>
            <p className="driver-kicker">EARNINGS</p>
            <h3>Completed delivery earnings</h3>
          </div>
          <span className="driver-count">{delivered.length} delivered</span>
        </div>
        {delivered.length > 0 && (
          <details className="driver-earnings-history">
            <summary>Completed deliveries ({delivered.length})</summary>
            <div className="driver-delivery-list">
              {delivered.map((p) => (
                <article className="driver-delivery-card" key={p.id}>
                  <strong>{p.id} · {p.customer}</strong>
                  <span>Delivery fee MVR {p.fee} · {p.companionDriver ? `Joint delivery with ${p.companionDriver}` : 'Solo delivery'}</span>
                  <strong>MVR {earningsForPackage(p).toFixed(2)}</strong>
                </article>
              ))}
            </div>
          </details>
        )}
        <div className="driver-earnings-total">
          <span>Total earned</span>
          <strong>MVR {earned.toFixed(2)}</strong>
        </div>
        <div className="driver-withdrawal-request">
          <div>
            <strong>Available to withdraw: MVR {withdrawable.toFixed(2)}</strong>
            <p>
              {!hasBankDetails
                ? 'Add bank details in About before requesting.'
                : madeRequestToday
                ? 'One request per day. You can request again tomorrow.'
                : 'Finance or an admin must approve each request.'}
            </p>
          </div>
          <button
            type="button"
            className="driver-action"
            onClick={requestWithdrawal}
            disabled={withdrawable <= 0 || !hasBankDetails || madeRequestToday}
          >
            Request withdrawal
          </button>
        </div>
        {withdrawalRequests.length > 0 && (
          <div className="driver-withdrawal-history">
            <h4>Withdrawal requests</h4>
            {withdrawalRequests
              .slice()
              .sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt))
              .map((request) => (
                <p key={request.id}>
                  <span title={request.id}>{shortWithdrawalRequestId(request.id)}</span> · MVR {Number(request.amount).toFixed(2)} ·{' '}
                  <strong>{request.status}</strong>
                </p>
              ))}
          </div>
        )}
      </section>
      {workflowError && <p className="notice" role="alert">{workflowError}</p>}
      {!liveMode && <p className="driver-demo-note">Demo only. Status and presence are saved in this preview.</p>}
    </div>
  );
}

function DriverAbout({ driverName, liveMode = false }) {
  const [details, setDetails] = useState(() => readDriverBankDetails(driverName));
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  useEffect(() => {
    if (!liveMode) return undefined;
    let active = true;
    loadDriverSettings().then((row) => {
      if (active) setDetails({ bankName: row.bank_name || '', accountHolder: row.account_holder || '', accountNumber: row.account_number || '', branch: row.branch || '' });
    }).catch((error) => active && setSaveError(error.message || 'Could not load bank details.'));
    return () => { active = false; };
  }, [liveMode]);
  const update = (field, value) =>
    setDetails((current) => ({ ...current, [field]: value }));
  const submit = async (event) => {
    event.preventDefault();
    const clean = {
      bankName: String(details.bankName || '').trim(),
      accountHolder: String(details.accountHolder || '').trim(),
      accountNumber: String(details.accountNumber || '').trim(),
      branch: String(details.branch || '').trim(),
    };
    if (liveMode) {
      try {
        const row = await saveDriverSettings({ bank_name: clean.bankName, account_holder: clean.accountHolder, account_number: clean.accountNumber, branch: clean.branch });
        setDetails({ bankName: row.bank_name || '', accountHolder: row.account_holder || '', accountNumber: row.account_number || '', branch: row.branch || '' });
        setSaved(true); setSaveError('');
      } catch (error) { setSaveError(error.message || 'Could not save bank details.'); }
    } else {
      saveDriverBankDetails(driverName, clean);
      setDetails(clean);
      setSaved(true);
    }
  };
  return (
    <section className="driver-section driver-about">
      <p className="driver-kicker">DRIVER PROFILE</p>
      <h2>About</h2>
      <p>{driverName} · Bank details for approved withdrawals.</p>
      <form onSubmit={submit} className="driver-about-form">
        <label>Bank name<input required autoComplete="organization" value={details.bankName || ''} onChange={(event) => update('bankName', event.target.value)} /></label>
        <label>Account holder name<input required autoComplete="name" value={details.accountHolder || ''} onChange={(event) => update('accountHolder', event.target.value)} /></label>
        <label>Account number<input required autoComplete="off" inputMode="numeric" value={details.accountNumber || ''} onChange={(event) => update('accountNumber', event.target.value)} /></label>
        <label>Branch (optional)<input autoComplete="address-level2" value={details.branch || ''} onChange={(event) => update('branch', event.target.value)} /></label>
        <button type="submit" className="driver-action">Save bank details</button>
        {saved && <p role="status">Bank details saved {liveMode ? 'to your account.' : 'in this demo.'}</p>}
        {saveError && <p role="alert" className="notice">{saveError}</p>}
      </form>
      <p>These details are attached to withdrawal requests so finance can review the payment destination.</p>
    </section>
  );
}

function AccountsDashboard() {
  const accounts = [
    {
      name: 'Aminath Saeed',
      type: 'Partner',
      email: 'aminath@example.com',
      status: 'Pending',
    },
    {
      name: 'Ahmed Rasheed',
      type: 'Driver',
      email: 'ahmed@example.com',
      status: 'Pending',
    },
    {
      name: 'Ismail Nihad',
      type: 'Driver',
      email: 'ismail@example.com',
      status: 'Approved',
    },
    {
      name: 'Fathimath Shifa',
      type: 'Partner',
      email: 'fathimath@example.com',
      status: 'Rejected',
    },
    {
      name: 'Hassan Ali',
      type: 'Driver',
      email: 'hassan@example.com',
      status: 'Suspended',
    },
  ];
  const [filter, setFilter] = useState('All accounts');
  const visible =
    filter === 'All accounts'
      ? accounts
      : accounts.filter((account) => account.status === filter);
  return (
    <section className="accounts-dashboard" style={{ padding: 24 }}>
      <p className="approval-kicker">ADMIN WORKSPACE · DEMO</p>
      <h2>Accounts</h2>
      <p>Review account types and operational access status.</p>
      <div className="notice">
        Sample data only. This screen does not read or change live Supabase
        accounts.
      </div>
      <div
        style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0' }}
      >
        {['All accounts', 'Pending', 'Approved', 'Rejected', 'Suspended'].map(
          (status) => (
            <button
              key={status}
              className={
                filter === status ? 'primary-button' : 'secondary-button'
              }
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          )
        )}
      </div>
      <div className="accounts-list">
        {visible.map((account) => (
          <article
            key={account.email}
            className="application-card"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 16,
              alignItems: 'center',
              padding: 16,
              marginBottom: 10,
            }}
          >
            <div>
              <strong>{account.name}</strong>
              <div>{account.email}</div>
              <small>{account.type} account</small>
            </div>
            <span className="status-pill">{account.status}</span>
          </article>
        ))}
        {visible.length === 0 && <p>No accounts in this status.</p>}
      </div>
    </section>
  );
}

function SuperadminUserManagement() {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    const [{ data, error: loadError }, { data: emailRows, error: emailError }] = await Promise.all([
      supabase.from('profiles').select('id, full_name, phone, role, created_at').order('created_at', { ascending: false }),
      supabase.rpc('list_igo_account_contact_emails'),
    ]);
    if (loadError) setError(loadError.message);
    else if (emailError) setError(emailError.message);
    else {
      const emailByUserId = new Map((emailRows || []).map((row) => [row.user_id, row.email || '']));
      setUsers((data || []).map((item) => ({ ...item, email: emailByUserId.get(item.id) || '' })));
    }
    setLoading(false);
  };

  const toggleUsers = async () => {
    if (!open) await loadUsers();
    setOpen(!open);
  };

  return (
    <section className="profile-user-management" style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid #e5e7eb' }}>
      <h3>User management</h3>
      <p>View registered admin, partner, and driver accounts.</p>
      <button type="button" className="secondary-btn" onClick={toggleUsers}>
        {open ? 'Hide users' : 'View users'}
      </button>
      {open && (
        <div style={{ marginTop: '1rem' }}>
          {loading && <p>Loading users…</p>}
          {error && <p role="alert">Could not load users: {error}</p>}
          {!loading && !error && users.length === 0 && <p>No user profiles found.</p>}
          {!loading && !error && users.map((item) => (
            <article key={item.id} style={{ padding: '0.85rem 0', borderBottom: '1px solid #e5e7eb' }}>
              <strong>{item.full_name || 'Name not provided'}</strong>
              <p style={{ margin: '0.3rem 0 0', color: '#64748b' }}>{item.role}</p>
              <p style={{ margin: '0.3rem 0 0', color: '#64748b', overflowWrap: 'anywhere' }}>Email: {item.email || 'Not provided'}</p>
              <p style={{ margin: '0.3rem 0 0', color: '#64748b' }}>Phone: {item.phone || 'Not provided'}</p>
              <small style={{ color: '#64748b' }}>Account ID: {item.id}</small>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function SuperadminUserManagementAccess() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.rpc('is_igo_superadmin').then(({ data }) => { if (active) setAllowed(data === true); });
    return () => { active = false; };
  }, []);
  return allowed ? <SuperadminUserManagementPanel /> : null;
}

function SuperadminUserManagementPanel() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showInviteForm, setShowInviteForm] = useState(false);

  const inviteUser = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setMessage('');
    setError('');
    const { data, error: inviteError } = await supabase.functions.invoke('igo-invite-user', {
      body: {
        full_name: String(values.get('full_name') || '').trim(),
        email: String(values.get('email') || '').trim(),
        phone: String(values.get('phone') || '').trim(),
        role: String(values.get('role') || ''),
        business_name: String(values.get('business_name') || '').trim(),
        address: String(values.get('address') || '').trim(),
      },
    });
    if (inviteError) setError(inviteError.message);
    else {
      let inviterAuditMessage = '';
      if (String(values.get('role') || '') === 'admin') {
        const { error: auditError } = await supabase.rpc('record_igo_admin_inviter', {
          p_invited_email: String(data.email || values.get('email') || '').trim(),
        });
        inviterAuditMessage = auditError
          ? ' Inviter tracking could not be saved: ' + auditError.message
          : ' The admin invitation is recorded under the signed-in admin.';
      }
      setMessage('Invitation sent to ' + data.email + '. ' + (data.approval_status === 'pending' ? 'The account will need admin approval.' : 'The admin account is ready after the invite is accepted.') + inviterAuditMessage);
      form.reset();
      setShowInviteForm(false);
    }
    setBusy(false);
  };

  return (
    <section className="profile-user-management" style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid #e5e7eb' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>User management</h3>
        <button
          type="button"
          className="secondary-btn"
          onClick={() => setShowInviteForm((visible) => !visible)}
          aria-expanded={showInviteForm}
          aria-controls="superadmin-invite-form"
        >{showInviteForm ? 'Close form' : 'Add user manually'}</button>
      </div>
      <p style={{ margin: '0.5rem 0 0', color: '#64748b' }}>
        Use manual invites mainly to create admin accounts or handle exceptions. Partners and riders should normally apply through the usual application process.
      </p>
      {showInviteForm && (
        <div style={{ marginTop: '0.75rem' }}>
          <p>Create an account and send an invitation. Partner and rider accounts still need admin approval.</p>
          <form id="superadmin-invite-form" onSubmit={inviteUser} style={{ display: 'grid', gap: '0.75rem', maxWidth: '36rem' }}>
            <label>Full name<input name="full_name" required /></label>
            <label>Email<input name="email" type="email" required /></label>
            <label>Phone *<input name="phone" type="tel" autoComplete="tel" required /></label>
            <label>Account type<select name="role" defaultValue="partner"><option value="partner">Partner</option><option value="driver">Driver</option><option value="admin">Admin</option></select></label>
            <label>Partner business name<input name="business_name" /></label>
            <label>Partner address<input name="address" /></label>
            <button type="submit" className="secondary-btn" disabled={busy}>{busy ? 'Sending invitation…' : 'Create account and invite'}</button>
          </form>
        </div>
      )}
      {message && <p role="status" className="notice">{message}</p>}
      {error && <p role="alert" className="notice">{error}</p>}
    </section>
  );
}

function PendingIgoUserApprovals() {
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadPendingUsers = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    const { data, error: loadError } = await supabase.rpc('list_pending_igo_user_approvals');
    if (loadError) setError(loadError.message);
    else setPendingUsers(data || []);
    if (showLoading) setLoading(false);
  };

  useEffect(() => {
    let active = true;
    let refreshing = false;
    const refreshQuietly = async () => {
      if (!active || refreshing || document.visibilityState !== 'visible') return;
      refreshing = true;
      try { await loadPendingUsers(false); } finally { refreshing = false; }
    };
    void loadPendingUsers();
    const interval = window.setInterval(refreshQuietly, 15000);
    window.addEventListener('focus', refreshQuietly);
    document.addEventListener('visibilitychange', refreshQuietly);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshQuietly);
      document.removeEventListener('visibilitychange', refreshQuietly);
    };
  }, []);

  const reviewUser = async (user, decision) => {
    setBusyId(user.user_id);
    setError('');
    setMessage('');
    const { error: reviewError } = await supabase.rpc('review_pending_igo_user_approval', {
      p_user_id: user.user_id,
      p_decision: decision,
    });
    if (reviewError) setError(reviewError.message);
    else {
      setMessage((user.full_name || user.email) + ' was ' + decision + '.');
      await loadPendingUsers();
    }
    setBusyId('');
  };

  return (
    <section className="card" style={{ marginBottom: '1.25rem' }}>
      <div className="ops-heading">
        <div>
          <h2>Pending user approvals</h2>
          <p>{pendingUsers.length} partner or driver accounts waiting for review.</p>
        </div>
        <button type="button" className="secondary-btn" onClick={loadPendingUsers} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
      </div>
      {error && <p role="alert" className="notice">{error}</p>}
      {message && <p role="status" className="notice">{message}</p>}
      {!loading && pendingUsers.length === 0 && !error && <p>No users are waiting for approval.</p>}
      {pendingUsers.map((item) => (
        <article key={item.user_id} style={{ padding: '0.9rem 0', borderTop: '1px solid #e5e7eb' }}>
          <strong>{item.full_name || item.email}</strong>
          <p style={{ margin: '0.3rem 0', color: '#64748b' }}>{item.role} · {item.email} · Pending approval</p>
          <p style={{ margin: '0.3rem 0', color: '#64748b' }}>{item.phone || 'No phone number'}{item.account_name ? ' · ' + item.account_name : ''}{item.address ? ' · ' + item.address : ''}</p>
          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.65rem' }}>
            <button type="button" className="primary-btn" onClick={() => reviewUser(item, 'approved')} disabled={busyId === item.user_id}>{busyId === item.user_id ? 'Saving…' : 'Approve'}</button>
            <button type="button" className="secondary-btn" onClick={() => reviewUser(item, 'rejected')} disabled={busyId === item.user_id}>Reject</button>
          </div>
        </article>
      ))}
    </section>
  );
}

function ProfileChangeRequests({ profile, user, workspace, setNotice }) {
  const [requests, setRequests] = useState([]);
  const [accountDetails, setAccountDetails] = useState(null);
  const [accountNames, setAccountNames] = useState({});
  const [field, setField] = useState('phone');
  const [requestedValue, setRequestedValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isAdmin = profile?.role === 'admin';
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [adminProfiles, setAdminProfiles] = useState([]);

  const refreshRequests = async () => {
    if (!profile || !user) return;
    let query = supabase.from('profile_change_requests').select('*').order('requested_at', { ascending: false });
    if (!isAdmin) query = query.eq('user_id', user.id);
    const { data, error: requestError } = await query;
    if (requestError) { setError(requestError.message); return; }
    if (isAdmin) {
      const { data: elevated } = await supabase.rpc('is_igo_superadmin');
      const allowedSuperadmin = elevated === true;
      setIsSuperadmin(allowedSuperadmin);
      if (allowedSuperadmin) {
        const { data: admins } = await supabase.from('profiles').select('id,full_name,phone,role').eq('role', 'admin').order('full_name');
        setAdminProfiles(admins || []);
      }
    }
    const rows = data || [];
    setRequests(rows);
    if (isAdmin && rows.length) {
      const ids = [...new Set(rows.map((row) => row.user_id))];
      const { data: profiles } = await supabase.from('profiles').select('id,full_name,phone,role').in('id', ids);
      setAccountNames(Object.fromEntries((profiles || []).map((item) => [item.id, item])));
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      await refreshRequests();
      if (!active || !profile || !user) return;
      if (profile.role === 'partner') {
        const { data } = await supabase.from('partners').select('name,contact_name,phone,email,address').eq('owner_id', user.id).maybeSingle();
        if (active) setAccountDetails(data || null);
      } else if (profile.role === 'driver') {
        const { data } = await supabase.from('drivers').select('name,phone').eq('user_id', user.id).maybeSingle();
        if (active) setAccountDetails(data || null);
      }
    };
    load();
    return () => { active = false; };
  }, [profile?.id, user?.id, isAdmin]);

  const submitRequest = async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    const { error: submitError } = await supabase.rpc('submit_profile_change_request', { p_field_name: field, p_requested_value: requestedValue.trim() });
    setBusy(false);
    if (submitError) { setError(submitError.message); return; }
    setRequestedValue('');
    setNotice('Change request sent to an admin for review.');
    await refreshRequests();
  };

  const reviewRequest = async (request, decision) => {
    setBusy(true); setError('');
    const { error: reviewError } = await supabase.rpc('review_profile_change_request', { p_request_id: request.id, p_decision: decision, p_note: null });
    setBusy(false);
    if (reviewError) { setError(reviewError.message); return; }
    setNotice(decision === 'approved' ? 'Profile change approved.' : 'Profile change rejected.');
    await refreshRequests();
  };

  const saveAdminProfile = async (event, profileId) => {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const { error: saveError } = await supabase.rpc('superadmin_update_admin_profile', { p_user_id: profileId, p_full_name: String(form.get('full_name') || '').trim(), p_phone: String(form.get('phone') || '').trim() });
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setNotice('Admin profile updated by superadmin.');
    await refreshRequests();
  };

  const approvedEmailRequest = requests.find((request) => request.field_name === 'email' && request.status === 'approved' && request.requested_value.toLowerCase() !== (user?.email || '').toLowerCase());
  const confirmApprovedEmail = async () => {
    setBusy(true); setError('');
    const { error: emailError } = await supabase.auth.updateUser({ email: approvedEmailRequest.requested_value });
    setBusy(false);
    if (emailError) { setError(emailError.message); return; }
    setNotice('Email approved. Follow the verification link sent to the new address to finish the change.');
  };

  return <section className="profile-change-area">
    {!isAdmin && <>
      <h3>Registration details</h3>
      <dl className="profile-registration-details">
        <div><dt>Name</dt><dd>{profile?.full_name || accountDetails?.contact_name || accountDetails?.name || 'Not provided'}</dd></div>
        {profile?.role === 'partner' && <div><dt>Business</dt><dd>{accountDetails?.name || 'Not provided'}</dd></div>}
        <div><dt>Phone</dt><dd>{profile?.phone || accountDetails?.phone || 'Not provided'}</dd></div>
        <div><dt>Login email</dt><dd>{user?.email || 'Not provided'}</dd></div>
        {profile?.role === 'partner' && <div><dt>Business email</dt><dd>{accountDetails?.email || 'Not provided'}</dd></div>}
        {profile?.role === 'partner' && <div><dt>Registered address</dt><dd>{accountDetails?.address || 'Not provided'}</dd></div>}
      </dl>
      <h3>Request a change</h3>
      <p>Name changes can be approved once. Phone and email changes are reviewed by an admin before they take effect.</p>
      <form onSubmit={submitRequest} className="profile-change-form">
        <label>Detail<select value={field} onChange={(event) => setField(event.target.value)}><option value="phone">Phone number</option><option value="email">Login email</option></select></label>
        <label>New value<input required value={requestedValue} onChange={(event) => setRequestedValue(event.target.value)} type={field === 'email' ? 'email' : 'tel'} /></label>
        <button type="submit" className="secondary-btn" disabled={busy}>{busy ? 'Sending…' : 'Request change'}</button>
      </form>
      {approvedEmailRequest && <button type="button" className="secondary-btn" disabled={busy} onClick={confirmApprovedEmail}>Confirm approved email change</button>}
    </>}
    {isAdmin && <>
      <h3>Admin profile</h3><p>Admin profile details are read-only. Only a designated superadmin may change an admin account.</p>
      {isSuperadmin && <><h3>Admin profile management</h3>{adminProfiles.map((item) => <form className="profile-change-form" key={item.id} onSubmit={(event) => saveAdminProfile(event, item.id)}><strong>{item.full_name || item.id}</strong><label>Name<input name="full_name" defaultValue={item.full_name || ''} required /></label><label>Phone<input name="phone" defaultValue={item.phone || ''} /></label><button type="submit" className="secondary-btn" disabled={busy}>{busy ? 'Saving…' : 'Save admin profile'}</button></form>)}</>}
      
      
      <h3>Partner and driver change requests</h3>
    </>}
    {error && <p role="alert" className="notice">{error}</p>}
    <div className="profile-change-list">
      {requests.length === 0 ? <p>{isAdmin ? 'No profile change requests.' : 'No change requests yet.'}</p> : requests.map((request) => <article className="profile-change-row" key={request.id}>
        <div><strong>{isAdmin ? (accountNames[request.user_id]?.full_name || request.user_id) : request.field_name.replace('_', ' ')}</strong>{isAdmin && <span> · {accountNames[request.user_id]?.role || 'account'} · {request.field_name.replace('_', ' ')}</span>}
          <p>{request.current_value || 'Not provided'} → <strong>{request.requested_value}</strong></p>
          <span className={'status status-' + request.status}>{request.status} · {new Date(request.requested_at).toLocaleDateString()}</span>
        </div>
        {isAdmin && request.status === 'pending' && <div className="profile-change-actions"><button type="button" className="secondary-btn" disabled={busy} onClick={() => reviewRequest(request, 'approved')}>Approve</button><button type="button" className="secondary-btn" disabled={busy} onClick={() => reviewRequest(request, 'rejected')}>Reject</button></div>}
      </article>)}
    </div>
  </section>;
}

function NotificationCenter({ onNavigate, currentPage, workspace }) {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  // Also dismiss the panel if navigation changes through history or another control.
  useEffect(() => { setOpen(false); }, [currentPage]);
  const [error, setError] = useState('');
  const [telegramConnection, setTelegramConnection] = useState(undefined);
  const [telegramLink, setTelegramLink] = useState('');
  const [telegramSetupOpen, setTelegramSetupOpen] = useState(false);
  const [telegramBusy, setTelegramBusy] = useState(false);
  const [telegramMessage, setTelegramMessage] = useState('');
  const notificationCenterRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (!notificationCenterRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);
  useEffect(() => {
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (!active || refreshing || document.visibilityState !== 'visible') return;
      refreshing = true;
      try {
        const rows = await loadNotifications(workspace);
        if (active) { setNotifications(rows); setError(''); }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Could not load notifications.');
      } finally { refreshing = false; }
    };
    const refreshOnResume = () => { if (document.visibilityState === 'visible') void refresh(); };
    void refresh();
    const interval = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refreshOnResume);
    document.addEventListener('visibilitychange', refreshOnResume);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshOnResume);
      document.removeEventListener('visibilitychange', refreshOnResume);
    };
  }, []);
  const refreshTelegramConnection = async () => {
    try {
      const connection = await loadTelegramConnection();
      setTelegramConnection(connection || null);
      setTelegramMessage('');
      return connection || null;
    } catch (connectionError) {
      setTelegramMessage(connectionError.message || 'Could not load Telegram connection.');
      return null;
    }
  };
  useEffect(() => {
    if (!open) return undefined;
    void refreshTelegramConnection();
    return undefined;
  }, [open]);
  const startTelegramLink = async () => {
    setTelegramBusy(true);
    setTelegramMessage('');
    setTelegramLink('');
    setTelegramSetupOpen(true);
    try {
      const url = await createTelegramLink();
      setTelegramLink(url);
      setTelegramMessage('This secure link expires in 10 minutes. Open it in Telegram, then return here.');
    } catch (linkError) {
      setTelegramMessage(linkError.message || 'Could not create a Telegram link.');
    } finally {
      setTelegramBusy(false);
    }
  };
  const stopTelegramLink = async (confirmed = false) => {
    if (!confirmed && !window.confirm('Turn off Telegram notifications?')) return;
    setTelegramBusy(true);
    setTelegramMessage('');
    try {
      await disconnectTelegram();
      setTelegramConnection(null);
      setTelegramLink('');
      setTelegramSetupOpen(false);
      setTelegramMessage('Telegram notifications turned off.');
    } catch (disconnectError) {
      setTelegramMessage(disconnectError.message || 'Could not disconnect Telegram.');
    } finally {
      setTelegramBusy(false);
    }
  };
  const toggleTelegramNotifications = async () => {
    if (telegramConnection) {
      await stopTelegramLink();
      return;
    }
    setTelegramSetupOpen(true);
    await startTelegramLink();
  };
  const markRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((rows) => rows.map((row) => row.id === id ? { ...row, read: true } : row));
    } catch (markError) { setError(markError.message || 'Could not update notification.'); }
  };
  const handleNotificationClick = (item) => {
    void markRead(item.id);
    setOpen(false);
    onNavigate?.(item);
  };
  const unread = notifications.filter((item) => !item.read).length;
  return (
    <div ref={notificationCenterRef} className="notification-center" style={{ position: 'relative' }}>
      <button type="button" className="notification-icon-button" aria-label={"Notifications" + (unread > 0 ? ", " + unread + " unread" : "")} title="Notifications" onClick={() => setOpen((value) => !value)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unread > 0 && <span className="notification-count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && <section className="notification-panel" style={{ position: 'fixed', zIndex: 1000, right: 12, top: 'calc(env(safe-area-inset-top, 0px) + 68px)', width: 'min(360px, calc(100vw - 24px))', maxHeight: 'min(70vh, 420px)', overflowY: 'auto', background: localStorage.getItem('igo-theme') === 'night' ? '#1e293b' : '#fff', color: localStorage.getItem('igo-theme') === 'night' ? '#f3f4f6' : '#111827', border: `1px solid ${localStorage.getItem('igo-theme') === 'night' ? '#334155' : '#ddd'}`, borderRadius: 12, padding: 14, boxShadow: '0 8px 24px #0002' }}>
        <h3 style={{ marginTop: 0 }}>Notifications</h3>
        {error && <p role="alert">{error}</p>}
        <section className="telegram-alert-settings" aria-label="Telegram notification settings">
          <div className="telegram-notification-toggle-row">
            <label htmlFor="telegram-notifications-switch">Telegram notifications</label>
            <button
              id="telegram-notifications-switch"
              type="button"
              role="switch"
              aria-checked={Boolean(telegramConnection)}
              className="telegram-notification-switch"
              onClick={toggleTelegramNotifications}
              disabled={telegramBusy}
            >
              <span className="telegram-notification-switch-thumb" />
            </button>
          </div>
          {telegramSetupOpen && !telegramConnection && (
            <div className="telegram-notification-setup">
              {telegramBusy ? <p role="status">Opening Telegram setup…</p> : telegramLink ? <>
                <a href={telegramLink} target="_blank" rel="noreferrer">Open Telegram to connect</a>
                <button type="button" className="secondary-btn" onClick={() => void refreshTelegramConnection()} disabled={telegramBusy}>Check connection</button>
              </> : <button type="button" className="secondary-btn" onClick={startTelegramLink} disabled={telegramBusy}>Start Telegram setup</button>}
            </div>
          )}
          {telegramMessage && <p role="status">{telegramMessage}</p>}
        </section>
        {notifications.length ? notifications.map((item) => <article key={item.id} style={{ borderTop: '1px solid #eee', padding: '10px 0' }}>
          <button type="button" className="notification-item" onClick={() => handleNotificationClick(item)} style={{ display: 'block', width: '100%', background: 'transparent', border: 0, color: 'inherit', textAlign: 'left', font: 'inherit', padding: '6px 0', cursor: 'pointer' }}>
            <strong>{item.title}</strong><span style={{ display: 'block', margin: '4px 0' }}>{item.message}</span>
          <small>{new Date(item.created_at).toLocaleString()}</small>
          </button>
          {!item.read && <button type="button" className="secondary-btn" onClick={() => markRead(item.id)}>Mark read</button>}
        </article>) : <p>No notifications.</p>}
      </section>}
    </div>
  );
}

function ManualNotificationsManagement() {
  const [recipients, setRecipients] = useState([]);
  const [history, setHistory] = useState([]);
  const [scope, setScope] = useState('all');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [channels, setChannels] = useState(['in_app', 'telegram']);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expandedBatch, setExpandedBatch] = useState(null);

  const refreshHistory = async () => {
    const rows = await loadManualNotificationHistory();
    setHistory(rows);
  };
  useEffect(() => {
    let active = true;
    Promise.all([loadManualNotificationRecipients(), loadManualNotificationHistory()])
      .then(([userRows, historyRows]) => {
        if (!active) return;
        setRecipients(userRows);
        setHistory(historyRows);
        setError('');
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Could not load notification tools.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleRecipients = recipients.filter((user) => {
    const query = search.trim().toLowerCase();
    return !query || [user.display_name, user.email, user.role].some((value) => String(value || '').toLowerCase().includes(query));
  });
  const targetCount = scope === 'selected'
    ? selectedUsers.length
    : scope === 'all'
      ? recipients.length
      : recipients.filter((user) => user.role === scope).length;
  const toggleChannel = (channel) => setChannels((current) => current.includes(channel)
    ? current.filter((value) => value !== channel)
    : [...current, channel]);
  const toggleRecipient = (userId) => setSelectedUsers((current) => current.includes(userId)
    ? current.filter((value) => value !== userId)
    : [...current, userId]);

  const send = async (event) => {
    event.preventDefault();
    if (!channels.length || !targetCount || !title.trim() || !message.trim()) return;
    const audienceLabel = scope === 'all' ? 'all users' : scope === 'selected' ? `${selectedUsers.length} selected users` : `all ${scope}s`;
    if (!window.confirm(`Send this notification to ${audienceLabel}?`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await sendManualNotification({
        title,
        message,
        scope,
        userIds: scope === 'selected' ? selectedUsers : [],
        channels,
      });
      setNotice(`Sent to ${result.recipient_count || targetCount} users. Telegram: ${result.telegram_sent || 0} sent, ${result.telegram_failed || 0} failed, ${result.telegram_not_connected || 0} not connected.`);
      setTitle('');
      setMessage('');
      setSelectedUsers([]);
      await refreshHistory();
    } catch (sendError) {
      setError(sendError.message || 'Could not send notification.');
    } finally {
      setBusy(false);
    }
  };

  const retry = async (batch) => {
    if (!window.confirm('Retry Telegram delivery for failed or pending recipients?')) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await retryManualNotification(batch.batch_id);
      setNotice(`Telegram retry complete. ${result.telegram_sent || 0} sent, ${result.telegram_failed || 0} failed, ${result.telegram_not_connected || 0} not connected.`);
      await refreshHistory();
    } catch (retryError) {
      setError(retryError.message || 'Could not retry Telegram delivery.');
    } finally {
      setBusy(false);
    }
  };

  const scopeLabels = { all: 'All users', partner: 'Partners', driver: 'Drivers', staff: 'Staff', admin: 'Admins', selected: 'Selected users' };
  return (
    <section className="manual-notifications-page" aria-label="Send notifications">
      <header>
        <p className="eyebrow">ADMIN WORKSPACE</p>
        <h2>Send notifications</h2>
        <p>Create an in-site notification and optionally send it to linked Telegram accounts.</p>
      </header>
      {error && <p className="manual-notification-error" role="alert">{error}</p>}
      {notice && <p className="manual-notification-notice" role="status">{notice}</p>}
      {loading ? <p>Loading notification tools…</p> : (
        <>
          <form className="manual-notification-form" onSubmit={send}>
            <label>
              Recipients
              <select value={scope} onChange={(event) => { setScope(event.target.value); setSelectedUsers([]); }}>
                <option value="all">All users ({recipients.length})</option>
                <option value="partner">Partners ({recipients.filter((user) => user.role === 'partner').length})</option>
                <option value="driver">Drivers ({recipients.filter((user) => user.role === 'driver').length})</option>
                <option value="staff">Staff ({recipients.filter((user) => user.role === 'staff').length})</option>
                <option value="admin">Admins ({recipients.filter((user) => user.role === 'admin').length})</option>
                <option value="selected">Choose users…</option>
              </select>
            </label>
            {scope === 'selected' && (
              <div className="manual-notification-recipient-picker">
                <label>
                  Find a user
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, or role" />
                </label>
                <div className="manual-notification-user-list">
                  {visibleRecipients.map((user) => (
                    <label key={user.user_id} className="manual-notification-user">
                      <input type="checkbox" checked={selectedUsers.includes(user.user_id)} onChange={() => toggleRecipient(user.user_id)} />
                      <span><strong>{user.display_name}</strong><small>{user.email} · {user.role}</small></span>
                    </label>
                  ))}
                  {!visibleRecipients.length && <p>No matching accounts.</p>}
                </div>
                <small>{selectedUsers.length} selected</small>
              </div>
            )}
            <label>
              Title
              <input value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} required placeholder="Notification title" />
            </label>
            <label>
              Message
              <textarea value={message} maxLength={2000} onChange={(event) => setMessage(event.target.value)} required rows={4} placeholder="Write your message" />
              <small>{message.length}/2000</small>
            </label>
            <fieldset className="manual-notification-channels">
              <legend>Send through</legend>
              <label><input type="checkbox" checked={channels.includes('in_app')} onChange={() => toggleChannel('in_app')} /> In-site notifications</label>
              <label><input type="checkbox" checked={channels.includes('telegram')} onChange={() => toggleChannel('telegram')} /> Telegram for users who connected it</label>
            </fieldset>
            <section className="manual-notification-preview">
              <h3>Preview · {targetCount} {targetCount === 1 ? 'recipient' : 'recipients'}</h3>
              <strong>{title.trim() || 'Notification title'}</strong>
              <p>{message.trim() || 'Your message will appear here.'}</p>
              <small>{channels.map((channel) => channel === 'in_app' ? 'In-site' : 'Telegram').join(' + ') || 'Choose a delivery method'}</small>
            </section>
            <button type="submit" className="primary-btn" disabled={busy || !targetCount || !channels.length || !title.trim() || !message.trim()}>
              {busy ? 'Sending…' : 'Send notification'}
            </button>
          </form>

          <section className="manual-notification-history">
            <div className="manual-notification-history-heading">
              <h2>Recent sends</h2>
              <button type="button" className="secondary-btn" onClick={() => refreshHistory().catch((loadError) => setError(loadError.message))} disabled={busy}>Refresh</button>
            </div>
            {history.length ? history.map((batch) => (
              <article key={batch.batch_id} className="manual-notification-batch">
                <div className="manual-notification-batch-summary">
                  <div>
                    <strong>{batch.title}</strong>
                    <small>{new Date(batch.created_at).toLocaleString()} · {scopeLabels[batch.recipient_scope] || batch.recipient_scope} · {batch.recipient_count} recipients</small>
                  </div>
                  <button type="button" className="secondary-btn" onClick={() => setExpandedBatch((current) => current === batch.batch_id ? null : batch.batch_id)}>
                    {expandedBatch === batch.batch_id ? 'Hide details' : 'Details'}
                  </button>
                </div>
                <p>{batch.message}</p>
                <small>
                  In-site {batch.in_app_delivered}/{batch.recipient_count}
                  {batch.channels.includes('telegram') && ` · Telegram: ${batch.telegram_sent} sent, ${batch.telegram_failed} failed, ${batch.telegram_not_connected} not connected, ${batch.telegram_pending} pending`}
                </small>
                {(batch.telegram_failed > 0 || batch.telegram_pending > 0) && (
                  <button type="button" className="secondary-btn" onClick={() => void retry(batch)} disabled={busy}>Retry Telegram delivery</button>
                )}
                {expandedBatch === batch.batch_id && (
                  <div className="manual-notification-delivery-list">
                    {batch.recipients.map((recipient) => (
                      <div key={recipient.user_id || recipient.display_name}>
                        <span><strong>{recipient.display_name}</strong><small>{recipient.email} · {recipient.role}</small></span>
                        <small>In-site: {recipient.in_app_status === 'delivered' ? 'sent' : 'not selected'} · Telegram: {recipient.telegram_status.replaceAll('_', ' ')}</small>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            )) : <p>No manual notifications sent yet.</p>}
          </section>
        </>
      )}
    </section>
  );
}

const PARTNER_INVOICE_TABS = [
  ['summary', 'Summary'], ['invoices', 'Invoices'], ['payments', 'Payments'],
];

function isWorkspaceAccessError(error) {
  return [401, 403].includes(Number(error?.status)) ||
    ['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(error?.code);
}

function FinanceManagement({ packages = [], workspace = 'Admin', liveMode = false, mode = 'management', isSuperadmin = false, showCod = workspace === 'Admin', initialTab, focusHeading, sectionOnly, invoiceFilter, staffUser, staffProfile,
  partnerInvoiceTab, onPartnerInvoiceTabChange, partnerInvoiceSummary, partnerInvoicePaymentExtra }) {
  const staffRoles = staffProfile?.staffAssignments || [];
  const canRequestStaffPayment = isSuperadmin || staffRoles.some((item) => ['department_requester', 'operations_manager'].includes(item.role));
  const canViewStaffPaymentStatus = isSuperadmin || /(^|\\s)nadhih($|\\s)/i.test(String(staffProfile?.full_name || '').trim());
  const financeTabs = workspace === 'Admin'
    ? ['Invoices', 'Driver withdrawals', 'Expenses', 'Day-end', ...(canRequestStaffPayment ? ['Request payment'] : []), ...(canViewStaffPaymentStatus ? ['Payment status'] : []), 'Settings']
    : ['Invoices', 'Expenses', 'Reports', 'Settings'];
  const [activeFinanceTab, setActiveFinanceTab] = useState(() => {
    if(initialTab && financeTabs.includes(initialTab))return initialTab;
    try {
      const savedTab = window.sessionStorage.getItem('igo-finance-tab');
      return financeTabs.includes(savedTab) ? savedTab : 'Invoices';
    } catch {
      return 'Invoices';
    }
  });
  const financeSectionVisible = (tab, section) => (
    sectionOnly ? sectionOnly === section : mode !== 'management' || activeFinanceTab === tab
  );
  const financeSwipeStart = useRef(null);
  const startFinanceSwipe = (event) => {
    const touch = event.touches?.[0];
    const excluded = event.target?.closest?.('nav[aria-label="Finance sections"], button, a, summary, details, table, [contenteditable="true"], .igo-ledger-scroll, .ready-partners-table-wrap, .accounting-table, .finance-report-table-wrap');
    if (!touch || event.touches.length !== 1 || excluded) {
      financeSwipeStart.current = null;
      return;
    }
    financeSwipeStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const finishFinanceSwipe = (event) => {
    const start = financeSwipeStart.current;
    financeSwipeStart.current = null;
    const touch = event.changedTouches?.[0];
    if (!start || !touch || event.changedTouches.length !== 1) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    const current = financeTabs.indexOf(activeFinanceTab);
    const next = dx < 0 ? Math.min(financeTabs.length - 1, current + 1) : Math.max(0, current - 1);
    if (next !== current) setActiveFinanceTab(financeTabs[next]);
  };
  useEffect(() => {
    try {
      window.sessionStorage.setItem('igo-finance-tab', activeFinanceTab);
    } catch {
      // Keep the selected tab for the current render if storage is unavailable.
    }
    if (mode !== 'management' || sectionOnly) return undefined;
    const target = (activeFinanceTab===initialTab && focusHeading) || {
      Invoices: 'Invoices',
      'Driver withdrawals': 'Driver withdrawal requests',
      Expenses: 'Record business expense',
      'Day-end': 'Day-end report',
      Reports: 'Daily sales report',
      'Request payment': 'Request a payment',
      'Payment status': 'Payment status',
      Settings: 'Payment account settings',
    }[activeFinanceTab];
    const timer = window.setTimeout(() => {
      const heading = Array.from(document.querySelectorAll('h2, h3'))
        .find((item) => item.textContent.trim().includes(target));
      heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [activeFinanceTab, workspace, mode, initialTab, focusHeading, sectionOnly]);
  const [overviewMonth, setOverviewMonth] = useState(() => {
    const now = new Date();
    return String(now.getFullYear()) + '-' + String(now.getMonth() + 1).padStart(2, '0');
  });
  const storageKey = 'igo-finance-workflow-demo-v1';
  const initialState = {
    cutoff: liveMode ? '' : '18:00',
    nextInvoice: 105,
    invoices: [],
    payments: [],
    notifications: [],
    paidPayouts: {},
    expenses: [],
  };
  const readState = () => {
    try {
      return {
        ...initialState,
        ...JSON.parse(window.localStorage.getItem(storageKey) || '{}'),
      };
    } catch {
      return initialState;
    }
  };
  const [billing, setBilling] = useState(() => (liveMode ? initialState : readState()));
  const [invoiceChargeDraft, setInvoiceChargeDraft] = useState({ invoiceId: '', description: '', amount: '' });
  const [invoiceChargeSaving, setInvoiceChargeSaving] = useState(false);
  const [readyPartnerSearch, setReadyPartnerSearch] = useState('');
  const [invoicePartnerFocus, setInvoicePartnerFocus] = useState({ id: '', sequence: 0 });
  const [overviewDriverRates, setOverviewDriverRates] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem('igo-driver-share-percent-v1') || '{}');
    } catch {
      return {};
    }
  });
  const [overviewDriverRatesReady, setOverviewDriverRatesReady] = useState(!liveMode);
  const [overviewDriverRatesError, setOverviewDriverRatesError] = useState('');
  useEffect(() => {
    let active = true;
    const syncDemoRates = () => {
      try {
        setOverviewDriverRates(JSON.parse(window.localStorage.getItem('igo-driver-share-percent-v1') || '{}'));
        setOverviewDriverRatesReady(true);
      } catch {
        setOverviewDriverRates({});
        setOverviewDriverRatesReady(false);
      }
    };
    if (!liveMode) {
      syncDemoRates();
      window.addEventListener('igo-driver-rate', syncDemoRates);
      window.addEventListener('storage', syncDemoRates);
      return () => {
        active = false;
        window.removeEventListener('igo-driver-rate', syncDemoRates);
        window.removeEventListener('storage', syncDemoRates);
      };
    }
    setOverviewDriverRatesReady(false);
    loadDriverRoster()
      .then((rows) => {
        if (!active) return;
        setOverviewDriverRates(Object.fromEntries(rows.map((driver) => [driver.name, Number(driver.sharePercent)])));
        setOverviewDriverRatesReady(true);
        setOverviewDriverRatesError('');
      })
      .catch((error) => {
        if (!active) return;
        setOverviewDriverRates({});
        setOverviewDriverRatesReady(false);
        setOverviewDriverRatesError(error.message || 'Driver share rates could not be loaded.');
      });
    return () => { active = false; };
  }, [liveMode]);
  const [databaseFinanceReady, setDatabaseFinanceReady] = useState(false);
  const [databaseFinanceError, setDatabaseFinanceError] = useState('');
  const [paymentAccountId, setPaymentAccountId] = useState(null);
  const [withdrawalRequests, setWithdrawalRequests] = useState(() =>
    liveMode ? [] : readDriverWithdrawalRequests()
  );
  const [paymentReviewDrafts, setPaymentReviewDrafts] = useState({});
  const [paymentReviewBusyId, setPaymentReviewBusyId] = useState('');
  const [paymentReviewFeedback, setPaymentReviewFeedback] = useState(null);
  const financeRefresh = useRef({ request: 0, partnerId: null, hasSnapshot: false });
  const refreshDatabaseFinance = async (notifyRoot = false) => {
    if (!liveMode) return;
    const state = financeRefresh.current;
    const request = ++state.request;
    const isCurrent = () => financeRefresh.current === state && request === state.request;
    const clearPartnerState = () => {
      state.hasSnapshot = false;
      setBilling((current) => ({ ...current, invoices: [], payments: [], partnerCredits: {}, codInvoiceAllocations: [],
        transferAccountName: '', transferAccountNumber: '' }));
      setViewingInvoiceId(null);
      setDrafts({});
    };
    try {
      const partnerId = workspace === 'Partner' ? await getCurrentPartnerIdOptional() : undefined;
      if (!isCurrent()) return;
      if (workspace === 'Partner') {
        if (state.partnerId && state.partnerId !== partnerId) clearPartnerState();
        state.partnerId = partnerId;
        if (!partnerId) {
          setDatabaseFinanceError('No approved partner is linked to this workspace.');
          return;
        }
      }
      // Don't replace the current list with a loading/empty snapshot. That
      // temporarily clamps pagination to page one and unmounts the slip form.
      const records = await loadFinanceRecords({ workspace, partnerId });
      if (!isCurrent()) return;
      state.hasSnapshot = true;
      setBilling((current) => ({
        ...current,
        invoices: records.invoices,
        payments: records.payments,
        partnerCredits: records.partnerCredits,
        codInvoiceAllocations: records.codInvoiceAllocations || [],
        expenses: records.expenses.map((row) => ({ id: row.id, date: row.expense_date, category: row.category, description: row.description, paidTo: row.paid_to, amount: Number(row.amount || 0), reference: row.reference || '', recordedAt: row.created_at })),
        transferAccountName: records.bankAccounts.find((row) => row.active)?.account_name || '',
        transferAccountNumber: records.bankAccounts.find((row) => row.active)?.account_number || '',
      }));
      setPaymentAccountId(records.bankAccounts.find((row) => row.active)?.id || null);
      setWithdrawalRequests(records.withdrawals);
      setDatabaseFinanceReady(true);
      setDatabaseFinanceError('');
      if (notifyRoot) window.dispatchEvent(new Event('igo-live-finance-updated'));
    } catch (error) {
      if (!isCurrent()) return;
      const retainPartnerSnapshot = workspace === 'Partner' && state.hasSnapshot && !isWorkspaceAccessError(error);
      if (retainPartnerSnapshot) {
        setDatabaseFinanceError('Couldn’t refresh invoices. Showing the last loaded details.');
        return;
      }
      if (workspace === 'Partner') clearPartnerState();
      else setBilling((current) => ({ ...current, invoices: [], payments: [], expenses: [] }));
      setPaymentAccountId(null);
      setWithdrawalRequests([]);
      setDatabaseFinanceReady(false);
      setDatabaseFinanceError(error.message || 'Could not load finance records.');
    }
  };
  useEffect(() => {
    if (liveMode) {
      financeRefresh.current = { request: 0, partnerId: null, hasSnapshot: false };
      void refreshDatabaseFinance();
      const sync = () => void refreshDatabaseFinance();
      window.addEventListener('igo-live-data-refreshed', sync);
      return () => {
        financeRefresh.current = { request: 0, partnerId: null, hasSnapshot: false };
        window.removeEventListener('igo-live-data-refreshed', sync);
      };
    }
    const sync = () => setWithdrawalRequests(readDriverWithdrawalRequests());
    window.addEventListener('igo-driver-withdrawals-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('igo-driver-withdrawals-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, [liveMode, workspace]);
  const decideDriverWithdrawal = async (id, status) => {
    if (liveMode) {
      try {
        await reviewWithdrawal(id, status);
        await refreshDatabaseFinance(true);
        setNotice('Withdrawal request updated.');
      } catch (error) {
        setNotice(error.message || 'Could not update withdrawal request.');
      }
      return;
    }
    const next = readDriverWithdrawalRequests().map((request) =>
      request.id === id
        ? { ...request, status, reviewedAt: new Date().toISOString() }
        : request
    );
    saveDriverWithdrawalRequests(next);
    setWithdrawalRequests(next);
  };
  const [viewingInvoiceId, setViewingInvoiceId] = useState(null);
  const invoiceViewKey = invoice => invoice.dbId || invoice.id;
  const viewingInvoice = viewingInvoiceId ? billing.invoices.find(invoice => invoiceViewKey(invoice) === viewingInvoiceId) : null;
  const setViewingInvoice = invoice => setViewingInvoiceId(invoice ? invoiceViewKey(invoice) : null);
  const [selectedPaymentInvoiceId, setSelectedPaymentInvoiceId] = useState('');
  const [drafts, setDrafts] = useState({});
  const [notice, setNotice] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [expenseDraft, setExpenseDraft] = useState(() => ({
    date: localDateKey(new Date()),
    category: 'Fuel / petrol',
    description: '',
    paidTo: '',
    amount: '',
    reference: '',
  }));
  const [reportMonth, setReportMonth] = useState(() => localDateKey(new Date()).slice(0, 7));
  const [reportPeriod, setReportPeriod] = useState(() => {
    const now = new Date();
    return {
      start: localDateKey(new Date(now.getFullYear(), now.getMonth(), 1)),
      end: localDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    };
  });
  const [reportGeneratedAt, setReportGeneratedAt] = useState(null);
  const reportModel = useMemo(() => buildFinancialWorkbookModel({
    invoices: billing.invoices,
    payments: billing.payments,
    expenses: billing.expenses || [],
    withdrawals: withdrawalRequests,
    packages,
  }), [billing.invoices, billing.payments, billing.expenses, withdrawalRequests, packages]);
  const reportSummary = useMemo(
    () => summarizeFinancialPeriod(reportModel, reportPeriod.start, reportPeriod.end),
    [reportModel, reportPeriod.start, reportPeriod.end]
  );
  const [dailySalesDate, setDailySalesDate] = useState(() => localDateKey(new Date()));
  const [dailySalesGenerated, setDailySalesGenerated] = useState(null);
  const [adminUser, setAdminUser] = useState(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [liveInvoices, setLiveInvoices] = useState([]);
  const [liveError, setLiveError] = useState('');
  const [liveMessage, setLiveMessage] = useState('');
  const [liveBusy, setLiveBusy] = useState(false);
  const refreshLiveInvoices = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('invoices')
      .select(
        'id,invoice_number,partner_id,period_start,period_end,subtotal,paid_amount,status,generated_at,partners(name),invoice_items(package_id,amount,packages(package_number,customer_name,area,item_description))'
      )
      .order('generated_at', { ascending: false });
    if (error) throw error;
    setLiveInvoices(data || []);
  };
  const verifyLiveAdmin = async (user) => {
    if (!supabase || !user) {
      setAdminUser(null);
      setLiveInvoices([]);
      return;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    if (error || data?.role !== 'admin') {
      setAdminUser(null);
      setLiveInvoices([]);
      setLiveError(
        error?.message || 'This account does not have the iGO admin role.'
      );
      return;
    }
    setAdminUser(user);
    setLiveError('');
    try {
      await refreshLiveInvoices();
    } catch (loadError) {
      setLiveError(loadError.message || 'Could not load live invoices.');
    }
  };
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setLiveError(error.message);
      else if (data.session) void verifyLiveAdmin(data.session.user);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) {
        setAdminUser(null);
        setLiveInvoices([]);
        return;
      }
      window.setTimeout(() => {
        if (active) void verifyLiveAdmin(session.user);
      }, 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (liveMode) return;
    window.localStorage.setItem(storageKey, JSON.stringify(billing));
    window.dispatchEvent(new Event('igo-finance-updated'));
  }, [billing, liveMode]);
  const money = (value) => 'MVR ' + Number(value || 0).toLocaleString();
  const panel = {
    background: '#fff',
    border: '1px solid #e7e9e5',
    borderRadius: 14,
    padding: 18,
    marginTop: 18,
  };
  const buttonStyle = {
    border: 0,
    borderRadius: 8,
    padding: '9px 12px',
    background: '#174f39',
    color: '#fff',
    cursor: 'pointer',
  };
  const invoicedPackageIds = new Set(
    billing.invoices.flatMap((invoice) =>
      invoice.lines.map((line) => line.packageId)
    )
  );
  const deliveredPackages = packages.filter((p) => p.status === 'Delivered');
  const readyPackages = deliveredPackages.filter(
    (p) => !invoicedPackageIds.has(p.id)
  );
  const readyPartnerTotals = readyPackages.reduce((totals, packageItem) => {
    const partnerId = String(packageItem.partnerId || packageItem.partner?.id || '');
    const partnerName = String(
      packageItem.partnerName ||
      (typeof packageItem.partner === 'string' ? packageItem.partner : packageItem.partner?.name) ||
      (partnerId ? 'Partner ' + partnerId.slice(0, 8) : 'Partner not identified')
    ).trim();
    const key = partnerId || partnerName.toLocaleLowerCase();
    const total = totals.get(key) || { key, id: partnerId, name: partnerName, count: 0, amount: 0 };
    total.count += 1;
    total.amount += Number(packageItem.fee ?? packageItem.delivery_fee ?? 0);
    totals.set(key, total);
    return totals;
  }, new Map());
  const readyPartners = [...readyPartnerTotals.values()].sort((a, b) => a.name.localeCompare(b.name));
  const packagesForReadyPartner = (partner) => readyPackages.filter((packageItem) => {
    const partnerId = String(packageItem.partnerId || packageItem.partner?.id || '');
    if (partner.id) return partnerId === String(partner.id);
    const partnerName = String(
      packageItem.partnerName ||
      (typeof packageItem.partner === 'string' ? packageItem.partner : packageItem.partner?.name) ||
      'Partner not identified'
    ).trim().toLocaleLowerCase();
    return partnerName === partner.name.toLocaleLowerCase();
  });
  const openPartnerInvoices = (partner) => {
    if (!partner.id) return;
    setInvoicePartnerFocus((current) => ({ id: String(partner.id), sequence: current.sequence + 1 }));
    window.setTimeout(() => document.getElementById('admin-partner-invoice-ledger')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };
  const visibleReadyPartners = readyPartners.filter((partner) => partner.name.toLocaleLowerCase().includes(readyPartnerSearch.trim().toLocaleLowerCase()));
  const getPaid = (invoiceId) =>
    (liveMode
      ? Number(billing.invoices.find((invoice) => invoice.id === invoiceId)?.paidAmount || 0)
      : billing.payments
      .filter((p) => p.status === 'confirmed')
      .reduce((sum, p) => sum + Number(
        p.allocations?.find((allocation) => allocation.invoiceId === invoiceId)?.amount ||
        (p.invoiceId === invoiceId ? p.amount : 0)
      ), 0));
  const invoiceHasPaymentActivity = (invoice) => billing.payments.some((payment) =>
    payment.status !== 'rejected' && (
      payment.invoiceId === invoice.id ||
      (payment.allocations || []).some((allocation) => allocation.invoiceId === invoice.id)
    )
  );
  const canEditInvoice = (invoice) => isSuperadmin || (
    Number(invoice.paidAmount || getPaid(invoice.id) || 0) <= 0 && !invoiceHasPaymentActivity(invoice)
  );
  const saveInvoiceCharge = async (event) => {
    event.preventDefault();
    const invoice = billing.invoices.find((item) => item.id === invoiceChargeDraft.invoiceId);
    const amount = Number(invoiceChargeDraft.amount);
    if (!invoice) return setNotice('Choose an invoice first.');
    if (!canEditInvoice(invoice)) return setNotice('This invoice has payment activity. Only the Superadmin can change it.');
    if (!invoiceChargeDraft.description.trim()) return setNotice('Enter a description for the extra charge.');
    if (!Number.isFinite(amount) || amount <= 0) return setNotice('Enter an extra charge greater than zero.');
    setInvoiceChargeSaving(true);
    setNotice('');
    try {
      if (liveMode) {
        if (!invoice.dbId) throw new Error('This invoice cannot be updated because its database ID is missing.');
        await addInvoiceCharge(invoice.dbId, invoiceChargeDraft.description, amount);
        await refreshDatabaseFinance(true);
      } else {
        const line = {
          id: `demo-charge-${Date.now()}`,
          packageId: null,
          customer: '',
          area: '',
          description: invoiceChargeDraft.description.trim(),
          amount: Number(amount.toFixed(2)),
          kind: 'charge',
        };
        setBilling((current) => ({
          ...current,
          invoices: current.invoices.map((item) => item.id === invoice.id
            ? { ...item, amount: Number((item.amount + line.amount).toFixed(2)), lines: [...item.lines, line] }
            : item),
        }));
      }
      setInvoiceChargeDraft({ invoiceId: '', description: '', amount: '' });
      setNotice(`Added ${money(amount)} extra charge to ${invoice.id}.`);
    } catch (error) {
      setNotice(error.message || 'Could not add the extra invoice charge.');
    } finally {
      setInvoiceChargeSaving(false);
    }
  };
  const getInvoiceStatus = (invoice) => {
    const paid = getPaid(invoice.id);
    return paid >= invoice.amount
      ? 'Paid'
      : paid > 0
      ? 'Partially paid'
      : 'Pending payment';
  };
  const dailySalesRows = dailySalesGenerated
    ? (packages || [])
        .filter((delivery) => delivery.status === 'Delivered')
        .map((delivery) => {
          const invoice = (billing.invoices || []).find((item) =>
            item.lines?.some((line) => line.packageId === delivery.id)
          );
          const invoiceLine = invoice?.lines?.find(
            (line) => line.packageId === delivery.id
          );
          return {
            date: localDateKey(delivery.deliveredAt || invoice?.createdAt),
            invoice: invoice?.id || 'Not invoiced',
            partner: delivery.partnerName || delivery.partner || invoice?.partner || 'Style Hub',
            packageId: delivery.id,
            customer: delivery.customer || delivery.customer_name || invoiceLine?.customer || 'Customer',
            amount: Number(invoiceLine?.amount ?? delivery.fee ?? delivery.delivery_fee ?? 0),
            invoiceStatus: invoice ? getInvoiceStatus(invoice) : 'Not invoiced',
          };
        })
        .filter((row) => row.date === dailySalesGenerated.date)
    : [];
  const dailySalesTotal = dailySalesRows.reduce((sum, row) => sum + row.amount, 0);
  const addNotification = (current, title, message) =>
    [
      {
        id: Date.now() + Math.random(),
        title,
        message,
        createdAt: new Date().toISOString(),
      },
      ...current,
    ].slice(0, 20);
  const generateInvoices = async (partnerId = null, partnerName = null) => {
    const packagesToInvoice = readyPackages.filter((p) => {
      if (partnerId) return String(p.partnerId || p.partner_id || '') === String(partnerId);
      if (partnerName) return (p.partnerName || p.partner || 'Style Hub') === partnerName;
      return true;
    });
    if (!packagesToInvoice.length) {
      if (liveMode) {
        setLiveError('');
        setLiveMessage('No delivered, uninvoiced packages are ready to invoice.');
      } else {
        setNotice('There are no delivered, uninvoiced packages to bill.');
      }
      return;
    }
    if (liveMode) {
      if (!partnerId && partnerName) {
        setLiveError(`Could not identify ${partnerName}'s partner account. Refresh the page and try again.`);
        return;
      }
      if (!window.confirm(partnerId ? 'Generate an invoice now for this partner, regardless of their automatic billing schedule?' : 'Generate invoices now for all partners, regardless of their automatic billing schedules?')) return;
      await generateLiveInvoices(partnerId || null);
      return;
    }
    const grouped = packagesToInvoice.reduce((groups, p) => {
      const partner = p.partnerName || p.partner || 'Style Hub';
      (groups[partner] ||= []).push(p);
      return groups;
    }, {});
    const createdAt = new Date().toISOString();
    setBilling((current) => {
      let number = current.nextInvoice;
      const created = Object.entries(grouped).map(([partner, rows]) => {
        const lines = rows.map((p) => ({
          packageId: p.id,
          customer: p.customer || p.customer_name || 'Customer',
          area: p.area || '—',
          description: p.item || p.item_description || 'Delivery',
          amount: Number(p.fee ?? p.delivery_fee ?? 0),
        }));
        return {
          id: 'INV-' + number++,
          partner,
          period: new Date(createdAt).toLocaleDateString('en-MV', {
            month: 'short',
            year: 'numeric',
          }),
          createdAt,
          lines,
          amount: lines.reduce((sum, line) => sum + line.amount, 0),
        };
      });
      return {
        ...current,
        nextInvoice: number,
        invoices: [...created, ...current.invoices],
        notifications: addNotification(
          current.notifications,
          'Invoice ready for payment',
          created
            .map(
              (invoice) =>
                invoice.id +
                ' · ' +
                invoice.partner +
                ' · ' +
                money(invoice.amount)
            )
            .join('; ')
        ),
      };
    });
    setNotice(
      'Created ' +
        Object.keys(grouped).length +
        ' demo invoice(s) from delivered packages.'
    );
  };
  const submitPayment = async (event, invoices) => {
    event.preventDefault();
    setPaymentError('');
    const paymentForm = event.currentTarget;
    const payable = invoices.filter((invoice) => invoice.amount - getPaid(invoice.id) > 0);
    const dueTotal = payable.reduce((sum, invoice) => sum + Math.max(0, invoice.amount - getPaid(invoice.id)), 0);
    const paymentKey = 'all-outstanding-invoices';
    const draft = drafts[paymentKey] || {};
    const amount = Number(draft.amount ?? dueTotal);
    if (!draft.slipName || dueTotal <= 0 || !Number.isFinite(amount) || amount <= 0) {
      setPaymentError(dueTotal <= 0 ? 'There is no outstanding balance to pay.' : !draft.slipName ? 'Attach the payment slip before submitting.' : 'Enter the amount you transferred.');
      return;
    }
    const reference = (draft.reference || 'Payment for all outstanding invoices').trim();
    const invoiceIds = payable.map((invoice) => invoice.id);
    const invoiceLabels = payable.map((invoice) => invoice.id);
    const note = 'Payment submitted · Invoices included: ' + invoiceLabels.join(', ');
    if (liveMode) {
      try {
        const partnerId = await getCurrentPartnerId();
        const submitted = await submitInvoicePayment({
          partnerId,
          invoices: payable.map((invoice) => ({
            invoiceId: invoice.dbId,
            label: invoice.id,
          })),
          amount,
          reference,
          transferDate: draft.transferDate || localDateKey(new Date()),
          note,
          file: draft.file,
        });
        const pendingPayment = {
          id: submitted.id,
          invoiceId: invoiceLabels.join(', '),
          invoiceIds: submitted.invoice_ids || payable.map((invoice) => invoice.dbId),
          partnerId,
          partner: payable[0]?.partner || '',
          amount,
          reportedAmount: amount,
          reference,
          status: 'pending_verification',
          submittedAt: submitted.submitted_at || new Date().toISOString(),
        };
        setBilling((current) => ({
          ...current,
          payments: [pendingPayment, ...current.payments.filter((payment) => payment.id !== submitted.id)],
        }));
        setDrafts((current) => ({ ...current, [paymentKey]: {} }));
        paymentForm.reset();
        setNotice('Payment submitted successfully. It is waiting for admin review.');
        await refreshDatabaseFinance(true);
      } catch (error) {
        setPaymentError(error.message || 'Could not submit the payment.');
      }
      return;
    }
    const payment = {
      id: 'PAY-' + Date.now(),
      invoiceId: invoiceIds.join(', '),
      invoiceIds: payable.map((invoice) => invoice.dbId || invoice.id),
      invoiceDues: payable.map((invoice) => ({
        invoiceId: invoice.id,
        amount: Math.max(0, invoice.amount - getPaid(invoice.id)),
      })),
      allocations: [],
      partner: payable[0]?.partner || 'Style Hub',
      amount,
      reference,
      slipName: draft.slipName,
      status: 'pending_verification',
      submittedAt: new Date().toISOString(),
    };
    setBilling((current) => ({
      ...current,
      payments: [payment, ...current.payments],
      notifications: addNotification(
        current.notifications,
        'Payment submitted for review',
        invoiceIds.join(', ') + ' · ' + money(amount) + ' · ' + payment.partner
      ),
    }));
    setDrafts((current) => ({ ...current, [paymentKey]: {} }));
    paymentForm.reset();
    setNotice(
      'Demo payment submitted for review. The selected slip file was not uploaded.'
    );
  };
  const decidePayment = async (payment, status) => {
    const reviewDraft = paymentReviewDrafts[payment.id] || {};
    const verifiedAmount = Number(reviewDraft.amount ?? payment.amount);
    const rejectionReason = (reviewDraft.reason || '').trim();
    if (status === 'rejected' && !rejectionReason) {
      setPaymentReviewFeedback({ type: 'error', message: 'Enter a reason before rejecting this payment.' });
      return;
    }
    if (status === 'confirmed' && (!Number.isFinite(verifiedAmount) || verifiedAmount <= 0 || verifiedAmount > payment.amount)) {
      setPaymentReviewFeedback({ type: 'error', message: 'Enter the amount actually received, up to the amount reported by the partner.' });
      return;
    }
    if (liveMode) {
      setPaymentReviewBusyId(payment.id);
      setPaymentReviewFeedback({ type: 'progress', message: status === 'confirmed' ? 'Approving payment…' : 'Saving payment decision…' });
      try {
        await reviewPayment(payment.id, status, verifiedAmount, rejectionReason);
        await refreshDatabaseFinance(true);
        if (status === 'confirmed') {
          try {
            await sendPaymentReceipt(payment.id);
            setPaymentReviewFeedback({ type: 'success', message: 'Payment approved. The partner has been notified and emailed an itemized receipt.' });
          } catch (emailError) {
            setPaymentReviewFeedback({ type: 'success', message: 'Payment approved and partner notified, but the receipt email failed: ' + (emailError.message || 'Email service unavailable.') });
          }
        } else {
          setPaymentReviewFeedback({ type: 'success', message: 'Payment rejected. The partner has been notified with the rejection reason.' });
        }
        setPaymentReviewDrafts((current) => { const next = { ...current }; delete next[payment.id]; return next; });
      } catch (error) {
        setPaymentReviewFeedback({ type: 'error', message: error.message || 'Could not update payment.' });
      } finally {
        setPaymentReviewBusyId('');
      }
      return;
    }
    let allocations = [];
    let creditAmount = 0;
    if (status === 'confirmed') {
      let remaining = verifiedAmount;
      allocations = (payment.invoiceDues || []).map((invoice) => {
        const applied = Math.min(remaining, invoice.amount);
        remaining -= applied;
        return { invoiceId: invoice.invoiceId, amount: applied };
      }).filter((allocation) => allocation.amount > 0);
      creditAmount = remaining;
    }
    setBilling((current) => ({
      ...current,
      payments: current.payments.map((item) =>
        item.id === payment.id
          ? { ...item, status, verifiedAmount: status === 'confirmed' ? verifiedAmount : 0, allocations, creditAmount, rejectionReason, verifiedAt: new Date().toISOString() }
          : item
      ),
      notifications: addNotification(
        current.notifications,
        status === 'confirmed' ? 'Payment approved' : 'Payment needs attention',
        payment.invoiceId + ' · ' + payment.partner + ' · ' + money(verifiedAmount) + (rejectionReason ? ' · ' + rejectionReason : '')
      ),
    }));
    setPaymentReviewDrafts((current) => { const next = { ...current }; delete next[payment.id]; return next; });
    setNotice(
      status === 'confirmed'
        ? 'Demo payment approved. Invoice balances and any partner credit are updated in this browser.'
        : 'Demo payment rejected. The reason is included in the partner notification.'
    );
  };
  const invoiceList = (partnerMode) => {
    const visibleInvoices = billing.invoices.filter(
      (invoice) => !partnerMode || invoice.partner === 'Style Hub'
    );
    const headerCell = {
      padding: '11px 10px',
      color: '#65736c',
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: '.04em',
      textAlign: 'left',
      textTransform: 'uppercase',
    };
    const cellStyle = {
      padding: '12px 10px',
      borderTop: '1px solid #e7ece9',
      verticalAlign: 'middle',
      fontSize: 13,
    };

    return (
      <div className="finance-invoice-table-wrap" style={{ overflowX: 'auto', border: '1px solid #e7ece9', borderRadius: 12 }}>
        <table className="finance-invoice-table" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', textAlign: 'left' }}>
          <colgroup>
            <col style={{ width: '19%' }} />
            <col style={{ width: '43%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '20%' }} />
          </colgroup>
          <thead style={{ background: '#f6f8f7' }}>
            <tr>
              <th scope="col" style={headerCell}>Status</th>
              <th scope="col" style={headerCell}>Invoice</th>
              <th scope="col" style={headerCell}>Total</th>
              <th scope="col" style={headerCell}>Action</th>
            </tr>
          </thead>
          <tbody>
            {visibleInvoices.map((invoice) => (
              <tr key={invoice.id}>
                <td style={cellStyle}>
                  <span style={{ display: 'inline-block', padding: '4px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700, background: getInvoiceStatus(invoice) === 'Paid' ? '#e8f5e9' : getInvoiceStatus(invoice) === 'Partially paid' ? '#e3f2fd' : '#fff4d6', color: getInvoiceStatus(invoice) === 'Paid' ? '#1b5e20' : getInvoiceStatus(invoice) === 'Partially paid' ? '#0d47a1' : '#8a5700' }}>
                    {getInvoiceStatus(invoice)}
                  </span>
                  {getPaid(invoice.id) > 0 && <small style={{ display: 'block', marginTop: 5 }}>{money(getPaid(invoice.id))} paid</small>}
                </td>
                <td style={{ ...cellStyle, overflowWrap: 'anywhere' }}>
                  <strong style={{ fontSize: 12 }}>{invoice.id}</strong>
                  <small style={{ display: 'block', marginTop: 4, color: '#65736c' }}>
                    {invoice.partner} · {invoice.period} · {invoice.lines.filter((line) => line.kind !== 'charge').length} packages
                  </small>
                </td>
                <td style={{ ...cellStyle, whiteSpace: 'nowrap', fontWeight: 700 }}>{money(invoice.amount)}</td>
                <td style={cellStyle}>
                  <button type="button" style={{ ...buttonStyle, padding: '7px 9px', fontSize: 12, whiteSpace: 'nowrap' }} onClick={() => setViewingInvoice(invoice)}>
                    View invoice
                  </button>
                </td>
              </tr>
            ))}
            {!visibleInvoices.length && (
              <tr>
                <td colSpan="4" style={{ padding: 16, color: '#65736c', textAlign: 'center' }}>
                  No invoices yet. Admins can generate one after packages are delivered.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      {!partnerMode && viewingInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-invoice-view-title"
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,.58)', display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <article className="invoice-preview" style={{ ...panel, marginTop: 0, width: 'min(760px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <p className="approval-kicker">IGO DELIVERY · INVOICE</p>
                <h2 id="admin-invoice-view-title" style={{ margin: '4px 0 0', overflowWrap: 'anywhere' }}>{viewingInvoice.id}</h2>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="no-print" type="button" style={buttonStyle} onClick={() => window.print()}>Print invoice</button>
                <button className="no-print" type="button" style={{ ...buttonStyle, background: '#56615c' }} onClick={() => setViewingInvoice(null)}>Close</button>
              </div>
            </header>
            <p><strong>Partner:</strong> {viewingInvoice.partner} · <strong>Status:</strong> {getInvoiceStatus(viewingInvoice)} · <strong>Period:</strong> {viewingInvoice.period}</p>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                <thead><tr><th>Package</th><th>Customer</th><th>Destination</th><th>Description</th><th>Amount</th></tr></thead>
                <tbody>
                  {viewingInvoice.lines.map((line, index) => (
                    <tr key={line.id || line.packageId || `charge-${index}`}>
                      <td>{line.kind === 'charge' ? 'Extra charge' : line.packageId}</td><td>{line.customer || '—'}</td><td>{line.area || '—'}</td><td>{line.description}</td><td>{money(line.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ borderTop: '1px solid #e7e9e5', marginTop: 16, paddingTop: 14, textAlign: 'right', lineHeight: 1.9 }}>
              Invoice total: <strong>{money(viewingInvoice.amount)}</strong><br />
              Paid: <strong>{money(getPaid(viewingInvoice.id))}</strong><br />
              Amount due: <strong>{money(Math.max(0, viewingInvoice.amount - getPaid(viewingInvoice.id)))}</strong>
            </div>
          </article>
        </div>
      )}
      </div>
    );
  };
  if (workspace === 'Partner') {
    const partnerInvoices = liveMode ? billing.invoices : billing.invoices.filter((invoice) => invoice.partner === 'Style Hub');
    const payableInvoices = partnerInvoices.filter((invoice) => getInvoiceStatus(invoice) !== 'Paid');
    const payableInvoiceKeys = new Set(payableInvoices.flatMap((invoice) => [invoice.dbId, invoice.id]).filter(Boolean));
    const pendingPartnerPayments = billing.payments.filter((payment) =>
      payment.status === 'pending_verification' &&
      ((payment.invoiceIds || []).some((invoiceId) => payableInvoiceKeys.has(invoiceId)) ||
        (payment.invoiceDues || []).some((due) => payableInvoiceKeys.has(due.invoiceId)) ||
        payableInvoices.some((invoice) => String(payment.invoiceId || '').includes(invoice.id)))
    );
    const totalOutstanding = partnerInvoices.reduce((total, invoice) => total + Math.max(0, invoice.amount - getPaid(invoice.id)), 0);
    const partnerCredit = liveMode
      ? Number(billing.partnerCredits?.[partnerInvoices[0]?.partnerId] || 0)
      : billing.payments.filter((payment) => payment.partner === 'Style Hub' && payment.status === 'confirmed').reduce((sum, payment) => sum + Number(payment.creditAmount || 0), 0);
    const renderPartnerInvoicePanel = key => {
      if (key === 'summary') return <>
        {partnerInvoiceSummary}
        {!liveMode && <div className="notice">Demo only. Payments and slips aren't saved.</div>}
      </>;
      if (key === 'invoices') return <>
        <PartnerInvoiceLedger
          anchorId="partner-invoices-list"
          invoices={partnerInvoices}
          payments={billing.payments}
          codInvoiceAllocations={billing.codInvoiceAllocations || []}
          partnerCredits={billing.partnerCredits || {}}
          accountName={billing.transferAccountName || ''}
          accountNumber={billing.transferAccountNumber || ''}
          workspace="Partner"
          liveMode={liveMode}
          showCod={showCod}
        />
        <section style={panel}>
          <h3>Invoices</h3>
          <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>Only delivered packages are invoiced.</p>
          {partnerInvoices.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                <thead><tr>{['Invoice', 'Status', 'Amount due', ''].map((label, index) => <th key={label || index} style={{ padding: '9px 8px', borderBottom: '1px solid #dfe7e2', whiteSpace: 'nowrap' }}>{label}</th>)}</tr></thead>
                <tbody>
                  {partnerInvoices.map((invoice) => {
                    const due = Math.max(0, invoice.amount - getPaid(invoice.id));
                    return <tr key={invoice.id} style={{ borderBottom: '1px solid #e7e9e5' }}>
                      <td style={{ padding: '9px 8px', whiteSpace: 'nowrap' }}><strong>{invoice.id}</strong></td>
                      <td style={{ padding: '9px 8px', whiteSpace: 'nowrap' }}>{getInvoiceStatus(invoice)}</td>
                      <td style={{ padding: '9px 8px', whiteSpace: 'nowrap' }}>{money(due)}</td>
                      <td style={{ padding: '9px 8px' }}><button type="button" style={{ ...buttonStyle, padding: '7px 10px', whiteSpace: 'nowrap' }} onClick={() => setViewingInvoice(invoice)}>View</button></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          ) : <p>No invoices yet.</p>}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, margin: '12px 0', padding: '12px 0', borderTop: '1px solid #dfe7e2', borderBottom: '1px solid #dfe7e2' }}>
            <strong>Total due across invoices</strong><strong>{money(totalOutstanding)}</strong>
          </div>
        </section>
          {viewingInvoice && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="invoice-view-title"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 1000,
                background: 'rgba(15,23,42,.58)',
                display: 'grid',
                placeItems: 'center',
                padding: 16,
              }}
            >
              <article
                style={{
                  width: 'min(760px,100%)',
                  maxHeight: '92vh',
                  overflowY: 'auto',
                  background: '#fff',
                  borderRadius: 18,
                  padding: 24,
                  boxShadow: '0 24px 80px rgba(0,0,0,.24)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '2px solid #174f3c',
                    paddingBottom: 12,
                  }}
                >
                  <div>
                    <p className="approval-kicker">IGO DELIVERY · INVOICE</p>
                    <h2 id="invoice-view-title">{viewingInvoice.id}</h2>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      style={buttonStyle}
                      type="button"
                      onClick={() => window.print()}
                    >
                      Print invoice
                    </button>
                    <button
                      style={buttonStyle}
                      type="button"
                      onClick={() => setViewingInvoice(null)}
                    >
                      Close
                    </button>
                  </div>
                </div>
                <p>
                  <strong>Partner:</strong> {viewingInvoice.partner}　 <strong>Status:</strong>{' '}
                  {getInvoiceStatus(viewingInvoice)}
                </p>
                <div style={{ overflowX: 'auto' }}>
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      textAlign: 'left',
                      fontSize: 13,
                    }}
                  >
                    <thead>
                      <tr>
                        {[
                          'Package',
                          'Recipient',
                          'Destination',
                          'Details',
                          'Fee (MVR)',
                        ].map((x) => (
                          <th
                            key={x}
                            style={{
                              padding: 10,
                              background: '#f3f5f4',
                              borderBottom: '1px solid #dfe4e1',
                            }}
                          >
                            {x}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {viewingInvoice.lines.map((line) => (
                        <tr key={line.packageId}>
                          {[
                            line.packageId,
                            line.customer,
                            line.area,
                            line.description,
                            money(line.amount),
                          ].map((x, i) => (
                            <td
                              key={i}
                              style={{
                                padding: 10,
                                borderBottom: '1px solid #e8ece9',
                              }}
                            >
                              {x}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div
                  style={{
                    textAlign: 'right',
                    paddingTop: 16,
                    lineHeight: 1.9,
                  }}
                >
                  Invoice total: <strong>{money(viewingInvoice.amount)}</strong>
                  <br />
                  Paid: <strong>{money(getPaid(viewingInvoice.id))}</strong>
                  <br />
                  <span style={{ fontSize: 18 }}>
                    Amount due:{' '}
                    <strong>
                      {money(
                        Math.max(
                          0,
                          viewingInvoice.amount - getPaid(viewingInvoice.id)
                        )
                      )}
                    </strong>
                  </span>
                </div>
              </article>
            </div>
          )}
      </>;
      return <section id="partner-invoice-payment-options" style={panel}>
        <h3>Payments</h3>
          <div style={{ border: '1px solid #dfe7e2', borderRadius: 10, padding: 12, marginBottom: 14 }}>
            <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Account Details</h4>
            <div style={{ display: 'grid', gap: 6 }}>
              {[['Account name', billing.transferAccountName], ['Account number', billing.transferAccountNumber]].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}><span style={{ color: '#64748b' }}>{label}: </span><strong>{value || 'Not set by admin'}</strong></span>
                  <button type="button" style={{ ...buttonStyle, padding: '6px 9px' }} disabled={!value} onClick={() => navigator.clipboard?.writeText(value)}>Copy</button>
                </div>
              ))}
            </div>
          </div>

          {notice && !pendingPartnerPayments.length && <p role="status" className="notice" aria-live="polite">{notice}</p>}
          {paymentError && <p role="alert" style={{ background: '#fee2e2', color: '#7f1d1d', border: '1px solid #fca5a5', borderRadius: 8, padding: 12, margin: '8px 0' }}>{paymentError}</p>}
          {pendingPartnerPayments.length ? (
            <div className="notice" role="status" aria-live="polite">
              <strong>Payment submitted · Awaiting admin review</strong>
              {pendingPartnerPayments.map((payment) => (
                <p key={payment.id} style={{ marginBottom: 0 }}>
                  {money(payment.amount)} for {payment.invoiceId || 'your outstanding invoices'}
                  {payment.submittedAt ? ' · Submitted ' + new Date(payment.submittedAt).toLocaleString() : ''}.
                  {' '}Your payment slip was received. You can submit another payment after this one is reviewed.
                </p>
              ))}
            </div>
          ) : totalOutstanding > 0 ? (
            <form onSubmit={(event) => submitPayment(event, payableInvoices)} style={{ display: 'grid', gap: 10 }}>
              <p style={{ fontSize: 13, margin: 0 }}>All outstanding invoices are included. Enter the total actually transferred; the admin will verify it against the payment slip.</p>
              {partnerCredit > 0 && <p style={{ margin: 0 }}>Usable partner credit: <strong>{money(partnerCredit)}</strong>. Credit is applied automatically to new invoices.</p>}
              <label>Amount transferred (MVR)<input required type="number" min="0.01" step="0.01" value={drafts['all-outstanding-invoices']?.amount ?? totalOutstanding} onChange={(event) => setDrafts((current) => ({ ...current, 'all-outstanding-invoices': { ...current['all-outstanding-invoices'], amount: event.target.value } }))} /></label>
              <div className="payment-slip-field">
                <label htmlFor="partner-payment-slip">Payment slip</label>
                <input
                  id="partner-payment-slip"
                  className="payment-slip-input"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  aria-describedby="partner-payment-slip-help"
                  onChange={(event) => {
                    setPaymentError('');
                    setDrafts((current) => ({
                      ...current,
                      'all-outstanding-invoices': {
                        ...current['all-outstanding-invoices'],
                        slipName: event.target.files?.[0]?.name || '',
                        file: event.target.files?.[0] || null,
                      },
                    }));
                  }}
                />
                <label className="payment-slip-trigger" htmlFor="partner-payment-slip">
                  {drafts['all-outstanding-invoices']?.slipName ? 'Change payment slip' : 'Choose payment slip'}
                </label>
                <span className="payment-slip-status" role="status" aria-live="polite">
                  {drafts['all-outstanding-invoices']?.slipName
                    ? 'Selected: ' + drafts['all-outstanding-invoices'].slipName
                    : 'No file selected yet'}
                </span>
                <small id="partner-payment-slip-help">Choose a JPG, PNG, WebP, or PDF file · maximum 10 MB</small>
              </div>
              <button style={buttonStyle} type="submit">Submit payment for review</button>
            </form>
          ) : <p>There are no outstanding invoices to pay.{partnerCredit > 0 ? ' Your usable credit will apply automatically to new invoices.' : ''}</p>}
        {partnerInvoicePaymentExtra}
      </section>;
    };
    return <>
      <PartnerWorkspaceTabs idPrefix="partner-invoice" label="Invoices and payments sections"
        tabs={PARTNER_INVOICE_TABS} tab={partnerInvoiceTab || 'summary'}
        onTabChange={onPartnerInvoiceTabChange || (() => {})} renderPanel={renderPartnerInvoicePanel} />
      {liveMode && databaseFinanceError && <p role="status" className="notice">{databaseFinanceError}</p>}
    </>;
  }
  const pendingPayments = billing.payments.filter(
    (payment) => payment.status === 'pending_verification'
  );
  const monthKey = (value) => localDateKey(value).slice(0, 7);
  const previousOverviewMonth = (() => {
    const date = new Date(overviewMonth + '-01T00:00:00');
    date.setMonth(date.getMonth() - 1);
    return String(date.getFullYear()) + '-' + String(date.getMonth() + 1).padStart(2, '0');
  })();
  const overviewMonthLabel = (month) =>
    new Date(month + '-01T00:00:00').toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
  const overviewTotalsForMonth = (month) => {
    const monthDeliveries = deliveredPackages
      .filter((delivery) => monthKey(delivery.deliveredAt || delivery.updatedAt || delivery.createdAt) === month);
    const deliveredValue = monthDeliveries
      .reduce((sum, delivery) => sum + Number(delivery.fee ?? delivery.delivery_fee ?? 0), 0);
    const driverShareIsComplete = overviewDriverRatesReady && monthDeliveries.every((delivery) =>
      delivery.primaryDriverEarnings != null || !delivery.driver || (Object.prototype.hasOwnProperty.call(overviewDriverRates, delivery.driver) && Number.isFinite(Number(overviewDriverRates[delivery.driver])))
    );
    const estimatedDriverShares = driverShareIsComplete
      ? monthDeliveries.reduce((sum, delivery) => {
          const fee = Number(delivery.fee ?? delivery.delivery_fee ?? 0);
          if (delivery.primaryDriverEarnings != null) {
            return sum + Number(delivery.primaryDriverEarnings || 0) + Number(delivery.companionDriverEarnings || 0);
          }
          const rate = Number(overviewDriverRates[delivery.driver] || 0);
          return sum + fee * rate / 100;
        }, 0)
      : null;
    const recordedExpenses = billing.expenses
      .filter((expense) => monthKey(expense.date || expense.expense_date || expense.recordedAt) === month)
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const estimatedOperatingResult = estimatedDriverShares === null
      ? null
      : deliveredValue - estimatedDriverShares - recordedExpenses;
    const outstandingInvoices = billing.invoices
      .filter((invoice) => monthKey(invoice.createdAt) === month)
      .reduce((sum, invoice) => sum + Math.max(0, Number(invoice.amount || 0) - getPaid(invoice.id)), 0);
    const payments = billing.payments
      .filter((payment) => payment.status === 'confirmed' && monthKey(payment.verifiedAt || payment.transferDate || payment.submittedAt) === month)
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const withdrawals = withdrawalRequests
      .filter((request) => request.status === 'paid' && monthKey(request.paid_at || request.reviewedAt || request.requestedAt) === month)
      .reduce((sum, request) => sum + Number(request.amount || 0), 0);
    return {
      deliveredValue,
      estimatedDriverShares,
      recordedExpenses,
      estimatedOperatingResult,
      outstandingInvoices,
      payments,
      netAfterWithdrawals: payments - withdrawals,
    };
  };
  const overviewTotals = overviewTotalsForMonth(overviewMonth);
  const previousOverviewTotals = overviewTotalsForMonth(previousOverviewMonth);
  const overviewComparison = (current, previous) => {
    const difference = current - previous;
    const sign = difference > 0 ? '+' : difference < 0 ? '−' : '';
    return sign + money(Math.abs(difference)) + ' vs ' + overviewMonthLabel(previousOverviewMonth);
  };
  const reportRows = [
    ...billing.payments
      .filter((payment) => payment.status === 'confirmed')
      .map((payment) => ({
        date: payment.transferDate || payment.verifiedAt || payment.submittedAt,
        type: 'Received payment',
        reference: payment.invoiceId || payment.reference || payment.id,
        party: payment.partner || 'Partner',
        details: 'Transfer reference ' + (payment.reference || '—'),
        income: Number(payment.amount || 0),
        outgoing: 0,
      })),
    ...withdrawalRequests
      .filter((request) => request.status === 'paid')
      .map((request) => ({
        date: request.paid_at || request.reviewedAt || request.requestedAt,
        type: 'Driver withdrawal',
        reference: request.id,
        party: request.driver,
        details: [
          request.bankDetails?.bankName,
          request.bankDetails?.accountHolder,
          request.bankDetails?.accountNumber,
        ].filter(Boolean).join(' · '),
        income: 0,
        outgoing: Number(request.amount || 0),
      })),
    ...(billing.expenses || []).map((expense) => ({
      date: expense.date,
      type: 'Expense · ' + expense.category,
      reference: expense.reference || expense.id,
      party: expense.paidTo || '—',
      details: expense.description,
      income: 0,
      outgoing: Number(expense.amount || 0),
    })),
  ]
    .filter((row) => {
      const day = localDateKey(row.date);
      return day && day >= reportPeriod.start && day <= reportPeriod.end;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const reportReceived = reportSummary.cashReceipts;
  const reportOutgoings = reportSummary.cashPayments;
  const reportNet = reportSummary.netProfit;
  const reportDirectCosts = reportSummary.directDeliveryCosts;
  const reportGrossProfit = reportSummary.grossProfit;
  const reportOperatingExpenses = reportSummary.operatingExpenses;
  const generateFinancialReport = (event) => {
    event.preventDefault();
    if (!/^\d{4}-\d{2}$/.test(reportMonth)) {
      setNotice('Choose a month for the financial report.');
      return;
    }
    const [year, month] = reportMonth.split('-').map(Number);
    setReportPeriod({
      start: `${reportMonth}-01`,
      end: localDateKey(new Date(year, month, 0)),
    });
    setReportGeneratedAt(new Date().toISOString());
    setNotice('Financial report generated.');
  };
  const generateDailySalesReport = (event) => {
    event.preventDefault();
    if (!dailySalesDate) return;
    setDailySalesGenerated({ date: dailySalesDate, generatedAt: new Date().toISOString() });
  };
  const exportDailySalesReport = () => {
    const fields = ['Date', 'Invoice', 'Partner', 'Package', 'Customer', 'Delivery fee (MVR)', 'Invoice status'];
    const rows = dailySalesRows.map((row) => [row.date, row.invoice, row.partner, row.packageId, row.customer, row.amount.toFixed(2), row.invoiceStatus]);
    const csvValue = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const content = [fields, ...rows].map((row) => row.map(csvValue).join(',')).join('\r\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'igo-daily-sales-' + dailySalesGenerated.date + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };
  const recordExpense = async (event) => {
    event.preventDefault();
    const amount = Number(expenseDraft.amount);
    if (!expenseDraft.description.trim() || !expenseDraft.paidTo.trim() || !expenseDraft.date || amount <= 0) {
      setNotice('Enter the expense date, description, paid-to name, and a positive amount.');
      return;
    }
    const expense = {
      id: 'EXP-' + Date.now(),
      date: expenseDraft.date,
      category: expenseDraft.category,
      description: expenseDraft.description.trim(),
      paidTo: expenseDraft.paidTo.trim(),
      amount,
      reference: expenseDraft.reference.trim(),
      recordedAt: new Date().toISOString(),
    };
    if (liveMode) {
      try {
        await createBusinessExpense(expense);
        await refreshDatabaseFinance(true);
      } catch (error) {
        setNotice(error.message || 'Could not record this expense.');
        return;
      }
    } else setBilling((current) => ({ ...current, expenses: [expense, ...(current.expenses || [])] }));
    setExpenseDraft({ date: localDateKey(new Date()), category: 'Fuel / petrol', description: '', paidTo: '', amount: '', reference: '' });
    setNotice(liveMode ? 'Expense saved to the finance records.' : 'Expense recorded in this demo.');
  };
  const persistPaymentAccount = async () => {
    if (!liveMode) {
      setNotice('Payment account settings are saved in this demo.');
      return;
    }
    try {
      const saved = await savePaymentAccount({
        id: paymentAccountId,
        accountName: billing.transferAccountName?.trim(),
        accountNumber: billing.transferAccountNumber?.trim(),
        currency: 'MVR',
      });
      setPaymentAccountId(saved.id);
      setNotice('Payment account details saved.');
    } catch (error) {
      setNotice(error.message || 'Could not save payment account details.');
    }
  };
  const exportFinancialReport = async () => {
    try {
      await downloadFinancialReportWorkbook({
        reportMonth: reportPeriod.start.slice(0, 7),
        invoices: billing.invoices,
        payments: billing.payments,
        expenses: billing.expenses || [],
        withdrawals: withdrawalRequests,
        packages,
      });
      setNotice('Monthly and annual Excel financial report downloaded.');
    } catch (error) {
      setNotice(error.message || 'Could not export the Excel financial report.');
    }
  };
  const printFinancialReport = () => {
    const clearPrintMode = () => {
      delete document.body.dataset.printReport;
      window.removeEventListener('afterprint', clearPrintMode);
    };
    document.body.dataset.printReport = 'financial';
    window.addEventListener('afterprint', clearPrintMode, { once: true });
    window.print();
  };
  const signInAdmin = async (event) => {
    event.preventDefault();
    if (!supabase) {
      setLiveError(
        'Supabase connection settings are not configured for this preview.'
      );
      return;
    }
    setLiveBusy(true);
    setLiveError('');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: authEmail.trim(),
      password: authPassword,
    });
    if (error) {
      setLiveError(error.message);
      setLiveBusy(false);
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profileError || profile?.role !== 'admin') {
      await supabase.auth.signOut();
      setAdminUser(null);
      setLiveError(
        profileError?.message ||
          'This account is not assigned the iGO admin role.'
      );
      setLiveBusy(false);
      return;
    }
    setAdminUser(data.user);
    setAuthPassword('');
    try {
      await refreshLiveInvoices();
    } catch (loadError) {
      setLiveError(loadError.message || 'Could not load invoices.');
    }
    setLiveBusy(false);
  };
  const signOutAdmin = async () => {
    if (supabase) await supabase.auth.signOut();
    setAdminUser(null);
    setLiveInvoices([]);
    setLiveMessage('');
  };
  const generateLiveInvoices = async (partnerId = null) => {
    if (!supabase || !adminUser) {
      setLiveError('Sign in with an iGO admin account to generate live invoices.');
      return;
    }
    setLiveBusy(true);
    setLiveError('');
    setLiveMessage('');
    let generationCompleted = false;
    try {
      const { data, error } = await supabase.rpc('generate_delivered_invoices', {
        p_partner_id: partnerId,
      });
      if (error) throw error;
      generationCompleted = true;
      await refreshLiveInvoices();
      await refreshDatabaseFinance(true);
      if (data?.length) {
        setLiveMessage(
          'Generated ' + data.length + ' live invoice(s). Each partner was notified.'
        );
      } else if (readyPackages.length > 0) {
        setLiveError(
          'No invoice was generated, although ' + readyPackages.length +
          ' package(s) still appear ready here. The package list and invoice service disagree. Refresh the data and check again before retrying.'
        );
      } else {
        setLiveMessage(
          'No delivered, uninvoiced packages are ready. The daily cutoff does not affect manual generation.'
        );
      }
    } catch (error) {
      const prefix = generationCompleted
        ? 'The invoice request completed, but the latest records could not be refreshed. '
        : 'Invoice generation failed. ';
      setLiveError(prefix + (error.message || 'Please refresh and try again.'));
    } finally {
      setLiveBusy(false);
    }
  };
  const liveAdminPanel = (
    <section style={panel}>
      <p className="approval-kicker">LIVE DATABASE · ADMIN ONLY</p>
      <h3>Manual invoice generation</h3>
      <p>Create invoices for delivered packages anytime.</p>
      {!supabaseConfigured ? (
        <p className="notice">
          Live actions unavailable: Supabase settings missing.
        </p>
      ) : !adminUser ? (
        <form
          onSubmit={signInAdmin}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))',
            gap: 12,
            alignItems: 'end',
          }}
        >
          <label>
            Admin email
            <input
              type="email"
              autoComplete="username"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
            />
          </label>
          <label>
            Admin password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
            />
          </label>
          <button style={buttonStyle} type="submit" disabled={liveBusy}>
            {liveBusy ? 'Signing in…' : 'Sign in as admin'}
          </button>
        </form>
      ) : (
        <>
          <p>Signed in as {adminUser.email} · live invoice access verified</p>
          <button
            style={buttonStyle}
            onClick={generateLiveInvoices}
            disabled={liveBusy}
          >
            {liveBusy ? 'Working…' : 'Generate live invoices now'}
          </button>
          <button
            style={{ ...buttonStyle, marginLeft: 8, background: '#56615c' }}
            onClick={signOutAdmin}
          >
            Sign out
          </button>
          <h4>Live invoices</h4>
          {liveInvoices.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  textAlign: 'left',
                }}
              >
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Partner</th>
                    <th>Delivery period</th>
                    <th>Packages</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {liveInvoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td>
                        <strong>{invoice.invoice_number}</strong>
                      </td>
                      <td>{invoice.partners?.name || invoice.partner_id}</td>
                      <td>
                        {new Date(invoice.period_start).toLocaleDateString()} –{' '}
                        {new Date(invoice.period_end).toLocaleDateString()}
                      </td>
                      <td>{invoice.invoice_items?.length || 0}</td>
                      <td>{money(invoice.subtotal)}</td>
                      <td>{invoice.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No live invoices yet.</p>
          )}
        </>
      )}
      {liveError && (
        <p role="alert" style={{ color: '#8a2d2d' }}>
          {liveError}
        </p>
      )}
      {liveMessage && <p role="status">{liveMessage}</p>}
    </section>
  );
  return (
    <section
      style={{ paddingBottom: 28, touchAction: 'pan-y' }}
      onTouchStart={startFinanceSwipe}
      onTouchEnd={finishFinanceSwipe}
      onTouchCancel={() => { financeSwipeStart.current = null; }}
    >
      {mode === 'management' && !sectionOnly && (
        <nav aria-label="Finance sections" style={{ display: 'flex', alignItems: 'stretch', gap: 4, overflowX: 'auto', whiteSpace: 'nowrap', padding: '0 2px', marginBottom: 8, borderBottom: '1px solid #dfe7e2' }}>
          {[
            ['Invoices', 'Invoices & collections'],
            ['Driver withdrawals', 'Driver withdrawal requests'],
            ['Expenses', 'Record business expense'],
            [workspace === 'Admin' ? 'Day-end' : 'Reports', workspace === 'Admin' ? 'Day-end report' : 'Daily sales report'],
            ...(canRequestStaffPayment ? [['Request payment', 'Request a payment']] : []),
            ...(canViewStaffPaymentStatus ? [['Payment status', 'Payment status']] : []),
            ['Settings', 'Payment account settings'],
          ].map(([label, target]) => (
            <button
              key={target}
              type="button"
              style={{ flex: '0 0 auto', padding: '8px 12px', background: 'transparent', color: activeFinanceTab === label ? '#155b43' : '#65736c', border: 0, borderBottom: activeFinanceTab === label ? '3px solid #17634b' : '3px solid transparent', borderRadius: 0, boxShadow: 'none', fontSize: 13, fontWeight: activeFinanceTab === label ? 700 : 600, cursor: 'pointer' }}
              onClick={() => setActiveFinanceTab(label)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {workspace === 'Admin' && activeFinanceTab === 'Request payment' && staffUser && staffProfile && <StaffOperations user={staffUser} profile={staffProfile} isOwner={isSuperadmin} view="finance" financeSection="request" />}
      {workspace === 'Admin' && activeFinanceTab === 'Payment status' && staffUser && staffProfile && <StaffOperations user={staffUser} profile={staffProfile} isOwner={isSuperadmin} view="finance" financeSection="status" />}

      {!liveMode && <div className="notice">Demo mode.</div>}
      {financeSectionVisible('Invoices','invoices') && <section style={{ ...panel, marginTop: 8 }}>
        <h3>Invoices</h3>{mode === 'management' && !invoiceFilter && <>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 10, marginBottom: 14 }}>
            <span>
              Ready to invoice: <strong>{readyPackages.length}</strong> · {money(readyPackages.reduce((sum, packageItem) => sum + Number(packageItem.fee ?? packageItem.delivery_fee ?? 0), 0))}
            </span>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => generateInvoices()}
              disabled={liveBusy || (liveMode && !adminUser) || readyPackages.length === 0}
              title={readyPackages.length === 0 ? 'No delivered packages are ready to invoice' : undefined}
            >
              {liveBusy ? 'Generating…' : liveMode ? 'Generate for all partners' : 'Generate demo invoices for all'}
            </button>
            {readyPackages.length === 0 && <span style={{ fontSize: 12, color: '#64748b' }}>No delivered packages ready to invoice.</span>}
          </div>
          {readyPartners.length > 0 && (
            <section className="ready-partners" aria-labelledby="ready-partners-heading">
              <div className="ready-partners-heading">
                <h4 id="ready-partners-heading">Ready to invoice by partner</h4>
                <label className="ready-partner-search">
                  <span className="visually-hidden">Search partners ready to invoice</span>
                  <input type="search" value={readyPartnerSearch} onChange={(event) => setReadyPartnerSearch(event.target.value)} placeholder="Search partners" aria-label="Search partners ready to invoice" />
                </label>
              </div>
              <div className="ready-partners-table-wrap">
                <table className="ready-partners-table">
                  <thead><tr><th scope="col">Partner</th><th scope="col">Packages</th><th scope="col">Amount</th><th scope="col"><span className="visually-hidden">Action</span></th></tr></thead>
                  <tbody>
                    {visibleReadyPartners.map((partner) => (
                      <tr key={partner.key}>
                        <th scope="row"><button type="button" onClick={() => openPartnerInvoices(partner)} disabled={!partner.id} title={partner.id ? 'View all invoices for ' + partner.name : 'Partner account could not be identified'} style={{ padding: 0, border: 0, background: 'none', color: 'inherit', font: 'inherit', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3, cursor: partner.id ? 'pointer' : 'default' }}>{partner.name}</button>{liveMode && !partner.id && <small className="ready-partner-warning">Partner account could not be identified; refresh before generating.</small>}</th>
                        <td>
                          <details className="ready-partner-packages">
                            <summary>{partner.count} · View packages</summary>
                            <div style={{ minWidth: 230, maxHeight: 260, overflowY: 'auto', padding: 8, border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
                              <small style={{ display: 'block', marginBottom: 6, color: '#64748b' }}>Delivered, uninvoiced packages included in this invoice</small>
                              {packagesForReadyPartner(partner).map((packageItem) => (
                                <div key={packageItem.dbId || packageItem.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '2px 12px', padding: '7px 0', borderTop: '1px solid #e2e8f0' }}>
                                  <strong>{packageItem.displayId || packageItem.id}</strong>
                                  <strong>{money(packageItem.fee ?? packageItem.delivery_fee ?? 0)}</strong>
                                  <small style={{ gridColumn: '1 / -1', color: '#64748b' }}>{packageItem.customer || packageItem.customer_name || 'Customer'} · {packageItem.area || 'Area not recorded'}{packageItem.trackingReference ? ' · ' + packageItem.trackingReference : ''}</small>
                                </div>
                              ))}
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, paddingTop: 7, borderTop: '1px solid #cbd5e1' }}><strong>Total</strong><strong>{money(partner.amount)}</strong></div>
                            </div>
                          </details>
                        </td>
                        <td>{money(partner.amount)}</td>
                        <td><button type="button" style={buttonStyle} onClick={() => generateInvoices(partner.id || null, partner.name)} disabled={liveBusy || (liveMode && (!adminUser || !partner.id))} title={liveMode && !partner.id ? 'Partner account ID is missing' : undefined}>{liveBusy ? 'Generating…' : 'Generate invoice'}</button></td>
                      </tr>
                    ))}
                    {visibleReadyPartners.length === 0 && <tr><td colSpan="4" className="ready-partners-empty">No partners match “{readyPartnerSearch}”.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {workspace === 'Admin' && liveMode && <PartnerBillingFrequency adminUser={adminUser} />}
        {!adminUser&&liveMode&&<form onSubmit={signInAdmin} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10,alignItems:"end",marginBottom:12}}><label>Admin email<input type="email" autoComplete="username" required value={authEmail} onChange={(e)=>setAuthEmail(e.target.value)}/></label><label>Admin password<input type="password" autoComplete="current-password" required value={authPassword} onChange={(e)=>setAuthPassword(e.target.value)}/></label><button style={buttonStyle} type="submit" disabled={liveBusy}>{liveBusy?"Working…":"Sign in as admin"}</button></form>}{liveError&&<p role="alert" style={{color:"#8a2d2d"}}>{liveError}</p>}{liveMessage&&<p role="status">{liveMessage}</p>}</>}
        <PartnerInvoiceLedger
          invoices={billing.invoices}
          payments={billing.payments}
          codInvoiceAllocations={billing.codInvoiceAllocations || []}
          partnerCredits={billing.partnerCredits || {}}
          accountName={billing.transferAccountName || ''}
          accountNumber={billing.transferAccountNumber || ''}
          workspace="Admin"
          liveMode={liveMode}
          canManageDueDates={isSuperadmin}
          initialFilter={invoiceFilter}
          initialPartnerId={invoicePartnerFocus.id}
          initialPartnerRequest={invoicePartnerFocus.sequence}
          anchorId="admin-partner-invoice-ledger"
          onDueDateChanged={() => refreshDatabaseFinance(true)}
        />
        {!invoiceFilter && liveMode && <RecordPartnerPayment adminUser={adminUser} onRecorded={() => refreshDatabaseFinance(true)} />}
        {!invoiceFilter && workspace === 'Admin' && isSuperadmin && liveMode && <HistoricalInvoiceForm onSaved={() => refreshDatabaseFinance(true)} />}
        {!invoiceFilter && workspace === 'Admin' && (
          <section id="invoice-extra-charges" style={{ ...panel, marginTop: 14 }}>
            <h3>Add extra invoice charge</h3>
            <p>Bill a partner for costs iGO paid, such as a boat loading fee.</p>
            <form onSubmit={saveInvoiceCharge} style={{ display: 'grid', gap: 10, maxWidth: 560 }}>
              <label>
                Invoice
                <select required value={invoiceChargeDraft.invoiceId} onChange={(event) => setInvoiceChargeDraft((draft) => ({ ...draft, invoiceId: event.target.value }))}>
                  <option value="">Choose an invoice</option>
                  {billing.invoices.filter(canEditInvoice).map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>{invoice.partner} · {invoice.id} · {money(Math.max(0, invoice.amount - getPaid(invoice.id)))} due</option>
                  ))}
                </select>
              </label>
              <label>Charge description<input required maxLength={160} placeholder="e.g. Boat loading fee" value={invoiceChargeDraft.description} onChange={(event) => setInvoiceChargeDraft((draft) => ({ ...draft, description: event.target.value }))} /></label>
              <label>Amount (MVR)<input required type="number" min="0.01" step="0.01" value={invoiceChargeDraft.amount} onChange={(event) => setInvoiceChargeDraft((draft) => ({ ...draft, amount: event.target.value }))} /></label>
              <div><button style={buttonStyle} type="submit" disabled={invoiceChargeSaving}>{invoiceChargeSaving ? 'Adding charge…' : 'Add charge to invoice'}</button></div>
            </form>
          </section>
        )}
      </section>}
      {mode === 'management' && (
      <>
      {financeSectionVisible('Invoices','approvals') && <section id="admin-payment-review" style={panel}>
        <h3>Payments awaiting review</h3>
        {paymentReviewFeedback && <p role={paymentReviewFeedback.type === 'error' ? 'alert' : 'status'} aria-live={paymentReviewFeedback.type === 'error' ? 'assertive' : 'polite'} className="notice" style={paymentReviewFeedback.type === 'error' ? { color: '#7f1d1d', background: '#fee2e2', border: '1px solid #fca5a5' } : undefined}>{paymentReviewFeedback.message}</p>}
        {pendingPayments.length ? (
          pendingPayments.map((payment) => {
            const invoiceDues = (payment.invoiceDues || []).filter((invoice) => invoice?.invoiceId);
            const invoiceLabels = invoiceDues.length
              ? invoiceDues.map((invoice) => invoice.invoiceId)
              : String(payment.invoiceId || '').split(',').map((invoiceId) => invoiceId.trim()).filter(Boolean);
            const invoiceBalanceTotal = invoiceDues.reduce((sum, invoice) => sum + Number(invoice.amount || 0), 0);
            const compactInvoiceId = (invoiceId) => (
              invoiceId.length <= 24
                ? invoiceId
                : invoiceId.slice(0, invoiceId.startsWith('INV-') ? 13 : 12) + '…' + invoiceId.slice(-6)
            );
            return (
              <article className="payment-review-card" key={payment.id}>
                <header className="payment-review-header">
                  <div className="payment-review-title">
                    <strong className="payment-review-partner">{payment.partner || 'Partner'}</strong>
                    <div className="payment-review-invoices" aria-label="Invoices included in this payment">
                      <span className="payment-review-count">{invoiceLabels.length} invoice{invoiceLabels.length === 1 ? '' : 's'}</span>
                      {invoiceLabels.slice(0, 2).map((invoiceId) => (
                        <code key={invoiceId} title={invoiceId}>{compactInvoiceId(invoiceId)}</code>
                      ))}
                      {invoiceLabels.length > 2 && <span className="payment-review-more">+{invoiceLabels.length - 2} more</span>}
                    </div>
                  </div>
                  <strong className="payment-review-amount">{money(payment.amount)}</strong>
                </header>
                {invoiceLabels.length > 0 && (
                  <details className="payment-review-receipt">
                    <summary>View payment receipt</summary>
                    <div className="payment-receipt">
                      <header className="payment-receipt-heading">
                        <div><span>Payment receipt</span><strong>{payment.partner || 'Partner'}</strong></div>
                        <strong className="payment-receipt-total">{money(payment.amount)}</strong>
                      </header>
                      <div className="payment-receipt-summary">
                        <div><span>Invoices included</span><strong>{invoiceLabels.length}</strong></div>
                        <div><span>Invoice balance total</span><strong>{invoiceDues.length ? money(invoiceBalanceTotal) : 'Unavailable'}</strong></div>
                        <div><span>Reference</span><strong>{payment.reference || '—'}</strong></div>
                        <div><span>Transfer date</span><strong>{payment.transferDate || '—'}</strong></div>
                      </div>
                      <ol className="payment-receipt-invoices">
                        {invoiceLabels.map((invoiceId, index) => {
                          const invoice = invoiceDues.find((item) => item.invoiceId === invoiceId);
                          return (
                            <li key={invoiceId}>
                              <div className="payment-receipt-invoice-heading">
                                <code>{invoiceId}</code>
                                <strong>{invoice ? money(invoice.amount) : 'Amount unavailable'}</strong>
                              </div>
                              {invoice?.lines?.length > 0 && (
                                <ul>
                                  {invoice.lines.map((line, lineIndex) => (
                                    <li key={line.id || lineIndex}>
                                      <span>{line.description || line.packageId || 'Invoice item'}</span>
                                      <span>{money(line.amount)}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                      <p>Invoice amounts show the outstanding balance available when this payment was submitted. Compare the itemized invoices with the payment slip above.</p>
                    </div>
                  </details>
                )}
                <div className="payment-review-metadata">
                  <div><span>Reference</span><strong>{payment.reference || '—'}</strong></div>
                  <div><span>Transfer date</span><strong>{payment.transferDate || '—'}</strong></div>
                  <div><span>Payment slip</span><PaymentSlipLink path={payment.slipPath} name={payment.slipName} /></div>
                </div>
                <div className="payment-review-fields">
                  <label>
                    Amount verified received (MVR)
                    <input
                      type="number"
                      min="0.01"
                      max={payment.amount}
                      step="0.01"
                      value={paymentReviewDrafts[payment.id]?.amount ?? payment.amount}
                      onChange={(event) => setPaymentReviewDrafts((current) => ({ ...current, [payment.id]: { ...current[payment.id], amount: event.target.value } }))}
                    />
                  </label>
                  <label>
                    Rejection reason
                    <textarea
                      rows={2}
                      value={paymentReviewDrafts[payment.id]?.reason || ''}
                      onChange={(event) => setPaymentReviewDrafts((current) => ({ ...current, [payment.id]: { ...current[payment.id], reason: event.target.value } }))}
                      placeholder="Explain what needs to be corrected"
                    />
                  </label>
                </div>
                <p className="payment-review-hint">Any amount above the included invoice balances becomes usable partner credit.</p>
                <div className="payment-review-actions">
                  <button type="button" style={buttonStyle} disabled={paymentReviewBusyId === payment.id} onClick={() => decidePayment(payment, 'confirmed')}>
                    {paymentReviewBusyId === payment.id ? 'Approving…' : 'Approve verified amount'}
                  </button>
                  <button
                    type="button"
                    style={{ ...buttonStyle, background: '#8a2d2d', opacity: paymentReviewDrafts[payment.id]?.reason?.trim() ? 1 : 0.55 }}
                    disabled={!paymentReviewDrafts[payment.id]?.reason?.trim()}
                    onClick={() => decidePayment(payment, 'rejected')}
                  >
                    Reject with reason
                  </button>
                </div>
              </article>
            );
          })
        ) : (
          <p>None pending.</p>
        )}
      </section>}
      {financeSectionVisible('Driver withdrawals','riders') && <section id="admin-withdrawal-requests" style={panel}>
        <h3>Driver withdrawal requests</h3>
        <p>New requests: <strong>{withdrawalRequests.filter((request) => request.status === 'pending').length}</strong> · Review bank details and record decisions.</p>
        {withdrawalRequests.length ? (
          withdrawalRequests
            .slice()
            .sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt))
            .map((request) => (
              <article className="application-card" key={request.id} style={{ padding: 14, marginBottom: 10 }}>
                <strong>{request.driver} · MVR {Number(request.amount).toFixed(2)}</strong>
                <p><span title={request.id}>{shortWithdrawalRequestId(request.id)}</span> · Requested {new Date(request.requestedAt).toLocaleString()}</p>
                <p>Status: <strong>{request.status}</strong>{request.reviewedAt ? ' · Reviewed ' + new Date(request.reviewedAt).toLocaleString() : ''}</p>
                <p>Bank: {request.bankDetails?.bankName || 'Not provided'} · Account name: {request.bankDetails?.accountHolder || 'Not provided'}</p>
                <p>Account number: {request.bankDetails?.accountNumber || 'Not provided'}{request.bankDetails?.branch ? ' · Branch: ' + request.bankDetails.branch : ''}</p>
                {request.status === 'pending' && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button style={buttonStyle} onClick={() => decideDriverWithdrawal(request.id, 'approved')}>Approve withdrawal</button>
                    <button style={{ ...buttonStyle, background: '#8a2d2d' }} onClick={() => decideDriverWithdrawal(request.id, 'rejected')}>Reject request</button>
                  </div>
                )}
                {request.status === 'approved' && <button style={buttonStyle} onClick={() => decideDriverWithdrawal(request.id, 'paid')}>Record payment made</button>}
              </article>
            ))
        ) : (
          <p>No driver withdrawal requests.</p>
        )}
      </section>}
      {financeSectionVisible('Expenses','expenses') && <section style={panel}>
        <h3>Record business expense</h3>
        <p>Record paid costs such as petrol, maintenance, or supplies.</p>
        <form onSubmit={recordExpense} className="finance-expense-form">
          <label>Date<input type="date" required value={expenseDraft.date} onChange={(event) => setExpenseDraft((current) => ({ ...current, date: event.target.value }))} /></label>
          <label>Category<select value={expenseDraft.category} onChange={(event) => setExpenseDraft((current) => ({ ...current, category: event.target.value }))}>{['Fuel / petrol', 'Vehicle maintenance', 'Supplies', 'Rent', 'Utilities', 'Company registration', 'Website and hosting', 'Software subscriptions', 'Marketing', 'Bank charges', 'Other'].map((category) => <option key={category}>{category}</option>)}</select></label>
          <label>Description<input required placeholder="Petrol for delivery van" value={expenseDraft.description} onChange={(event) => setExpenseDraft((current) => ({ ...current, description: event.target.value }))} /></label>
          <label>Paid to<input required placeholder="Supplier or recipient" value={expenseDraft.paidTo} onChange={(event) => setExpenseDraft((current) => ({ ...current, paidTo: event.target.value }))} /></label>
          <label>Amount (MVR)<input type="number" min="0.01" step="0.01" required value={expenseDraft.amount} onChange={(event) => setExpenseDraft((current) => ({ ...current, amount: event.target.value }))} /></label>
          <label>Receipt / reference (optional)<input value={expenseDraft.reference} onChange={(event) => setExpenseDraft((current) => ({ ...current, reference: event.target.value }))} /></label>
          <button style={buttonStyle} type="submit">Record paid expense</button>
        </form>
        {financeSectionVisible('Expenses','expenses')&&<><h3>Recorded expenses</h3><div className="accounting-table"><table><thead><tr><th>Date</th><th>Category / description</th><th>Paid to</th><th>Amount</th><th>Reference</th></tr></thead><tbody>{billing.expenses.map(e=><tr key={e.id}><td>{e.date||e.expenseDate||'—'}</td><td>{e.category} · {e.description}</td><td>{e.paidTo}</td><td>{money(e.amount)}</td><td>{e.reference||'—'}</td></tr>)}</tbody></table></div>{!billing.expenses.length&&<p>No recorded expenses.</p>}</>}
      </section>}
      {financeSectionVisible(workspace === 'Admin' ? 'Day-end' : 'Reports','reports') && <>
      {workspace === 'Admin' && <DayEndReport packages={packages} invoices={billing.invoices} payments={billing.payments} expenses={billing.expenses} withdrawals={withdrawalRequests} />}
      {workspace !== 'Admin' && (
      <section style={panel}>
        <h3>Daily sales report</h3>
        <form onSubmit={generateDailySalesReport} className="finance-report-controls no-print">
          <label>Date<input type="date" required value={dailySalesDate} onChange={(event) => setDailySalesDate(event.target.value)} /></label>
          <button style={buttonStyle} type="submit">Generate report</button>
        </form>
        {dailySalesGenerated && (
          <>
            <details open className="daily-sales-report-details">
  <summary>Daily sales report details</summary>
  <p className="finance-report-meta">{dailySalesGenerated.date} · Generated {new Date(dailySalesGenerated.generatedAt).toLocaleString()}</p>
            <div className="stats-grid finance-report-totals">
              <article className="stat-card"><span>Delivered packages</span><strong>{dailySalesRows.length}</strong></article>
              <article className="stat-card"><span>Delivery sales</span><strong>{money(dailySalesTotal)}</strong></article>
            </div>
            <div className="finance-report-actions no-print">
              <button style={{ ...buttonStyle, background: '#48564f' }} type="button" onClick={exportDailySalesReport}>Export CSV</button>
            </div>
            <div className="finance-report-table-wrap">
              <table className="finance-report-table">
                <thead><tr><th>Invoice</th><th>Partner</th><th>Package</th><th>Customer</th><th>Fee</th><th>Status</th></tr></thead>
                <tbody>
                  {dailySalesRows.length ? dailySalesRows.map((row) => (
                    <tr key={row.packageId}>
                      <td>{row.invoice}</td><td>{row.partner}</td><td>{row.packageId}</td><td>{row.customer}</td><td>{money(row.amount)}</td><td>{row.invoiceStatus}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan="6">No delivered packages for this date.</td></tr>
                  )}
                  <tr><th colSpan="4">Total sales</th><th>{money(dailySalesTotal)}</th><td /></tr>
                </tbody>
              </table>
            </div>
            </details>
          </>
        )}
      </section>
      )}
      <section className="finance-report-print" style={panel}>
        <div className="finance-report-heading">
          <div>
            <p className="approval-kicker">IGO DELIVERY · FINANCE</p>
            <h3>Financial report</h3>
            <p>Revenue, gross profit, expenses, cash flow, and transaction detail.</p>
          </div>
        </div>
        <form onSubmit={generateFinancialReport} className="finance-report-controls no-print">
          <label>Report month<input type="month" required value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} /></label>
          <button style={{ ...buttonStyle, background: '#f6cf32', color: '#202124' }} type="submit">Generate report</button>
        </form>
        {reportGeneratedAt ? (
          <>
            <p className="finance-report-meta">Period: {reportPeriod.start} to {reportPeriod.end} · Generated {new Date(reportGeneratedAt).toLocaleString()}</p>
            <p className="finance-report-meta">Revenue uses invoice dates. Cash flow uses confirmed payment and paid-cost dates. Direct costs include driver withdrawals, fuel, and vehicle maintenance.</p>
            <div className="finance-report-table-wrap">
              <table className="finance-report-table finance-report-summary-table">
                <thead><tr><th>Financial measure</th><th>Amount (MVR)</th></tr></thead>
                <tbody>
                  <tr><td>Revenue</td><td>{money(reportSummary.revenue)}</td></tr>
                  <tr><td>Direct delivery costs</td><td>{money(reportDirectCosts)}</td></tr>
                  <tr className="finance-report-highlight"><th>Gross profit</th><th>{money(reportGrossProfit)}</th></tr>
                  <tr><td>Operating expenses</td><td>{money(reportOperatingExpenses)}</td></tr>
                  <tr><td>Total expenses</td><td>{money(reportSummary.totalExpenses)}</td></tr>
                  <tr className="finance-report-highlight"><th>Net profit / (loss)</th><th>{money(reportNet)}</th></tr>
                  <tr><td>Cash receipts</td><td>{money(reportSummary.cashReceipts)}</td></tr>
                  <tr><td>Cash payments</td><td>{money(reportSummary.cashPayments)}</td></tr>
                  <tr><th>Net cash flow</th><th>{money(reportSummary.netCashFlow)}</th></tr>
                </tbody>
              </table>
            </div>
            <div className="finance-report-actions no-print">
              <button style={buttonStyle} type="button" onClick={printFinancialReport}>Print report</button>
              <button style={{ ...buttonStyle, background: '#48564f' }} type="button" onClick={exportFinancialReport}>Export Excel workbook</button>
            </div>
            <div className="finance-report-table-wrap">
              <table className="finance-report-table">
                <thead><tr><th>Date</th><th>Type</th><th>Reference</th><th>Payee / From</th><th>Details</th><th>Cash received</th><th>Cash paid</th></tr></thead>
                <tbody>
                  {reportRows.length ? reportRows.map((row, index) => (
                    <tr key={row.reference + '-' + index}>
                      <td>{localDateKey(row.date)}</td><td>{row.type}</td><td>{row.reference}</td><td>{row.party}</td><td>{row.details || '—'}</td><td>{row.income ? money(row.income) : '—'}</td><td>{row.outgoing ? money(row.outgoing) : '—'}</td>
                    </tr>
                  )) : <tr><td colSpan="7">No transactions in this report month.</td></tr>}
                </tbody>
                <tfoot><tr><th colSpan="5">Cash totals</th><th>{money(reportReceived)}</th><th>{money(reportOutgoings)}</th></tr></tfoot>
              </table>
            </div>
          </>
        ) : (
          <p>Choose a report month and generate the monthly and annual Excel report.</p>
        )}
      </section>
      <section style={panel}>
        <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0 }}>Monthly financial overview</h3>
            <p style={{ margin: '6px 0 0', color: '#65736c' }}>
              Showing {overviewMonthLabel(overviewMonth)} · compared with {overviewMonthLabel(previousOverviewMonth)}
            </p>
          </div>
          <label style={{ display: 'grid', gap: 6, minWidth: 170 }}>
            Month
            <input
              aria-label="Overview month"
              type="month"
              value={overviewMonth}
              max={localDateKey(new Date()).slice(0, 7)}
              onChange={(event) => setOverviewMonth(event.target.value)}
            />
          </label>
        </header>
        <div className="stats-grid">
          <article className="stat-card">
            <span>Delivered package value</span>
            <strong>{money(overviewTotals.deliveredValue)}</strong>
            <small>{overviewComparison(overviewTotals.deliveredValue, previousOverviewTotals.deliveredValue)}</small>
          </article>
          <article className="stat-card">
            <span>Estimated driver shares</span>
            <strong>{overviewTotals.estimatedDriverShares === null ? '—' : money(overviewTotals.estimatedDriverShares)}</strong>
            <small>{overviewTotals.estimatedDriverShares === null ? (overviewDriverRatesError || 'Waiting for driver share rates.') : overviewComparison(overviewTotals.estimatedDriverShares, previousOverviewTotals.estimatedDriverShares)}</small>
          </article>
          <article className="stat-card">
            <span>Recorded business expenses</span>
            <strong>{money(overviewTotals.recordedExpenses)}</strong>
            <small>{overviewComparison(overviewTotals.recordedExpenses, previousOverviewTotals.recordedExpenses)}</small>
          </article>
          <article className="stat-card">
            <span>Estimated operating result</span>
            <strong>{overviewTotals.estimatedOperatingResult === null ? '—' : money(overviewTotals.estimatedOperatingResult)}</strong>
            <small>{overviewTotals.estimatedOperatingResult === null ? 'Unavailable until driver shares load.' : overviewComparison(overviewTotals.estimatedOperatingResult, previousOverviewTotals.estimatedOperatingResult)}</small>
          </article>
          <article className="stat-card">
            <span>Outstanding invoices</span>
            <strong>{money(overviewTotals.outstandingInvoices)}</strong>
            <small>{overviewComparison(overviewTotals.outstandingInvoices, previousOverviewTotals.outstandingInvoices)}</small>
          </article>
          <article className="stat-card">
            <span>Payments confirmed</span>
            <strong>{money(overviewTotals.payments)}</strong>
            <small>{overviewComparison(overviewTotals.payments, previousOverviewTotals.payments)}</small>
          </article>
          <article className="stat-card">
            <span>Net after driver withdrawals</span>
            <strong>{money(overviewTotals.netAfterWithdrawals)}</strong>
            <small>{overviewComparison(overviewTotals.netAfterWithdrawals, previousOverviewTotals.netAfterWithdrawals)}</small>
          </article>
        </div>
        <p style={{ margin: '10px 0 0', color: '#65736c', fontSize: 13 }}>
          Estimated operating result = delivered fees earned − estimated driver shares − recorded business expenses. Expenses are recorded when paid, so unpaid expenses and other costs may be missing; this is not a finalized accounting profit and loss statement.
        </p>
      </section>

      </>}
      {(!sectionOnly || sectionOnly==='riders') && <section style={panel}>
        <h3>Recorded driver outgoings</h3>
        <p>Paid withdrawals · Total out: {money(withdrawalRequests.filter((request) => request.status === 'paid').reduce((sum, request) => sum + Number(request.amount || 0), 0))}</p>
        {withdrawalRequests.some((request) => request.status === 'paid') ? (
          withdrawalRequests.filter((request) => request.status === 'paid').map((request) => (
            <article className="application-card" key={'out-' + request.id} style={{ padding: 14, marginBottom: 10 }}>
              <strong>{request.driver} · {money(request.amount)}</strong>
              <p><span title={request.id}>{shortWithdrawalRequestId(request.id)}</span> · Paid {new Date(request.paid_at || request.reviewedAt || request.requestedAt).toLocaleString()}</p>
              <p>{request.bankDetails?.bankName || 'Bank not recorded'} · {request.bankDetails?.accountHolder || 'Account name missing'} · {request.bankDetails?.accountNumber || 'Account number missing'}{request.bankDetails?.branch ? ' · ' + request.bankDetails.branch : ''}</p>
            </article>
          ))
        ) : (
          <p>No approved driver withdrawals recorded.</p>
        )}
      </section>}

      {financeSectionVisible('Settings','bank') && <section style={panel}>
        <h3>Payment account settings</h3>
        <p>
          Shown to partners on unpaid invoices. {liveMode ? 'Saved in the database.' : 'Saved in this demo workspace.'}
        </p>
        <label>
          Account name
          <input
            value={billing.transferAccountName || ''}
            onChange={(e) =>
              setBilling((current) => ({
                ...current,
                transferAccountName: e.target.value,
              }))
            }
          />
        </label>
        <label>
          Account number
          <input
            value={billing.transferAccountNumber || ''}
            onChange={(e) =>
              setBilling((current) => ({
                ...current,
                transferAccountNumber: e.target.value,
              }))
            }
          />
        </label>
        <button style={buttonStyle} type="button" onClick={persistPaymentAccount}>
          Save payment account
        </button>
      </section>}
      </>
      )}
      {liveMode && databaseFinanceError && <p role="alert" className="notice">{databaseFinanceError}</p>}
      {notice && workspace !== 'Partner' && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
    </section>
  );
}

function PublicPackageTracking({ token }) {
  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    supabase.functions.invoke('public-package-tracking', { body: { token } })
      .then(({ data, error: invokeError }) => {
        if (!active) return;
        if (invokeError || data?.error) throw new Error(data?.error || 'This tracking link could not be opened.');
        setTracking(data);
        setError('');
      })
      .catch(async (invokeError) => {
        if (!active) return;
        let message = invokeError?.message || 'This tracking link could not be opened.';
        try {
          const body = await invokeError?.context?.json?.();
          if (body?.error) message = body.error;
        } catch {}
        setError(message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);
  const labels = {
    awaiting_collection: 'Awaiting pickup',
    picked_up: 'Picked up',
    out_for_delivery: 'Out for delivery',
    delivered: 'Delivered',
    failed_delivery: 'Delivery attempt failed',
    returned_to_godown: 'Returned to sender',
    cancelled: 'Cancelled',
  };
  const statusText = labels[tracking?.status] || 'Status updated';
  const updatedText = tracking?.updatedAt
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(tracking.updatedAt))
    : '';
  return <main className="public-tracking-page" style={{ minHeight: '100vh', display: 'grid', placeItems: 'start center', padding: '32px 16px', background: 'var(--page-bg, #f4f6f8)' }}>
    <section className="card" style={{ width: 'min(100%, 520px)', padding: 24, display: 'grid', gap: 12 }}>
      <img src="/igo-logo-transparent-v2.png" alt="iGO Delivery" width="64" height="48" style={{ objectFit: 'contain' }} />
      <p className="eyebrow" style={{ margin: 0 }}>PACKAGE TRACKING</p>
      <h1 style={{ margin: 0, fontSize: 24 }}>Track your package</h1>
      {loading ? <p className="muted">Loading latest status…</p> : error ? <p role="alert" className="notice">{error}</p> : <>
        <div style={{ borderTop: '1px solid var(--border, #e2e7ed)', paddingTop: 14 }}>
          <small className="muted">Tracking reference</small>
          <strong style={{ display: 'block', fontSize: 18 }}>{tracking.reference}</strong>
        </div>
        <div style={{ borderRadius: 12, padding: 16, background: 'var(--soft-surface, #eef6f2)' }}>
          <small className="muted">Current status</small>
          <strong style={{ display: 'block', marginTop: 4, fontSize: 20 }}>{statusText}</strong>
        </div>
        {tracking.area && <p style={{ margin: 0 }}><span className="muted">Delivery area · </span>{tracking.area}</p>}
        {updatedText && <small className="muted">Last updated {updatedText}</small>}
      </>}
      <small className="muted">For help, contact the partner who sent you this link.</small>
    </section>
  </main>;
}

function App({ workspaceRootRef }) {
  const trackingToken = new URLSearchParams(window.location.search).get('track');
  if (trackingToken) return <PublicPackageTracking token={trackingToken} />;
  return <MainApp workspaceRootRef={workspaceRootRef} />;
}

export default App;
