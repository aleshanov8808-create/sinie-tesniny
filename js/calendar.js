(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TesninyCalendar = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var MIN_NIGHTS = 2;
  var GUESTS_MAX = 6;

  var BOOKED_NIGHTS = Object.freeze([
    "2026-12-12",
    "2026-12-13",
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
    "2027-01-02",
    "2027-01-03",
    "2027-01-04",
    "2027-01-05",
    "2027-01-16",
    "2027-01-17",
    "2027-02-10",
    "2027-02-11",
    "2027-02-12"
  ]);

  var bookedSet = new Set(BOOKED_NIGHTS);

  var HOLIDAY_NIGHTS = new Set([
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
    "2027-01-04",
    "2027-01-05",
    "2027-01-06",
    "2027-01-07",
    "2027-01-08"
  ]);

  var RATES = Object.freeze({
    weekday: 28000,
    weekend: 34000,
    holiday: 38000,
    breakfastTwoPerNight: 1800,
    extraBathHour: 2500,
    transferOneWay: 8500
  });

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toISO(date) {
    if (typeof date === "string") return date.slice(0, 10);
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function parseISO(iso) {
    var parts = toISO(iso).split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function addDays(iso, n) {
    var dt = parseISO(iso);
    dt.setDate(dt.getDate() + n);
    return toISO(dt);
  }

  function compareISO(a, b) {
    if (a === b) return 0;
    return a < b ? -1 : 1;
  }

  function isNightBooked(iso) {
    return bookedSet.has(toISO(iso));
  }

  function getNights(checkIn, checkOut) {
    var start = toISO(checkIn);
    var end = toISO(checkOut);
    if (compareISO(end, start) <= 0) return [];
    var nights = [];
    var cur = start;
    while (compareISO(cur, end) < 0) {
      nights.push(cur);
      cur = addDays(cur, 1);
    }
    return nights;
  }

  function nightKind(iso) {
    iso = toISO(iso);
    if (HOLIDAY_NIGHTS.has(iso)) return "holiday";
    var day = parseISO(iso).getDay();
    if (day === 5 || day === 6) return "weekend";
    return "weekday";
  }

  function nightRate(iso) {
    var kind = nightKind(iso);
    if (kind === "holiday") return RATES.holiday;
    if (kind === "weekend") return RATES.weekend;
    return RATES.weekday;
  }

  function isRangeAvailable(checkIn, checkOut) {
    var nights = getNights(checkIn, checkOut);
    if (nights.length === 0) {
      return { ok: false, reason: "empty", nights: nights };
    }
    if (nights.length < MIN_NIGHTS) {
      return { ok: false, reason: "min_nights", nights: nights };
    }
    var i;
    for (i = 0; i < nights.length; i += 1) {
      if (isNightBooked(nights[i])) {
        return { ok: false, reason: "booked", night: nights[i], nights: nights };
      }
    }
    return { ok: true, reason: null, nights: nights };
  }

  function quote(checkIn, checkOut, extras) {
    extras = extras || {};
    var availability = isRangeAvailable(checkIn, checkOut);
    if (!availability.ok) {
      return {
        ok: false,
        reason: availability.reason,
        night: availability.night,
        nights: availability.nights || [],
        nightCount: (availability.nights || []).length,
        lines: [],
        extras: [],
        total: 0
      };
    }
    var lines = availability.nights.map(function (n) {
      return {
        date: n,
        label: "Проживание",
        amount: nightRate(n),
        kind: nightKind(n)
      };
    });
    var total = lines.reduce(function (sum, line) {
      return sum + line.amount;
    }, 0);
    var extrasLines = [];
    var hours;
    if (extras.breakfast) {
      extrasLines.push({
        label: "Завтрак-корзина на двоих, за каждое утро",
        amount: RATES.breakfastTwoPerNight * availability.nights.length,
        kind: "extra"
      });
    }
    if (extras.transfer) {
      extrasLines.push({
        label: "Трансфер в одну сторону",
        amount: RATES.transferOneWay,
        kind: "extra"
      });
    }
    hours = Number(extras.extraBathHours || 0);
    if (hours > 0) {
      extrasLines.push({
        label: "Баня, дополнительные часы (" + hours + ")",
        amount: RATES.extraBathHour * hours,
        kind: "extra"
      });
    }
    extrasLines.forEach(function (line) {
      total += line.amount;
    });
    return {
      ok: true,
      reason: null,
      nights: availability.nights,
      nightCount: availability.nights.length,
      lines: lines,
      extras: extrasLines,
      total: total
    };
  }

  function formatMoney(n) {
    return new Intl.NumberFormat("ru-RU").format(n) + " ₽";
  }

  return {
    MIN_NIGHTS: MIN_NIGHTS,
    GUESTS_MAX: GUESTS_MAX,
    BOOKED_NIGHTS: BOOKED_NIGHTS,
    HOLIDAY_NIGHTS: Object.freeze(Array.from(HOLIDAY_NIGHTS)),
    RATES: RATES,
    toISO: toISO,
    parseISO: parseISO,
    addDays: addDays,
    compareISO: compareISO,
    isNightBooked: isNightBooked,
    getNights: getNights,
    nightKind: nightKind,
    nightRate: nightRate,
    isRangeAvailable: isRangeAvailable,
    quote: quote,
    formatMoney: formatMoney
  };
});
