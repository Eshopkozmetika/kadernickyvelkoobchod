(function () {
  "use strict";
  var C = window.VO_CONFIG;
  var $app = document.getElementById("app");
  var $nav = document.getElementById("nav");
  var TOKEN_KEY = "vo-token";
  var CART_KEY = "vo-cart";
  var offer = null; // ponuka z administrácie (podľa prihlásenia)
  var me = null; // prihlásený zákazník

  // ---------- pomocné ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function eur(n) {
    return (Math.round(n * 100) / 100).toLocaleString("sk-SK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function token() { return store(TOKEN_KEY); }
  function cart() { try { return JSON.parse(store(CART_KEY) || "{}"); } catch (e) { return {}; } }
  function saveCart(c) { store(CART_KEY, JSON.stringify(c)); renderNav(); }
  function cartCount() { var c = cart(), n = 0; for (var k in c) n += c[k]; return n; }
  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (token()) headers.Authorization = "Bearer " + token();
    return fetch(C.API + path, { method: opts.method || "GET", headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function eff(p) { return p.wholesale != null ? p.wholesale : p.price; }

  // ---------- načítanie ----------
  function loadMe() {
    if (!token()) { me = null; return Promise.resolve(); }
    return api("/api/site-content/" + C.SHOP + "/account/me").then(function (r) {
      if (r.ok) me = r.data; else { me = null; if (r.status === 401) store(TOKEN_KEY, null); }
    }).catch(function () { me = null; });
  }
  function loadOffer() {
    return api("/api/site-content/" + C.SHOP + "/offer").then(function (r) { if (r.ok) offer = r.data; else offer = null; }).catch(function () { offer = null; });
  }
  function renderNav() {
    var n = cartCount();
    $nav.innerHTML =
      '<a href="#/">Produkty</a>' +
      '<a href="#/kosik">Košík' + (n ? " (" + n + ")" : "") + "</a>" +
      (me ? '<a href="#/ucet">' + esc(me.companyName || me.name) + '</a><a href="#/odhlasit">Odhlásiť</a>' : '<a href="#/prihlasenie">Prihlásiť</a><a href="#/registracia">Registrácia</a>');
  }

  // ---------- stránky ----------
  function pageCatalog() {
    if (!offer) { $app.innerHTML = "<h1>Produkty</h1><p class='err'>Ponuku sa nepodarilo načítať. Skúste to, prosím, neskôr.</p>"; return; }
    var items = [];
    for (var sku in offer.products) {
      var p = offer.products[sku];
      if (p.stock <= 0 && offer.soldOut !== "show") continue;
      items.push({ sku: sku, p: p });
    }
    items.sort(function (a, b) { return (a.p.sortOrder || 0) - (b.p.sortOrder || 0) || String(a.p.name).localeCompare(String(b.p.name), "sk"); });
    var types = {};
    items.forEach(function (i) { var t = (i.p.web && i.p.web.type) || "Ostatné"; types[t] = 1; });
    var typeList = Object.keys(types).sort();
    $app.innerHTML =
      "<h1>Produkty</h1>" +
      (me && !me.approved ? '<div class="banner">Vaša žiadosť o veľkoobchodné ceny čaká na schválenie. Dovtedy vidíte bežné ceny.</div>' : "") +
      (!me ? '<div class="banner">Veľkoobchodné ceny uvidíte po <a href="#/prihlasenie">prihlásení</a>. Nemáte účet? <a href="#/registracia">Požiadajte o prístup</a>.</div>' : "") +
      '<div class="tools"><input id="q" type="search" placeholder="Hľadať produkt…"><select id="t"><option value="">Všetky kategórie</option>' +
      typeList.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("") + '</select></div><div class="grid" id="grid"></div>';
    function draw() {
      var q = document.getElementById("q").value.trim().toLowerCase();
      var t = document.getElementById("t").value;
      var html = items.filter(function (i) {
        var type = (i.p.web && i.p.web.type) || "Ostatné";
        return (!t || type === t) && (!q || (String(i.p.name || "") + " " + i.sku).toLowerCase().indexOf(q) >= 0);
      }).map(function (i) {
        var p = i.p, img = p.images && p.images[0];
        var price = p.wholesale != null
          ? '<span class="old">' + eur(p.price) + '</span><span class="price wh">' + eur(p.wholesale) + "</span>"
          : '<span class="price">' + eur(p.price) + "</span>";
        return '<div class="card">' + (img ? '<img loading="lazy" src="' + esc(img.url) + '" alt="' + esc(img.alt || p.name) + '">' : "") +
          "<h3>" + esc(p.name || i.sku) + "</h3><div class='hint'>" + esc(i.sku) + " · skladom " + (p.stock > 20 ? "20+" : p.stock) + " ks</div><div>" + price + "</div>" +
          '<div class="row"><input type="number" min="1" max="' + Math.max(1, p.stock) + '" value="1" data-q="' + esc(i.sku) + '"><button data-add="' + esc(i.sku) + '"' + (p.stock <= 0 ? " disabled" : "") + ">Do košíka</button></div></div>";
      }).join("");
      document.getElementById("grid").innerHTML = html || "<p class='muted'>Nič sa nenašlo.</p>";
    }
    draw();
    document.getElementById("q").oninput = draw;
    document.getElementById("t").onchange = draw;
    document.getElementById("grid").onclick = function (e) {
      var sku = e.target.getAttribute && e.target.getAttribute("data-add");
      if (!sku) return;
      var inp = document.querySelector('input[data-q="' + sku.replace(/"/g, "") + '"]');
      var n = Math.max(1, parseInt(inp && inp.value, 10) || 1);
      var c = cart(); c[sku] = Math.min((c[sku] || 0) + n, Math.max(1, offer.products[sku].stock));
      saveCart(c); e.target.textContent = "Pridané ✓";
    };
  }

  function cartLines() {
    var c = cart(), lines = [], total = 0;
    for (var sku in c) {
      var p = offer && offer.products[sku];
      if (!p) continue;
      var q = Math.min(c[sku], Math.max(0, p.stock));
      if (q <= 0) continue;
      lines.push({ sku: sku, p: p, q: q });
      total += eff(p) * q;
    }
    return { lines: lines, total: total };
  }

  function pageCart() {
    var d = cartLines();
    if (!d.lines.length) { $app.innerHTML = "<h1>Košík</h1><p class='muted'>Košík je prázdny. <a href='#/'>Pokračovať v nákupe</a></p>"; return; }
    $app.innerHTML = "<h1>Košík</h1><table><tr><th>Produkt</th><th class='r'>Cena</th><th class='r'>Ks</th><th class='r'>Spolu</th><th></th></tr>" +
      d.lines.map(function (l) {
        return "<tr><td>" + esc(l.p.name || l.sku) + "</td><td class='r'>" + eur(eff(l.p)) + "</td><td class='r'><input style='width:70px' type='number' min='1' max='" + l.p.stock + "' value='" + l.q + "' data-qty='" + esc(l.sku) + "'></td><td class='r'>" + eur(eff(l.p) * l.q) + "</td><td><button class='sec' data-rm='" + esc(l.sku) + "'>×</button></td></tr>";
      }).join("") + "<tr><th colspan='3' class='r'>Tovar spolu s DPH</th><th class='r'>" + eur(d.total) + "</th><th></th></tr></table>" +
      "<p><a class='btn' href='#/pokladna'>Pokračovať k objednávke</a></p>";
    $app.onchange = function (e) {
      var sku = e.target.getAttribute("data-qty"); if (!sku) return;
      var c = cart(); c[sku] = Math.max(1, parseInt(e.target.value, 10) || 1); saveCart(c); route();
    };
    $app.onclick = function (e) {
      var sku = e.target.getAttribute && e.target.getAttribute("data-rm"); if (!sku) return;
      var c = cart(); delete c[sku]; saveCart(c); route();
    };
  }

  function field(name, label, val, type, req) {
    return "<label>" + esc(label) + (req ? " *" : "") + "<input name='" + name + "' type='" + (type || "text") + "' value='" + esc(val || "") + "'" + (req ? " required" : "") + "></label>";
  }
  function formData(form) { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = String(v).trim(); }); return o; }
  function msg(el, text, ok) { el.className = ok ? "ok" : "err"; el.textContent = text; }

  function pageCheckout() {
    var d = cartLines();
    if (!d.lines.length) { location.hash = "#/kosik"; return; }
    var sh = (offer && offer.shipping) || {};
    var n = (me && me.name || "").split(" ");
    $app.innerHTML = "<h1>Objednávka</h1><form class='form' id='f'>" +
      "<div class='two'>" + field("firstName", "Meno", n[0], "text", 1) + field("lastName", "Priezvisko", n.slice(1).join(" "), "text", 1) + "</div>" +
      field("email", "E-mail", me && me.email, "email", 1) + field("phone", "Telefón", "", "tel", 1) +
      field("companyName", "Firma", me && me.companyName, "text", 1) +
      "<div class='two'>" + field("companyId", "IČO", "", "text", 1) + field("vatNumber", "IČ DPH", "", "text") + "</div>" +
      "<label>Doručenie<select name='delivery'><option value='home_delivery'>Kuriér na adresu" + (sh.courier != null ? " (" + eur(sh.courier) + (sh.freeFrom ? ", zdarma od " + eur(sh.freeFrom) : "") + ")" : "") + "</option><option value='store_pickup'>Osobný odber</option></select></label>" +
      "<div id='addr'><div class='two'>" + field("street", "Ulica", "") + field("houseNumber", "Číslo", "") + "</div><div class='two'>" + field("zip", "PSČ", "") + field("city", "Mesto", "") + "</div></div>" +
      "<label>Platba<select name='payment'></select></label><label>Poznámka<textarea name='note' rows='2' maxlength='500'></textarea></label>" +
      "<div><strong>Tovar spolu s DPH: " + eur(d.total) + "</strong><div class='hint'>Doprava a poplatky sa dopočítajú pri odoslaní objednávky.</div></div>" +
      "<button id='go'>Odoslať objednávku</button><div id='m'></div></form>";
    var f = document.getElementById("f");
    function sync() {
      var home = f.delivery.value === "home_delivery";
      document.getElementById("addr").style.display = home ? "" : "none";
      f.payment.innerHTML = "<option value='24pay'>Kartou online</option>" + (home ? "<option value='cod'>Dobierka</option>" : "<option value='store'>V predajni pri odbere</option>");
    }
    f.delivery.onchange = sync; sync();
    f.onsubmit = function (e) {
      e.preventDefault();
      var v = formData(f), home = v.delivery === "home_delivery", m = document.getElementById("m"), b = document.getElementById("go");
      if (home && (!v.street || !v.houseNumber || !v.zip || !v.city)) return msg(m, "Vyplňte adresu doručenia.");
      b.disabled = true; msg(m, "Odosielame…", true);
      var key = store("vo-idem") || String(Date.now()) + Math.random().toString(36).slice(2, 10); store("vo-idem", key);
      api("/api/checkout", { method: "POST", body: {
        shopCode: C.SHOP, accessToken: token() || undefined, idempotencyKey: key.slice(0, 64),
        customer: { name: v.firstName + " " + v.lastName, email: v.email, phone: v.phone, companyName: v.companyName, companyId: v.companyId, vatNumber: v.vatNumber || undefined, street: v.street, zip: v.zip, city: v.city, country: "sk" },
        items: d.lines.map(function (l) { return { sku: l.sku, quantity: l.q }; }),
        deliveryMethod: v.delivery, paymentProvider: v.payment, customerNote: v.note || undefined,
        shippingAddress: home ? { street: v.street, houseNumber: v.houseNumber, city: v.city, zip: v.zip, country: "sk" } : undefined
      } }).then(function (r) {
        b.disabled = false;
        if (!r.ok) return msg(m, (r.data && r.data.error) || "Objednávku sa nepodarilo odoslať.");
        store(CART_KEY, null); store("vo-idem", null);
        location.href = r.data.url || "#/dakujeme";
      }).catch(function () { b.disabled = false; msg(m, "Spojenie zlyhalo. Skúste to znova."); });
    };
  }

  function pageThanks(id) {
    $app.innerHTML = "<h1>Ďakujeme za objednávku</h1><p>Objednávku sme prijali. Potvrdenie vám príde e-mailom.</p><p class='hint'>Číslo: " + esc(id || "") + "</p><p><a class='btn' href='#/'>Späť na produkty</a></p>";
  }

  function authForm(title, fields, button, onSubmit, extra) {
    $app.innerHTML = "<h1>" + title + "</h1><form class='form' id='af'>" + fields + "<button>" + button + "</button><div id='m'></div></form>" + (extra || "");
    var f = document.getElementById("af"), m = document.getElementById("m");
    f.onsubmit = function (e) { e.preventDefault(); m.textContent = ""; onSubmit(formData(f), m, f); };
  }
  function acct(action, body) { return api("/api/site-content/" + C.SHOP + "/account/" + action, { method: "POST", body: body }); }
  function done(token_) { store(TOKEN_KEY, token_); return loadMe().then(loadOffer).then(function () { renderNav(); location.hash = "#/"; }); }

  function pageLogin() {
    authForm("Prihlásenie", field("email", "E-mail", "", "email", 1) + field("password", "Heslo", "", "password", 1), "Prihlásiť", function (v, m) {
      acct("login", { email: v.email, password: v.password }).then(function (r) { if (r.ok) done(r.data.token); else msg(m, r.data.error || "Prihlásenie zlyhalo."); });
    }, "<p><a href='#/zabudnute-heslo'>Zabudnuté heslo</a> · <a href='#/registracia'>Požiadať o veľkoobchodný prístup</a></p>");
  }
  function pageRegister() {
    authForm("Žiadosť o veľkoobchodný prístup",
      "<div class='two'>" + field("firstName", "Meno", "", "text", 1) + field("lastName", "Priezvisko", "", "text", 1) + "</div>" + field("email", "E-mail", "", "email", 1) + field("phone", "Telefón", "", "tel") +
      field("companyName", "Názov firmy / prevádzky", "", "text", 1) + "<div class='two'>" + field("companyId", "IČO", "", "text", 1) + field("vatId", "DIČ", "") + "</div>" + field("vatNumber", "IČ DPH", "") +
      field("password", "Heslo (min. 8 znakov, písmeno a číslica)", "", "password", 1) +
      "<label style='display:none'>Web<input name='website' tabindex='-1' autocomplete='off'></label>" +
      "<label><span><input type='checkbox' name='terms' required style='width:auto'> Súhlasím s obchodnými podmienkami a spracovaním údajov</span></label>",
      "Odoslať žiadosť", function (v, m, f) {
        v.terms = f.terms.checked;
        acct("register", v).then(function (r) { if (r.ok) { f.reset(); msg(m, r.data.message, true); } else msg(m, r.data.error || "Odoslanie zlyhalo."); });
      }, "<p class='hint'>Po overení e-mailu vašu žiadosť posúdime. Veľkoobchodné ceny uvidíte po schválení.</p>");
  }
  function pageForgot() {
    authForm("Zabudnuté heslo", field("email", "E-mail", "", "email", 1), "Poslať odkaz", function (v, m) {
      acct("forgot", { email: v.email }).then(function (r) { msg(m, r.data.message || r.data.error, r.ok); });
    });
  }
  function pageAccount() {
    if (!me) { location.hash = "#/prihlasenie"; return; }
    var st = me.approved ? "schválený – vidíte veľkoobchodné ceny" : me.status === "pending" ? "čaká na schválenie" : me.status === "rejected" ? "zamietnutý" : "bez veľkoobchodného prístupu";
    $app.innerHTML = "<h1>Môj účet</h1><p>" + esc(me.name) + "<br>" + esc(me.email) + "<br>" + esc(me.companyName || "") + "</p><p>Veľkoobchod: <strong>" + esc(st) + "</strong></p>";
  }

  // odkazy z e-mailu: ?overenie=TOKEN, ?nove-heslo=TOKEN, ?objednavka=ID
  function handleQuery() {
    var q = new URLSearchParams(location.search);
    var clean = function () { history.replaceState(null, "", location.pathname + location.hash); };
    if (q.get("overenie")) {
      var t = q.get("overenie"); clean();
      return acct("verify", { t: t }).then(function (r) {
        if (r.ok) return done(r.data.token).then(function () { $app.insertAdjacentHTML("afterbegin", "<div class='banner'>E-mail je overený. Vašu žiadosť o veľkoobchodné ceny posúdime a ozveme sa vám.</div>"); });
        $app.innerHTML = "<h1>Overenie e-mailu</h1><p class='err'>" + esc(r.data.error || "Odkaz už neplatí.") + "</p>";
        return true;
      });
    }
    if (q.get("nove-heslo")) {
      var rt = q.get("nove-heslo"); clean();
      authForm("Nové heslo", field("password", "Nové heslo", "", "password", 1), "Uložiť heslo", function (v, m) {
        acct("reset", { t: rt, password: v.password }).then(function (r) { if (r.ok) done(r.data.token); else msg(m, r.data.error || "Zmena hesla zlyhala."); });
      });
      return Promise.resolve(true);
    }
    if (q.get("objednavka")) { var id = q.get("objednavka"); clean(); pageThanks(id); return Promise.resolve(true); }
    return Promise.resolve(false);
  }

  function route() {
    $app.onclick = null; $app.onchange = null;
    var h = (location.hash || "#/").replace(/^#/, "");
    renderNav();
    if (h === "/kosik") return pageCart();
    if (h === "/pokladna") return pageCheckout();
    if (h === "/prihlasenie") return pageLogin();
    if (h === "/registracia") return pageRegister();
    if (h === "/zabudnute-heslo") return pageForgot();
    if (h === "/ucet") return pageAccount();
    if (h === "/dakujeme") return pageThanks("");
    if (h === "/odhlasit") { store(TOKEN_KEY, null); me = null; return loadOffer().then(function () { location.hash = "#/"; }); }
    pageCatalog();
  }

  window.addEventListener("hashchange", route);
  loadMe().then(loadOffer).then(handleQuery).then(function (handled) { renderNav(); if (!handled) route(); });
})();
