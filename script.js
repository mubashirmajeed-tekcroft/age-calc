/* ===== Yaş Hesaplama — hesaplayıcı mantığı ===== */
(function () {
  "use strict";

  var SITE = "https://age-calculator-chi-blond.vercel.app/";
  var $ = function (id) { return document.getElementById(id); };
  var DAY = 864e5;

  var MO = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
  var WD = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];

  /* ---------- tarih yardımcıları (öğle demirli → yaz saati güvenli) ---------- */
  function D(y, m, d) { return new Date(y, m, d, 12, 0, 0, 0); }
  function mid(dt) { return D(dt.getFullYear(), dt.getMonth(), dt.getDate()); }
  function dim(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function addDays(d, n) { return D(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function diffDays(a, b) { return Math.round((mid(b) - mid(a)) / DAY); }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  function addMonths(b, n) {
    var m = b.getMonth() + n;
    var y = b.getFullYear() + Math.floor(m / 12);
    var mm = ((m % 12) + 12) % 12;
    return D(y, mm, Math.min(b.getDate(), dim(y, mm)));
  }

  function fmt(d) { return d.getDate() + " " + MO[d.getMonth()] + " " + d.getFullYear(); }
  function wd(d) { return WD[d.getDay()]; }
  function n(v) { return Number(v).toLocaleString("tr-TR"); }

  /* yıl / ay / gün — doğum gününe demirli, negatif gün üretmez */
  function ymd(s, e) {
    var months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
    if (addMonths(s, months) > e) months -= 1;
    if (months < 0) months = 0;
    return { y: Math.floor(months / 12), m: months % 12, d: diffDays(addMonths(s, months), e), months: months };
  }

  /* 29 Şubat doğumlular: artık olmayan yıllarda 28 Şubat kullanılır */
  function birthdayIn(birth, year) {
    var m = birth.getMonth(), d = birth.getDate();
    if (m === 1 && d === 29 && !isLeap(year)) d = 28;
    return D(year, m, d);
  }

  function nextBirthday(birth, ref) {
    var r = mid(ref);
    var cand = birthdayIn(birth, r.getFullYear());
    if (cand <= r) cand = birthdayIn(birth, r.getFullYear() + 1); // bugünse bir sonraki yıl
    return cand;
  }

  /* yaşın N olacağı tarih (örn. 18) */
  function ageDate(birth, age) {
    var t = birthdayIn(birth, birth.getFullYear() + age);
    return t;
  }

  /* ---------- durum ---------- */
  var mode = "current", state = null, timer = null;

  function toast(msg) {
    $("yhToast").textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { $("yhToast").textContent = ""; }, 2600);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function bad(el, msg) { el.classList.add("is-bad"); $("yhError").textContent = msg; el.focus(); }

  /* ---------- mod seçimi ---------- */
  document.querySelectorAll(".yh-mode").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".yh-mode").forEach(function (x) {
        x.classList.remove("is-active"); x.setAttribute("aria-checked", "false");
      });
      b.classList.add("is-active"); b.setAttribute("aria-checked", "true");
      mode = b.dataset.mode;

      $("yhTargetWrap").hidden = mode !== "target";
      $("yhTimeWrap").hidden = mode !== "current";
      document.querySelector(".yh-inputs")
        .classList.toggle("is-solo", mode === "age18" || mode === "birthday");

      reset();
    });
  });

  function reset() {
    clearInterval(timer);
    state = null;
    $("yhResult").hidden = true;
    $("yhError").textContent = "";
    document.querySelectorAll(".yh-input").forEach(function (i) { i.classList.remove("is-bad"); });
  }

  $("yhCancel").addEventListener("click", function () {
    reset();
    $("yhBirth").value = ""; $("yhTime").value = ""; $("yhTarget").value = "";
    $("yhBirth").focus();
  });

  /* ---------- hesapla ---------- */
  $("yhGo").addEventListener("click", calculate);

  function parseDate(v) {
    if (!v) return null;
    var p = v.split("-");
    if (p.length !== 3) return null;
    var d = D(+p[0], +p[1] - 1, +p[2]);
    return isNaN(d) ? null : d;
  }

  function calculate() {
    $("yhError").textContent = "";
    document.querySelectorAll(".yh-input").forEach(function (i) { i.classList.remove("is-bad"); });

    var birth = parseDate($("yhBirth").value);
    if (!birth) return bad($("yhBirth"), "Lütfen geçerli bir doğum tarihi girin.");

    var now = new Date();
    if (mid(birth) > mid(now)) return bad($("yhBirth"), "Doğum tarihi gelecekte olamaz.");
    if (birth.getFullYear() < 1900) return bad($("yhBirth"), "1900 yılından önceki tarihler desteklenmiyor.");

    var target = null;
    if (mode === "target") {
      target = parseDate($("yhTarget").value);
      if (!target) return bad($("yhTarget"), "Lütfen bir hedef tarih girin.");
      if (target < mid(birth)) return bad($("yhTarget"), "Hedef tarih doğum tarihinden önce olamaz.");
    }

    // doğum anı (saat opsiyonel)
    var t = ($("yhTime").value || "00:00").split(":");
    var birthMoment = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate(), +t[0] || 0, +t[1] || 0, 0, 0);

    state = { birth: birth, birthMoment: birthMoment, target: target, mode: mode };
    $("yhResult").hidden = false;

    clearInterval(timer);
    paint();
    if (mode === "current") timer = setInterval(paint, 1000);
    $("yhResult").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ---------- çizim ---------- */
  function paint() {
    var s = state;
    if (!s) return;
    var now = new Date();
    var ref = s.mode === "target" ? s.target : mid(now);

    var a = ymd(s.birth, ref);
    var elapsed = diffDays(s.birth, ref);
    var livedDays = elapsed + 1;                    // doğum günü dahil
    var weeks = Math.floor(elapsed / 7);

    var msRef = (s.mode === "target")
      ? (new Date(ref.getFullYear(), ref.getMonth(), ref.getDate()).getTime() - s.birthMoment.getTime())
      : (now.getTime() - s.birthMoment.getTime());
    if (msRef < 0) msRef = 0;
    var hours = Math.floor(msRef / 36e5);
    var mins = Math.floor(msRef / 6e4);

    $("yhYear").textContent = a.y;
    $("yhMonth").textContent = a.m;
    $("yhDay").textContent = a.d;
    $("yhTotalDays").textContent = n(livedDays);
    $("yhTotalWeeks").textContent = n(weeks);
    $("yhTotalHours").textContent = n(hours);
    $("yhTotalMins").textContent = n(mins);

    var nb = nextBirthday(s.birth, now);
    var isToday = diffDays(now, birthdayIn(s.birth, now.getFullYear())) === 0;
    var daysToNb = diffDays(now, nb);
    var ageAtNb = ymd(s.birth, nb).y;
    var ageText = a.y + " yıl, " + a.m + " ay ve " + a.d + " gün";

    var rows = [], hi = "", share = [];

    if (s.mode === "current") {
      hi = "";
      rows = [
        ["🎂", "YAŞINIZ", "<b>" + ageText + "</b>"],
        ["📅", "DOĞUM TARİHİNİZ", fmt(s.birth)],
        ["📆", "DOĞDUĞUNUZ GÜN", wd(s.birth)],
        ["🕒", "HESAPLAMA TARİHİ", fmt(now)],
        ["🎉", "SONRAKİ DOĞUM GÜNÜNÜZ", fmt(nb) + " (" + wd(nb) + ") — <b>" + ageAtNb + " yaşına gireceksiniz</b>"],
        ["⏳", "DOĞUM GÜNÜNE KALAN", isToday ? "<b>Bugün doğum gününüz!</b>" : "<b>" + n(daysToNb) + " gün</b>"],
        ["📊", "TOPLAM YAŞADIĞINIZ GÜN", fmt(now) + " dahil, toplam <b>" + n(livedDays) + " gün</b> (" + ageText + ")"]
      ];
      share = [
        "Yaşım: " + ageText,
        "Doğum tarihi: " + fmt(s.birth) + " (" + wd(s.birth) + ")",
        "Toplam " + n(livedDays) + " gün · " + n(weeks) + " hafta · " + n(hours) + " saat",
        isToday ? "Bugün doğum günüm!" : "Doğum günüme " + n(daysToNb) + " gün kaldı (" + fmt(nb) + ")"
      ];

    } else if (s.mode === "age18") {
      var d18 = ageDate(s.birth, 18);
      var delta = diffDays(now, d18);
      hi = delta > 0
        ? "18 yaşınıza <b>" + fmt(d18) + "</b> (" + wd(d18) + ") tarihinde gireceksiniz — <b>" + n(delta) + " gün</b> kaldı."
        : delta === 0
          ? "<b>Bugün 18 yaşına girdiniz!</b> 🎉"
          : "18 yaşınızı <b>" + fmt(d18) + "</b> (" + wd(d18) + ") tarihinde doldurdunuz — <b>" + n(-delta) + " gün</b> önce.";
      rows = [
        ["📅", "DOĞUM TARİHİNİZ", fmt(s.birth) + " (" + wd(s.birth) + ")"],
        ["🎂", "ŞU ANKİ YAŞINIZ", "<b>" + ageText + "</b>"],
        ["🔞", "18 YAŞ TARİHİNİZ", "<b>" + fmt(d18) + "</b> (" + wd(d18) + ")"],
        [delta >= 0 ? "⏳" : "✅", delta >= 0 ? "KALAN GÜN" : "GEÇEN GÜN", "<b>" + n(Math.abs(delta)) + " gün</b>"],
        ["⚖️", "YASAL DURUM", delta > 0 ? "Henüz 18 yaşından küçüksünüz (reşit değilsiniz)." : "18 yaşını doldurdunuz (reşitsiniz)."],
        ["🕒", "HESAPLAMA TARİHİ", fmt(now)]
      ];
      share = [
        "Doğum tarihi: " + fmt(s.birth),
        "18 yaş tarihi: " + fmt(d18) + " (" + wd(d18) + ")",
        delta > 0 ? n(delta) + " gün kaldı" : n(-delta) + " gün önce doldurdum",
        "Şu anki yaşım: " + ageText
      ];

    } else if (s.mode === "target") {
      var future = s.target > mid(now);
      var between = diffDays(s.birth, s.target);
      hi = "<b>" + fmt(s.target) + "</b> (" + wd(s.target) + ") tarihinde <b>" + a.y + " yaşında</b> " +
           (future ? "olacaksınız" : "oldunuz") + " — " + ageText + ".";
      rows = [
        ["📅", "DOĞUM TARİHİNİZ", fmt(s.birth) + " (" + wd(s.birth) + ")"],
        ["🎯", "HEDEF TARİH", fmt(s.target) + " (" + wd(s.target) + ")"],
        ["🎂", "O TARİHTEKİ YAŞINIZ", "<b>" + ageText + "</b>"],
        ["📊", "İKİ TARİH ARASI", "<b>" + n(between) + " gün</b> (" + n(Math.floor(between / 7)) + " hafta, " + n(a.months) + " ay)"],
        ["🕒", "BUGÜNE GÖRE", future ? "Hedef tarihe <b>" + n(diffDays(now, s.target)) + " gün</b> var." : "Hedef tarih <b>" + n(diffDays(s.target, now)) + " gün</b> önceydi."]
      ];
      share = [
        "Doğum tarihi: " + fmt(s.birth),
        fmt(s.target) + " tarihinde " + ageText + " " + (future ? "olacağım" : "oldum"),
        "İki tarih arası: " + n(between) + " gün"
      ];

    } else { // birthday
      hi = isToday
        ? "<b>Bugün doğum gününüz! 🎉</b> " + a.y + " yaşındasınız."
        : "Bir sonraki doğum gününüze <b>" + n(daysToNb) + " gün</b> kaldı.";
      var leapNote = (s.birth.getMonth() === 1 && s.birth.getDate() === 29 && !isLeap(nb.getFullYear()))
        ? " (artık yıl olmadığı için 28 Şubat alındı)" : "";
      rows = [
        ["📅", "DOĞUM TARİHİNİZ", fmt(s.birth) + " (" + wd(s.birth) + ")"],
        ["🎉", "SONRAKİ DOĞUM GÜNÜNÜZ", "<b>" + fmt(nb) + "</b> (" + wd(nb) + ")" + leapNote],
        ["⏳", "KALAN GÜN", isToday ? "<b>Bugün!</b>" : "<b>" + n(daysToNb) + " gün</b> (" + n(Math.floor(daysToNb / 7)) + " hafta " + (daysToNb % 7) + " gün)"],
        ["🎂", "KAÇ YAŞINA GİRECEKSİNİZ", "<b>" + ageAtNb + " yaş</b>"],
        ["👤", "ŞU ANKİ YAŞINIZ", ageText],
        ["🕒", "HESAPLAMA TARİHİ", fmt(now)]
      ];
      share = [
        "Doğum tarihi: " + fmt(s.birth),
        isToday ? "Bugün doğum günüm! 🎉" : "Doğum günüme " + n(daysToNb) + " gün kaldı",
        "Sonraki doğum günü: " + fmt(nb) + " (" + wd(nb) + ") — " + ageAtNb + " yaşına gireceğim"
      ];
    }

    var hiEl = $("yhHighlight");
    hiEl.hidden = !hi;
    hiEl.innerHTML = hi;

    $("yhRows").innerHTML = rows.map(function (r) {
      return '<li><span class="yh-row-ic" aria-hidden="true">' + r[0] + '</span>' +
             '<span class="yh-row-body"><span class="yh-row-cap">' + esc(r[1]) + "</span>" +
             '<span class="yh-row-val">' + r[2] + "</span></span></li>";
    }).join("");

    state.share = share;
  }

  /* ---------- paylaşım ---------- */
  function shareText() {
    if (!state || !state.share) return "";
    return ["Yaş Hesaplama"].concat(state.share).concat(["", "Sen de hesapla: " + SITE]).join("\n");
  }

  $("yhWa").addEventListener("click", function () {
    if (!state) return;
    window.open("https://wa.me/?text=" + encodeURIComponent(shareText()), "_blank", "noopener");
  });

  $("yhShare").addEventListener("click", async function () {
    if (!state) return;
    var text = shareText();
    if (navigator.share) {
      try { await navigator.share({ title: "Yaş Hesaplama", text: text, url: SITE }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); toast("Sonuç panoya kopyalandı."); }
    catch (e) { toast("Kopyalanamadı. Sonucu elle kopyalayın."); }
  });

  /* ---------- PDF (html2canvas → jsPDF, Türkçe karakterler korunur) ---------- */
  $("yhPdf").addEventListener("click", async function () {
    if (!state) return;
    var card = $("yhResult");
    var ns = window.jspdf;

    if (!window.html2canvas || !ns || !ns.jsPDF) { window.print(); return; }

    toast("PDF hazırlanıyor…");
    card.classList.add("yh-capturing");
    try {
      var canvas = await window.html2canvas(card, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      card.classList.remove("yh-capturing");

      var doc = new ns.jsPDF({ unit: "pt", format: "a4" });
      var W = doc.internal.pageSize.getWidth();
      var H = doc.internal.pageSize.getHeight();
      var M = 36;

      // başlık şeridi
      doc.setFillColor(29, 201, 126);
      doc.rect(0, 0, W, 64, "F");
      doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(17);
      doc.text("Yas Hesaplama", W / 2, 39, { align: "center" });

      var iw = W - M * 2;
      var ih = (canvas.height / canvas.width) * iw;
      var maxH = H - 110;
      if (ih > maxH) { ih = maxH; iw = (canvas.width / canvas.height) * ih; }

      doc.addImage(canvas.toDataURL("image/jpeg", 0.94), "JPEG", (W - iw) / 2, 88, iw, ih);

      doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(140, 150, 155);
      doc.text(SITE, W / 2, H - 26, { align: "center" });

      doc.save("yas-hesaplama.pdf");
      toast("PDF indirildi.");
    } catch (err) {
      card.classList.remove("yh-capturing");
      window.print();
    }
  });

  /* ---------- init ---------- */
  $("yhBirth").max = new Date().toISOString().slice(0, 10);
})();
