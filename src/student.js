import { ConvexClient } from "convex/browser";
import { anyApi } from "convex/server";
import "./style.css";
import flatpickr from "flatpickr";
import { Japanese } from "flatpickr/dist/l10n/ja.js";
import { Mandarin } from "flatpickr/dist/l10n/zh.js";
import "flatpickr/dist/flatpickr.min.css";
import { todayInJapan } from "./schedule.js";
import { detectLang, saveLang } from "./lang.js";

const copy = {
  ja: ["視線計測実験 参加者募集","場所","7号館2階 Media Studio","所要時間","約10分","事前準備","不要","対応言語","日本語・英語・中国語","日時を選んで予約","希望日時を送る","予約日時（日本時間）","参加できる日時（日本時間）","メールアドレス","メールアドレスは日程調整に使用します。","申し込む","空き枠はありません","読み込み中","予約が確定しました","受付済み・日程未確定","この枠は予約できなくなりました。別の日時を選んでください。","送信できませんでした。時間をおいてお試しください。","接続できません。ページを再読み込みしてください。"],
  zh: ["眼动实验参与者招募","地点","7 号楼 2 楼 Media Studio","用时","约 10 分钟","事前准备","无需准备","参加语言","日语、英语或中文","选择时段预约","登记意向","预约时段（日本时间）","方便参加的时间（日本时间）","邮箱","邮箱仅用于联系和安排时间。","提交","暂无可约时段","正在加载","预约已确认","已收到，时间未确认","此时段已不可预约，请另选。","提交失败，请稍后再试。","无法连接，请刷新页面。"],
  en: ["Eye-Tracking Study Recruitment","Location","Building 7, 2nd Floor, Media Studio","Duration","About 10 minutes","Preparation","None required","Languages","Japanese, English or Chinese","Book a time","Send availability","Appointment (Japan time)","Times you can attend (Japan time)","Email address","We use your email for scheduling.","Submit","No times available","Loading","Appointment confirmed","Received. No appointment confirmed.","That time is no longer available. Please choose another.","Could not submit. Please try again later.","Could not connect. Please reload the page."],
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
let lang = detectLang(), slots = null, busy = false, message = null, selected = "";
const extraCopy = {
  ja: {
    nameLabel: "お名前 / ニックネーム",
    organizer: "九州大学 SDコース · Sodes Lab",
    referrerLabel: "紹介者（任意）",
    contactLabel: "お問い合わせ：",
    lead: "植物案内パネルの読みやすさを調べる約10分の簡単な実験です。特別な知識や事前準備は一切不要で、普段通りに紙の案内パネルを見るだけで参加できます。",
    flowTitle: "実験の流れ（約10分）",
    step1Title: "1. カメラ調整（約1分）",
    step1Desc: "ノートPCのカメラで視線を計測します。体への装着物はありません。",
    step2Title: "2. パネル閲覧（約5分）",
    step2Desc: "紙の植物案内パネルを普段通りに読むだけです。テストではありません。",
    step3Title: "3. 簡単アンケート（約2分）",
    step3Desc: "ご感想を少し伺って終了です。データは匿名で処理されます。",
    surveyEntry: "実験後アンケートに回答する",
  },
  zh: {
    nameLabel: "姓名 / 昵称",
    organizer: "九州大学 SDコース · Sodes Lab",
    referrerLabel: "紹介者（任意）",
    contactLabel: "お問い合わせ：",
    lead: "这是一项了解植物导览牌易读性的约 10 分钟轻量实验。无需任何专业知识或事前准备，像平时一样阅读纸质导览牌即可参与。",
    flowTitle: "实验流程（约 10 分钟）",
    step1Title: "1. 摄像头校准（约 1 分钟）",
    step1Desc: "仅使用普通笔记本摄像头记录视线，无需佩戴任何设备。",
    step2Title: "2. 浏览纸质导览牌（约 5 分钟）",
    step2Desc: "像平时一样阅读纸质植物导览牌即可，不是考试，没有对错。",
    step3Title: "3. 简短问卷（约 2 分钟）",
    step3Desc: "简单填写几句感受即可结束，所有数据均匿名处理。",
    surveyEntry: "填写实验后调查问卷",
  },
  en: {
    nameLabel: "Name / Nickname",
    organizer: "Kyushu Univ. SD Course · Sodes Lab",
    referrerLabel: "Invited by (optional)",
    contactLabel: "Contact: ",
    lead: "A relaxed 10-minute study on how people read botanical signage. No prior knowledge or preparation is needed—just read printed plant panels naturally.",
    flowTitle: "What to Expect (~10 min)",
    step1Title: "1. Quick Calibration (~1 min)",
    step1Desc: "Uses a standard laptop webcam only. Nothing is attached to you.",
    step2Title: "2. Read Printed Panels (~5 min)",
    step2Desc: "Simply read the printed plant panels at your own pace. Not a test.",
    step3Title: "3. Short Feedback (~2 min)",
    step3Desc: "A brief wrap-up questionnaire. All responses are anonymized.",
    surveyEntry: "Complete Post-Study Survey",
  },
};
const t = key => extraCopy[lang]?.[key] ?? copy[lang][keys.indexOf(key)];
const time = value => new Intl.DateTimeFormat({ja:"ja-JP",zh:"zh-CN",en:"en-GB"}[lang], {
  dateStyle: "full", timeStyle: "short", timeZone: "Asia/Tokyo",
}).format(value);

const clock = value => new Intl.DateTimeFormat("ja-JP", {
  hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo",
}).format(value);
const maxDateInJapan = () => {
  const nextYear = Number(todayInJapan().slice(0, 4)) + 1;
  const leap = (nextYear % 4 === 0 && nextYear % 100 !== 0) || nextYear % 400 === 0;
  return `${nextYear}-02-${leap ? 29 : 28}`;
};

let calendar, calendarKey;
const japanDay = stamp => new Date(stamp + 9 * 3600000).toISOString().slice(0,10);
const japanHour = stamp => new Date(stamp + 9 * 3600000).toISOString().slice(11,13);
const hourLabel = h => lang === "ja" ? `${Number(h)}時` : lang === "zh" ? `${Number(h)}点` : `${h}:00`;
let chosenDay = "", chosenHour = "", offline = false;
function render() {
  document.documentElement.lang = lang;
  $("language").value = lang;
  document.title = t("title");
  for (const node of document.querySelectorAll("[data-copy]")) node.textContent = t(node.dataset.copy);
  if ($("survey-link")) $("survey-link").href = `/survey.html?lang=${lang}`;
  $("note-label").textContent = {ja:"備考（任意）",zh:"备注（选填）",en:"Notes (optional)"}[lang];
  const available = (slots || []).filter(s => s.startsAt > Date.now());
  const dates = [...new Set(available.map(s => japanDay(s.startsAt)))].sort();
  if (!dates.includes(chosenDay)) { chosenDay = dates[0] || ""; chosenHour = ""; }
  const key = JSON.stringify([lang, dates]);
  if (key !== calendarKey) {
    calendarKey = key;
    calendar?.destroy();
    calendar = flatpickr($("day"), {inline:true, disableMobile:true, dateFormat:"Y-m-d",
      locale:{ja:Japanese,zh:Mandarin,en:"default"}[lang], minDate:todayInJapan(), maxDate:maxDateInJapan(),
      enable:dates.length ? dates : [()=>false], defaultDate:chosenDay || undefined,
      onChange:(_dates,day) => { chosenDay=day; chosenHour=""; selected=""; render(); }
    });
  }
  const visible = available.filter(s => japanDay(s.startsAt) === chosenDay);
  if (!visible.some(s=>s.slotId===selected)) selected="";
  if (!visible.length) {
    const emptyMsg = document.createElement("p");
    emptyMsg.className = "slot-empty";
    emptyMsg.textContent = t(!client || offline ? "offline" : slots === null ? "loading" : "empty");
    $("slots").replaceChildren(emptyMsg);
  } else {
    const hours = [...new Set(visible.map(s => japanHour(s.startsAt)))].sort();
    if (!hours.includes(chosenHour)) chosenHour = hours[0] || "";
    const hourRow = document.createElement("div");
    hourRow.className = "hour-grid";
    for (const h of hours) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `time-pill${h === chosenHour ? " is-selected" : ""}`;
      btn.disabled = busy;
      btn.textContent = hourLabel(h);
      btn.onclick = () => { chosenHour = h; selected = ""; render(); };
      hourRow.append(btn);
    }
    const halfRow = document.createElement("div");
    halfRow.className = "half-grid";
    for (const s of visible.filter(s => japanHour(s.startsAt) === chosenHour)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `time-pill${s.slotId === selected ? " is-selected" : ""}`;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(s.slotId === selected));
      btn.disabled = busy;
      btn.textContent = clock(s.startsAt);
      btn.onclick = () => { selected = s.slotId; message = null; render(); };
      halfRow.append(btn);
    }
    $("slots").replaceChildren(hourRow, halfRow);
  }
  $("name").disabled=$("email").disabled=$("referrer").disabled=$("note").disabled=busy;
  $("submit").disabled=busy || !selected || offline || !client;
  $("status").textContent=message ? t(message.key)+(message.startsAt ? "\n"+time(message.startsAt)+" · "+t("venue") : "") : "";
}
$("language").onchange=e=>{lang=e.target.value;saveLang(lang);render();};
document.querySelector("form").onsubmit=async e=>{
  e.preventDefault();
  if ($("submit").disabled) return;
  const args={slotId:selected,name:$("name").value,email:$("email").value,referrer:$("referrer").value,note:$("note").value};
  busy=true;message=null;render();
  try {
    const {startsAt}=await client.mutation(api.reserve,args);
    message={key:"confirmed",startsAt};
    selected="";$("name").value=$("email").value=$("referrer").value=$("note").value="";
  } catch(error){
    const code=error?.data;
    message={key:code==="SLOT_UNAVAILABLE"?"unavailable":code==="INVALID_EMAIL"||code==="TEST_EMAIL_REQUIRED"?"email":"failed"};
  }
  finally{busy=false;render();}
};
client?.onUpdate(api.availability,{},result=>{slots=result;offline=false;render();},()=>{offline=true;render();});
setInterval(()=>{if(slots?.some(s=>s.startsAt<=Date.now())){slots=slots.filter(s=>s.startsAt>Date.now());render();}},15000);
render();
