#!/usr/bin/env node
"use strict";

var path = require("path");
var C = require(path.join(__dirname, "..", "js", "calendar.js"));
var fails = 0;

function assert(cond, msg, detail) {
  if (cond) {
    console.log("OK  " + msg + (detail ? " — " + detail : ""));
  } else {
    fails += 1;
    console.log("FAIL  " + msg + (detail ? " — " + detail : ""));
  }
}

console.log("BOOKED_NIGHTS =", C.BOOKED_NIGHTS.join(", "));
console.log("Rates:", JSON.stringify(C.RATES));

C.BOOKED_NIGHTS.forEach(function (iso) {
  assert(C.isNightBooked(iso) === true, "занятая ночь помечена", iso);
});
assert(C.isNightBooked("2026-12-11") === false, "свободная ночь 2026-12-11 не занята");
assert(C.isNightBooked("2026-12-14") === false, "свободная ночь 2026-12-14 не занята");

var blocked = C.isRangeAvailable("2026-12-11", "2026-12-14");
assert(blocked.ok === false && blocked.reason === "booked" && blocked.night === "2026-12-12",
  "интервал 11–14 декабря недоступен из-за занятой ночи 12",
  JSON.stringify({ ok: blocked.ok, reason: blocked.reason, night: blocked.night }));

var checkinOnBooked = C.isRangeAvailable("2026-12-12", "2026-12-14");
assert(checkinOnBooked.ok === false && checkinOnBooked.night === "2026-12-12",
  "заезд в занятую ночь 12 декабря недоступен");

var oneNight = C.isRangeAvailable("2026-12-10", "2026-12-11");
assert(oneNight.ok === false && oneNight.reason === "min_nights",
  "одна ночь отклоняется (минимум две)");

var free = C.isRangeAvailable("2026-12-14", "2026-12-16");
assert(free.ok === true && free.nights.join(",") === "2026-12-14,2026-12-15",
  "свободный интервал 14–16 декабря доступен",
  free.nights.join(","));

var q = C.quote("2026-12-14", "2026-12-16");
// 14 Mon weekday 28000, 15 Tue weekday 28000
assert(q.ok === true && q.total === 56000,
  "сумма свободного интервала 14–16 декабря = 56 000 ₽ (две будничные ночи)",
  String(q.total));

var weekend = C.quote("2026-12-10", "2026-12-12");
// 10 Thu weekday 28000, 11 Fri weekend 34000; checkout 12 is start of booked stay, nights do not include 12
assert(weekend.ok === true && weekend.total === 62000,
  "сумма 10–12 декабря = 62 000 ₽ (четверг + пятница), выезд утром занятого дня разрешён",
  String(weekend.total) + " nights=" + weekend.nights.join(","));

var nyeCheckout = C.quote("2026-12-30", "2027-01-02");
// checkout on the morning of a booked night is allowed; nights: 30 weekday, 31 holiday, 01 holiday
assert(nyeCheckout.ok === true && nyeCheckout.total === 28000 + 38000 + 38000,
  "выезд утром 2 января разрешён, ночь 2 января не входит в проживание, сумма 104 000 ₽",
  String(nyeCheckout.ok) + " " + String(nyeCheckout.total));

var nye = C.quote("2026-12-30", "2027-01-03");
// nights include 2027-01-02, which is booked
assert(nye.ok === false && nye.reason === "booked" && nye.night === "2027-01-02",
  "интервал 30 декабря — 3 января недоступен: в него входит занятая ночь 2 января",
  JSON.stringify({ ok: nye.ok, reason: nye.reason, night: nye.night }));

var holidayFree = C.quote("2026-12-29", "2027-01-01");
// 29 Tue weekday 28000, 30 Wed 28000, 31 holiday 38000
assert(holidayFree.ok === true && holidayFree.total === 94000,
  "сумма 29 декабря — 1 января = 94 000 ₽",
  String(holidayFree.total));

var withExtras = C.quote("2026-12-14", "2026-12-16", { breakfast: true, transfer: true, extraBathHours: 2 });
// 56000 + 1800*2 + 8500 + 2500*2 = 56000+3600+8500+5000 = 73100
assert(withExtras.ok === true && withExtras.total === 73100,
  "сумма с корзиной, трансфером и двумя часами бани = 73 100 ₽",
  String(withExtras.total));

if (fails) {
  console.log("\nFAILED: " + fails);
  process.exit(1);
}
console.log("\nAll calendar checks passed: " + (10 + C.BOOKED_NIGHTS.length) + " assertions considering booked nights list.");
process.exit(0);
