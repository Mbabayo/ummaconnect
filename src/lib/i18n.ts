import { AppLanguage } from './themes';

interface TranslationStrings {
  greeting: string;
  greetingSub: string;
  tagline: string;
  nextPrayer: string;
  navHome: string;
  navQuran: string;
  navWorship: string;
  navAi: string;
  navLibrary: string;
  navProfile: string;
  todayQuran: string;
  todayHadith: string;
  readNow: string;
  continueReading: string;
  installApp: string;
  signIn: string;
  signOut: string;
  searchPlaceholder: string;
  modules: {
    quran: string;
    audio: string;
    videoQuran: string;
    recitation: string;
    inheritance: string;
    zakat: string;
    azkar: string;
    ai: string;
    library: string;
    qibla: string;
    prayers: string;
    daily: string;
    calendar: string;
    hifz: string;
    teachers: string;
    courses: string;
    masjids: string;
    family: string;
    liveFm: string;
    fbLive: string;
    admin: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationStrings> = {
  en: {
    greeting: 'Assalamu Alaikum',
    greetingSub: 'May Allah accept our worship and grant us beneficial knowledge.',
    tagline: 'One Ummah, One Platform, Guided by the Qur\'an and Sunnah.',
    nextPrayer: 'Next Prayer',
    navHome: 'Home',
    navQuran: 'Qur\'an',
    navWorship: 'Worship',
    navAi: 'Islamic AI',
    navLibrary: 'Library',
    navProfile: 'Profile',
    todayQuran: 'Today\'s Qur\'an',
    todayHadith: 'Today\'s Hadith',
    readNow: 'Read Now',
    continueReading: 'Continue Reading',
    installApp: 'Install App',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    searchPlaceholder: 'Search Surahs, books, Azkar, towns...',
    modules: {
      quran: 'Qur\'an Reader',
      audio: 'Qur\'an Audio',
      videoQuran: 'Video Recitation',
      recitation: 'Recitation Coach',
      inheritance: 'Inheritance (Fara\'id)',
      zakat: 'Zakat Calculator',
      azkar: 'Azkar & Duas',
      ai: 'Ask the Ummah AI',
      library: 'Islamic Library',
      qibla: 'Qibla Finder',
      prayers: 'Nigeria Prayers',
      daily: 'Daily Inspiration',
      calendar: 'Hijri & Ramadan',
      hifz: 'Hifz Management',
      teachers: 'Live Qur\'an Teacher',
      courses: 'Islamic Courses',
      masjids: 'Masjid Locator',
      family: 'Family Education',
      liveFm: 'Live FM Radio',
      fbLive: 'Facebook Live Studio',
      admin: 'Admin Dashboard',
    },
  },
  ha: {
    greeting: 'Assalamu Alaikum',
    greetingSub: 'Allah ya karɓi ibadunmu kuma ya ba mu ilimi mai amfani.',
    tagline: 'Al\'umma Ɗaya, Dandali Ɗaya, Bisa Jagorancin Alƙur\'ani da Sunnah.',
    nextPrayer: 'Sallah Ta Gaba',
    navHome: 'Gida',
    navQuran: 'Alƙur\'ani',
    navWorship: 'Ibada',
    navAi: 'AI na Musulunci',
    navLibrary: 'Laburare',
    navProfile: 'Bayani',
    todayQuran: 'Ayar Yau',
    todayHadith: 'Hadisin Yau',
    readNow: 'Karanta Yanzu',
    continueReading: 'Ci Gaba da Karatu',
    installApp: 'Saka App',
    signIn: 'Shiga',
    signOut: 'Fita',
    searchPlaceholder: 'Nemi Surori, littattafai, Azkar, garuruwa...',
    modules: {
      quran: 'Karatun Alƙur\'ani',
      audio: 'Sautin Alƙur\'ani',
      videoQuran: 'Bidiyon Alƙur\'ani',
      recitation: 'Gyaran Karatu (AI)',
      inheritance: 'Lissafin Gado',
      zakat: 'Lissafin Zakka',
      azkar: 'Azkar da Addu\'o\'i',
      ai: 'Tambayi Ummah AI',
      library: 'Laburaren Musulunci',
      qibla: 'Alkibla (Qibla)',
      prayers: 'Lokutan Sallah',
      daily: 'Tunatarwar Yau',
      calendar: 'Kalandar Hijira',
      hifz: 'Haddar Alƙur\'ani',
      teachers: 'Malamin Alƙur\'ani',
      courses: 'Darussan Musulunci',
      masjids: 'Neman Masallaci',
      family: 'Tarbiyyar Iyali',
      liveFm: 'Rediyon Live FM',
      fbLive: 'Facebook Live Studio',
      admin: 'Gudanarwa',
    },
  },
  ar: {
    greeting: 'السلام عليكم ورحمة الله',
    greetingSub: 'تقبل الله طاعاتنا ورزقنا علماً نافعاً وعملاً متقبلاً.',
    tagline: 'أمة واحدة، منصة واحدة، على هدي القرآن والسنة.',
    nextPrayer: 'الصلاة القادمة',
    navHome: 'الرئيسية',
    navQuran: 'القرآن',
    navWorship: 'العبادة',
    navAi: 'الباحث الذكي',
    navLibrary: 'المكتبة',
    navProfile: 'حسابي',
    todayQuran: 'آية اليوم',
    todayHadith: 'حديث اليوم',
    readNow: 'اقرأ الآن',
    continueReading: 'متابعة القراءة',
    installApp: 'تثبيت التطبيق',
    signIn: 'تسجيل الدخول',
    signOut: 'خروج',
    searchPlaceholder: 'ابحث في السور، الكتب، الأذكار، المدن...',
    modules: {
      quran: 'قراءة القرآن',
      audio: 'تلاوات القرآن',
      videoQuran: 'تلاوة مرئية',
      recitation: 'مصحح التلاوة',
      inheritance: 'حاسبة المواريث',
      zakat: 'حاسبة الزكاة',
      azkar: 'الأذكار والأدعية',
      ai: 'اسأل الأمة AI',
      library: 'المكتبة الإسلامية',
      qibla: 'اتجاه القبلة',
      prayers: 'مواقيت نيجيريا',
      daily: 'قبسات يومية',
      calendar: 'التقويم ورمضان',
      hifz: 'إدارة الحفظ',
      teachers: 'معلم القرآن المباشر',
      courses: 'الدورات الشرعية',
      masjids: 'دليل المساجد',
      family: 'تربية الأسرة',
      liveFm: 'البث المباشر FM',
      fbLive: 'استوديو فيسبوك لايف',
      admin: 'لوحة الإدارة',
    },
  },
};
