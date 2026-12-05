import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { createPackages, getCurrentPartnerId, loadAiAssistantVisibility, loadPartnerDeliveryPricing } from './igoDatabase';
import './IgoAssistant.css';

const areas = ['Malé', 'Hulhumalé Phase 1', 'Hulhumalé Phase 2', 'Boat'];
// Match the existing website's default Malé-origin pricing.
const feeByArea = { 'Malé': 25, 'Hulhumalé Phase 1': 35, 'Hulhumalé Phase 2': 45, 'Boat': 25 };
const sizeLabels = { S: 'Small', M: 'Medium', L: 'Large', XL: 'Extra large' };
const configuredSizes = pricing => Object.keys(sizeLabels).filter(size => Number.isFinite(Number(pricing?.packageSizeRates?.[size])) && Number(pricing.packageSizeRates[size]) > 0);
const allowedAreas = pricing => pricing?.pricingMode === 'package_size' ? ['Malé', 'Hulhumalé', 'Boat'] : areas;
const validCod = value => /^\d{1,6}(?:\.\d{1,2})?$/.test(String(value).trim()) && Number(value) > 0;
function deliveryFee(pricing, area, size, routeFrom = '') {
  if (!pricing || !allowedAreas(pricing).includes(area)) return null;
  if (pricing.pricingMode === 'package_size') return configuredSizes(pricing).includes(size) ? Number(pricing.packageSizeRates[size]) : null;
  if (pricing.pricingMode === 'agreed_flat') return Number.isFinite(Number(pricing.agreedDeliveryFee)) && Number(pricing.agreedDeliveryFee) > 0 ? Number(pricing.agreedDeliveryFee) : null;
  if (pricing.pricingMode === 'route_matrix') { const fee = Number(pricing.routePricingRates?.[routeFrom]?.[area]); return Number.isFinite(fee) && fee > 0 ? fee : null; }
  return pricing.pricingMode === 'route' ? feeByArea[area] ?? null : null;
}
const pricingKey = p => JSON.stringify([p?.pricingMode, Number(p?.agreedDeliveryFee || 0), configuredSizes(p).map(size => [size, Number(p.packageSizeRates[size])]), p?.routePricingRates || {}, Boolean(p?.codEnabled)]);
const emptyMessages = [{ role: 'assistant', content: 'Hello! I’m the iGO AI assistant. Ask me about our delivery services, or sign in to get help with your workspace.' }];
const blank = { customer: '', phone: '', area: '', routeFrom: '', address: '', boatName: '', boatLocation: '', departureTime: '', landmark: '', item: '', notes: '', packageSize: '', codAmount: '', trackingReference: '' };

function currentWorkspace() {
  try {
    const data = JSON.parse(sessionStorage.getItem('igo-navigation') || '{}');
    return ['Partner', 'Driver', 'Admin', 'Staff', 'Finance'].includes(data.workspace) ? data.workspace : 'Public';
  } catch {
    return 'Public';
  }
}

export default function IgoAssistant({ workspaceRoot }) {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [workspace, setWorkspace] = useState('Public');
  const [messages, setMessages] = useState(emptyMessages);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingPackages, setPendingPackages] = useState([]);
  const [partnerPricing, setPartnerPricing] = useState(null);
  const [draftPartnerId, setDraftPartnerId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [lastCreated, setLastCreated] = useState([]);
  const bottomRef = useRef(null);
  const launcherRef = useRef(null);
  const submitted = useRef(false);
  const sendMessageRef = useRef(null);
  const scopeRef = useRef('Public');
  const scopeVersion = useRef(0);
  function syncWorkspace() {
    const next=currentWorkspace();
    if (scopeRef.current !== next) {
      scopeRef.current=next; scopeVersion.current++;
      setMessages(emptyMessages); setPendingPackages([]); setDraft(''); setError(''); setLastCreated([]); setPartnerPricing(null); setDraftPartnerId(null);
    }
    setWorkspace(next);
    return next;
  }

  // Load the superadmin setting before showing the launcher, and refresh it so
  // a change takes effect across other active workspaces/tabs without a reload.
  useEffect(() => {
    let active = true;
    const hideAssistant = () => {
      setVisible(false);
      setOpen(false);
      setPendingPackages([]);
      setLastCreated([]);
      setDraft('');
    };
    async function refreshVisibility() {
      try {
        const enabled = await loadAiAssistantVisibility();
        if (!active) return;
        if (enabled) setVisible(true);
        else hideAssistant();
      } catch {
        // If the setting cannot be verified, don't expose the assistant.
        if (active) hideAssistant();
      }
    }
    void refreshVisibility();
    const timer = window.setInterval(refreshVisibility, 30000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refreshVisibility();
    };
    const onStorage = event => {
      if (event.key === 'igo-ai-visibility-refresh') void refreshVisibility();
    };
    const onSettingChanged = () => { void refreshVisibility(); };
    window.addEventListener('focus', refreshVisibility);
    window.addEventListener('storage', onStorage);
    window.addEventListener('igo-ai-visibility-changed', onSettingChanged);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshVisibility);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('igo-ai-visibility-changed', onSettingChanged);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // A shared browser must not expose one account's previous chat after logout/login.
  useEffect(() => {
    if (!supabase) return undefined;
    let accountId = null;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) accountId = data?.session?.user?.id || null;
    }).catch(() => {});
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT') return;
      const nextId = session?.user?.id || null;
      if (accountId !== nextId) {
        scopeVersion.current++;
        scopeRef.current = 'Public';
        setMessages(emptyMessages);
        setPendingPackages([]);
        setPartnerPricing(null);
        setDraftPartnerId(null);
        setLastCreated([]);
        setError('');
        setDraft('');
        setWorkspace('Public');
      }
      accountId = nextId;
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    function sync() { syncWorkspace(); }
    sync();
    window.addEventListener('focus', sync);
    window.addEventListener('popstate', sync);
    window.addEventListener('storage', sync);
    const timer = window.setInterval(sync, 500);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', sync);
      window.removeEventListener('popstate', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    syncWorkspace();
  }, [open]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, pendingPackages, busy, open, error]);

  // Keep the launcher at bottom right unless a visible page control is in its way.
  useEffect(() => {
    const launcher = launcherRef.current;
    const main = workspaceRoot?.querySelector('.main');
    if (!visible || open || !launcher || !main) return undefined;
    let frame = 0;
    let lift = 0;
    const gap = 6;
    const controls = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex="0"]';
    const update = () => {
      frame = 0;
      const rect = launcher.getBoundingClientRect();
      const preferredTop = rect.top + lift;
      const boxes = Array.from(main.querySelectorAll(controls), el => el.getBoundingClientRect())
        .filter(r => r.width && r.height && r.bottom > 0 && r.top < rect.bottom + lift
          && r.right + gap > rect.left && r.left - gap < rect.right)
        .sort((a, b) => b.top - a.top);
      let top = preferredTop;
      for (const r of boxes) {
        if (r.bottom + gap > top && r.top - gap < top + rect.height) top = r.top - gap - rect.height;
      }
      const headerBottom = main.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
      const hasRoom = top >= Math.max(gap, headerBottom + gap);
      const next = hasRoom ? preferredTop - top : 0;
      launcher.toggleAttribute('data-igo-ai-no-clearance', !hasRoom);
      if (next !== lift) {
        lift = next;
        launcher.style.setProperty('--igo-ai-lift', lift + 'px');
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const changes = new MutationObserver(schedule);
    changes.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
    const sizes = new ResizeObserver(schedule);
    sizes.observe(main);
    sizes.observe(launcher);
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      sizes.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      launcher.style.removeProperty('--igo-ai-lift');
      launcher.removeAttribute('data-igo-ai-no-clearance');
    };
  }, [workspaceRoot, visible, open]);

  async function sendMessage(text = draft) {
    const message = String(text || '').trim();
    if (!message || busy || saving || submitted.current) return;
    submitted.current = true;
    setDraft('');
    setError('');
    setLastCreated([]);
    setPendingPackages([]);
    setPartnerPricing(null);
    setDraftPartnerId(null);
    const sameScope = currentWorkspace() === scopeRef.current && currentWorkspace() === workspace;
    const activeWorkspace = syncWorkspace();
    const version = scopeVersion.current;
    const previous = sameScope ? messages.slice(-6) : [];
    setMessages(current => [...current, { role: 'user', content: message }]);
    setBusy(true);
    try {
      const { data: { session } } = supabase
        ? await supabase.auth.getSession()
        : { data: { session: null } };
      const response = await fetch('/api/igo-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: 'Bearer ' + session.access_token } : {}),
        },
        body: JSON.stringify({ message, workspace: activeWorkspace, history: previous }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Sorry, the assistant is unavailable.');
      const latestSession = supabase ? (await supabase.auth.getSession()).data.session : null;
      if (scopeVersion.current !== version || currentWorkspace() !== activeWorkspace || latestSession?.user?.id !== session?.user?.id) return;
      setWorkspace(payload.workspace || 'Public');
      setMessages(current => [...current, { role: 'assistant', content: payload.reply || 'How can I help?' }]);
      if (Array.isArray(payload.packages) && payload.packages.length) {
        if (!payload.partnerId || !payload.partnerPricing) throw new Error('Partner pricing could not be verified. Please try again.');
        const currentId = await getCurrentPartnerId();
        if (currentId !== payload.partnerId) throw new Error('Your partner account changed. Please start a new draft.');
        setPartnerPricing(payload.partnerPricing);
        setDraftPartnerId(payload.partnerId);
        setPendingPackages(payload.packages.map(p => ({ ...blank, ...p, area: payload.partnerPricing.pricingMode === 'package_size' && String(p.area).startsWith('Hulhumalé Phase') ? 'Hulhumalé' : p.area, routeFrom: areas.includes(p.routeFrom) ? p.routeFrom : '', packageSize: configuredSizes(payload.partnerPricing).includes(p.packageSize) ? p.packageSize : '', codAmount: payload.partnerPricing.codEnabled && validCod(p.codAmount) ? p.codAmount : '' })));
      }
    } catch (e) {
      if (scopeVersion.current === version && currentWorkspace() === activeWorkspace) setError(e.message || 'Could not contact the assistant.');
    } finally {
      submitted.current = false;
      setBusy(false);
    }
  }

  // The partner dashboard can send a question straight into this same assistant,
  // preserving the authenticated conversation and its package-review safeguards.
  sendMessageRef.current = sendMessage;
  useEffect(() => {
    async function onPartnerQuickAsk(event) {
      const prompt = String(event?.detail?.message || '').trim().slice(0, 1200);
      if (!prompt) return;
      // Check the live superadmin switch; it may have changed in another session.
      let allowed = false;
      try { allowed = await loadAiAssistantVisibility(); } catch { /* fail closed */ }
      if (!allowed) return;
      setVisible(true);
      syncWorkspace();
      setOpen(true);
      if (busy || saving || submitted.current) {
        setDraft(prompt);
        return;
      }
      void sendMessageRef.current?.(prompt);
    }
    window.addEventListener('igo-ai-quick-ask', onPartnerQuickAsk);
    return () => window.removeEventListener('igo-ai-quick-ask', onPartnerQuickAsk);
  }, [busy, saving]);

  function editPackage(index, field, value) {
    setPendingPackages(current => current.map((p, i) => i === index ? { ...p, [field]: value } : p));
  }

  async function confirmPackages() {
    if (saving || !pendingPackages.length) return;
    setError('');
    if (!supabase) { setError('Please sign in before registering packages.'); return; }
    if (!partnerPricing || !draftPartnerId) throw new Error('Partner pricing is unavailable. Start a new draft.');
    const entries = pendingPackages.map((p, index) => {
      const phone = p.phone.trim().replace(/^\+960[\s-]*/, '').replace(/[\s-]/g, '');
      if (!allowedAreas(partnerPricing).includes(p.area)) throw new Error('Package ' + (index + 1) + ': select a destination.');
      if (!p.customer.trim() && !phone) throw new Error('Package ' + (index + 1) + ': enter a recipient name or phone.');
      if (phone && !/^[79]\d{6}$/.test(phone)) throw new Error('Package ' + (index + 1) + ': enter a valid 7-digit Maldives number.');
      if (p.area === 'Boat' && (!p.customer.trim() || !phone)) throw new Error('Package ' + (index + 1) + ': boat deliveries need the recipient name and phone.');
      if (p.area === 'Boat' && !p.boatName.trim()) throw new Error('Package ' + (index + 1) + ': enter the boat name.');
      if (p.area !== 'Boat' && !p.address.trim()) throw new Error('Package ' + (index + 1) + ': enter the delivery address.');
      if (p.departureTime.trim() && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p.departureTime.trim())) throw new Error('Package ' + (index + 1) + ': use 24-hour HH:MM departure time.');
      const fee = deliveryFee(partnerPricing, p.area, p.packageSize, p.routeFrom);
      if (fee == null) throw new Error('Package ' + (index + 1) + ': ' + (partnerPricing.pricingMode === 'package_size' ? 'choose a configured package size.' : 'delivery rate is unavailable.'));
      if (p.codAmount && (!partnerPricing.codEnabled || !validCod(p.codAmount))) throw new Error('Package ' + (index + 1) + ': enter a valid COD amount.');
      return {
        customer: p.customer.trim(), phone, trackingReference: p.trackingReference.trim(),
        area: p.area, routeFrom: partnerPricing.pricingMode === 'route_matrix' ? p.routeFrom : '',
        address: p.area === 'Boat' ? p.boatName.trim() : p.address.trim(),
        boatName: p.area === 'Boat' ? p.boatName.trim() : '',
        boatLocation: p.area === 'Boat' ? p.boatLocation.trim() : '',
        departureTime: p.area === 'Boat' ? p.departureTime.trim() : '',
        landmark: p.area === 'Boat' ? '' : p.landmark.trim(),
        item: p.item.trim(), notes: p.notes.trim(),
        fee, packageSize: partnerPricing.pricingMode === 'package_size' ? p.packageSize : '', codAmount: partnerPricing.codEnabled && p.codAmount ? Number(p.codAmount) : null, status: 'Pending',
      };
    });
    setSaving(true);
    try {
      // A draft left open before a superadmin hides AI must not be submitted.
      if (!(await loadAiAssistantVisibility())) {
        setVisible(false);
        setOpen(false);
        setPendingPackages([]);
        throw new Error('The AI assistant has been disabled by iGO.');
      }
      const partnerId = await getCurrentPartnerId();
      if (!partnerId || partnerId !== draftPartnerId) throw new Error('Your partner account changed. Please start a new draft.');
      const latest = await loadPartnerDeliveryPricing(partnerId);
      if (pricingKey(latest) !== pricingKey(partnerPricing)) {
        setPartnerPricing(latest);
        setPendingPackages(current => current.map(p => ({ ...p, area: latest.pricingMode === 'package_size' && p.area.startsWith('Hulhumalé Phase') ? 'Hulhumalé' : allowedAreas(latest).includes(p.area) ? p.area : '', packageSize: configuredSizes(latest).includes(p.packageSize) ? p.packageSize : '', codAmount: latest.codEnabled ? p.codAmount : '' })));
        throw new Error('Your partner pricing settings changed. Review the updated details before confirming again.');
      }
      const saved = await createPackages(entries, partnerId);
      setPendingPackages([]);
      setLastCreated(saved.map(p => (p.displayId || p.id) + (p.trackingReference ? ' · Partner ref: ' + p.trackingReference : '')));
      setMessages(current => [...current, { role: 'assistant', content: saved.length + ' package(s) registered successfully. You can find them in your Partner Packages tab.' }]);
      window.dispatchEvent(new CustomEvent('igo-assistant-packages-created', { detail: { count: saved.length } }));
    } catch (e) {
      setError(e.message || 'Unable to save packages.');
    } finally {
      setSaving(false);
    }
  }

  function onConfirm() {
    try { void confirmPackages().catch(e => setError(e.message || 'Invalid package details.')); }
    catch (e) { setError(e.message || 'Invalid package details.'); }
  }

  if (!visible) return null;

  return (
    <div className={'igo-ai-container' + (workspaceRoot ? ' igo-ai-workspace-container' : '')}>
      {open && (
        <section className="igo-ai-panel" role="dialog" aria-modal="false" aria-label="iGO AI Assistant">
          <header className="igo-ai-header">
            <span className="igo-ai-avatar" aria-hidden="true">iGO</span>
            <span className="igo-ai-header-name"><strong>iGO AI Assistant</strong><small>{workspace} support · powered by AI</small></span>
            <button type="button" className="igo-ai-close" aria-label="Close assistant" onClick={() => setOpen(false)}>×</button>
          </header>
          <div className="igo-ai-history" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={'igo-ai-bubble ' + (m.role === 'user' ? 'igo-ai-from-user' : 'igo-ai-from-bot')}>{m.content}</div>
            ))}
            {busy && <div className="igo-ai-bubble igo-ai-from-bot" aria-label="Assistant is typing">Thinking…</div>}
            {pendingPackages.length > 0 && (
              <div className="igo-ai-review">
                <strong>Review before registering</strong>
                <p>Only approved partners can save these packages. Verify every field before confirming. No package has been saved yet.</p>
                {pendingPackages.map((p, index) => (
                  <details key={index} open={index === 0}>
                    <summary>Package {index + 1}{p.customer ? ' · ' + p.customer : ''}</summary>
                    <label>Recipient name<input value={p.customer} onChange={e => editPackage(index, 'customer', e.target.value)} maxLength={100} /></label>
                    <label>Recipient phone<input type="tel" value={p.phone} onChange={e => editPackage(index, 'phone', e.target.value)} maxLength={20} /></label>
                    <label>Destination<select value={p.area} onChange={e => editPackage(index, 'area', e.target.value)}><option value="">Select destination</option>{allowedAreas(partnerPricing).map(a => <option key={a}>{a}</option>)}</select></label>
                    {partnerPricing?.pricingMode === 'route_matrix' && <label>From location *<select value={p.routeFrom} onChange={e => editPackage(index, 'routeFrom', e.target.value)}><option value="">Choose origin</option>{areas.map(a => <option key={a}>{a}</option>)}</select></label>}
                    {p.area === 'Boat' ? (
                      <>
                        <label>Boat name<input value={p.boatName} onChange={e => editPackage(index, 'boatName', e.target.value)} /></label>
                        <label>Boat location<input value={p.boatLocation} onChange={e => editPackage(index, 'boatLocation', e.target.value)} /></label>
                        <label>Departure time (24h HH:MM)<input value={p.departureTime} onChange={e => editPackage(index, 'departureTime', e.target.value)} placeholder="15:30" /></label>
                      </>
                    ) : (
                      <>
                        <label>Delivery address<input value={p.address} onChange={e => editPackage(index, 'address', e.target.value)} /></label>
                        <label>Nearby landmark<input value={p.landmark} onChange={e => editPackage(index, 'landmark', e.target.value)} /></label>
                      </>
                    )}
                    <label>Partner tracking reference<input value={p.trackingReference} onChange={e => editPackage(index, 'trackingReference', e.target.value)} placeholder="Auto-generated if configured" maxLength={250} /></label>
                    <label>Package description<input value={p.item} onChange={e => editPackage(index, 'item', e.target.value)} /></label>
                    <label>Instructions<input value={p.notes} onChange={e => editPackage(index, 'notes', e.target.value)} /></label>
                    {partnerPricing?.pricingMode === 'package_size' && (
                      <label>Package size *<select required value={p.packageSize} onChange={e => editPackage(index, 'packageSize', e.target.value)}>
                        <option value="">Choose package size</option>
                        {configuredSizes(partnerPricing).map(size => <option key={size} value={size}>{sizeLabels[size]} · MVR {Number(partnerPricing.packageSizeRates[size])}</option>)}
                      </select></label>
                    )}
                    {partnerPricing?.codEnabled && <label>Cash on delivery (MVR, optional)<input type="number" min="0.01" max="999999" step="0.01" value={p.codAmount} onChange={e => editPackage(index, 'codAmount', e.target.value)} placeholder="Leave blank for no COD" /></label>}
                    <small>{deliveryFee(partnerPricing, p.area, p.packageSize, p.routeFrom) == null ? (partnerPricing?.pricingMode === 'route_matrix' ? 'Choose origin and destination to see the fee.' : 'Choose the required delivery details to see the fee.') : 'Delivery fee: MVR ' + deliveryFee(partnerPricing, p.area, p.packageSize, p.routeFrom) + (partnerPricing?.pricingMode === 'route' ? ' (Malé-origin default)' : '')}</small>
                  </details>
                ))}
                <button className="igo-ai-confirm" type="button" onClick={onConfirm} disabled={saving || !partnerPricing || pendingPackages.some(p => deliveryFee(partnerPricing, p.area, p.packageSize, p.routeFrom) == null || (p.codAmount && !validCod(p.codAmount)))}>{saving ? 'Registering…' : 'Confirm and register ' + pendingPackages.length + ' package(s)'}</button>
                <button className="igo-ai-cancel" type="button" onClick={() => setPendingPackages([])}>Discard drafts</button>
              </div>
            )}
            {lastCreated.length > 0 && <p className="igo-ai-success">Saved: {lastCreated.join(', ')}</p>}
            {error && <p className="igo-ai-error" role="alert">{error}</p>}
            <div ref={bottomRef} />
          </div>
          <form className="igo-ai-composer" onSubmit={event => { event.preventDefault(); void sendMessage(); }}>
            <input aria-label="Message iGO assistant" placeholder="Ask iGO anything…" value={draft} maxLength={1200} onChange={event => setDraft(event.target.value)} disabled={busy || saving} />
            <button type="submit" disabled={!draft.trim() || busy || saving} aria-label="Send message">➤</button>
          </form>
          <p className="igo-ai-footnote">AI can make mistakes. Verify package details and rates before confirming.</p>
        </section>
      )}
      <button ref={launcherRef} className="igo-ai-launcher" aria-label={open ? 'Close iGO AI Assistant' : 'Open iGO AI Assistant'} type="button" onClick={() => setOpen(v => !v)}>
        <span aria-hidden="true">{open ? '×' : '✦'}</span><span>{open ? 'Close' : 'Ask iGO'}</span>
      </button>
    </div>
  );
}
