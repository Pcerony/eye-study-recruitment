export function parseJapanTime(day, time) {
  const date = /^(\d{4})([-/])(\d{2})\2(\d{2})$/.exec(day.trim());
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(time.trim());
  if (!date || !clock || Number(clock[1]) > 23) return null;
  const isoDay = [date[1], date[3], date[4]].join("-");
  const normalized = Date.parse(isoDay + "T00:00:00Z");
  if (!Number.isFinite(normalized) || new Date(normalized).toISOString().slice(0, 10) !== isoDay) return null;
  return Date.parse(isoDay + "T" + clock[1].padStart(2, "0") + ":" + clock[2] + ":00+09:00");
}

export function todayInJapan() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  const part = type => parts.find(item => item.type === type).value;
  return [part("year"), part("month"), part("day")].join("-");
}
