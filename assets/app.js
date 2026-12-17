(function () {
  var D = window.DATA;
  var Q = { q_qw: "qw", q_sb: "sb", q_fi: "fi", q_dp: "dp" };

  function lang() { return localStorage.getItem("avsLang") === "de" ? "de" : "fr"; }
  function S(k) { var u = D.ui[lang()] || D.ui.fr; return u[k] != null ? u[k] : (D.ui.fr[k] != null ? D.ui.fr[k] : k); }
  function tx(o) { if (o == null) return ""; if (typeof o === "string") return o; return o[lang()] || o.fr || ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nf(n) { if (n == null || isNaN(n)) return "–"; var neg = n < 0; var s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "’"); return (neg ? "−" : "") + s; }
  function n1(n) { if (n == null || isNaN(n)) return "–"; return (Math.round(n * 10) / 10).toString().replace(".", ","); }
  function apply() {
    document.documentElement.lang = lang();
    document.querySelectorAll("[data-k]").forEach(function (el) { el.textContent = S(el.getAttribute("data-k")); });
    document.querySelectorAll("[data-case-title]").forEach(function (el) {
      var c = byId(el.getAttribute("data-case-title"));
      if (c) el.textContent = tx(c.name);
    });
    document.querySelectorAll("#langs button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-l") === lang());
      b.onclick = function () { localStorage.setItem("avsLang", b.getAttribute("data-l")); location.reload(); };
    });
  }
  function model() { return D.model; }
  function result(ids) { return JR.compute(ids ? JR.subset(model(), ids) : model()); }
  function qLabel(q) { return S("q." + q); }
  function qClass(q) { return Q[q] || "fi"; }
  function byId(id) { return D.cases.filter(function (c) { return c.id === id; })[0]; }
  function pById(id) { return D.processes.filter(function (p) { return p.id === id; })[0]; }

  function sheet(title, html) {
    var old = document.getElementById("sheet"); if (old) old.remove();
    var root = document.createElement("div"); root.id = "sheet";
    root.innerHTML = '<div class="sheet-bg" data-close="1"></div><div class="sheet" role="dialog" aria-modal="true"><header><h3 id="sheetTitle"></h3><button class="x" data-close="1" aria-label="' + esc(S("close")) + '">×</button></header><div class="sb"></div></div>';
    root.querySelector("#sheetTitle").textContent = title;
    root.querySelector(".sb").innerHTML = html;
    root.querySelectorAll("[data-close]").forEach(function (el) { el.onclick = function () { root.remove(); }; });
    document.body.appendChild(root);
    root.querySelector(".x").focus();
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var s = document.getElementById("sheet"); if (s) s.remove(); } });

  function caseHtml(id, R) {
    var c = byId(id), sc = null, row = null;
    (R.scores || []).forEach(function (s) { if (s.id === id) sc = s; });
    if (R.rows) row = R.rows[id + "|1"];
    var gain = row ? (c.method === "NONMON" ? nf(row.hemp) + " h" : nf(row.ss) + " CHF") : "–";
    var h = '<p>' + esc(tx(c.summary)) + '</p><div class="tags" style="margin:8px 0"><span class="tag ' + qClass(sc.quadrant) + '">' + esc(qLabel(sc.quadrant)) + '</span><span class="tag">' + esc(S("wave")) + " " + c.wave + '</span><span class="tag">' + esc(S("risk." + c.risk)) + '</span><span class="tag">' + esc(S("conf." + c.confidence)) + '</span></div>';
    h += '<h4>' + esc(S("gain")) + '</h4><p><b>' + gain + '</b> · ' + esc(S("scen.1")) + '</p><p class="small">' + esc(tx(c.formula)) + '</p><p class="small">' + esc(tx(c.basis)) + '</p>';
    h += '<h4>' + esc(S("actions")) + '</h4><ul>' + c.actions[lang()].map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>";
    h += '<h4>' + esc(S("human")) + '</h4><p>' + esc(tx(c.human)) + '</p>';
    h += '<h4>' + esc(S("legal")) + '</h4><p>' + esc(tx(c.legal)) + '</p>';
    h += '<h4>' + esc(S("security")) + '</h4><p>' + esc(tx(c.security)) + '</p>';
    h += '<h4>' + esc(S("kpis")) + '</h4><ul>' + c.kpis[lang()].map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>";
    h += '<h4>' + esc(S("scores")) + '</h4><p class="small">' + esc(S("impact")) + " " + n1(sc.impact) + " · " + esc(S("feas")) + " " + n1(sc.feas_adj) + " · " + esc(S("rank")) + " " + sc.rank + "</p>";
    h += '<p class="small">' + Object.keys(c.scores).concat(["I1"]).map(function (k) {
      var v = k === "I1" ? sc.I1 : c.scores[k].score;
      return esc(S("ax." + k)) + " " + v;
    }).join(" · ") + "</p>";
    h += '<p class="small">' + esc(tx(c.integration)) + '</p>';
    return h;
  }

  function bindCases(root, R) {
    root.querySelectorAll("[data-case]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-case");
        sheet(id + " · " + tx(byId(id).name), caseHtml(id, R));
      };
    });
  }

  function colK(i) { return model().scenarios.cost_index[i] - 1; }
  function costFactor(R) {
    var p = R.params;
    return p.MULT_COUT * (1 + p.UPLIFT) * (1 - (p.MODE_CTRL || 0));
  }
  function opsOf(R, i) {
    var ops = 0, mins = 0;
    model().use_cases.forEach(function (u) {
      var row = R.rows[u.id + "|" + i];
      if (!row || u.method !== "TEMPS") return;
      var o = u.volume * u.acts_per_unit * u.eligible_share * row.A;
      ops += o;
      mins += o * row.X;
    });
    return { ops: ops, avg: ops ? mins / ops : 0 };
  }
  function minutesOf(R, i) {
    var s = R.scen[i], o = opsOf(R, i), th = R.params.TAUX_H, rc = R.params.REAL_CAP;
    var minA = o.ops && th && rc ? s.recurring_ss * 60 / (o.ops * th * rc) : null;
    var minN = s.pv_ben > 0 ? o.avg * (s.pv_cost / s.pv_ben) : null;
    return { avg: o.avg, minA: minA, minN: minN };
  }
  function pbText(s) { return s.payback == null ? S("beyond") : n1(s.payback) + " " + S("years"); }
  function postTable(R) {
    var posts = model().costs.posts, f = costFactor(R);
    var head = "<tr><th></th>" + [0, 1, 2].map(function (i) { return "<th class=\"n\">" + esc(S("scen." + i)) + "</th>"; }).join("") + "</tr>";
    function rows(list) {
      return list.map(function (post) {
        var cells = [0, 1, 2].map(function (i) {
          var v = post.values[colK(i)] * f;
          return '<td class="n" data-l="' + esc(S("scen." + i)) + '">' + nf(v) + '</td>';
        }).join("");
        return '<tr><td data-l="' + esc(S("posts.h")) + '"><b>' + esc(tx(post.name)) + '</b><div class="small">' + esc(tx(post.basis)) + '</div></td>' + cells + "</tr>";
      }).join("");
    }
    var inf = "<tr><td data-l=\"" + esc(S("posts.h")) + "\"><b>" + esc(S("posts.inf")) + "</b><div class=\"small\">" + esc(S("posts.inf.basis")) + "</div></td>"
      + [0, 1, 2].map(function (i) { return '<td class="n" data-l="' + esc(S("scen." + i)) + '">' + nf(R.scen[i].inf) + "</td>"; }).join("") + "</tr>";
    return '<table><thead>' + head + '</thead><tbody><tr><td colspan="4"><b>' + esc(S("posts.once")) + '</b></td></tr>'
      + rows(posts.once)
      + '<tr><td colspan="4"><b>' + esc(S("posts.year")) + '</b></td></tr>'
      + rows(posts.annual) + inf + "</tbody></table>";
  }
  function scenTable(R) {
    var rows = [
      [S("k.gain"), function (s) { return nf(s.ss); }],
      [S("k.annual"), function (s) { return nf(s.recurring_ss); }],
      [S("k.initial"), function (s) { return nf(s.onetime_all); }],
      [S("k.pb"), function (s) { return esc(pbText(s)); }],
      [S("k.npv"), function (s) { return '<span class="' + (s.npv < 0 ? "neg" : "") + '">' + nf(s.npv) + "</span>"; }],
      [S("k.min"), function (s, i) { return n1(minutesOf(R, i).avg); }],
      [S("k.minA"), function (s, i) { return n1(minutesOf(R, i).minA); }],
      [S("k.minN"), function (s, i) { return n1(minutesOf(R, i).minN); }]
    ];
    var head = "<tr><th></th>" + [0, 1, 2].map(function (i) { return "<th class=\"n\">" + esc(S("scen." + i)) + "</th>"; }).join("") + "</tr>";
    var body = rows.map(function (r) {
      return "<tr><td>" + esc(r[0]) + "</td>" + [0, 1, 2].map(function (i) {
        return '<td class="n" data-l="' + esc(S("scen." + i)) + '">' + r[1](R.scen[i], i) + "</td>";
      }).join("") + "</tr>";
    }).join("");
    return "<table><thead>" + head + "</thead><tbody>" + body + "</tbody></table>";
  }

  function renderPitch() {
    var box = document.getElementById("pFig"); if (!box) return;
    var R = result(); var m = R.scen[1];
    var poc = model().costs.posts.once.filter(function (p) { return p.id === "poc"; })[0];
    var cells = [
      [nf(m.ss), "CHF", S("k.cap")],
      [nf(m.recurring_ss), "CHF", S("k.annual")],
      [nf(m.onetime_all), "CHF", S("k.initial")],
      [nf(poc.values[colK(1)] * costFactor(R)), "CHF", S("k.poc")]
    ];
    box.innerHTML = cells.map(function (c) {
      return '<div><div class="v">' + esc(c[0]) + ' <small>' + esc(c[1]) + '</small></div><div class="l">' + esc(c[2]) + '</div></div>';
    }).join("");
    var note = document.getElementById("pNote");
    if (note) note.textContent = S("vision.note");
    var hours = document.getElementById("pHours");
    if (hours) hours.textContent = S("emp.hours").replace("{h}", nf(m.hours_emp));
  }

  function renderProc() {
    var host = document.getElementById("proc"); if (!host) return;
    var chips = document.getElementById("pchips");
    var detail = document.getElementById("pdetail");
    var cur = D.processes[0].id;
    function draw() {
      chips.innerHTML = D.processes.map(function (p) {
        return '<button class="pchip' + (p.id === cur ? " on" : "") + '" data-p="' + p.id + '"><b>' + esc(p.id) + '</b><div class="small">' + esc(tx(p.name)) + '</div></button>';
      }).join("");
      var p = pById(cur);
      detail.innerHTML = '<h2>' + esc(tx(p.name)) + '</h2><p>' + esc(tx(p.intro)) + '</p>'
        + '<h3>' + esc(S("actors")) + '</h3><ul>' + p.actors[lang()].map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>"
        + '<h3>' + esc(S("systems")) + '</h3><ul>' + p.systems[lang()].map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>"
        + '<h3>' + esc(S("legal")) + '</h3><ul>' + p.legal[lang()].map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>"
        + '<h3>' + esc(S("steps")) + '</h3><ol>' + p.steps.map(function (st) { return "<li><b>" + esc(tx(st.t)) + "</b><div>" + esc(tx(st.d)) + "</div><div class=\"small\">" + esc(S("validation")) + " " + esc(tx(st.h)) + "</div></li>"; }).join("") + "</ol>"
        + '<p class="small">' + esc(tx(p.note)) + '</p>';
      chips.querySelectorAll("button").forEach(function (b) { b.onclick = function () { cur = b.getAttribute("data-p"); draw(); }; });
    }
    draw();
  }

  function renderCases() {
    var host = document.getElementById("cases"); if (!host) return;
    var R = result();
    var filt = "all";
    function draw() {
      var list = D.cases.filter(function (c) { return filt === "all" || c.group === filt; });
      host.innerHTML = '<div class="filters">' + ["all"].concat(D.groups).map(function (g) {
        return '<button data-g="' + g + '"' + (g === filt ? ' class="on"' : "") + '>' + esc(g === "all" ? S("all") : S("g." + g)) + '</button>';
      }).join("") + '</div><div class="stack" style="margin-top:12px">' + list.map(function (c) {
        var sc = R.scores.filter(function (s) { return s.id === c.id; })[0];
        return '<button class="case" data-case="' + c.id + '"><div class="tags"><span class="tag">' + c.id + '</span><span class="tag ' + qClass(sc.quadrant) + '">' + esc(qLabel(sc.quadrant)) + '</span></div><h3 style="margin-top:8px">' + esc(tx(c.name)) + '</h3><p class="small">' + esc(tx(c.summary)) + '</p></button>';
      }).join("") + "</div>";
      host.querySelectorAll("[data-g]").forEach(function (b) { b.onclick = function () { filt = b.getAttribute("data-g"); draw(); }; });
      bindCases(host, R);
    }
    draw();
  }

  function renderPrio() {
    var host = document.getElementById("prio"); if (!host) return;
    var R = result();
    var counts = { q_qw: 0, q_sb: 0, q_fi: 0, q_dp: 0 };
    R.scores.forEach(function (s) { counts[s.quadrant]++; });
    host.innerHTML = '<div class="grid-2"><div class="card"><h3>' + esc(S("quad")) + '</h3><div class="stack" style="margin-top:10px">'
      + ["q_qw", "q_sb", "q_fi", "q_dp"].map(function (q) { return '<div><span class="tag ' + qClass(q) + '">' + counts[q] + '</span> ' + esc(qLabel(q)) + '</div>'; }).join("")
      + '</div></div><div class="card"><p>' + esc(S("prio.note")) + '</p></div></div>'
      + '<div class="tw" style="margin-top:14px"><table><thead><tr><th>' + esc(S("rank")) + '</th><th>' + esc(S("case")) + '</th><th>' + esc(S("quad")) + '</th><th class="n">' + esc(S("impact")) + '</th><th class="n">' + esc(S("feas")) + '</th><th class="n">' + esc(S("gain")) + '</th></tr></thead><tbody>'
      + R.scores.slice().sort(function (a, b) { return a.rank - b.rank; }).map(function (s) {
        var c = byId(s.id); var row = R.rows[s.id + "|1"];
        var gain = c.method === "NONMON" ? nf(row.hemp) + " h" : nf(row.ss);
        return '<tr><td data-l="' + esc(S("rank")) + '">' + s.rank + '</td><td data-l="' + esc(S("case")) + '"><button class="btn ghost" data-case="' + s.id + '" style="min-height:40px">' + esc(s.id) + " · " + esc(tx(c.name)) + '</button></td><td data-l="' + esc(S("quad")) + '"><span class="tag ' + qClass(s.quadrant) + '">' + esc(qLabel(s.quadrant)) + '</span></td><td class="n" data-l="' + esc(S("impact")) + '">' + n1(s.impact) + '</td><td class="n" data-l="' + esc(S("feas")) + '">' + n1(s.feas_adj) + '</td><td class="n" data-l="' + esc(S("gain")) + '">' + gain + '</td></tr>';
      }).join("") + "</tbody></table></div>";
    bindCases(host, R);
  }

  function renderDash() {
    var host = document.getElementById("dash"); if (!host) return;
    var R = result(); var m = R.scen[1];
    var groups = {};
    D.cases.forEach(function (c) {
      var row = R.rows[c.id + "|1"];
      if (!groups[c.group]) groups[c.group] = 0;
      if (c.method !== "NONMON") groups[c.group] += row.ss;
    });
    var max = Math.max.apply(null, Object.keys(groups).map(function (k) { return groups[k]; }).concat([1]));
    host.innerHTML = '<div class="callout">' + esc(S("dash.note")) + '</div><div class="kfig"><div><div class="v">' + nf(m.ss) + ' <small>CHF</small></div><div class="l">' + esc(S("k.cap")) + '</div></div><div><div class="v">' + n1(m.fte) + ' <small>EPT</small></div><div class="l">' + esc(S("k.fte")) + '</div></div><div><div class="v">' + nf(m.hours_emp) + ' <small>h</small></div><div class="l">' + esc(S("k.emp")) + '</div></div><div><div class="v">' + nf(m.cost5) + ' <small>CHF</small></div><div class="l">' + esc(S("k.cost5")) + '</div></div></div>'
      + '<h3 style="margin-top:18px">' + esc(S("bygroup")) + '</h3><div class="bars">' + Object.keys(groups).map(function (g) {
        var w = Math.round(100 * groups[g] / max);
        return '<div class="barrow"><div>' + esc(S("g." + g)) + '</div><div class="track"><i style="width:' + w + '%"></i></div><div>' + nf(groups[g]) + '</div></div>';
      }).join("") + "</div>";
  }

  function renderSim() {
    var host = document.getElementById("sim"); if (!host) return;
    var state = { scen: 1, ids: D.cases.map(function (c) { return c.id; }) };
    var keys = ["TAUX_H", "REAL_CAP", "MULT_ADOPT", "MULT_MIN", "MULT_COUT", "TAUX_ACT", "PART_BUDGET", "UPLIFT"];
    function draw() {
      var m = JSON.parse(JSON.stringify(model()));
      m.parameters.SCEN_ACTIF.value = state.scen;
      keys.forEach(function (k) {
        var el = host.querySelector('[data-p="' + k + '"]');
        if (el) m.parameters[k].value = parseFloat(el.value);
      });
      var R = JR.compute(JR.subset(m, state.ids));
      var s = R.scen[state.scen];
      var kpi = document.getElementById("simKpi");
      var mm = minutesOf(R, state.scen);
      kpi.innerHTML = '<div><div class="v">' + nf(s.ss) + ' <small>CHF</small></div><div class="l">' + esc(S("k.cap")) + '</div></div>'
        + '<div><div class="v">' + nf(s.recurring_ss) + ' <small>CHF</small></div><div class="l">' + esc(S("k.annual")) + '</div></div>'
        + '<div><div class="v">' + nf(s.onetime_all) + ' <small>CHF</small></div><div class="l">' + esc(S("k.initial")) + '</div></div>'
        + '<div><div class="v">' + n1(mm.minA) + ' <small>min</small></div><div class="l">' + esc(S("k.minA")) + '</div></div>';
      document.getElementById("scenAll").innerHTML = "<h2>" + esc(S("sim.table")) + "</h2>" + scenTable(R);
      var sober = R.scen.some(function (x) { return x.npv < 0; });
      document.getElementById("scenNote").textContent = sober ? S("scen.sober") : "";
      document.getElementById("costPosts").innerHTML = "<h2>" + esc(S("posts.h")) + "</h2>" + postTable(R) + '<p class="small">' + esc(S("be.how")) + "</p>";
      document.getElementById("simFormula").textContent = S("formula");
      var body = document.getElementById("simRows");
      body.innerHTML = D.cases.map(function (c) {
        var on = state.ids.indexOf(c.id) >= 0;
        var row = R.rows[c.id + "|" + state.scen];
        var gain = !on || !row ? "–" : (c.method === "NONMON" ? nf(row.hemp) + " h" : nf(row.ss) + " CHF");
        return '<tr><td data-l="' + esc(S("case")) + '"><label><input type="checkbox" data-id="' + c.id + '"' + (on ? " checked" : "") + '> ' + esc(c.id) + " " + esc(tx(c.name)) + '</label></td><td data-l="' + esc(S("gain")) + '" class="n">' + gain + '</td></tr>';
      }).join("");
      var tor = document.getElementById("tornado");
      var base = s.npv;
      tor.innerHTML = (R.tornado || []).map(function (t) {
        var lo = t.npv_low - base, hi = t.npv_high - base;
        return '<div class="barrow"><div class="small">' + esc(S("p." + t.key)) + '</div><div class="small">' + nf(lo) + " … " + nf(hi) + '</div><div></div></div>';
      }).join("");
      body.querySelectorAll("input").forEach(function (inp) {
        inp.onchange = function () {
          var id = inp.getAttribute("data-id");
          if (inp.checked) { if (state.ids.indexOf(id) < 0) state.ids.push(id); }
          else state.ids = state.ids.filter(function (x) { return x !== id; });
          draw();
        };
      });
    }
    var controls = keys.map(function (k) {
      var p = model().parameters[k];
      return '<label>' + esc(S("p." + k)) + '<input data-p="' + k + '" type="number" step="any" value="' + p.value + '"></label>';
    }).join("");
    host.querySelector("#simCtrl").innerHTML = controls;
    host.querySelector("#simScen").innerHTML = [0, 1, 2].map(function (i) {
      return '<button data-s="' + i + '"' + (i === 1 ? ' class="on"' : "") + '>' + esc(S("scen." + i)) + '</button>';
    }).join("");
    host.querySelector("#simPresets").innerHTML = ["all", "w1", "top"].map(function (k) {
      return '<button data-set="' + k + '">' + esc(S("set." + k)) + '</button>';
    }).join("");
    host.querySelectorAll("[data-s]").forEach(function (b) {
      b.onclick = function () {
        state.scen = +b.getAttribute("data-s");
        host.querySelectorAll("[data-s]").forEach(function (x) { x.classList.toggle("on", x === b); });
        draw();
      };
    });
    host.querySelectorAll("[data-set]").forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute("data-set");
        if (k === "all") state.ids = D.cases.map(function (c) { return c.id; });
        if (k === "w1") state.ids = D.model.use_cases.filter(function (u) { return u.wave === 1; }).map(function (u) { return u.id; });
        if (k === "top") state.ids = ["UC-01", "UC-02", "UC-03"];
        draw();
      };
    });
    host.querySelector("#simCtrl").addEventListener("change", draw);
    draw();
  }

  apply();
  var costHost = document.getElementById("costDetail");
  if (costHost) {
    var Rc = result();
    costHost.innerHTML = "<h2>" + esc(S("sim.table")) + "</h2><div class=\"tw\">" + scenTable(Rc) + "</div><h2>" + esc(S("posts.h")) + "</h2><div class=\"tw\">" + postTable(Rc) + "</div>";
  }
  renderPitch();
  renderProc();
  renderCases();
  renderPrio();
  renderDash();
  renderSim();
  var g = document.getElementById("gloss");
  if (g) {
    g.innerHTML = "<summary>" + esc(S("gloss")) + "</summary><dl>" + D.gloss.map(function (x) {
      return "<dt>" + esc(x.dt) + "</dt><dd>" + esc(tx(x)) + "</dd>";
    }).join("") + "</dl>";
  }
})();
