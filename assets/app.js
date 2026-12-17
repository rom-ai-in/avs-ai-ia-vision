/* Parcours en six étapes. Les chiffres viennent du moteur. */
(function () {
  var D = window.DATA;
  function lang() { return localStorage.getItem("avsLang") === "de" ? "de" : "fr"; }
  function S(k) {
    var pack = D.ui[lang()] || {};
    return pack[k] != null ? pack[k] : (D.ui.fr[k] || "");
  }
  function tx(o) { if (!o) return ""; return o[lang()] || o.fr || ""; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function nf(n) {
    var v = Math.round(Number(n) || 0);
    var sign = v < 0 ? "−" : "";
    return sign + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "’");
  }
  function n1(n) {
    var x = Math.round(Number(n) * 10) / 10;
    return String(x).replace(".", ",");
  }
  function byId(id) {
    for (var i = 0; i < D.cases.length; i++) if (D.cases[i].id === id) return D.cases[i];
    return null;
  }
  function model() { return JSON.parse(JSON.stringify(D.model)); }
  function applyText() {
    document.documentElement.lang = lang();
    document.title = S("page.title");
    document.querySelectorAll("[data-k]").forEach(function (el) {
      el.textContent = S(el.getAttribute("data-k"));
    });
    document.querySelectorAll("[data-case-title]").forEach(function (el) {
      var c = byId(el.getAttribute("data-case-title"));
      if (c) el.textContent = tx(c.name);
    });
    document.querySelectorAll("[data-src]").forEach(function (a) {
      var s = D.sources[+a.getAttribute("data-src")];
      if (s) a.textContent = lang() === "de" ? s.de : s.fr;
    });
    var buttons = document.querySelectorAll("#langs button");
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.classList.toggle("on", b.getAttribute("data-l") === lang());
      b.onclick = function () {
        localStorage.setItem("avsLang", this.getAttribute("data-l"));
        draw(state);
      };
    }
  }
  function minutesOf(R, i) {
    var s = R.scen[i], ops = 0, mins = 0;
    D.model.use_cases.forEach(function (u) {
      var row = R.rows[u.id + "|" + i];
      if (!row || u.method !== "TEMPS") return;
      var o = u.volume * u.acts_per_unit * u.eligible_share * row.A;
      ops += o;
      mins += o * row.X;
    });
    var avg = ops ? mins / ops : 0;
    var th = R.params.TAUX_H, rc = R.params.REAL_CAP;
    return {
      avg: avg,
      minA: ops && th && rc ? s.recurring_ss * 60 / (ops * th * rc) : 0,
      minN: s.pv_ben > 0 ? avg * (s.pv_cost / s.pv_ben) : 0
    };
  }
  function costFactor(R) {
    var p = R.params;
    return p.MULT_COUT * (1 + p.UPLIFT) * (1 - (p.MODE_CTRL || 0));
  }
  function colK(i) { return D.model.scenarios.cost_index[i] - 1; }

  var state = { ids: D.cases.map(function (c) { return c.id; }), ready: false };

  function compute() {
    var m = model();
    ["TAUX_H", "REAL_CAP", "MULT_ADOPT", "MULT_MIN", "MULT_COUT"].forEach(function (k) {
      var el = document.querySelector('[data-p="' + k + '"]');
      if (el && el.value !== "") m.parameters[k].value = parseFloat(el.value);
    });
    return JR.compute(JR.subset(m, state.ids.length ? state.ids : ["UC-01"]));
  }

  function renderMatrix(R) {
    var plot = document.getElementById("plot");
    var quads = document.getElementById("quads");
    if (!plot || !quads) return;
    var ax = '<span class="axis-y" data-k="axis.y"></span><span class="axis-x" data-k="axis.x"></span><i class="midline"></i><i class="midline h"></i>';
    plot.innerHTML = ax + R.scores.map(function (s) {
      var c = byId(s.id);
      var x = ((s.feas_adj - 1) / 4) * 100;
      var y = ((5 - s.impact) / 4) * 100;
      return '<a class="dot" style="left:' + x + '%;top:' + y + '%" href="#cas-' + s.id + '" title="' + esc(tx(c.name)) + '">' + esc(s.id.slice(3)) + '</a>';
    }).join("");
    var order = ["q_qw", "q_sb", "q_fi", "q_dp"];
    var buckets = { q_qw: [], q_sb: [], q_fi: [], q_dp: [] };
    R.scores.forEach(function (s) { (buckets[s.quadrant] || buckets.q_dp).push(s); });
    quads.innerHTML = order.map(function (q) {
      var items = buckets[q].map(function (s) {
        var c = byId(s.id);
        return '<a href="#cas-' + s.id + '">' + esc(tx(c.name)) + ' <small>' + esc(s.id) + '</small></a>';
      }).join("");
      return '<div class="quad"><h3 data-k="q.' + q.slice(2) + '"></h3>' + items + '</div>';
    }).join("");
  }

  function renderBacklog(R) {
    var host = document.getElementById("backlog");
    if (!host) return;
    var score = {};
    R.scores.forEach(function (s) { score[s.id] = s; });
    host.innerHTML = D.cases.map(function (c) {
      var sc = score[c.id];
      var q = sc ? S("q." + sc.quadrant.slice(2)) : "";
      var actions = (c.actions[lang()] || c.actions.fr).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("");
      var kpis = (c.kpis[lang()] || c.kpis.fr).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("");
      var gain = R.rows[c.id + "|1"];
      var gainTxt = gain ? (c.method === "NONMON" ? nf(gain.hemp) + " h" : nf(gain.ss) + " CHF") : "";
      return '<details id="cas-' + c.id + '"><summary><span>' + esc(c.id) + " · " + esc(tx(c.name)) + '</span><small>' + esc(q) + " · " + esc(gainTxt) + '</small></summary><div class="detail">'
        + "<p>" + esc(tx(c.summary)) + "</p>"
        + "<p><b>" + esc(S("lbl.actions")) + "</b></p><ul>" + actions + "</ul>"
        + "<p><b>" + esc(S("lbl.human")) + "</b> " + esc(tx(c.human)) + "</p>"
        + "<p><b>" + esc(S("lbl.legal")) + "</b> " + esc(tx(c.legal)) + "</p>"
        + "<p><b>" + esc(S("lbl.sec")) + "</b> " + esc(tx(c.security)) + "</p>"
        + "<p><b>" + esc(S("lbl.kpis")) + "</b></p><ul>" + kpis + "</ul>"
        + "<p><b>" + esc(S("lbl.basis")) + "</b> " + esc(tx(c.basis)) + "</p>"
        + "<p><b>" + esc(S("lbl.fit")) + "</b> " + esc(tx(c.integration)) + "</p>"
        + "<p><b>" + esc(S("lbl.formula")) + "</b> " + esc(tx(c.formula)) + "</p>"
        + "</div></details>";
    }).join("");
  }

  function renderProcesses() {
    var host = document.getElementById("procs");
    if (!host) return;
    host.innerHTML = D.processes.map(function (p) {
      var steps = (p.steps || []).map(function (s, i) {
        return '<li><span class="sn">' + (i + 1) + '</span><div><b>' + esc(tx(s.t)) + '</b><p>' + esc(tx(s.d)) + '</p><p class="out"><span>' + esc(tx(s.h)) + '</span></p></div></li>';
      }).join("");
      function list(key) {
        var arr = (p[key] && (p[key][lang()] || p[key].fr)) || [];
        return arr.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
      }
      return '<details><summary>' + esc(p.id) + " · " + esc(tx(p.name)) + '</summary><div class="detail">'
        + "<p>" + esc(tx(p.intro)) + "</p>"
        + "<p><b>" + esc(S("lbl.actors")) + "</b></p><ul>" + list("actors") + "</ul>"
        + "<p><b>" + esc(S("lbl.systems")) + "</b></p><ul>" + list("systems") + "</ul>"
        + "<p><b>" + esc(S("lbl.legalp")) + "</b></p><ul>" + list("legal") + "</ul>"
        + '<ol class="path">' + steps + "</ol>"
        + "<p><b>" + esc(S("lbl.note")) + "</b> " + esc(tx(p.note)) + "</p>"
        + "</div></details>";
    }).join("");
  }

  function renderMoney(R) {
    var host = document.getElementById("scenCards");
    if (!host) return;
    host.innerHTML = [0, 1, 2].map(function (i) {
      var s = R.scen[i], m = minutesOf(R, i);
      var pb = s.payback == null ? S("beyond") : n1(s.payback) + " " + S("years");
      function line(k, v, down) {
        return '<div class="line"><span>' + esc(k) + '</span><b' + (down ? ' class="down"' : "") + '>' + esc(v) + "</b></div>";
      }
      return '<article class="scard' + (i === 1 ? " ref" : "") + '"><p class="kicker">' + esc(S("scen." + i)) + "</p>"
        + line(S("k.gain"), nf(s.ss) + " CHF")
        + line(S("k.annual"), nf(s.recurring_ss) + " CHF")
        + line(S("k.initial"), nf(s.onetime_all) + " CHF")
        + line(S("k.pb"), pb)
        + line(S("k.npv"), nf(s.npv) + " CHF", s.npv < 0)
        + line(S("k.min"), n1(m.avg))
        + line(S("k.minA"), n1(m.minA))
        + line(S("k.minN"), n1(m.minN))
        + (s.npv < 0 ? '<p class="quiet">' + esc(S("card.neg")) + "</p>" : "")
        + "</article>";
    }).join("");
    var mid = minutesOf(R, 1);
    var live = document.getElementById("beLive");
    if (live) {
      live.textContent = S("be.live").replace("{a}", n1(mid.avg)).replace("{b}", n1(mid.minA)).replace("{c}", n1(mid.minN));
    }
    var posts = document.getElementById("posts");
    if (posts) {
      var f = costFactor(R);
      var C = D.model.costs.posts;
      function block(titleKey, list, extra) {
        var head = "<h3>" + esc(S(titleKey)) + "</h3>";
        var cols = [0, 1, 2].map(function (i) {
          var rows = list.map(function (post) {
            return "<p><b>" + nf(post.values[colK(i)] * f) + "</b> " + esc(tx(post.name)) + "</p>";
          }).join("");
          if (extra) rows += extra(i);
          return "<div><p class='kicker'>" + esc(S("scen." + i)) + "</p>" + rows + "</div>";
        }).join("");
        return head + '<div class="ph">' + cols + "</div>";
      }
      posts.innerHTML = block("posts.once", C.once) + block("posts.year", C.annual, function (i) {
        return "<p><b>" + nf(R.scen[i].inf) + "</b> " + esc(S("posts.inf")) + "</p>";
      });
    }
  }

  function ensureSim() {
    var box = document.getElementById("simCtrl");
    if (!box || state.ready) return;
    var keys = ["TAUX_H", "REAL_CAP", "MULT_ADOPT", "MULT_MIN", "MULT_COUT"];
    box.innerHTML = keys.map(function (k) {
      var p = D.model.parameters[k];
      return '<label><span data-k="p.' + k + '"></span><input data-p="' + k + '" type="number" step="any" value="' + p.value + '"></label>';
    }).join("");
    var checks = document.getElementById("simCases");
    checks.innerHTML = "<p><b data-k=\"sim.cases\"></b></p>" + D.cases.map(function (c) {
      return '<label><input type="checkbox" data-id="' + c.id + '" checked> ' + esc(c.id) + ' <span data-case-title="' + c.id + '"></span></label>';
    }).join("");
    box.onchange = function () { draw(state); };
    checks.onchange = function (ev) {
      var t = ev.target;
      if (!t.getAttribute) return;
      var id = t.getAttribute("data-id");
      if (!id) return;
      if (t.checked) { if (state.ids.indexOf(id) < 0) state.ids.push(id); }
      else state.ids = state.ids.filter(function (x) { return x !== id; });
      if (!state.ids.length) { t.checked = true; state.ids = [id]; }
      draw(state);
    };
    state.ready = true;
  }

  function watch() {
    var nodes = document.querySelectorAll("section.step");
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        document.querySelectorAll(".steps a").forEach(function (a) {
          a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -45% 0px", threshold: 0.01 });
    nodes.forEach(function (n) { io.observe(n); });
    function bar() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? window.scrollY / h : 0;
      document.getElementById("bar").style.width = (Math.max(0, Math.min(1, p)) * 100) + "%";
    }
    window.addEventListener("scroll", bar, { passive: true });
    bar();
  }

  function draw() {
    ensureSim();
    var R = compute();
    renderMatrix(R);
    renderBacklog(R);
    renderProcesses();
    renderMoney(R);
    applyText();
  }

  draw();
  watch();
})();
