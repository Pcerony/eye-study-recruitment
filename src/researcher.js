import { ConvexClient } from "convex/browser";
import { anyApi } from "convex/server";
import { UserManager } from "oidc-client-ts";
import "./style.css";

const $ = id => document.getElementById(id);
const api = anyApi.recruitment;
const time = value => new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tokyo",
}).format(value);
const show = text => { $("status").textContent = text; };

async function start() {
  const { VITE_CONVEX_URL: url, VITE_RESEARCHER_OIDC_ISSUER: authority,
    VITE_RESEARCHER_OIDC_CLIENT_ID: client_id } = import.meta.env;
  if (!url || !authority || !client_id) return show("管理画面の認証が設定されていません。");
  const redirect_uri = location.origin + location.pathname;
  const auth = new UserManager({ authority, client_id, redirect_uri, scope: "openid",
    response_type: "code", automaticSilentRenew: false, monitorSession: false });
  if (new URLSearchParams(location.search).has("state")) {
    try { await auth.signinRedirectCallback(); }
    finally { history.replaceState(null, "", redirect_uri); }
  }
  const user = await auth.getUser();
  $("login").onclick = () => auth.signinRedirect().catch(() => show("ログインできませんでした。"));
  if (!user || user.expired || !user.id_token) { $("login").hidden = false; return; }
  const client = new ConvexClient(url);
  client.setAuth(async () => {
    const current = await auth.getUser();
    return current && !current.expired ? current.id_token ?? null : null;
  }, authorized => {
    if (!authorized) { $("dashboard").hidden = true; show("ログインの有効期限が切れたか、権限がありません。"); }
  });
  $("logout").hidden = false;
  $("logout").onclick = async () => { await auth.removeUser(); location.replace(redirect_uri); };
  async function write(action, args) {
    try { await client.mutation(action, args); show("保存しました。"); return true; }
    catch { show("保存できませんでした。予約枠と権限をご確認ください。"); return false; }
  }
  function button(label, action) {
    const el = document.createElement("button");
    el.textContent = label;
    el.onclick = async () => { el.disabled = true; try { await action(); } finally { el.disabled = false; } };
    return el;
  }
  function rows(id, records, render) {
    $(id).replaceChildren(...records.map(record => {
      const li = document.createElement("li");
      li.append(...render(record));
      return li;
    }));
  }
  client.onUpdate(api.dashboard, {}, ({ slots, bookings, interests }) => {
    $("dashboard").hidden = false;
    const byId = new Map(slots.map(slot => [slot._id, slot]));
    rows("slots", slots, slot => [
      time(slot.startsAt) + " · " + slot.remaining + "/" + slot.capacity + " ",
      button(slot.open ? "受付を停止" : "受付を再開", () =>
        write(api.setOpen, { slotId: slot._id, open: !slot.open })),
    ]);
    rows("bookings", bookings, booking => {
      const slot = byId.get(booking.slotId);
      return [booking.email + (slot ? " · " + time(slot.startsAt) : "") + " ",
        button("予約を取り消す", () => {
          if (confirm("予約を取り消し、連絡先を削除します。参加者には別途連絡してください。")) {
            return write(api.cancel, { bookingId: booking._id });
          }
        })];
    });
    rows("interests", interests, record => {
      const select = document.createElement("select");
      select.setAttribute("aria-label", "確定する予約枠");
      select.append(new Option("予約枠を選択", ""), ...slots
        .filter(slot => slot.open && slot.remaining > 0 && slot.startsAt > Date.now())
        .map(slot => new Option(time(slot.startsAt), slot._id)));
      const content = [record.email + " · " + record.preference + " · " + (record.confirmed ? "確定済み " : "未確定 ")];
      if (!record.confirmed) content.push(select, button("確定", () => {
        if (select.value) return write(api.confirmInterest, { interestId: record._id, slotId: select.value });
      }));
      content.push(button("削除", () => {
        if (confirm("この希望日時と連絡先を削除します。この操作は元に戻せません。")) {
          return write(api.removeInterest, { interestId: record._id });
        }
      }));
      return content;
    });
  }, () => { $("dashboard").hidden = true; show("管理データを表示できません。"); });
  $("slot-form").onsubmit = async event => {
    event.preventDefault();
    const submit = event.submitter;
    if (submit) submit.disabled = true;
    const startsAt = Date.parse($("starts").value + "+09:00");
    if (await write(api.createSlot, { startsAt, capacity: Number($("capacity").value) })) {
      $("starts").value = "";
    }
    if (submit) submit.disabled = false;
  };
}
start().catch(() => show("管理画面に接続できませんでした。"));
