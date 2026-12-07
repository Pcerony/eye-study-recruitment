import { ConvexClient } from "convex/browser";
import { anyApi } from "convex/server";
import "./style.css";

const $ = id => document.getElementById(id);
const url = import.meta.env.VITE_CONVEX_URL;
const client = url ? new ConvexClient(url) : null;

const params = new URLSearchParams(location.search);
let lang = ["ja", "zh", "en"].includes(params.get("lang")) ? params.get("lang") : "ja";

const i18n = {
  ja: {
    back: "← 予約ページへ戻る",
    title: "植物解説標識 実験後アンケート（約2分）",
    intro: "紙版と画面版をご覧になった率直なご感想をお答えください（1＝まったくそう思わない ～ 5＝非常にそう思う）。",
    pidLabel: "お名前 / ニックネーム（必須）",
    pidPlaceholder: "実験参加時と同じお名前またはニックネームをご記入ください",
    exampleTitle: "ご参考：従来版と新版の見分け方",
    exampleBaseline: "従来版（これまでのデザイン）",
    exampleNew: "新版（新しいデザイン）",
    part1Title: "1. 解説標識のデザインについて（従来版 vs. 新版）",
    part2Title: "2. テスト方法について（紙 vs. 画面）",
    part3Title: "3. 自由記述（任意）",
    q1: "1. もう一方と比べ、新版の解説標識は全体的に「読んでみよう」と引きつけられた。",
    q2: "2. 新版の解説標識は、途中で飽きずに最後まで読み切りやすかった。",
    q3: "3. 新版の解説標識の表現（問いかけや感覚・生活との結びつき）は面白く、共感できた。",
    q4: "4. 新版の解説標識はレイアウトや情報の階層が分かりやすく、読む負担が少なかった。",
    q5: "5. 新版の解説標識で最初に目を引かれた、または最も長く見た部分は？（1～2つ選択）",
    q5Opts: [
      ["title_hook", "タイトル・冒頭の問いかけ"],
      ["plant_image", "植物の写真・イラスト"],
      ["sensory_life", "感覚や生活に結びつく解説"],
      ["layout_structure", "整理された見出し・段落構成"],
      ["other", "その他"],
    ],
    q6: "6. 紙で見る方が、画面で見るより実験のプレッシャーや緊張感が少なかった。",
    q7: "7. 画面よりも紙で見る方が、実際の植物園で自然に案内板を読む感覚に近かった。",
    q8: "8. 紙で見る方が視線を自由に動かしやすく、「カメラに見られている」感覚が少なかった。",
    q9: "9. 画面よりも紙で読む方が、目や体が楽で疲れにくかった。",
    q10: "10. もう一度同じような実験に参加する場合、どちらの方法を希望しますか？",
    q10Opts: [
      ["paper", "紙で見る方法"],
      ["screen", "画面で見る方法"],
      ["same", "どちらも同じくらい"],
    ],
    q11: "11. 解説標識のデザインや「紙 vs. 画面」の体験について、気づいたことがあればご記入ください。",
    q11Placeholder: "ご自由にお書きください",
    anchorLow: "まったくそう思わない",
    anchorHigh: "非常にそう思う",
    submit: "アンケートを送信",
    submitting: "送信中...",
    submitted: "ご回答ありがとうございました。送信が完了しました。",
    errorIncomplete: "必須項目（1～10）をすべて選択してください（問5は1～2つ）。",
    errorOffline: "現在サーバーに接続できません。時間をおいて再度お試しください。",
  },
  zh: {
    back: "← 返回预约主页",
    title: "植物解说标识 事后调查问卷（约 2 分钟）",
    intro: "请根据刚才观看纸质版与屏幕版标识的真实感受作答（1 = 非常不同意，5 = 非常同意）。",
    pidLabel: "姓名或昵称（选填）",
    pidPlaceholder: "请填写与参加实验时一致的名字或昵称",
    exampleTitle: "参考示例：如何区分「旧版（従来版）」与「新版」",
    exampleBaseline: "旧版 / 従来版",
    exampleNew: "新版（改良设计）",
    part1Title: "一、关于标识设计本身（对比旧版与新版）",
    part2Title: "二、关于测试方式（对比纸上与屏幕）",
    part3Title: "三、简短补充（选填）",
    q1: "1. 相比另一版设计，新版标识整体上更吸引我停下来主动阅读。",
    q2: "2. 在观看新版标识时，我更容易把内容从头到尾读完，不会中途失去耐心。",
    q3: "3. 新版标识的表达方式（如提问、感官或生活联想）让我觉得更有趣、更有共鸣。",
    q4: "4. 新版标识的排版和信息层级更清晰，读起来不觉得吃力。",
    q5: "5. 在新版标识中，最先吸引您注意、或停留最久的是哪部分？（限选 1–2 项）",
    q5Opts: [
      ["title_hook", "标题或开头的提问/引导语"],
      ["plant_image", "植物图片或视觉插图"],
      ["sensory_life", "与生活/感官相关的趣味说明"],
      ["layout_structure", "清晰的分段与排版结构"],
      ["other", "其他"],
    ],
    q6: "6. 在纸上看标识时，我感到的实验压力或紧张感明显小于在屏幕上观看。",
    q7: "7. 相比在屏幕上观看，纸上测试更接近我在真实植物园里自然看解说牌的感觉。",
    q8: "8. 在纸上观看时，我的视线移动更自由，更不容易觉得“正在被摄像头盯着看”。",
    q9: "9. 相比屏幕观看，纸上阅读让我的眼睛和身体感觉更轻松、更不容易疲劳。",
    q10: "10. 如果再做一次类似实验，您更倾向于哪种测试方式？",
    q10Opts: [
      ["paper", "纸上观看"],
      ["screen", "屏幕上观看"],
      ["same", "两者差不多"],
    ],
    q11: "11. 关于标识设计或“纸上 vs. 屏幕”的观看体验，还有什么想补充的吗？",
    q11Placeholder: "可自由填写",
    anchorLow: "非常不同意",
    anchorHigh: "非常同意",
    submit: "提交问卷",
    submitting: "正在提交...",
    submitted: "非常感谢您的参与！问卷已成功提交。",
    errorIncomplete: "请完成第 1–10 题（第 5 题请选择 1–2 项）。",
    errorOffline: "暂时无法连接服务器，请稍后再试。",
  },
  en: {
    back: "← Back to Booking Page",
    title: "Post-Study Questionnaire (~2 min)",
    intro: "Please share your honest experience with the printed and on-screen plant panels (1 = Strongly disagree, 5 = Strongly agree).",
    pidLabel: "Name or Nickname (optional)",
    pidPlaceholder: "Please enter the same name or nickname used in the study",
    exampleTitle: "Reference: Baseline vs. New Design",
    exampleBaseline: "Baseline (Previous Design)",
    exampleNew: "New Design",
    part1Title: "1. About the Panel Design (Baseline vs. New)",
    part2Title: "2. About the Testing Medium (Paper vs. Screen)",
    part3Title: "3. Additional Feedback (Optional)",
    q1: "1. Compared to the other version, the new panel was more attractive and made me want to read it.",
    q2: "2. With the new panel, it was easier to read from start to finish without losing patience.",
    q3: "3. The new panel's style (questions, sensory or everyday links) felt more engaging and relatable.",
    q4: "4. The new panel's layout and hierarchy were clearer and felt less overwhelming to read.",
    q5: "5. Which part of the new panel caught your attention first or longest? (Select 1–2)",
    q5Opts: [
      ["title_hook", "Title or opening question"],
      ["plant_image", "Plant photo or illustration"],
      ["sensory_life", "Sensory or everyday-life explanation"],
      ["layout_structure", "Clear sections & visual hierarchy"],
      ["other", "Other"],
    ],
    q6: "6. Reading on paper felt noticeably less stressful than reading on the screen.",
    q7: "7. Compared to the screen, the paper test felt closer to naturally reading signs in a botanical garden.",
    q8: "8. On paper, my gaze felt freer and I was less aware of being tracked by a camera.",
    q9: "9. Reading on paper felt easier on my eyes and body than reading on the screen.",
    q10: "10. If you joined a similar study again, which format would you prefer?",
    q10Opts: [
      ["paper", "Paper"],
      ["screen", "Screen"],
      ["same", "No preference"],
    ],
    q11: "11. Any other thoughts on the panel design or paper vs. screen experience?",
    q11Placeholder: "Optional comments",
    anchorLow: "Strongly disagree",
    anchorHigh: "Strongly agree",
    submit: "Submit Survey",
    submitting: "Submitting...",
    submitted: "Thank you! Your responses have been recorded.",
    errorIncomplete: "Please answer questions 1–10 (select 1–2 options for Q5).",
    errorOffline: "Cannot reach the server right now. Please try again later.",
  },
};

function likertBlock(name, labelText, anchors) {
  const wrap = document.createElement("div");
  wrap.className = "survey-item";
  const q = document.createElement("span");
  q.className = "survey-q";
  q.textContent = labelText;
  const scale = document.createElement("div");
  scale.className = "likert-scale";
  for (let n = 1; n <= 5; n++) {
    const lbl = document.createElement("label");
    lbl.className = "likert-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = String(n);
    const span = document.createElement("span");
    span.textContent = String(n);
    lbl.append(input, span);
    scale.append(lbl);
  }
  const anch = document.createElement("div");
  anch.className = "likert-anchors";
  anch.innerHTML = `<span>${anchors[0]}</span><span>${anchors[1]}</span>`;
  wrap.append(q, scale, anch);
  return wrap;
}

function choiceBlock(name, labelText, options, multi = false) {
  const wrap = document.createElement("div");
  wrap.className = "survey-item";
  const q = document.createElement("span");
  q.className = "survey-q";
  q.textContent = labelText;
  const group = document.createElement("div");
  group.className = "choice-group";
  for (const [val, text] of options) {
    const lbl = document.createElement("label");
    lbl.className = "choice-option";
    const input = document.createElement("input");
    input.type = multi ? "checkbox" : "radio";
    input.name = name;
    input.value = val;
    if (multi) {
      input.addEventListener("change", () => {
        const checked = [...group.querySelectorAll("input:checked")];
        if (checked.length > 2) input.checked = false;
      });
    }
    const span = document.createElement("span");
    span.textContent = text;
    lbl.append(input, span);
    group.append(lbl);
  }
  wrap.append(q, group);
  return wrap;
}

function render() {
  const t = i18n[lang];
  document.documentElement.lang = lang;
  document.title = t.title;
  $("language").value = lang;
  for (const el of document.querySelectorAll("[data-t]")) {
    el.textContent = t[el.dataset.t];
  }
  for (const el of document.querySelectorAll("[data-placeholder]")) {
    el.placeholder = t[el.dataset.placeholder];
  }
  const anchors = [t.anchorLow, t.anchorHigh];
  $("part1-questions").replaceChildren(
    likertBlock("q1", t.q1, anchors),
    likertBlock("q2", t.q2, anchors),
    likertBlock("q3", t.q3, anchors),
    likertBlock("q4", t.q4, anchors),
    choiceBlock("q5", t.q5, t.q5Opts, true)
  );
  $("part2-questions").replaceChildren(
    likertBlock("q6", t.q6, anchors),
    likertBlock("q7", t.q7, anchors),
    likertBlock("q8", t.q8, anchors),
    likertBlock("q9", t.q9, anchors),
    choiceBlock("q10", t.q10, t.q10Opts, false)
  );
}

$("language").addEventListener("change", e => {
  lang = e.target.value;
  render();
});

$("survey-form").addEventListener("submit", async e => {
  e.preventDefault();
  const t = i18n[lang];
  const getRadio = name => document.querySelector(`input[name="${name}"]:checked`)?.value;
  const q1 = Number(getRadio("q1"));
  const q2 = Number(getRadio("q2"));
  const q3 = Number(getRadio("q3"));
  const q4 = Number(getRadio("q4"));
  const q5 = [...document.querySelectorAll('input[name="q5"]:checked')].map(el => el.value);
  const q6 = Number(getRadio("q6"));
  const q7 = Number(getRadio("q7"));
  const q8 = Number(getRadio("q8"));
  const q9 = Number(getRadio("q9"));
  const q10 = getRadio("q10");

  if (![q1, q2, q3, q4, q6, q7, q8, q9].every(n => n >= 1 && n <= 5) || q5.length < 1 || q5.length > 2 || !q10) {
    $("survey-status").textContent = t.errorIncomplete;
    return;
  }
  if (!client) {
    $("survey-status").textContent = t.errorOffline;
    return;
  }

  $("survey-submit").disabled = true;
  $("survey-status").textContent = t.submitting;
  try {
    await client.mutation(anyApi.surveys.submit, {
      participantId: $("participant-id").value || undefined,
      lang,
      q1Attractiveness: q1,
      q2Completion: q2,
      q3Resonance: q3,
      q4Clarity: q4,
      q5AttentionFocus: q5,
      q6LowerPressure: q6,
      q7NaturalFeel: q7,
      q8GazeFreedom: q8,
      q9Comfort: q9,
      q10MediumPreference: q10,
      q11Feedback: $("q11-feedback").value || undefined,
    });
    $("survey-status").textContent = t.submitted;
  } catch (err) {
    console.error("Survey submit failed:", err);
    $("survey-status").textContent = t.errorOffline;
    $("survey-submit").disabled = false;
  }
});

render();
