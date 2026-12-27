export interface Reciter {
  id: string;
  name: string;
  arabicName: string;
  style: string;
  country: string;
  initials: string;
  surahUrl: (surahNumber: number) => string;
  sourceLabel: string;
}

const pad3 = (n: number) => String(n).padStart(3, '0');

export const RECITERS: Reciter[] = [
  {
    id: 'alafasy',
    name: 'Sheikh Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    style: 'Murattal',
    country: 'Kuwait',
    initials: 'MA',
    surahUrl: (n) => `https://server8.mp3quran.net/afs/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'sudais',
    name: 'Sheikh Abdul Rahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    style: 'Murattal (Haramain)',
    country: 'Saudi Arabia',
    initials: 'AS',
    surahUrl: (n) => `https://server11.mp3quran.net/sds/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'shuraim',
    name: 'Sheikh Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    style: 'Murattal (Haramain)',
    country: 'Saudi Arabia',
    initials: 'SS',
    surahUrl: (n) => `https://server7.mp3quran.net/shur/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'maher',
    name: 'Sheikh Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    style: 'Murattal',
    country: 'Saudi Arabia',
    initials: 'MM',
    surahUrl: (n) => `https://server12.mp3quran.net/maher/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'abdulbasit',
    name: 'Sheikh Abdul Basit Abdus Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    style: 'Murattal',
    country: 'Egypt',
    initials: 'AB',
    surahUrl: (n) => `https://server7.mp3quran.net/basit/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'husary',
    name: 'Sheikh Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    style: 'Murattal (Teaching)',
    country: 'Egypt',
    initials: 'MH',
    surahUrl: (n) => `https://server13.mp3quran.net/husr/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'minshawi',
    name: 'Sheikh Muhammad Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    style: 'Murattal',
    country: 'Egypt',
    initials: 'SM',
    surahUrl: (n) => `https://server10.mp3quran.net/minsh/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'juhany',
    name: 'Sheikh Abdullah Awad Al-Juhany',
    arabicName: 'عبد الله عواد الجهني',
    style: 'Murattal',
    country: 'Saudi Arabia',
    initials: 'AJ',
    surahUrl: (n) => `https://server13.mp3quran.net/jhn/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'dosari',
    name: 'Sheikh Yasser Al-Dosari',
    arabicName: 'ياسر الدوسري',
    style: 'Murattal',
    country: 'Saudi Arabia',
    initials: 'YD',
    surahUrl: (n) => `https://server11.mp3quran.net/yasser/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'alijaber',
    name: 'Sheikh Ali Jaber',
    arabicName: 'علي جابر',
    style: 'Murattal',
    country: 'Saudi Arabia',
    initials: 'CA',
    surahUrl: (n) => `https://server11.mp3quran.net/a_jbr/${pad3(n)}.mp3`,
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
];
