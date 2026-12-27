import {
  getStoredSurah,
  listStoredSurahNumbers,
  putStoredSurah,
} from '../lib/offlineStore';

export interface SurahMeta {
  number: number;
  name: string;
  arabic: string;
  english: string;
  hausa: string;
  ayahs: number;
  type: 'Makki' | 'Madani';
  juz: number;
}

export interface QuranVerse {
  numberInSurah: number;
  arabic: string;
  english: string;
  hausa: string;
  tafsirArabic?: string;
  tafsirEnglish?: string;
  tafsirHausaNote?: string;
  page?: number;
  juz?: number;
  hizbQuarter?: number;
  ruku?: number;
}

// Complete 114 Surahs metadata (total 6,236 ayahs)
export const SURAHS: SurahMeta[] = [
  { number: 1, name: 'Al-Fatihah', arabic: 'الفاتحة', english: 'The Opening', hausa: 'Fatihatul Kitabi', ayahs: 7, type: 'Makki', juz: 1 },
  { number: 2, name: 'Al-Baqarah', arabic: 'البقرة', english: 'The Cow', hausa: 'Saniya', ayahs: 286, type: 'Madani', juz: 1 },
  { number: 3, name: 'Ali \'Imran', arabic: 'آل عمران', english: 'Family of Imran', hausa: 'Iyalan Imran', ayahs: 200, type: 'Madani', juz: 3 },
  { number: 4, name: 'An-Nisa', arabic: 'النساء', english: 'The Women', hausa: 'Mata', ayahs: 176, type: 'Madani', juz: 4 },
  { number: 5, name: 'Al-Ma\'idah', arabic: 'المائدة', english: 'The Table Spread', hausa: 'Teburin Abinci', ayahs: 120, type: 'Madani', juz: 6 },
  { number: 6, name: 'Al-An\'am', arabic: 'الأنعام', english: 'The Cattle', hausa: 'Dabbobin Kiwo', ayahs: 165, type: 'Makki', juz: 7 },
  { number: 7, name: 'Al-A\'raf', arabic: 'الأعراف', english: 'The Heights', hausa: 'Ganuwar A\'raf', ayahs: 206, type: 'Makki', juz: 8 },
  { number: 8, name: 'Al-Anfal', arabic: 'الأنفال', english: 'The Spoils of War', hausa: 'Ganima', ayahs: 75, type: 'Madani', juz: 9 },
  { number: 9, name: 'At-Tawbah', arabic: 'التوبة', english: 'The Repentance', hausa: 'Tuba', ayahs: 129, type: 'Madani', juz: 10 },
  { number: 10, name: 'Yunus', arabic: 'يونس', english: 'Jonah', hausa: 'Annabi Yunus', ayahs: 109, type: 'Makki', juz: 11 },
  { number: 11, name: 'Hud', arabic: 'هود', english: 'Hud', hausa: 'Annabi Hud', ayahs: 123, type: 'Makki', juz: 11 },
  { number: 12, name: 'Yusuf', arabic: 'يوسف', english: 'Joseph', hausa: 'Annabi Yusuf', ayahs: 111, type: 'Makki', juz: 12 },
  { number: 13, name: 'Ar-Ra\'d', arabic: 'الرعد', english: 'The Thunder', hausa: 'Tsawa', ayahs: 43, type: 'Madani', juz: 13 },
  { number: 14, name: 'Ibrahim', arabic: 'إبراهيم', english: 'Abraham', hausa: 'Annabi Ibrahim', ayahs: 52, type: 'Makki', juz: 13 },
  { number: 15, name: 'Al-Hijr', arabic: 'الحجر', english: 'The Rocky Tract', hausa: 'Dutsen Hijr', ayahs: 99, type: 'Makki', juz: 14 },
  { number: 16, name: 'An-Nahl', arabic: 'النحل', english: 'The Bee', hausa: 'Kudan Zuma', ayahs: 128, type: 'Makki', juz: 14 },
  { number: 17, name: 'Al-Isra', arabic: 'الإسراء', english: 'The Night Journey', hausa: 'Tafiyar Dare', ayahs: 111, type: 'Makki', juz: 15 },
  { number: 18, name: 'Al-Kahf', arabic: 'الكهف', english: 'The Cave', hausa: 'Kogo', ayahs: 110, type: 'Makki', juz: 15 },
  { number: 19, name: 'Maryam', arabic: 'مريم', english: 'Mary', hausa: 'Maryam', ayahs: 98, type: 'Makki', juz: 16 },
  { number: 20, name: 'Taha', arabic: 'طه', english: 'Ta-Ha', hausa: 'Taha', ayahs: 135, type: 'Makki', juz: 16 },
  { number: 21, name: 'Al-Anbiya', arabic: 'الأنبياء', english: 'The Prophets', hausa: 'Annabawa', ayahs: 112, type: 'Makki', juz: 17 },
  { number: 22, name: 'Al-Hajj', arabic: 'الحج', english: 'The Pilgrimage', hausa: 'Aikin Hajji', ayahs: 78, type: 'Madani', juz: 17 },
  { number: 23, name: 'Al-Mu\'minun', arabic: 'المؤمنون', english: 'The Believers', hausa: 'Muminai', ayahs: 118, type: 'Makki', juz: 18 },
  { number: 24, name: 'An-Nur', arabic: 'النور', english: 'The Light', hausa: 'Haske', ayahs: 64, type: 'Madani', juz: 18 },
  { number: 25, name: 'Al-Furqan', arabic: 'الفرقان', english: 'The Criterion', hausa: 'Mai Rarrabewa', ayahs: 77, type: 'Makki', juz: 18 },
  { number: 26, name: 'Ash-Shu\'ara', arabic: 'الشعراء', english: 'The Poets', hausa: 'Mawaƙa', ayahs: 227, type: 'Makki', juz: 19 },
  { number: 27, name: 'An-Naml', arabic: 'النمل', english: 'The Ant', hausa: 'Tururuwa', ayahs: 93, type: 'Makki', juz: 19 },
  { number: 28, name: 'Al-Qasas', arabic: 'القصص', english: 'The Stories', hausa: 'Labarai', ayahs: 88, type: 'Makki', juz: 20 },
  { number: 29, name: 'Al-Ankabut', arabic: 'العنكبوت', english: 'The Spider', hausa: 'Gizo-gizo', ayahs: 69, type: 'Makki', juz: 20 },
  { number: 30, name: 'Ar-Rum', arabic: 'الروم', english: 'The Romans', hausa: 'Rumawa', ayahs: 60, type: 'Makki', juz: 21 },
  { number: 31, name: 'Luqman', arabic: 'لقمان', english: 'Luqman', hausa: 'Luqman', ayahs: 34, type: 'Makki', juz: 21 },
  { number: 32, name: 'As-Sajdah', arabic: 'السجدة', english: 'The Prostration', hausa: 'Sujada', ayahs: 30, type: 'Makki', juz: 21 },
  { number: 33, name: 'Al-Ahzab', arabic: 'الأحزاب', english: 'The Combined Forces', hausa: 'Rundunoni', ayahs: 73, type: 'Madani', juz: 21 },
  { number: 34, name: 'Saba', arabic: 'سبأ', english: 'Sheba', hausa: 'Saba\'u', ayahs: 54, type: 'Makki', juz: 22 },
  { number: 35, name: 'Fatir', arabic: 'فاطر', english: 'Originator', hausa: 'Mahalicci', ayahs: 45, type: 'Makki', juz: 22 },
  { number: 36, name: 'Ya-Sin', arabic: 'يس', english: 'Ya-Sin', hausa: 'Yasin', ayahs: 83, type: 'Makki', juz: 22 },
  { number: 37, name: 'As-Saffat', arabic: 'الصافات', english: 'Those in Ranks', hausa: 'Masu Jeruwa', ayahs: 182, type: 'Makki', juz: 23 },
  { number: 38, name: 'Sad', arabic: 'ص', english: 'Sad', hausa: 'Sad', ayahs: 88, type: 'Makki', juz: 23 },
  { number: 39, name: 'Az-Zumar', arabic: 'الزمر', english: 'The Troops', hausa: 'Kungiyoyi', ayahs: 75, type: 'Makki', juz: 23 },
  { number: 40, name: 'Ghafir', arabic: 'غافر', english: 'The Forgiver', hausa: 'Mai Gafara', ayahs: 85, type: 'Makki', juz: 24 },
  { number: 41, name: 'Fussilat', arabic: 'فصلت', english: 'Explained in Detail', hausa: 'An Bayyana', ayahs: 54, type: 'Makki', juz: 24 },
  { number: 42, name: 'Ash-Shura', arabic: 'الشورى', english: 'The Consultation', hausa: 'Shawara', ayahs: 53, type: 'Makki', juz: 25 },
  { number: 43, name: 'Az-Zukhruf', arabic: 'الزخرف', english: 'The Gold Ornaments', hausa: 'Adon Zinariya', ayahs: 89, type: 'Makki', juz: 25 },
  { number: 44, name: 'Ad-Dukhan', arabic: 'الدخان', english: 'The Smoke', hausa: 'Hayaƙi', ayahs: 59, type: 'Makki', juz: 25 },
  { number: 45, name: 'Al-Jathiyah', arabic: 'الجاثية', english: 'The Crouching', hausa: 'Mai Durƙusawa', ayahs: 37, type: 'Makki', juz: 25 },
  { number: 46, name: 'Al-Ahqaf', arabic: 'الأحقاف', english: 'The Wind-Curved Sandhills', hausa: 'Tuddan Yashi', ayahs: 35, type: 'Makki', juz: 26 },
  { number: 47, name: 'Muhammad', arabic: 'محمد', english: 'Muhammad', hausa: 'Annabi Muhammad', ayahs: 38, type: 'Madani', juz: 26 },
  { number: 48, name: 'Al-Fath', arabic: 'الفتح', english: 'The Victory', hausa: 'Nasara', ayahs: 29, type: 'Madani', juz: 26 },
  { number: 49, name: 'Al-Hujurat', arabic: 'الحجرات', english: 'The Rooms', hausa: 'Ɗakuna', ayahs: 18, type: 'Madani', juz: 26 },
  { number: 50, name: 'Qaf', arabic: 'ق', english: 'Qaf', hausa: 'Qaf', ayahs: 45, type: 'Makki', juz: 26 },
  { number: 51, name: 'Adh-Dhariyat', arabic: 'الذاريات', english: 'The Winnowing Winds', hausa: 'Iskoki Masu Shara', ayahs: 60, type: 'Makki', juz: 26 },
  { number: 52, name: 'At-Tur', arabic: 'الطور', english: 'The Mount', hausa: 'Dutsen Tur', ayahs: 49, type: 'Makki', juz: 27 },
  { number: 53, name: 'An-Najm', arabic: 'النجم', english: 'The Star', hausa: 'Tauraro', ayahs: 62, type: 'Makki', juz: 27 },
  { number: 54, name: 'Al-Qamar', arabic: 'القمر', english: 'The Moon', hausa: 'Wata', ayahs: 55, type: 'Makki', juz: 27 },
  { number: 55, name: 'Ar-Rahman', arabic: 'الرحمن', english: 'The Beneficent', hausa: 'Mai Rahama', ayahs: 78, type: 'Madani', juz: 27 },
  { number: 56, name: 'Al-Waqi\'ah', arabic: 'الواقعة', english: 'The Inevitable', hausa: 'Mai Aukuwa', ayahs: 96, type: 'Makki', juz: 27 },
  { number: 57, name: 'Al-Hadid', arabic: 'الحديد', english: 'The Iron', hausa: 'Ƙarfe', ayahs: 29, type: 'Madani', juz: 27 },
  { number: 58, name: 'Al-Mujadila', arabic: 'المجادلة', english: 'The Pleading Woman', hausa: 'Mai Jayayya', ayahs: 22, type: 'Madani', juz: 28 },
  { number: 59, name: 'Al-Hashr', arabic: 'الحشر', english: 'The Exile', hausa: 'Tattarawa', ayahs: 24, type: 'Madani', juz: 28 },
  { number: 60, name: 'Al-Mumtahanah', arabic: 'الممتحنة', english: 'She to be Examined', hausa: 'Wacce za a Jarraba', ayahs: 13, type: 'Madani', juz: 28 },
  { number: 61, name: 'As-Saff', arabic: 'الصف', english: 'The Ranks', hausa: 'Sahu', ayahs: 14, type: 'Madani', juz: 28 },
  { number: 62, name: 'Al-Jumu\'ah', arabic: 'الجمعة', english: 'Friday', hausa: 'Juma\'a', ayahs: 11, type: 'Madani', juz: 28 },
  { number: 63, name: 'Al-Munafiqun', arabic: 'المنافقون', english: 'The Hypocrites', hausa: 'Munafukai', ayahs: 11, type: 'Madani', juz: 28 },
  { number: 64, name: 'At-Taghabun', arabic: 'التغابن', english: 'The Mutual Disillusion', hausa: 'Cutatar Juna', ayahs: 18, type: 'Madani', juz: 28 },
  { number: 65, name: 'At-Talaq', arabic: 'الطلاق', english: 'The Divorce', hausa: 'Saki', ayahs: 12, type: 'Madani', juz: 28 },
  { number: 66, name: 'At-Tahrim', arabic: 'التحريم', english: 'The Prohibition', hausa: 'Haramta', ayahs: 12, type: 'Madani', juz: 28 },
  { number: 67, name: 'Al-Mulk', arabic: 'الملك', english: 'The Sovereignty', hausa: 'Mulki', ayahs: 30, type: 'Makki', juz: 29 },
  { number: 68, name: 'Al-Qalam', arabic: 'القلم', english: 'The Pen', hausa: 'Alƙalami', ayahs: 52, type: 'Makki', juz: 29 },
  { number: 69, name: 'Al-Haqqah', arabic: 'الحاقة', english: 'The Reality', hausa: 'Gaskiya', ayahs: 52, type: 'Makki', juz: 29 },
  { number: 70, name: 'Al-Ma\'arij', arabic: 'المعارج', english: 'The Ascending Stairways', hausa: 'Matattakalar Hawan', ayahs: 44, type: 'Makki', juz: 29 },
  { number: 71, name: 'Nuh', arabic: 'نوح', english: 'Noah', hausa: 'Annabi Nuh', ayahs: 28, type: 'Makki', juz: 29 },
  { number: 72, name: 'Al-Jinn', arabic: 'الجن', english: 'The Jinn', hausa: 'Aljanu', ayahs: 28, type: 'Makki', juz: 29 },
  { number: 73, name: 'Al-Muzzammil', arabic: 'المزمل', english: 'The Enshrouded One', hausa: 'Mai Lulluɓa', ayahs: 20, type: 'Makki', juz: 29 },
  { number: 74, name: 'Al-Muddaththir', arabic: 'المدثر', english: 'The Cloaked One', hausa: 'Mai Kufa', ayahs: 56, type: 'Makki', juz: 29 },
  { number: 75, name: 'Al-Qiyamah', arabic: 'القيامة', english: 'The Resurrection', hausa: 'Tashin Ƙiyama', ayahs: 40, type: 'Makki', juz: 29 },
  { number: 76, name: 'Al-Insan', arabic: 'الإنسان', english: 'The Man', hausa: 'Mutum', ayahs: 31, type: 'Madani', juz: 29 },
  { number: 77, name: 'Al-Mursalat', arabic: 'المرسلات', english: 'The Emissaries', hausa: 'Aikakku', ayahs: 50, type: 'Makki', juz: 29 },
  { number: 78, name: 'An-Naba', arabic: 'النبأ', english: 'The Tidings', hausa: 'Babban Labari', ayahs: 40, type: 'Makki', juz: 30 },
  { number: 79, name: 'An-Nazi\'at', arabic: 'النازعات', english: 'Those who drag forth', hausa: 'Masu Fizga', ayahs: 46, type: 'Makki', juz: 30 },
  { number: 80, name: 'Abasa', arabic: 'عبس', english: 'He Frowned', hausa: 'Ya Ɓata Rai', ayahs: 42, type: 'Makki', juz: 30 },
  { number: 81, name: 'At-Takwir', arabic: 'التكوير', english: 'The Overthrowing', hausa: 'Naɗewa', ayahs: 29, type: 'Makki', juz: 30 },
  { number: 82, name: 'Al-Infitar', arabic: 'الانفطار', english: 'The Cleaving', hausa: 'Tsagewa', ayahs: 19, type: 'Makki', juz: 30 },
  { number: 83, name: 'Al-Mutaffifin', arabic: 'المطففين', english: 'The Defrauding', hausa: 'Masu Tauye Ma\'auni', ayahs: 36, type: 'Makki', juz: 30 },
  { number: 84, name: 'Al-Inshiqaq', arabic: 'الانشقاق', english: 'The Sundering', hausa: 'Fashewa', ayahs: 25, type: 'Makki', juz: 30 },
  { number: 85, name: 'Al-Buruj', arabic: 'البروج', english: 'The Mansions of Stars', hausa: 'Taurari', ayahs: 22, type: 'Makki', juz: 30 },
  { number: 86, name: 'At-Tariq', arabic: 'الطارق', english: 'The Nightcommer', hausa: 'Mai Zuwa Da Dare', ayahs: 17, type: 'Makki', juz: 30 },
  { number: 87, name: 'Al-A\'la', arabic: 'الأعلى', english: 'The Most High', hausa: 'Maɗaukaki', ayahs: 19, type: 'Makki', juz: 30 },
  { number: 88, name: 'Al-Ghashiyah', arabic: 'الغاشية', english: 'The Overwhelming', hausa: 'Mai Rufewa', ayahs: 26, type: 'Makki', juz: 30 },
  { number: 89, name: 'Al-Fajr', arabic: 'الفجر', english: 'The Dawn', hausa: 'Alfijir', ayahs: 30, type: 'Makki', juz: 30 },
  { number: 90, name: 'Al-Balad', arabic: 'البلد', english: 'The City', hausa: 'Gari', ayahs: 20, type: 'Makki', juz: 30 },
  { number: 91, name: 'Ash-Shams', arabic: 'الشمس', english: 'The Sun', hausa: 'Rana', ayahs: 15, type: 'Makki', juz: 30 },
  { number: 92, name: 'Al-Layl', arabic: 'الليل', english: 'The Night', hausa: 'Dare', ayahs: 21, type: 'Makki', juz: 30 },
  { number: 93, name: 'Ad-Duhaa', arabic: 'الضحى', english: 'The Morning Hours', hausa: 'Hantsi', ayahs: 11, type: 'Makki', juz: 30 },
  { number: 94, name: 'Ash-Sharh', arabic: 'الشرح', english: 'The Relief', hausa: 'Faɗaɗa Ƙirji', ayahs: 8, type: 'Makki', juz: 30 },
  { number: 95, name: 'At-Tin', arabic: 'التين', english: 'The Fig', hausa: 'Itacen Tin', ayahs: 8, type: 'Makki', juz: 30 },
  { number: 96, name: 'Al-Alaq', arabic: 'العلق', english: 'The Clot', hausa: 'Gudan Jini', ayahs: 19, type: 'Makki', juz: 30 },
  { number: 97, name: 'Al-Qadr', arabic: 'القدر', english: 'The Power', hausa: 'Daren Lailatul Qadr', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 98, name: 'Al-Bayyinah', arabic: 'البينة', english: 'The Clear Proof', hausa: 'Hujja Bayyananna', ayahs: 8, type: 'Madani', juz: 30 },
  { number: 99, name: 'Az-Zalzalah', arabic: 'الزلزلة', english: 'The Earthquake', hausa: 'Girgizar Ƙasa', ayahs: 8, type: 'Madani', juz: 30 },
  { number: 100, name: 'Al-Adiyat', arabic: 'العاديات', english: 'The Courser', hausa: 'Dawakai Masu Gudu', ayahs: 11, type: 'Makki', juz: 30 },
  { number: 101, name: 'Al-Qari\'ah', arabic: 'القارعة', english: 'The Calamity', hausa: 'Mai Bugawa', ayahs: 11, type: 'Makki', juz: 30 },
  { number: 102, name: 'At-Takathur', arabic: 'التكاثر', english: 'Rivalry in Worldly Increase', hausa: 'Alfahari da Yawan Dukiya', ayahs: 8, type: 'Makki', juz: 30 },
  { number: 103, name: 'Al-Asr', arabic: 'العصر', english: 'The Declining Day', hausa: 'Zamani', ayahs: 3, type: 'Makki', juz: 30 },
  { number: 104, name: 'Al-Humazah', arabic: 'الهمزة', english: 'The Traducer', hausa: 'Mai Zunde', ayahs: 9, type: 'Makki', juz: 30 },
  { number: 105, name: 'Al-Fil', arabic: 'الفيل', english: 'The Elephant', hausa: 'Giwa', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 106, name: 'Quraysh', arabic: 'قريش', english: 'Quraysh', hausa: 'Quraishawa', ayahs: 4, type: 'Makki', juz: 30 },
  { number: 107, name: 'Al-Ma\'un', arabic: 'الماعون', english: 'The Small Kindnesses', hausa: 'Kayan Aro', ayahs: 7, type: 'Makki', juz: 30 },
  { number: 108, name: 'Al-Kawthar', arabic: 'الكوثر', english: 'The Abundance', hausa: 'Alkawthar', ayahs: 3, type: 'Makki', juz: 30 },
  { number: 109, name: 'Al-Kafirun', arabic: 'الكافرون', english: 'The Disbelievers', hausa: 'Kafirai', ayahs: 6, type: 'Makki', juz: 30 },
  { number: 110, name: 'An-Nasr', arabic: 'النصر', english: 'The Divine Support', hausa: 'Taimako', ayahs: 3, type: 'Madani', juz: 30 },
  { number: 111, name: 'Al-Masad', arabic: 'المسد', english: 'The Palm Fiber', hausa: 'Igiyar Kaba', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 112, name: 'Al-Ikhlas', arabic: 'الإخلاص', english: 'The Sincerity', hausa: 'Tsarkake Tauhidi', ayahs: 4, type: 'Makki', juz: 30 },
  { number: 113, name: 'Al-Falaq', arabic: 'الفلق', english: 'The Daybreak', hausa: 'Alfijir / Fitowar Safiya', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 114, name: 'An-Nas', arabic: 'الناس', english: 'Mankind', hausa: 'Mutane', ayahs: 6, type: 'Makki', juz: 30 },
];

// Offline verified starter verses (so Qur'an Reader & Recitation Coach work immediately offline too)
export const OFFLINE_VERSES: Record<number, QuranVerse[]> = {
  1: [
    { numberInSurah: 1, arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', english: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', hausa: 'Da sũnan Allah, Mai rahama, Mai jin ƙai.', juz: 1, page: 1 },
    { numberInSurah: 2, arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', english: '[All] praise is [due] to Allah, Lord of the worlds —', hausa: 'Gõdiya ta tabbata ga Allah, Ubangijin halittu,', juz: 1, page: 1 },
    { numberInSurah: 3, arabic: 'الرَّحْمَٰنِ الرَّحِيمِ', english: 'The Entirely Merciful, the Especially Merciful,', hausa: 'Mai rahama, Mai jin ƙai.', juz: 1, page: 1 },
    { numberInSurah: 4, arabic: 'مَالِكِ يَوْمِ الدِّينِ', english: 'Sovereign of the Day of Recompense.', hausa: 'Mai nũna mulkin Rãnar Sakamako.', juz: 1, page: 1 },
    { numberInSurah: 5, arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', english: 'It is You we worship and You we ask for help.', hausa: 'Kai kaɗai muke bautã wa, kuma Kai kaɗai muke nẽman taimakonKa.', juz: 1, page: 1 },
    { numberInSurah: 6, arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', english: 'Guide us to the straight path —', hausa: 'Ka shirye mu ga hanya madaidaiciya.', juz: 1, page: 1 },
    { numberInSurah: 7, arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', english: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.', hausa: 'Hanyar waɗanda Ka yi wa ni\'ima, ba waɗanda aka yi wa fushi ba, kuma ba ɓatattu ba.', juz: 1, page: 1 },
  ],
  112: [
    { numberInSurah: 1, arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ', english: 'Say, "He is Allah, [who is] One,', hausa: 'Ka ce: "Shĩ ne Allah Makaɗaici.', juz: 30, page: 604 },
    { numberInSurah: 2, arabic: 'اللَّهُ الصَّمَدُ', english: 'Allah, the Eternal Refuge.', hausa: 'Allah Wanda ake nufi da bukãtu.', juz: 30, page: 604 },
    { numberInSurah: 3, arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', english: 'He neither begets nor is born,', hausa: 'Bai haifa ba, kuma ba a haife Shi ba.', juz: 30, page: 604 },
    { numberInSurah: 4, arabic: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', english: 'Nor is there to Him any equivalent."', hausa: 'Kuma babu wani da ya kasance tamka gare Shi."', juz: 30, page: 604 },
  ],
  113: [
    { numberInSurah: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', english: 'Say, "I seek refuge in the Lord of daybreak', hausa: 'Ka ce: "Ina nẽman tsari ga Ubangijin safiya.', juz: 30, page: 604 },
    { numberInSurah: 2, arabic: 'مِن شَرِّ مَا خَلَقَ', english: 'From the evil of that which He created', hausa: 'Daga sharrin abin da Ya halitta.', juz: 30, page: 604 },
    { numberInSurah: 3, arabic: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ', english: 'And from the evil of darkness when it settles', hausa: 'Da sharrin dare idan ya yi duhu.', juz: 30, page: 604 },
    { numberInSurah: 4, arabic: 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ', english: 'And from the evil of the blowers in knots', hausa: 'Da sharrin mãtã mãsu tõfi a cikin ƙullulluka.', juz: 30, page: 604 },
    { numberInSurah: 5, arabic: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ', english: 'And from the evil of an envier when he envies."', hausa: 'Da sharrin mai hassada idan ya yi hassada."', juz: 30, page: 604 },
  ],
  114: [
    { numberInSurah: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', english: 'Say, "I seek refuge in the Lord of mankind,', hausa: 'Ka ce: "Ina nẽman tsari ga Ubangijin mutane.', juz: 30, page: 604 },
    { numberInSurah: 2, arabic: 'مَلِكِ النَّاسِ', english: 'The Sovereign of mankind,', hausa: 'Sarkin mutane.', juz: 30, page: 604 },
    { numberInSurah: 3, arabic: 'إِلَٰهِ النَّاسِ', english: 'The God of mankind,', hausa: 'Abin bautãwar mutane.', juz: 30, page: 604 },
    { numberInSurah: 4, arabic: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', english: 'From the evil of the retreating whisperer —', hausa: 'Daga sharrin mai sanya wasiwasi mai ɓõyewa.', juz: 30, page: 604 },
    { numberInSurah: 5, arabic: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ', english: 'Who whispers [evil] into the breasts of mankind —', hausa: 'Wanda ke sanya wasiwasi a cikin ƙirãzan mutane.', juz: 30, page: 604 },
    { numberInSurah: 6, arabic: 'مِنَ الْجِنَّةِ وَالنَّاسِ', english: 'From among the jinn and mankind."', hausa: 'Daga aljanu da mutane."', juz: 30, page: 604 },
  ],
};

export interface TafsirSourceNotice {
  scholar: string;
  language: string;
  status: string;
  description: string;
}

export const HAUSA_QURAN_PDF_PATH =
  './assets/aistudio/ha_translation_of_the_Meaning_of_the_Holy_Quran_in_Hausa_3d77393f.pdf';

export const HAUSA_QURAN_EXTERNAL_URL = 'https://hausaquran.net/app/sura';

// Verified from PDF front/back matter & index pages 1003–1005 (printed pages 995–997).
// Offset formula: pdfPage = printedPage + 8 (Al-Fatihah printed p.1 -> PDF p.9; An-Nas printed p.960 -> PDF p.968).
export const HAUSA_QURAN_PDF_OFFSET = 8;

export const HAUSA_QURAN_MUSHAF_META = {
  titleHausa: 'Alkur\'āni Mai Girma Da Kuma Tarjamar Ma\'anōninsa Zuwa Ga Harshen Hausa',
  publisher: 'King Fahd Glorious Qur\'an Printing Complex, Madinah al-Munawwarah',
  editionYear: '1434 AH',
  isbn: '978-603-8095-55-3',
  translator: 'Sheikh Abubakar Mahmud Gumi (Rahimahullah)',
  reviewers:
    'Mallam Abubakar Usman Salisu Sokoto, Ustaz Ahmad Bello Katsina, Ustaz Muhammad Inuwa Dikko Zaria, Mallam Bashir Ali Umar, Mallam Muhammad Sani Umar & Dr. Ahmad Gumi',
  totalPages: 1010,
  waqfNotice:
    'Waqf — Printed by the King Fahd Complex for free distribution (not for sale).',
  glossaryPdfPage: 977,
  subjectIndexPdfPage: 980,
  surahIndexPdfPage: 1003,
};

export const HAUSA_QURAN_PRINTED_PAGES: Record<number, number> = {
  1: 1, 2: 2, 3: 73, 4: 112, 5: 155, 6: 186, 7: 219, 8: 257, 9: 272, 10: 300,
  11: 319, 12: 340, 13: 361, 14: 371, 15: 381, 16: 391, 17: 414, 18: 433, 19: 453, 20: 466,
  21: 484, 22: 499, 23: 514, 24: 527, 25: 542, 26: 553, 27: 572, 28: 586, 29: 602, 30: 613,
  31: 622, 32: 628, 33: 633, 34: 647, 35: 656, 36: 664, 37: 673, 38: 686,
  39: 696, 40: 708, 41: 720, 42: 729, 43: 739, 44: 750, 45: 756, 46: 762, 47: 769, 48: 776,
  49: 784, 50: 788, 51: 794, 52: 799, 53: 804, 54: 809, 55: 814, 56: 821, 57: 827, 58: 834,
  59: 839, 60: 844, 61: 848, 62: 851, 63: 854, 64: 856, 65: 859, 66: 863, 67: 867, 68: 871,
  69: 875, 70: 879, 71: 883, 72: 886, 73: 890, 74: 892, 75: 896, 76: 899,
  77: 903, 78: 906, 79: 909, 80: 913, 81: 916, 82: 918, 83: 920, 84: 922, 85: 924, 86: 926,
  87: 928, 88: 930, 89: 932, 90: 934, 91: 936, 92: 938, 93: 940, 94: 941, 95: 942, 96: 943,
  97: 944, 98: 945, 99: 947, 100: 948, 101: 949, 102: 950, 103: 951, 104: 952, 105: 953, 106: 954,
  107: 955, 108: 956, 109: 956, 110: 957, 111: 958, 112: 959, 113: 959, 114: 960,
};

export function getHausaMushafPdfPage(surahNumber: number): number {
  const printed = HAUSA_QURAN_PRINTED_PAGES[surahNumber] ?? 1;
  return printed + HAUSA_QURAN_PDF_OFFSET;
}

export const TAFSIR_SOURCES: TafsirSourceNotice[] = [
  {
    scholar: 'Tafsir Al-Muyassar',
    language: 'Arabic',
    status: 'Live via Al-Quran Cloud (ar.muyassar)',
    description: 'Concise classical-grounded Arabic Tafsir prepared by the King Fahd Complex.',
  },
  {
    scholar: 'Sheikh Abubakar Mahmud Gumi (Rahimahullah)',
    language: 'Hausa',
    status: 'Full 1,010-page King Fahd Complex PDF bundled + live text (ha.gumi)',
    description:
      'Complete side-by-side Arabic Mushaf & Hausa translation (1434 AH, ISBN 978-603-8095-55-3) with footnotes, glossary, and subject index. Waqf — free distribution, not for sale.',
  },
  {
    scholar: 'Sheikh Dr. Sani Umar Rijiyar Lemo',
    language: 'Hausa',
    status: 'Authorised repository slot (connect verified audio/text permissions)',
    description: 'Dedicated verified scholarly slot in the Admin Content Manager so authorised recordings and transcripts can be published with proper permission.',
  },
];

const CACHE_PREFIX = 'uc_surah_v1_';
const FETCH_TIMEOUT_MS = 10000;

const cleanText = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/^\uFEFF/, '').trim() : '';

function normalizeArabicToken(token: string): string {
  return token
    .replace(/[\uFEFF\u200B-\u200F\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625\u0672\u0673]/g, 'ا')
    .replace(/ى/g, 'ي')
    .trim();
}

/**
 * Strip a leading Bismillah prefix from Ayah 1 of Surahs 2..114 (except 9 At-Tawbah)
 * regardless of Uthmani/Imla'ei diacritic ordering or alef-wasla encoding, so each
 * Surah displays exactly ONE Basmala across Reading, Mushaf, and Video Qur'an.
 */
export function stripLeadingBismillah(
  text: string,
  surahNumber: number,
  ayahInSurah: number
): string {
  const cleaned = cleanText(text);
  if (!cleaned || surahNumber === 1 || surahNumber === 9 || ayahInSurah !== 1) {
    return cleaned;
  }
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length > 4) {
    const first4 = tokens.slice(0, 4).map(normalizeArabicToken);
    if (
      first4[0] === 'بسم' &&
      first4[1] === 'الله' &&
      (first4[2] === 'الرحمن' || first4[2] === 'الرحمان') &&
      first4[3] === 'الرحيم'
    ) {
      return tokens.slice(4).join(' ').trim();
    }
  }
  return cleaned;
}

function normalizeSurahVerses(surahNumber: number, list: QuranVerse[]): QuranVerse[] {
  return list.map((v) =>
    v.numberInSurah === 1 && surahNumber !== 1 && surahNumber !== 9
      ? { ...v, arabic: stripLeadingBismillah(v.arabic, surahNumber, v.numberInSurah) }
      : v
  );
}

const MAX_MEMORY_SURAH_CACHE = 12;
const memorySurahCache = new Map<number, QuranVerse[]>();
const cachedNumbersSet = new Set<number>();

function setMemorySurahCache(surahNumber: number, verses: QuranVerse[]): void {
  if (memorySurahCache.has(surahNumber)) {
    memorySurahCache.delete(surahNumber);
  }
  memorySurahCache.set(surahNumber, verses);
  while (memorySurahCache.size > MAX_MEMORY_SURAH_CACHE) {
    const oldestKey = memorySurahCache.keys().next().value;
    if (oldestKey === undefined) break;
    memorySurahCache.delete(oldestKey);
  }
}

function getMemorySurahCache(surahNumber: number): QuranVerse[] | undefined {
  const existing = memorySurahCache.get(surahNumber);
  if (!existing) return undefined;
  memorySurahCache.delete(surahNumber);
  memorySurahCache.set(surahNumber, existing);
  return existing;
}

function readLegacyLocalStorage(surahNumber: number): QuranVerse[] | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${surahNumber}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuranVerse[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      const normalized = normalizeSurahVerses(surahNumber, parsed);
      setMemorySurahCache(surahNumber, normalized);
      cachedNumbersSet.add(surahNumber);
      return normalized;
    }
    return null;
  } catch {
    return null;
  }
}

export function getInstantSurahVerses(surahNumber: number): QuranVerse[] | null {
  const inMem = getMemorySurahCache(surahNumber);
  if (inMem && inMem.length > 0) return inMem;
  const inLs = readLegacyLocalStorage(surahNumber);
  if (inLs) return inLs;
  const starter = OFFLINE_VERSES[surahNumber];
  return starter && starter.length > 0 ? normalizeSurahVerses(surahNumber, starter) : null;
}

function createTimeoutSignal(ms: number, external?: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onExternalAbort = () => controller.abort();
  if (external) {
    if (external.aborted) {
      controller.abort();
    } else {
      external.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (external) external.removeEventListener('abort', onExternalAbort);
    },
  };
}

export async function fetchSurahWithTranslations(
  rawSurahNumber: number,
  options?: { signal?: AbortSignal; forceNetwork?: boolean }
): Promise<{
  verses: QuranVerse[];
  source: 'cache' | 'live' | 'offline';
  missingOffline?: boolean;
}> {
  const surahNumber = Math.max(1, Math.min(114, Math.floor(Number(rawSurahNumber) || 1)));

  if (!options?.forceNetwork) {
    const inMem = getMemorySurahCache(surahNumber);
    if (inMem && inMem.length > 0) {
      return { verses: inMem, source: 'cache' };
    }

    const fromIdb = await getStoredSurah(surahNumber);
    if (fromIdb && fromIdb.length > 0) {
      const normalized = normalizeSurahVerses(surahNumber, fromIdb);
      setMemorySurahCache(surahNumber, normalized);
      cachedNumbersSet.add(surahNumber);
      return { verses: normalized, source: 'cache' };
    }

    const fromLs = readLegacyLocalStorage(surahNumber);
    if (fromLs) {
      void putStoredSurah(surahNumber, fromLs);
      return { verses: fromLs, source: 'cache' };
    }
  }

  const candidateUrls = [
    `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,ha.gumi,ar.muyassar`,
    `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,ha.gumi`,
    `https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`,
  ];

  for (const url of candidateUrls) {
    if (options?.signal?.aborted) break;
    const { signal, cleanup } = createTimeoutSignal(FETCH_TIMEOUT_MS, options?.signal);
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error('Network error');
      const json = await res.json();
      const rawData = json?.data;

      let ar: Array<{ numberInSurah: number; text: string; page?: number; juz?: number; hizbQuarter?: number; ruku?: number }> = [];
      let en: Array<{ text?: string }> = [];
      let ha: Array<{ text?: string }> = [];
      let tafsirAr: Array<{ text?: string }> = [];

      if (Array.isArray(rawData) && rawData.length >= 1) {
        ar = rawData[0]?.ayahs ?? [];
        en = rawData[1]?.ayahs ?? [];
        ha = rawData[2]?.ayahs ?? [];
        tafsirAr = rawData[3]?.ayahs ?? [];
      } else if (rawData && Array.isArray(rawData.ayahs)) {
        ar = rawData.ayahs;
      }

      if (!Array.isArray(ar) || ar.length === 0) {
        throw new Error('Empty Surah payload');
      }

      const verses: QuranVerse[] = ar.map((a, i) => ({
        numberInSurah: a.numberInSurah,
        arabic: stripLeadingBismillah(cleanText(a.text), surahNumber, a.numberInSurah),
        english: cleanText(en[i]?.text),
        hausa: cleanText(ha[i]?.text),
        tafsirArabic: cleanText(tafsirAr[i]?.text),
        page: a.page,
        juz: a.juz,
        hizbQuarter: a.hizbQuarter,
        ruku: a.ruku,
      }));

      setMemorySurahCache(surahNumber, verses);
      cachedNumbersSet.add(surahNumber);
      await putStoredSurah(surahNumber, verses);

      if (verses.length <= 40) {
        try {
          localStorage.setItem(`${CACHE_PREFIX}${surahNumber}`, JSON.stringify(verses));
        } catch {
          // localStorage quota full — IndexedDB already holds the Surah
        }
      }
      return { verses, source: 'live' };
    } catch {
      // try next fallback endpoint
    } finally {
      cleanup();
    }
  }

  const starter = OFFLINE_VERSES[surahNumber];
  if (starter && starter.length > 0) {
    return { verses: starter, source: 'offline' };
  }
  return { verses: [], source: 'offline', missingOffline: true };
}

export async function getOfflineSurahNumbers(): Promise<number[]> {
  const numbers = new Set<number>(cachedNumbersSet);
  const idbKeys = await listStoredSurahNumbers();
  for (const n of idbKeys) {
    numbers.add(n);
    cachedNumbersSet.add(n);
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        const n = Number(k.slice(CACHE_PREFIX.length));
        if (Number.isInteger(n) && n >= 1 && n <= 114) {
          numbers.add(n);
          cachedNumbersSet.add(n);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return Array.from(numbers).sort((a, b) => a - b);
}

export function isSurahCached(surahNumber: number): boolean {
  if (cachedNumbersSet.has(surahNumber)) return true;
  try {
    const has = Boolean(localStorage.getItem(`${CACHE_PREFIX}${surahNumber}`));
    if (has) cachedNumbersSet.add(surahNumber);
    return has;
  } catch {
    return false;
  }
}

export function getCachedSurahCount(): number {
  const numbers = new Set<number>(cachedNumbersSet);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        const n = Number(k.slice(CACHE_PREFIX.length));
        if (Number.isInteger(n) && n >= 1 && n <= 114) numbers.add(n);
      }
    }
  } catch {
    // ignore
  }
  return numbers.size;
}

export async function downloadAllSurahsOffline(
  onProgress?: (done: number, total: number, currentName: string) => void,
  signal?: AbortSignal
): Promise<{ downloaded: number; skipped: number; failed: number }> {
  const existing = new Set(await getOfflineSurahNumbers());
  const total = SURAHS.length;
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  let done = 0;

  const queue = [...SURAHS];
  const concurrency = 4;

  const worker = async () => {
    while (queue.length > 0) {
      if (signal?.aborted) return;
      const item = queue.shift();
      if (!item) return;

      if (existing.has(item.number)) {
        skipped++;
        done++;
        onProgress?.(done, total, item.name);
        continue;
      }

      const res = await fetchSurahWithTranslations(item.number, { signal, forceNetwork: true });
      if (res.source === 'live') {
        downloaded++;
      } else {
        failed++;
      }
      done++;
      onProgress?.(done, total, item.name);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { downloaded, skipped, failed };
}
