/** The tool pages' sticky «رجوع» and «الرئيسية» (the store pages' own are StoreWay.tsx): both words in each language the page can show, its html lang choosing
 *  one; «رجوع» leads to the tool's product page and, with /tools/kit/way.js, back to the page the buyer came from on this site. The kit's older single link
 *  to the store is hidden, and the kit's own sticky top sits under this strip so neither covers the other or the buy button. */
export function toolWayStrip(back) {
  const words = (ar, en, ur) => `<span lang="ar">${ar}</span><span lang="en">${en}</span><span lang="ur">${ur}</span>`;
  return `<style>.dk-way{position:sticky;top:0;z-index:60;background:#0B1A2E;border-bottom:1px solid #1E3352}.dk-way>div{display:flex;gap:8px;align-items:center;max-width:1200px;margin-inline:auto;padding:4px 12px}`
    + `.dk-way a{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:999px;font:700 14.5px system-ui,sans-serif;text-decoration:none;white-space:nowrap}`
    + `.dk-way a[data-way=back]{background:#2ED3C6;color:#0B1A2E}.dk-way a[data-way=home]{border:1px solid #2ED3C6;color:#fff}.dk-way svg{width:18px;height:18px;flex:none}[dir=ltr] .dk-way a[data-way=back] svg{transform:scaleX(-1)}`
    + `.dk-way [lang]{display:none}html:not([lang=en]):not([lang=ur]) .dk-way [lang=ar],html[lang=en] .dk-way [lang=en],html[lang=ur] .dk-way [lang=ur]{display:inline}`
    // what a page jumps to, and what stays beside a scrolled page, stop under both strips; a printed page carries no strip
    + `.dk-back{display:none!important}.dk-top{top:52px!important}html{scroll-padding-top:132px}:root{--stick:132px}.sticky{top:132px!important}@media print{.dk-way{display:none!important}}</style>`
    + `<nav class="dk-way" data-way-bar aria-label="DASHIO"><div><a href="${back}" data-way="back" data-cta="way-back"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>${words("رجوع", "Back", "واپس")}</a>`
    + `<a href="/" data-way="home" data-cta="way-home"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 9.2 10 3.8l6.5 5.4M5.5 8v8.2h9V8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>${words("الرئيسية", "Home", "ہوم")}</a></div></nav>`
    + `<script src="/tools/kit/way.js" defer></script>`;
}
