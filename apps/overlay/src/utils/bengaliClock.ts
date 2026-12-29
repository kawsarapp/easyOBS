const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর"
];
const BN_DAYS = [
  "রবিবার",
  "সোমবার",
  "মঙ্গলবার",
  "বুধবার",
  "বৃহস্পতিবার",
  "শুক্রবার",
  "শনিবার"
];

export function toBengaliDigits(input: string): string {
  return input.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBroadcastTime(now: Date, useBengaliDigits: boolean): string {
  const hours24 = now.getHours();
  const hours12 = hours24 % 12 || 12;
  const mins = String(now.getMinutes()).padStart(2, "0");
  const secs = String(now.getSeconds()).padStart(2, "0");
  const period = useBengaliDigits
    ? hours24 >= 12
      ? "অপরাহ্ণ"
      : "পূর্বাহ্ণ"
    : hours24 >= 12
      ? "PM"
      : "AM";
  const formatted = `${String(hours12).padStart(2, "0")}:${mins}:${secs} ${period}`;
  return useBengaliDigits ? toBengaliDigits(formatted) : formatted;
}

export function formatBroadcastDate(now: Date, useBengaliDigits: boolean): string {
  if (useBengaliDigits) {
    const dayName = BN_DAYS[now.getDay()] ?? "";
    const date = toBengaliDigits(String(now.getDate()));
    const month = BN_MONTHS[now.getMonth()] ?? "";
    const year = toBengaliDigits(String(now.getFullYear()));
    return `${dayName}, ${date} ${month} ${year}`;
  }
  return now.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}
