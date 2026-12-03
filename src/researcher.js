import { ConvexReactClient, useConvexAuth } from "convex/react";
import { anyApi } from "convex/server";
import { createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { ConvexAuthProvider, useAuthActions } from "@convex-dev/auth/react";
import { useOauth, useSignInWithGithub } from "@convex-dev/auth/methods/github/react";
import { parseJapanTime, todayInJapan } from "./schedule.js";
import "./style.css";

const $ = id => document.getElementById(id);
const api = anyApi.recruitment;
const time = value => new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tokyo",
}).format(value);
const show = text => { $("status").textContent = text; };

function connectDashboard(client) {
  async function write(action, args) {
    try { await client.mutation(action, args); show("保存しました。"); return true; }
    catch { show("保存できませんでした。予約枠と権限をご確認ください。"); return false; }
  }
  function button(label, action, className = "btn-secondary btn-sm") {
    const el = document.createElement("button");
    el.type = "button";
    el.className = className;
    el.textContent = label;
    el.onclick = async () => { el.disabled = true; try { await action(); } finally { el.disabled = false; } };
    return el;
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const dayKey = stamp => new Date(stamp + 9 * 3600000).toISOString().slice(0, 10);
  const dayLabel = iso => new Intl.DateTimeFormat("ja-JP", {
    month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Tokyo",
  }).format(Date.parse(iso + "T00:00:00+09:00"));
  const clockLabel = stamp => new Intl.DateTimeFormat("ja-JP", {
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo",
  }).format(stamp);
  function render({ slots, bookings, interests }) {
    $("dashboard").hidden = false;
    const now = Date.now();
    const openSlots = slots.filter(s => s.open && s.startsAt > now);
    const totalRemaining = openSlots.reduce((sum, s) => sum + s.remaining, 0);
    $("summary").replaceChildren(
      ...[["受付中の枠", openSlots.length], ["予約件数", bookings.length], ["残り定員", totalRemaining]].map(([label, val]) => {
        const card = el("div", "summary-item");
        card.append(el("span", "summary-label", label), el("strong", "summary-value", String(val)));
        return card;
      }),
    );

    const byId = new Map(slots.map(slot => [slot._id, slot]));
    if (!bookings.length) {
      $("bookings").replaceChildren(el("li", "empty-row", "予約はまだありません。"));
    } else {
      $("bookings").replaceChildren(...bookings.map(booking => {
        const slot = byId.get(booking.slotId);
        const li = el("li", "admin-row");
        const info = el("div", "row-info");
        info.append(el("strong", "", booking.name ? `${booking.name} (${booking.email})` : booking.email));
        const meta = [slot ? time(slot.startsAt) : "", booking.referrer ? `紹介: ${booking.referrer}` : "", booking.note || ""].filter(Boolean).join(" · ");
        if (meta) info.append(el("span", "row-meta", meta));
        li.append(info, button("取り消し", () => {
          if (confirm("予約を取り消し、連絡先を削除します。参加者には別途連絡してください。")) {
            return write(api.cancel, { bookingId: booking._id });
          }
        }, "btn-danger btn-sm"));
        return li;
      }));
    }

    const grouped = new Map();
    for (const slot of [...slots].sort((a, b) => a.startsAt - b.startsAt)) {
      const key = dayKey(slot.startsAt);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(slot);
    }
    const today = todayInJapan();
    if (!grouped.size) {
      $("slots").replaceChildren(el("p", "empty-row", "予約枠はまだありません。"));
    } else {
      $("slots").replaceChildren(...[...grouped.entries()].map(([day, list]) => {
        const details = document.createElement("details");
        details.className = "slot-day";
        if (day >= today) details.open = true;
        const rem = list.filter(s => s.open && s.startsAt > now).reduce((sum, s) => sum + s.remaining, 0);
        const summary = el("summary", "slot-day-summary");
        summary.append(el("span", "", `${dayLabel(day)}（${day}）`), el("span", "row-meta", `残り ${rem} / ${list.length}枠`));
        const grid = el("div", "slot-grid");
        for (const slot of list) {
          const item = el("div", `slot-chip${slot.open ? "" : " is-closed"}${slot.remaining === 0 ? " is-full" : ""}`);
          item.append(
            el("span", "slot-time", clockLabel(slot.startsAt)),
            el("span", "slot-cap", `${slot.remaining}/${slot.capacity}`),
            button(slot.open ? "停止" : "再開", () => write(api.setOpen, { slotId: slot._id, open: !slot.open })),
          );
          grid.append(item);
        }
        details.append(summary, grid);
        return details;
      }));
    }

    $("interests-section").hidden = interests.length === 0;
    $("interests").replaceChildren(...interests.map(record => {
      const li = el("li", "admin-row");
      const info = el("div", "row-info");
      info.append(el("strong", "", record.email), el("span", "row-meta", `${record.preference} · ${record.confirmed ? "確定済み" : "未確定"}`));
      const actions = el("div", "row-actions");
      if (!record.confirmed) {
        const select = document.createElement("select");
        select.setAttribute("aria-label", "確定する予約枠");
        select.append(new Option("予約枠を選択", ""), ...slots
          .filter(slot => slot.open && slot.remaining > 0 && slot.startsAt > Date.now())
          .map(slot => new Option(time(slot.startsAt), slot._id)));
        actions.append(select, button("確定", () => {
          if (select.value) return write(api.confirmInterest, { interestId: record._id, slotId: select.value });
        }));
      }
      actions.append(button("削除", () => {
        if (confirm("この希望日時と連絡先を削除します。この操作は元に戻せません。")) {
          return write(api.removeInterest, { interestId: record._id });
        }
      }, "btn-danger btn-sm"));
      li.append(info, actions);
      return li;
    }));
  }
  const watch = client.watchQuery(api.dashboard, {});
  const surveyWatch = client.watchQuery(anyApi.surveys.list, {});
  function renderSurveys(items) {
    const summary = $("survey-summary");
    const list = $("surveys");
    if (!summary || !list) return;
    if (!items.length) {
      summary.replaceChildren();
      const li = document.createElement("li");
      li.className = "admin-empty";
      li.textContent = "まだ回答がありません。";
      list.replaceChildren(li);
      return;
    }
    const avg = key => (items.reduce((s, x) => s + x[key], 0) / items.length).toFixed(2);
    const paperCount = items.filter(x => x.q10MediumPreference === "paper").length;
    const stats = [
      [String(items.length), "回答総数"],
      [avg("q1Attractiveness"), "魅力度 (Q1)"],
      [avg("q2Completion"), "完読しやすさ (Q2)"],
      [avg("q6LowerPressure"), "紙の低ストレス (Q6)"],
      [avg("q7NaturalFeel"), "紙の自然さ (Q7)"],
      [`${paperCount}/${items.length}`, "紙を希望 (Q10)"],
    ];
    summary.replaceChildren(...stats.map(([val, label]) => {
      const box = document.createElement("div");
      box.className = "survey-stat";
      box.innerHTML = `<strong>${val}</strong><span>${label}</span>`;
      return box;
    }));
    let latestSurveys = [];
    const switchTab = tab => {
      const isRec = tab === "recruitment";
      $("tab-recruitment").hidden = !isRec;
      $("tab-surveys").hidden = isRec;
      $("nav-recruitment").setAttribute("aria-pressed", String(isRec));
      $("nav-surveys").setAttribute("aria-pressed", String(!isRec));
    };
    $("nav-recruitment").onclick = () => switchTab("recruitment");
    $("nav-surveys").onclick = () => switchTab("surveys");
    const downloadFile = (filename, content, type) => {
      const blob = new Blob([content], { type });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    };
    $("export-json").onclick = () => {
      downloadFile(`surveys-backup-${todayInJapan()}.json`, JSON.stringify(latestSurveys, null, 2), "application/json");
    };
    $("export-csv").onclick = () => {
      const cols = ["participantId","lang","createdAt","q1Attractiveness","q2Completion","q3Resonance","q4Clarity","q5AttentionFocus","q6LowerPressure","q7NaturalFeel","q8GazeFreedom","q9Comfort","q10MediumPreference","q11Feedback"];
      const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [cols.join(","), ...latestSurveys.map(s => cols.map(c => esc(Array.isArray(s[c]) ? s[c].join(";") : s[c])).join(","))];
      downloadFile(`surveys-backup-${todayInJapan()}.csv`, "\uFEFF" + rows.join("\n"), "text/csv;charset=utf-8");
    };
    latestSurveys = items;
    list.replaceChildren(...items.map(item => {
      const details = document.createElement("details");
      details.className = "slot-day";
      const summary = el("summary", "slot-day-summary");
      const titleText = `${item.participantId || "匿名"} (${item.lang.toUpperCase()}) · ${new Date(item.createdAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}`;
      summary.append(el("span", "", titleText), button("削除", () => {
        if (confirm("このアンケート回答を削除します。元に戻せません。")) {
          return write(anyApi.surveys.remove, { surveyId: item._id });
        }
      }, "btn-danger btn-sm"));
      const body = el("div", "survey-detail-grid");
      const pairs = [
        ["Q1 引きつけられた", item.q1Attractiveness],
        ["Q2 読み切りやすさ", item.q2Completion],
        ["Q3 共感できた", item.q3Resonance],
        ["Q4 分かりやすさ", item.q4Clarity],
        ["Q5 注目箇所", (item.q5AttentionFocus || []).join(", ")],
        ["Q6 プレッシャー軽減", item.q6LowerPressure],
        ["Q7 自然な感覚", item.q7NaturalFeel],
        ["Q8 視線の自由さ", item.q8GazeFreedom],
        ["Q9 目の楽さ", item.q9Comfort],
        ["Q10 希望方法", item.q10MediumPreference],
      ];
      for (const [k, v] of pairs) {
        const cell = el("div", "survey-detail-item");
        cell.append(el("span", "row-meta", k), el("strong", "", String(v)));
        body.append(cell);
      }
      if (item.q11Feedback) {
        const fb = el("div", "survey-detail-feedback");
        fb.append(el("span", "row-meta", "Q11 自由記述"), el("p", "", item.q11Feedback));
        body.append(fb);
      }
      details.append(summary, body);
      return details;
    }));
  }
  function updateSurveys() {
    try {
      const items = surveyWatch.localQueryResult();
      if (items) renderSurveys(items);
    } catch { /* ignore */ }
  }
  surveyWatch.onUpdate(updateSurveys);
  updateSurveys();
  function update() {
    try {
      const data = watch.localQueryResult();
      if (data) render(data);
    } catch {
      $("dashboard").hidden = true;
      show("管理データを表示できません。");
    }
  }
  const stop = watch.onUpdate(update);
  update();
  if (!$("start-day").options.length) {
    const first = Date.parse(todayInJapan() + "T00:00:00Z");
    const fmt = new Intl.DateTimeFormat("ja-JP", {year:"numeric",month:"short",day:"numeric",weekday:"short",timeZone:"UTC"});
    for (let i=0; i<366; i++) {
      const day = new Date(first + i*86400000);
      $("start-day").add(new Option(fmt.format(day),day.toISOString().slice(0,10)));
    }
    $("start-hour").add(new Option("選択",""));
    for (const [id,count] of [["start-hour",24],["start-minute",60]]) {
      for (let i=0;i<count;i++) {
        const value = String(i).padStart(2,"0");
        $(id).add(new Option(value,value));
      }
    }
  }
  if (!$("batch-start").value) {
    const today = todayInJapan();
    $("batch-start").min = today;
    $("batch-end").min = today;
    $("batch-start").value = today;
    $("batch-end").value = today;
  }
  $("batch-form").onsubmit = async event => {
    event.preventDefault();
    const submit = event.submitter;
    if (submit) submit.disabled = true;
    try {
      const res = await client.mutation(api.createScheduleSlots, {
        startDay: $("batch-start").value,
        endDay: $("batch-end").value,
        capacity: Number($("batch-capacity").value),
      });
      show(`${res.created}件追加しました（${res.skipped}件スキップ）。`);
    } catch {
      show("一括追加できませんでした。日付範囲と権限をご確認ください。");
    } finally {
      if (submit) submit.disabled = false;
    }
  };
  $("slot-form").onsubmit = async event => {
    event.preventDefault();
    const startsAt = parseJapanTime($("start-day").value, $("start-hour").value + ":" + $("start-minute").value);
    if (startsAt === null || startsAt <= Date.now()) {
      show("現在より後の日時を選択してください。");
      return;
    }
    const submit = event.submitter;
    if (submit) submit.disabled = true;
    if (await write(api.createSlot, { startsAt, capacity: Number($("capacity").value) })) {
      $("start-hour").value = "";
    }
    if (submit) submit.disabled = false;
  };
  return () => {
    stop();
    $("dashboard").hidden = true;
    $("slot-form").onsubmit = null;
    $("batch-form").onsubmit = null;
    for (const id of ["slots", "bookings", "interests"]) $(id).replaceChildren();
  };
}

function Session({ client }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn } = useSignInWithGithub(anyApi.auth);
  const { flowError } = useOauth();
  const { signOut } = useAuthActions();
  useEffect(() => {
    $("login").hidden = isLoading || isAuthenticated;
    $("logout").hidden = !isAuthenticated;
    $("login").onclick = async () => {
      try {
        if ((await signIn()).status !== "redirect") show("GitHubでログインできませんでした。");
      } catch { show("GitHubでログインできませんでした。"); }
    };
    $("logout").onclick = () => signOut().catch(() => show("ログアウトできませんでした。"));
    if (isLoading) show("ログインを確認中…");
    else show(flowError ? "GitHubでログインできませんでした。" : "");
    if (isAuthenticated) return connectDashboard(client);
  }, [client, flowError, isAuthenticated, isLoading, signIn, signOut]);
  return null;
}

const url = import.meta.env.VITE_CONVEX_URL;
if (url) {
  const client = new ConvexReactClient(url);
  const root = createRoot(document.createElement("div"));
  root.render(createElement(ConvexAuthProvider, {
    client,
    api: {
      refreshSession: anyApi.auth.refreshSession,
      signOut: anyApi.auth.signOut,
      isAuthenticated: anyApi.auth.isAuthenticated,
    },
  }, createElement(Session, { client })));
} else show("管理画面の接続が設定されていません。");
