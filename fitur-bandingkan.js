/* Fitur tambahan UtangItung: bandingkan 2 sampai 6 penawaran */
(function () {
  var ALL = ["A", "B", "C", "D", "E", "F"];
  var old = { offerPane: offerPane, buildView: buildView, viewResult: viewResult, viewHistory: viewHistory,
    renderChrome: renderChrome, render: render, useExample: useExample, tryExample: tryExample };

  function count() { return Math.max(2, Math.min(6, +state.count || 2)); }
  function letters() { return ALL.slice(0, count()); }
  function ensure() { ALL.forEach(function (L) { if (!state.draft[L]) state.draft[L] = emptyOffer(); }); }
  function nextOf(t) { return letters()[(letters().indexOf(t) + 1) % count()]; }
  function name(L) { return (lang === "en" ? "Offer " : "Penawaran ") + L; }
  function inResult(r) { return ALL.filter(function (L) { return r[L]; }); }

  window.setCount = function (n) {
    state.count = n; ensure();
    if (letters().indexOf(activeCompareTab) < 0) activeCompareTab = "A";
    persist(); render();
  };

  offerPane = function (t) {
    ensure();
    return old.offerPane(t).replace(tr("copy_to") + (t === "A" ? "B" : "A") + "</button>", tr("copy_to") + nextOf(t) + "</button>");
  };
  copyOffer = function (t) {
    var o = nextOf(t);
    state.draft[o] = Object.assign({}, state.draft[t]);
    persist(); render(); toast("Disalin ke Penawaran " + o);
  };
  switchCompareTab = function (t) {
    activeCompareTab = t;
    document.querySelectorAll("[data-ctab]").forEach(function (b) { b.classList.toggle("on", b.dataset.ctab === t); });
    letters().forEach(function (L) {
      var el = document.getElementById("pane-offer-" + L);
      if (el) el.classList.toggle("hidden-mobile", L !== t);
    });
  };
  viewCompare = function () {
    ensure();
    if (letters().indexOf(activeCompareTab) < 0) activeCompareTab = "A";
    return '<div class="page-head"><h1>' + tr("compare_title") + '</h1><p>' + tr("compare_sub") + '</p></div>' +
      '<div class="small bold">' + (lang === "en" ? "How many offers?" : "Mau bandingkan berapa?") + '</div>' +
      '<div class="chips" style="margin:6px 0 14px">' + [2, 3, 4, 5, 6].map(function (n) {
        return '<button class="chip' + (count() === n ? " on" : "") + '" onclick="setCount(' + n + ')">' + n + '</button>';
      }).join("") + '</div>' +
      '<div class="chips" style="margin:0 0 14px">' +
        '<button class="chip" onclick="useExample()">' + tr("btn_example") + '</button>' +
        '<button class="chip" onclick="openPresets()">' + tr("btn_preset") + '</button>' +
        '<button class="chip" onclick="clearOffers()">' + tr("btn_clear") + '</button>' +
      '</div>' +
      '<div class="seg-tabs mobile-only-seg">' + letters().map(function (L) {
        return '<button data-ctab="' + L + '" class="' + (activeCompareTab === L ? "on" : "") + '" onclick="switchCompareTab(\'' + L + '\')">' + (count() > 2 ? L : name(L)) + '</button>';
      }).join("") + '</div>' +
      '<div class="desktop-grid2">' + letters().map(offerPane).join("") + '</div>' +
      '<div style="margin-top:16px"><button class="btn btn-primary btn-block" onclick="submitCompare()">' + tr("btn_see_result") + '</button></div>';
  };

  useExample = function () {
    old.useExample(); ensure();
    letters().slice(2).forEach(function (L, i) { state.draft[L] = Object.assign({}, PRESETS[[1, 0, 2, 1][i]].offer); });
    if (count() > 3) state.draft.D.total = "1060000";
    if (count() > 4) state.draft.E.total = "1120000";
    if (count() > 5) state.draft.F.total = "1200000";
    persist(); render();
  };
  tryExample = function () { state.count = 2; old.tryExample(); };

  openPresets = function () {
    openModal('<div class="dialog"><h3>Preset cepat</h3><div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">' +
      PRESETS.map(function (p, i) {
        return '<div style="border:1px solid var(--line);border-radius:12px;padding:11px"><div class="bold small">' + p.name + '</div><div class="tiny muted">' + p.note + '</div>' +
          '<div class="chips">' + letters().map(function (L) {
            return '<button class="chip" onclick="applyPreset(' + i + ',\'' + L + '\')">Pakai di ' + L + '</button>';
          }).join("") + '</div></div>';
      }).join("") + '</div><div class="actions"><button class="btn btn-outline btn-sm" onclick="closeModal()">Tutup</button></div></div>');
  };

  submitCompare = function () {
    ensure();
    var list = letters();
    for (var i = 0; i < list.length; i++) {
      var err = validateOffer(state.draft[list[i]]);
      if (err) { activeCompareTab = list[i]; render(); toast("Penawaran " + list[i] + ": " + err, "err"); return; }
    }
    runComparison(state.draft); nav("/hasil");
  };
  runComparison = function (draft) {
    var result = { id: uid(), createdAt: new Date().toISOString() };
    letters().forEach(function (L) { result[L] = Object.assign({}, draft[L]); });
    state.current = result; state.history = [result].concat(state.history).slice(0, 50); persist(); return result;
  };

  buildView = function (result, p) {
    var list = inResult(result);
    if (list.length <= 2) return old.buildView(result, p);
    var v = { id: result.id, createdAt: result.createdAt };
    list.forEach(function (L) { v[L] = old.buildView({ A: result[L], B: result[L] }, p).A; });
    var rank = list.slice().sort(function (a, b) {
      var d = v[a].c.annual - v[b].c.annual;
      return Math.abs(d) > 0.005 ? d : v[a].c.loss - v[b].c.loss;
    });
    var x = v[rank[0]].c, y = v[rank[1]].c;
    v.winner = Math.abs(x.annual - y.annual) <= 0.005 && x.loss === y.loss ? null : rank[0];
    v.diffLoss = Math.abs(x.loss - y.loss); v.diffAnnual = Math.abs(x.annual - y.annual);
    return v;
  };

  switchResultTab = function (t) {
    activeResultTab = t;
    document.querySelectorAll("[data-rtab]").forEach(function (b) { b.classList.toggle("on", b.dataset.rtab === t); });
    ALL.forEach(function (L) {
      var el = document.getElementById("pane-res-" + L);
      if (el) el.classList.toggle("hidden-mobile", L !== t);
    });
  };

  viewResult = function () {
    var list = state.current ? inResult(state.current) : [];
    if (list.length <= 2) {
      if (activeResultTab !== "A" && activeResultTab !== "B") activeResultTab = "A";
      return old.viewResult();
    }
    var v = buildView(state.current, prices()), cap = capacity(state.finance), w = v.winner, en = lang === "en";
    if (list.indexOf(activeResultTab) < 0) activeResultTab = w || "A";
    var scale = 112 / Math.max.apply(null, list.map(function (L) { return v[L].c.T; }));
    var width = list.length * 68 + 24;
    var bars = list.map(function (L, i) {
      return buildIsoBar("x", v[L].c.R * scale, v[L].c.loss * scale, L, w === L)
        .replace('class="iso-bar-wrap x"', 'class="iso-bar-wrap" style="left:' + (19 + i * 68) + 'px"');
    }).join("");
    return '<div class="page-head" style="display:flex;align-items:center;justify-content:space-between;gap:10px"><h1>' + tr("result_title") + '</h1>' +
      '<button class="btn btn-outline btn-sm no-print" onclick="nav(\'/bandingkan\')">' + tr("btn_edit") + '</button></div>' +
      '<div class="winner-band" id="winner-tilt"><div class="winner-glare" id="winner-glare"></div>' +
        '<span class="eyebrow" style="color:var(--gold2)">' + tr(w ? "lowest_cost" : "tie_cost") + '</span>' +
        '<h2>' + (w ? name(w) : (en ? "Top offers are equal" : "Penawaran teratas sama")) + '</h2>' +
        (w ? '<p>' + (en ? "Versus the next best: saves " + rupiah(v.diffLoss) + " in fees." : "Dibanding peringkat kedua, selisih biaya " + rupiah(v.diffLoss) + " dan bunga " + fmtNum(v.diffAnnual, 1) + " poin/tahun.") + '</p>' : '') +
      '</div>' +
      '<div class="iso-card" id="iso-card"><div class="iso-top"><span>3D Paylater Compare</span><span class="iso-leg"><span><i style="background:#34d399"></i>' + tr("iso_cash") + '</span><span><i style="background:#f87171"></i>' + tr("iso_fee") + '</span></span></div>' +
        '<div class="iso-viewport"><div style="transform-style:preserve-3d;transform:scale(' + Math.min(1, 290 / width).toFixed(2) + ')"><div class="iso-floor" id="iso-floor" style="width:' + width + 'px"><div class="iso-plate"></div>' + bars + '</div></div></div>' +
        '<div class="iso-hint">' + tr("iso_hint") + '</div></div>' +
      '<div class="seg-tabs mobile-only-seg">' + list.map(function (L) {
        return '<button data-rtab="' + L + '" class="' + (activeResultTab === L ? "on" : "") + '" onclick="switchResultTab(\'' + L + '\')">' + L + (w === L ? " ★" : "") + '</button>';
      }).join("") + '</div>' +
      '<div class="desktop-grid2">' + list.map(function (L) { return resultPane(L, v[L], w === L, cap); }).join("") + '</div>' +
      '<div class="no-print" style="margin-top:16px"><button class="btn btn-outline btn-sm" onclick="nav(\'/data-keuangan\')">' + tr("btn_check_cap") + '</button></div>';
  };

  /* Riwayat: tampilkan biaya semua penawaran, bukan hanya A dan B */
  function fullLosses(html, items) {
    var p = prices();
    items.forEach(function (r) {
      var list = inResult(r);
      if (list.length <= 2) return;
      var v = buildView(r, p);
      var short = "A " + rupiah(v.A.c.loss) + " · B " + rupiah(v.B.c.loss);
      var full = list.map(function (L) { return L + " " + rupiah(v[L].c.loss); }).join(" · ");
      html = html.replace(short, full);
    });
    return html;
  }
  viewHistory = function () { return fullLosses(old.viewHistory(), state.history); };
  renderChrome = function () {
    old.renderChrome();
    var d = document.getElementById("drawer");
    d.innerHTML = fullLosses(d.innerHTML, state.history.slice(0, 8));
  };
  render = function () {
    ensure(); old.render();
    if (currentPath() === "/bandingkan") letters().slice(2).forEach(updateEstimate);
  };

  render();
})();
