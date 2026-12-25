{
  // owner, 2026-12-23: a closed page (<html data-own="closed">) runs only with its lock (../kit/own-lock.js); without it the tool stays shut, not open
  if (document.documentElement.getAttribute('data-own') === 'closed' && typeof DashioOwnLock !== 'function') throw new Error('DASHIO own-data lock missing');
  const CLOSED = document.documentElement.getAttribute('data-own') === 'closed';
  // the page's words are written for the closed tool; open, the buyer types, and these two lines say so
  const OPEN = { lead: ['اكتب سعر منتجك وتكاليفه. يحسب Profit Lens ربحك الصافي من كل طلب ومن كل شهر، ويكشف أين تتسرب أموالك، ويرتّب لك أكثر التغييرات ربحاً.', 'Enter your price and costs. Profit Lens works out your net profit per order and per month, shows where your money leaks, and ranks the changes that pay most.'], stepNote: ['', ''] };
  const EN = {
    h1: 'You sell a lot… but how much do you <em>actually keep</em>?',
    lead: 'Change the price and the costs with − and +, and see the effect at once. Profit Lens works out your net profit per order and per month, shows where your money leaks, and ranks the changes that pay most.',
    stepNote: 'Example figures, changed with the two buttons beside each box. Typing your own opens once the tool passes its accuracy check.',
    avgNote: 'The amounts are an average over all orders. A returned product goes back to your stock, so its cost shows here lower than in the box.',
    liveL: 'You keep per order', inTitle: 'Product details', gSale: 'Sale', price: 'Selling price to customer', product: 'What the product costs you', orders: 'Orders per month', ord: 'orders', sar: 'SAR',
    vatReg: 'My business is VAT-registered (15%)', gFees: 'Fees and commissions', commission: 'Platform commission', payment: 'Payment gateway fee', platform: 'Sales platform and payment method', payFixed: 'Fixed fee per transaction', sarEx: 'SAR before VAT',
    gOrder: 'Costs per order', shipping: 'Shipping you pay', packaging: 'Packaging', ads: 'Ads per order', gRet: 'Returns', returns: 'Return rate', retLoss: 'Extra loss per return',
    feeNote: 'Platform rates are before VAT, and 15% is added on top. Other amounts include VAT where it applies. The current prices and costs are an example.',
    outTitle: 'Your net profit per order', monthL: 'Your profit per month:', gLabel: 'margin', whereTitle: 'Where the selling price goes',
    diagTitle: 'Profit Lens diagnosis', now: 'Your profit per month now', after: 'After the three steps', diff: 'Difference per year',
    kBreak: 'Lowest price without a loss', kTarget: 'Price for a margin of', kAds: 'Most you can pay for ads per order',
    copy: 'Copy the diagnosis', reset: 'Back to the example',
    h1t: 'VAT', h1d: 'If you are VAT-registered we take 15% out of the price and reclaim the VAT on your costs. If not, VAT stays part of your costs.',
    h2t: 'Returns', h2d: 'A returned product goes back to stock, but you lose shipping, packaging, ads and any extra loss you enter.',
    h3t: 'Your privacy', h3d: 'All the maths runs in your browser. No number is sent anywhere.',
    foot: 'A DASHIO preview. The figures shown are examples to explain the maths, not tax or accounting advice.'
  };
  const S = {
    ar: {
      vat: 'الضريبة', product: 'تكلفة المنتج', shipping: 'الشحن', packaging: 'التغليف', commission: 'عمولة المنصة', payment: 'بوابة الدفع', payFixed: 'رسوم الدفع الثابتة', ads: 'الإعلان', returns: 'المرتجعات', profit: 'ربحك',
      sar: (x) => x + ' ر.س', of: (m) => 'ر.س · ' + m + ' من سعر البيع',
      badge: { none: 'بانتظار سعر البيع', bad: 'تخسر مع كل طلب', warn: 'ربح ضعيف', fair: 'ربح مقبول', ok: 'ربح صحي' },
      say: {
        loss: (lk, sh, be) => 'كل طلب يخسّرك مالاً. أكبر تسرّب هو ' + lk + ' ويأخذ ' + sh + ' من سعر البيع. أقل سعر بلا خسارة هو ' + be + '. هذه أسرع ثلاث خطوات للخروج من الخسارة:',
        thin: (lk, sh) => 'ربحك يتآكل قبل أن يصل إليك. ' + lk + ' وحده يأخذ ' + sh + ' من سعر البيع. هذه أكثر ثلاث خطوات ترفع ربحك:',
        ok: (lk, sh) => 'وضعك جيد، وأكبر تكلفة تتحكم بها هي ' + lk + ' بنسبة ' + sh + ' من السعر. هذه أفضل ثلاث خطوات لرفع ربحك أكثر:',
        none: 'لا تغيير صغير يرفع ربحك هنا. راجع الأرقام المدخلة.',
        clean: 'تكاليفك المتغيرة شبه معدومة، فربحك يعتمد على السعر وتكلفة المنتج. هذه الخطوات المتاحة:',
        empty: 'اكتب سعر البيع لتبدأ.'
      },
      lever: {
        price: (v, p) => ['ارفع السعر ' + p + ' إلى ' + v, 'أغلب العملاء لا يلاحظون زيادة صغيرة، وكل ريال إضافي يذهب لربحك تقريباً.'],
        ads: (v) => ['خفّض الإعلان لكل طلب إلى ' + v, 'أوقف الإعلانات الأضعف أداءً، وركّز على العملاء الذين يعيدون الشراء.'],
        shipping: (v) => ['خفّض تكلفة الشحن إلى ' + v, 'قارن شركات الشحن، أو حمّل العميل جزءاً من الشحن تحت حد معيّن.'],
        returns: (v) => ['قلّل المرتجعات إلى ' + v, 'صور ومقاسات ووصف أوضح تمنع أغلب أسباب الإرجاع.'],
        commission: (v) => ['خفّض العمولة إلى ' + v, 'وجّه عملاءك المتكررين إلى متجرك المباشر، أو تفاوض مع المنصة.'],
        product: (v) => ['خفّض تكلفة المنتج إلى ' + v, 'اشترِ بكميات أكبر أو اطلب عروضاً من مورد ثانٍ.']
      },
      gain: (x) => '+' + x + ' ر.س', gainM: (x) => 'في الطلب · +' + x + ' ر.س في الشهر',
      adsWhy: (cur, ok) => ok ? 'تدفع الآن ' + cur + '، فما زال عندك هامش.' : 'تدفع الآن ' + cur + '، وهذا أكثر من الحد.',
      none: 'لا يوجد سعر يغطي الرسوم الحالية', copied: 'نُسخ التشخيص.', copyFail: 'تعذر النسخ، حدّد النص وانسخه يدوياً.', step: 'الخطوة'
    },
    en: {
      vat: 'VAT', product: 'Product cost', shipping: 'Shipping', packaging: 'Packaging', commission: 'Platform commission', payment: 'Payment gateway', payFixed: 'Fixed payment fee', ads: 'Ads', returns: 'Returns', profit: 'Your profit',
      sar: (x) => x + ' SAR', of: (m) => 'SAR · ' + m + ' of the selling price',
      badge: { none: 'Waiting for the selling price', bad: 'Losing on every order', warn: 'Thin profit', fair: 'Fair profit', ok: 'Healthy profit' },
      say: {
        loss: (lk, sh, be) => 'Every order costs you money. Your biggest leak is ' + lk + ', taking ' + sh + ' of the price. The lowest price without a loss is ' + be + '. These three steps get you out of the loss fastest:',
        thin: (lk, sh) => 'Your profit is eaten before it reaches you. ' + lk + ' alone takes ' + sh + ' of the price. These three steps raise your profit most:',
        ok: (lk, sh) => 'You are in good shape. Your biggest controllable cost is ' + lk + ' at ' + sh + ' of the price. These three steps raise your profit most:',
        none: 'No small change raises your profit here. Check the numbers you entered.',
        clean: 'Your per-order costs are almost zero, so profit depends on price and product cost. These are the steps left:',
        empty: 'Enter the selling price to start.'
      },
      lever: {
        price: (v, p) => ['Raise the price ' + p + ' to ' + v, 'Most customers do not notice a small rise, and almost every extra riyal is profit.'],
        ads: (v) => ['Cut ads per order to ' + v, 'Pause the weakest ads and focus on customers who buy again.'],
        shipping: (v) => ['Cut shipping to ' + v, 'Compare couriers, or have the customer pay part of shipping below a set order value.'],
        returns: (v) => ['Bring returns down to ' + v, 'Clearer photos, sizes and descriptions prevent most returns.'],
        commission: (v) => ['Bring commission down to ' + v, 'Send repeat customers to your own store, or negotiate with the platform.'],
        product: (v) => ['Cut product cost to ' + v, 'Buy in larger quantities or ask a second supplier for a quote.']
      },
      gain: (x) => '+' + x + ' SAR', gainM: (x) => 'per order · +' + x + ' SAR per month',
      adsWhy: (cur, ok) => ok ? 'You pay ' + cur + ' now, so you still have room.' : 'You pay ' + cur + ' now, which is over the limit.',
      none: 'No price covers the current fees', copied: 'Diagnosis copied.', copyFail: 'Copy failed. Select the text and copy it yourself.', step: 'Step'
    }
  };
  const $ = (i) => document.getElementById(i);
  const num = (i) => { const v = parseFloat(String($(i).value).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.').replace(',', '.')); return isFinite(v) && v >= 0 ? v : 0; };
  const sample = { price: '100', product: '44', orders: '300', commission: '0', payment: '2.2', payFixed: '1', shipping: '20', packaging: '3', ads: '17', returns: '5', retLoss: '10', target: '20' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lang = 'ar', copyText = '', shown = 0, anim = 0;
  const loc = () => (lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US'); // the same 0-9 digits as the boxes beside them
  const fmt = (x) => window.DashioEngine.r2(x).toLocaleString(loc(), { maximumFractionDigits: 2 });
  const fmt0 = (x) => Math.round(x).toLocaleString(loc());
  const pct = (x) => ((Math.round(x * 1000) / 10) || 0).toLocaleString(loc()) + '%';
  const tx = (k) => { const el = document.querySelector('[data-t=' + k + ']'); return el ? el.textContent : ''; };

  function model() {
    return {
      price: num('price'), vatRate: 0.15, vatRegistered: $('vatReg').checked, returnsRate: num('returns') / 100, returnLoss: num('retLoss'),
      costs: [
        { key: 'product', kind: 'fixed', value: num('product'), vatable: true, isProduct: true },
        { key: 'shipping', kind: 'fixed', value: num('shipping'), vatable: true },
        { key: 'packaging', kind: 'fixed', value: num('packaging'), vatable: true },
        { key: 'commission', kind: 'percent', value: num('commission') / 100, base: 'gross', vatable: true },
        { key: 'payment', kind: 'percent', value: num('payment') / 100, base: 'gross', vatable: true },
        { key: 'payFixed', kind: 'fixed', value: num('payFixed') * 1.15, vatable: true },
        { key: 'ads', kind: 'fixed', value: num('ads'), vatable: true }
      ]
    };
  }
  const cost = (c, k) => c.costs.filter((x) => x.key === k)[0];
  // Each lever is one realistic small change; its label names the new value.
  function levers(m) {
    const T = S[lang].lever, X = S[lang], L = [];
    if (m.price > 0) L.push({ key: 'price', apply: (c) => { c.price = Math.round(m.price * 1.05 * 100) / 100; }, label: () => T.price(X.sar(fmt(m.price * 1.05)), pct(0.05)) });
    const a = cost(m, 'ads').value; if (a > 0) L.push({ key: 'ads', apply: (c) => { cost(c, 'ads').value = a * 0.8; }, label: () => T.ads(X.sar(fmt(a * 0.8))) });
    const s = cost(m, 'shipping').value; if (s > 0) L.push({ key: 'shipping', apply: (c) => { cost(c, 'shipping').value = s * 0.8; }, label: () => T.shipping(X.sar(fmt(s * 0.8))) });
    if (m.returnsRate > 0) L.push({ key: 'returns', apply: (c) => { c.returnsRate = m.returnsRate / 2; }, label: () => T.returns(pct(m.returnsRate / 2)) });
    const cm = cost(m, 'commission').value; if (cm > 0.01) L.push({ key: 'commission', apply: (c) => { cost(c, 'commission').value = cm - 0.01; }, label: () => T.commission(pct(cm - 0.01)) });
    const p = cost(m, 'product').value; if (p > 0) L.push({ key: 'product', apply: (c) => { cost(c, 'product').value = p * 0.95; }, label: () => T.product(X.sar(fmt(p * 0.95))) });
    return L;
  }

  function countTo(el, to) {
    cancelAnimationFrame(anim);
    if (reduce) { el.textContent = fmt(to); shown = to; return; }
    const from = shown, t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 420), v = from + (to - from) * (1 - Math.pow(1 - k, 3)); el.textContent = fmt(v); if (k < 1) anim = requestAnimationFrame(step); else shown = to; };
    anim = requestAnimationFrame(step);
  }

  function render() {
    paintSteppers();
    const E = window.DashioEngine, X = S[lang], m = model(), r = E.compute(m), P = m.price || 0, orders = num('orders');
    countTo($('profit'), r.profit);
    $('profit').classList.toggle('neg', r.profit < 0);
    $('live').textContent = P > 0 ? X.sar(fmt(r.profit)) : '—'; $('live').classList.toggle('neg', r.profit < 0);
    $('profitSub').textContent = X.of(pct(r.margin));
    $('monthly').textContent = X.sar(fmt0(r.profit * orders));
    const mg = Math.max(0, Math.min(1, r.margin)), C = 2 * Math.PI * 48;
    $('arc').setAttribute('stroke-dasharray', (mg * C).toFixed(1) + ' ' + C.toFixed(1));
    $('arc').style.stroke = r.margin < 0 ? 'var(--bad)' : r.margin < 0.1 ? 'var(--warn)' : 'var(--tq)';
    $('gv').textContent = pct(r.margin);
    const lvl = P <= 0 ? 'none' : r.profit < 0 ? 'bad' : r.margin < 0.1 ? 'warn' : r.margin < 0.2 ? 'fair' : 'ok';
    $('badge').textContent = X.badge[lvl]; $('badge').className = 'badge ' + (lvl === 'fair' ? 'ok' : lvl);

    let leak = E.biggestLeak(m, ['product']); if (leak && leak.amount <= 0.004) leak = null;
    const rows = r.breakdown.filter((b) => b.amount > 0.004).map((b) => ({ k: X[b.key] || b.key, v: b.amount, cls: leak && b.key === leak.key ? 'lk' : '' }));
    rows.push({ k: X.profit, v: r.profit, cls: 'p' });
    const max = Math.max(P, 1), ul = $('bars');
    ul.innerHTML = rows.map((x) => '<li class="' + x.cls + '"><span></span><span class="t"><i style="width:' + (Math.max(0, x.v) / max * 100).toFixed(1) + '%"></i></span><span class="v"></span></li>').join('');
    [...ul.children].forEach((li, i) => { li.children[0].textContent = rows[i].k; li.children[2].textContent = fmt(rows[i].v); });

    $('avgNote').hidden = !(m.returnsRate > 0);

    const be = E.priceFor(m, 0), L = levers(m), ranked = E.rankLevers(m, L).slice(0, 3);
    const lkName = leak ? X[leak.key] : '', lkShare = leak ? pct(leak.share) : '';
    let say;
    if (P <= 0) say = X.say.empty;
    else if (!ranked.length) say = X.say.none;
    else if (!leak) say = X.say.clean;
    else if (r.profit < 0) say = X.say.loss(lkName, lkShare, be === null ? X.none : X.sar(fmt(be)));
    else if (r.margin < 0.1) say = X.say.thin(lkName, lkShare);
    else say = X.say.ok(lkName, lkShare);
    $('say').textContent = say;
    const acts = $('acts');
    acts.innerHTML = ranked.map(() => '<div class="act"><span class="n"></span><span class="g"></span><span class="gm"></span><p></p><span class="why"></span></div>').join('');
    const lines = [];
    ranked.forEach((x, i) => {
      const lv = L.filter((l) => l.key === x.key)[0], lab = lv.label(), el = acts.children[i];
      el.children[0].textContent = X.step + ' ' + (i + 1).toLocaleString(loc());
      el.children[1].textContent = X.gain(fmt(x.delta));
      el.children[2].textContent = X.gainM(fmt0(x.delta * orders));
      el.children[3].textContent = lab[0]; el.children[4].textContent = lab[1];
      lines.push((i + 1) + '. ' + lab[0] + ' (' + X.gain(fmt(x.delta)) + ')');
    });
    const planned = E.applyAll(m, L.filter((l) => ranked.some((x) => x.key === l.key))).profit;
    $('pNow').textContent = X.sar(fmt0(r.profit * orders));
    $('pAfter').textContent = X.sar(fmt0(planned * orders));
    $('pYear').textContent = (planned >= r.profit ? '+' : '') + X.sar(fmt0((planned - r.profit) * orders * 12));

    const t = num('target') / 100, tp = E.priceFor(m, t), ma = E.maxAdSpend(m, 'ads') || 0, curAds = cost(m, 'ads').value;
    $('kBreak').textContent = be === null ? X.none : X.sar(fmt(be));
    $('kTarget').textContent = tp === null ? X.none : X.sar(fmt(tp));
    $('kAds').textContent = X.sar(fmt(ma));
    $('kAdsWhy').textContent = X.adsWhy(X.sar(fmt(curAds)), curAds <= ma);

    if (P <= 0) { ['monthly', 'pNow', 'pAfter', 'pYear', 'kBreak', 'kTarget', 'kAds'].forEach((i) => { $(i).textContent = '—'; }); $('kAdsWhy').textContent = ''; cancelAnimationFrame(anim); $('profit').textContent = '—'; shown = 0; $('profit').classList.remove('neg'); $('profitSub').textContent = ''; $('gv').textContent = '—'; acts.innerHTML = ''; ul.innerHTML = ''; }
    copyText = ['Profit Lens · DASHIO', tx('outTitle') + ': ' + X.sar(fmt(r.profit)) + ' (' + pct(r.margin) + ')', tx('monthL') + ' ' + X.sar(fmt0(r.profit * orders)), say]
      .concat(lines, [tx('after') + ': ' + X.sar(fmt0(planned * orders)), tx('kBreak') + ': ' + (be === null ? X.none : X.sar(fmt(be)))]).join('\n');
  }

  // while the tool is closed to typed figures (../kit/own-lock.js locks the boxes) the example answers to − and + beside each one
  // id: [step, least, most]; the box stays the one place the figure lives, so everything that reads it works as before
  const STEPS = { price: [5, 5, 5000], product: [1, 0, 5000], orders: [10, 0, 100000], commission: [0.5, 0, 50], payment: [0.1, 0, 10], payFixed: [0.5, 0, 50], shipping: [1, 0, 500], packaging: [0.5, 0, 500], ads: [1, 0, 1000], returns: [1, 0, 90], retLoss: [1, 0, 1000], target: [1, 0, 60] };
  const steppers = [];
  function addSteppers() {
    Object.keys(STEPS).forEach((id) => {
      const input = $(id), s = STEPS[id], label = input.closest('label');
      if (label) label.htmlFor = id; // two buttons sit in the label now: it still names the box
      const make = (sign, dir) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'stp'; b.textContent = sign;
        b.addEventListener('click', () => { input.value = String(Math.min(s[2], Math.max(s[1], Math.round((num(id) + dir * s[0]) * 100) / 100))); input.dispatchEvent(new Event('input', { bubbles: true })); });
        return b;
      };
      const less = make('−', -1), more = make('+', 1);
      input.before(less); input.after(more);
      steppers.push({ id, less, more, name: () => (label ? label.firstElementChild.textContent : tx('kTarget')) });
    });
  }
  function paintSteppers() {
    steppers.forEach((x) => {
      const v = num(x.id), s = STEPS[x.id], n = x.name();
      x.less.disabled = v <= s[1]; x.more.disabled = v >= s[2];
      x.less.setAttribute('aria-label', (lang === 'ar' ? 'أنقص: ' : 'Less: ') + n); x.more.setAttribute('aria-label', (lang === 'ar' ? 'زد: ' : 'More: ') + n);
    });
  }

  function setLang(l) {
    lang = l;
    document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach((el) => {
      if (el.dataset.ar === undefined) el.dataset.ar = el.innerHTML;
      const open = CLOSED ? undefined : OPEN[el.dataset.t];
      const v = open ? open[l === 'ar' ? 0 : 1] : l === 'ar' ? el.dataset.ar : (EN[el.dataset.t] || el.dataset.ar);
      if (el.dataset.t === 'h1') el.innerHTML = v; else el.textContent = v.replace(/<[^>]+>/g, '');
    });
    $('lang').textContent = l === 'ar' ? 'English' : 'العربية';
    $('copied').textContent = '';
    try { localStorage.setItem('pl-lang', l); } catch (e) {}
    if (typeof fillPlatforms === 'function') { fillPlatforms(); platNote(); }
    render();
  }


  // Platform presets (rates before VAT), from platforms.js
  const PD = window.DashioPlatforms || { list: [], sources: [] };
  const srcOf = (k) => PD.sources[{ salla: 0, zid: 1, noon: 2, amazon: 3 }[k]];
  const plat = () => PD.list.filter((p) => p.id === $('platform').value)[0];
  const rateFor = (p, price) => (p.tier && price <= p.tier.upTo ? p.tier.low : p.comm);
  const r100 = (x) => String(Math.round(x * 10000) / 100);
  function fillPlatforms() {
    const sel = $('platform'), cur = sel.value || 'salla-card';
    sel.innerHTML = PD.list.map((p) => '<option></option>').join('');
    PD.list.forEach((p, i) => { sel.options[i].value = p.id; sel.options[i].textContent = lang === 'ar' ? p.ar : p.en; });
    sel.value = cur;
  }
  function applyPlatform() {
    const p = plat(); if (!p || p.id === 'own') return;
    $('commission').value = r100(rateFor(p, num('price')));
    $('payment').value = r100(p.pay); $('payFixed').value = String(p.payFixed);
  }
  function platNote() {
    const p = plat(), n = $('platNote'); n.textContent = '';
    if (!p || p.id === 'own') return;
    const s = srcOf(p.src), ar = lang === 'ar';
    n.append(ar ? 'المصدر: ' : 'Source: ');
    if (s) { const a = document.createElement('a'); a.href = s.url; a.textContent = s.name; a.target = '_blank'; a.rel = 'noopener'; n.append(a); }
    n.append(ar ? '، تحقّقنا منه في ' + PD.checked + '.' : ', checked ' + PD.checked + '.');
    if (p.tier) n.append(ar ? ' النسبة ' + r100(p.tier.low) + '% إن كان السعر ' + p.tier.upTo + ' ر.س أو أقل.' : ' The rate is ' + r100(p.tier.low) + '% at ' + p.tier.upTo + ' SAR or less.');
    if (p.unsure) n.append(ar ? ' صفحة زد لا تسمّي طريقة الدفع بجانب كل نسبة، فتأكد منها في لوحة تحكمك.' : ' Zid’s page does not name the method beside each rate, so check it in your dashboard.');
    if (p.src === 'noon' || p.src === 'amazon') n.append(ar ? ' الحد الأدنى للعمولة 1 ر.س للقطعة.' : ' Minimum fee is 1 SAR per item.');
  }
  $('platform').addEventListener('change', () => { applyPlatform(); platNote(); render(); });
  $('price').addEventListener('input', () => { const p = plat(); if (p && p.tier) { $('commission').value = r100(rateFor(p, num('price'))); } });
  $('f').addEventListener('submit', (e) => e.preventDefault());
  document.addEventListener('input', render);
  document.addEventListener('change', render);
  $('lang').addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar'));
  $('reset').addEventListener('click', () => { Object.keys(sample).forEach((k) => { $(k).value = sample[k]; }); $('vatReg').checked = false; $('platform').value = 'salla-card'; platNote(); $('copied').textContent = ''; render(); });
  $('copy').addEventListener('click', () => {
    navigator.clipboard.writeText(copyText).then(() => { $('copied').textContent = S[lang].copied; }).catch(() => { $('copied').textContent = S[lang].copyFail; });
  });
  $('srcs').innerHTML = PD.sources.map(() => '<a></a>').join(' · ');
  [...$('srcs').children].forEach((a, i) => { a.href = PD.sources[i].url; a.textContent = PD.sources[i].name; a.target = '_blank'; a.rel = 'noopener'; });
  if (CLOSED) addSteppers();
  let saved = 'ar'; try { saved = localStorage.getItem('pl-lang') || 'ar'; } catch (e) {}
  setLang(saved === 'en' ? 'en' : 'ar');
}
