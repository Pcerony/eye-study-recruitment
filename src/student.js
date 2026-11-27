import { ConvexClient } from "convex/browser";
import { anyApi } from "convex/server";
import "./style.css";

const copy = {
  ja: ["視線計測実験 参加者募集","場所","7号館2階 Media Studio","所要時間","約10分","事前準備","不要","対応言語","日本語・中国語・英語","日時を選んで予約","希望日時を送る","予約日時（日本時間）","参加できる日時（日本時間）","メールアドレス","メールアドレスは日程調整に使用します。","申し込む","空き枠はありません","読み込み中","予約が確定しました","受付済み・日程未確定","この枠は予約できなくなりました。別の日時を選んでください。","送信できませんでした。時間をおいてお試しください。","接続できません。ページを再読み込みしてください。"],
  zh: ["眼动实验参与者招募","地点","7 号楼 2 楼 Media Studio","用时","约 10 分钟","事前准备","无需准备","参加语言","日语、中文或英语","选择时段预约","登记意向","预约时段（日本时间）","方便参加的时间（日本时间）","邮箱","邮箱仅用于联系和安排时间。","提交","暂无可约时段","正在加载","预约已确认","已收到，时间未确认","此时段已不可预约，请另选。","提交失败，请稍后再试。","无法连接，请刷新页面。"],
  en: ["Eye-Tracking Study Recruitment","Location","Building 7, 2nd Floor, Media Studio","Duration","About 10 minutes","Preparation","None required","Languages","Japanese, Chinese or English","Book a time","Send availability","Appointment (Japan time)","Times you can attend (Japan time)","Email address","We use your email for scheduling.","Submit","No times available","Loading","Appointment confirmed","Received. No appointment confirmed.","That time is no longer available. Please choose another.","Could not submit. Please try again later.","Could not connect. Please reload the page."],
};
const keys = "title location venue duration minutes preparation none languages options book interest slot preference email privacy submit empty loading confirmed received unavailable failed offline".split(" ");
const $ = id => document.getElementById(id);
const api = anyApi.recruitment;
const url = import.meta.env.VITE_CONVEX_URL;
const testOnly = import.meta.env.VITE_RECRUITMENT_TEST_ONLY === "true";
if (testOnly) {
  $("email").placeholder = "tester@example.test";
  $("email").pattern = "[^@]+@example[.]test";
}
const client = url ? new ConvexClient(url) : null;
let lang = "ja", mode = "booking", slots = null, busy = false, message = null, selected = "";
const t = key => copy[lang][keys.indexOf(key)];
const time = value => new Intl.DateTimeFormat({ja:"ja-JP",zh:"zh-CN",en:"en-GB"}[lang], {
  dateStyle: "full", timeStyle: "short", timeZone: "Asia/Tokyo",
}).format(value);

function render() {
  document.documentElement.lang = lang;
  document.title = t("title");
  for (const node of document.querySelectorAll("[data-copy]")) node.textContent = t(node.dataset.copy);
  if (testOnly) document.querySelector(".notice").textContent = {
    ja: "テスト版：@example.test の架空のアドレスを使ってください。",
    zh: "测试版：请使用 @example.test 的虚构邮箱。",
    en: "Test version: use a fictional @example.test email address.",
  }[lang];
  const booking = mode === "booking";
  $("booking").setAttribute("aria-pressed", booking);
  $("interest").setAttribute("aria-pressed", !booking);
  $("slot-field").hidden = !booking;
  $("slots").disabled = !booking || !slots?.length || busy;
  $("preference-field").hidden = booking;
  $("preference").disabled = booking || busy;
  $("preference").required = !booking;
  $("email").disabled = busy;
  const previous = selected;
  $("slots").replaceChildren(...(slots?.length
    ? slots.map(slot => new Option(time(slot.startsAt), slot.slotId))
    : [new Option(t(!client ? "offline" : slots ? "empty" : "loading"), "")]));
  if (slots?.some(slot => slot.slotId === previous)) $("slots").value = previous;
  if (!busy) selected = $("slots").value;
  $("submit").disabled = !client || busy || (booking && !slots?.length);
  $("status").textContent = message
    ? t(message.key) + (message.startsAt ? "\n" + time(message.startsAt) + " · " + t("venue") : "")
    : !client ? t("offline") : "";
}
$("language").onchange = event => { lang = event.target.value; render(); };
$("slots").onchange = event => { selected = event.target.value; };
for (const id of ["booking", "interest"]) $(id).onclick = () => {
  if (busy) return;
  mode = id; message = null; render();
};
document.querySelector("form").onsubmit = async event => {
  event.preventDefault();
  if ($("submit").disabled) return;
  const email = $("email").value, slotId = selected, preference = $("preference").value;
  busy = true; message = null; render();
  try {
    if (mode === "booking") {
      const { startsAt } = await client.mutation(api.reserve, { slotId, email });
      message = { key: "confirmed", startsAt };
    } else {
      await client.mutation(api.interest, { email, preference });
      message = { key: "received" };
      $("preference").value = "";
    }
    $("email").value = "";
  } catch (error) {
    message = { key: error.data === "SLOT_UNAVAILABLE" ? "unavailable" : "failed" };
  } finally {
    busy = false; render();
  }
};
client?.onUpdate(api.availability, {}, result => {
  slots = result.filter(slot => slot.startsAt > Date.now());
  render();
}, () => { message = { key: "offline" }; render(); });
setInterval(() => {
  if (slots?.some(slot => slot.startsAt <= Date.now())) {
    slots = slots.filter(slot => slot.startsAt > Date.now());
    render();
  }
}, 15_000);
render();
