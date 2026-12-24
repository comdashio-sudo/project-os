#!/usr/bin/env bash
# a two-page stand-in for the store: /products holds one «details» link; pressing it moves to /products/x in the same page (as the app does) and draws
# the title after $1 ms. Used only to prove the speed check's first-tap measure: with a 900 ms delay the computer's 800 ms target must fail.
set -euo pipefail
out="$2"; mkdir -p "$out/products"
cat > "$out/products/index.html" <<HTML
<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>t</title></head><body><main><h1>المتجر</h1>
<a href="/products/x" data-cta="details">تفاصيل</a></main>
<script>document.addEventListener("click",e=>{const a=e.target.closest('a[data-cta="details"]');if(!a)return;e.preventDefault();history.pushState({},"",a.getAttribute("href"));document.querySelector("main").innerHTML="";setTimeout(()=>{document.querySelector("main").innerHTML="<h1>عنوان المنتج</h1>";},$1);});</script>
</body></html>
HTML
