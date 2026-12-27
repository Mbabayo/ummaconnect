export interface AzkarItem {
  id: string;
  category: string;
  arabic: string;
  transliteration: string;
  english: string;
  hausa: string;
  repeat: number;
  reference: string;
  virtue?: string;
}

export const AZKAR_CATEGORIES = [
  'Morning Azkar',
  'Evening Azkar',
  'After-Prayer Azkar',
  'Before Sleeping',
  'After Waking Up',
  'Entering the Mosque',
  'Leaving the Mosque',
  'Before Eating',
  'After Eating',
  'Travelling',
  'Entering the House',
  'Leaving the House',
  'Protection & Ruqyah',
  'Daily Supplications',
] as const;

export const AZKAR_ITEMS: AzkarItem[] = [
  {
    id: 'm1',
    category: 'Morning Azkar',
    arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    transliteration: 'Asbahna wa asbahal-mulku lillah, walhamdulillah, la ilaha illallahu wahdahu la sharika lah.',
    english: 'We have reached the morning and at this very time all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, without partner.',
    hausa: 'Mun wayi gari kuma mulki na Allah ne, godiya ta tabbata ga Allah, babu abin bautawa da gaskiya sai Allah shi kaɗai, ba shi da abokin tarayya.',
    repeat: 1,
    reference: 'Sahih Muslim 2723',
    virtue: 'Establishes gratitude and Tawheed at the start of the day.',
  },
  {
    id: 'm2',
    category: 'Morning Azkar',
    arabic: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ',
    transliteration: 'Allahumma bika asbahna, wa bika amsayna, wa bika nahya, wa bika namutu wa ilaykan-nushur.',
    english: 'O Allah, by Your leave we have reached the morning and by Your leave we have reached the evening, by Your leave we live and die and unto You is our resurrection.',
    hausa: 'Ya Allah da taimakonKa muka wayi gari, da taimakonKa muka yi yamma, da Kai muke rayuwa, da Kai muke mutuwa, kuma gare Ka ne tashi.',
    repeat: 1,
    reference: 'Jami\' at-Tirmidhi 3391',
  },
  {
    id: 'm3',
    category: 'Morning Azkar',
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    transliteration: 'Bismillahil-ladhi la yadurru ma\'asmihi shay\'un fil-ardi wa la fis-sama\'i wa huwas-Sami\'ul-\'Alim.',
    english: 'In the name of Allah, with whose name nothing can cause harm on earth nor in heaven, and He is the All-Hearing, the All-Knowing.',
    hausa: 'Da sunan Allah wanda babu wani abu da zai iya cutarwa tare da sunanSa a ƙasa ko a sama, kuma Shi ne Mai ji, Masani.',
    repeat: 3,
    reference: 'Sunan Abu Dawud 5088',
    virtue: 'Whoever recites this three times morning and evening will not be harmed by anything.',
  },
  {
    id: 'e1',
    category: 'Evening Azkar',
    arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    transliteration: 'Amsayna wa amsal-mulku lillah, walhamdulillah, la ilaha illallahu wahdahu la sharika lah.',
    english: 'We have reached the evening and all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone.',
    hausa: 'Mun yammata kuma mulki na Allah ne, godiya ta tabbata ga Allah, babu abin bautawa da gaskiya sai Allah shi kaɗai.',
    repeat: 1,
    reference: 'Sahih Muslim 2723',
  },
  {
    id: 'e2',
    category: 'Evening Azkar',
    arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    transliteration: 'A\'udhu bikalimatillahit-tammati min sharri ma khalaq.',
    english: 'I seek refuge in the perfect words of Allah from the evil of that which He has created.',
    hausa: 'Ina neman tsari da cikakkun kalmomin Allah daga sharrin abin da Ya halitta.',
    repeat: 3,
    reference: 'Sahih Muslim 2709',
  },
  {
    id: 'ap1',
    category: 'After-Prayer Azkar',
    arabic: 'أَسْتَغْفِرُ اللَّهَ (ثلاثاً) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    transliteration: 'Astaghfirullah (3x). Allahumma Antas-Salam wa minkas-salam, tabarakta ya Dhal-Jalali wal-Ikram.',
    english: 'I seek the forgiveness of Allah (three times). O Allah, You are Peace and from You comes peace. Blessed are You, O Possessor of majesty and honor.',
    hausa: 'Ina neman gafarar Allah (sau 3). Ya Allah Kai ne Aminci kuma daga gare Ka aminci yake, Ka albarkatu Ya Ma\'abocin girma da karamci.',
    repeat: 1,
    reference: 'Sahih Muslim 591',
  },
  {
    id: 'ap2',
    category: 'After-Prayer Azkar',
    arabic: 'سُبْحَانَ اللَّهِ (٣٣) ، وَالْحَمْدُ لِلَّهِ (٣٣) ، وَاللَّهُ أَكْبَرُ (٣٣)',
    transliteration: 'SubhanAllah (33), Alhamdulillah (33), Allahu Akbar (33).',
    english: 'Glory be to Allah (33), all praise is for Allah (33), and Allah is the Greatest (33). Complete the 100th with La ilaha illallahu wahdahu la sharika lah.',
    hausa: 'Tsarki ya tabbata ga Allah (33), Godiya ta tabbata ga Allah (33), Allah ne Mafi girma (33).',
    repeat: 33,
    reference: 'Sahih Muslim 597',
  },
  {
    id: 'sl1',
    category: 'Before Sleeping',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allahumma amutu wa ahya.',
    english: 'In Your name, O Allah, I die and I live.',
    hausa: 'Da sunanKa Ya Allah nake mutuwa (bacci) kuma nake rayuwa.',
    repeat: 1,
    reference: 'Sahih al-Bukhari 6324',
  },
  {
    id: 'wk1',
    category: 'After Waking Up',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    transliteration: 'Alhamdulillahil-ladhi ahyana ba\'da ma amatana wa ilayhin-nushur.',
    english: 'All praise is for Allah who gave us life after having taken it from us and unto Him is the resurrection.',
    hausa: 'Godiya ta tabbata ga Allah Wanda Ya raya mu bayan Ya ɗauki ranmu (da bacci) kuma gare Shi ne tashi.',
    repeat: 1,
    reference: 'Sahih al-Bukhari 6312',
  },
  {
    id: 'em1',
    category: 'Entering the Mosque',
    arabic: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
    transliteration: 'Allahummaftah li abwaba rahmatik.',
    english: 'O Allah, open for me the doors of Your mercy.',
    hausa: 'Ya Allah Ka buɗe mini ƙofofin rahamarKa.',
    repeat: 1,
    reference: 'Sahih Muslim 713',
  },
  {
    id: 'lm1',
    category: 'Leaving the Mosque',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',
    transliteration: 'Allahumma inni as\'aluka min fadlik.',
    english: 'O Allah, I ask You from Your bounty.',
    hausa: 'Ya Allah ina roƙonKa daga falalarKa.',
    repeat: 1,
    reference: 'Sahih Muslim 713',
  },
  {
    id: 'be1',
    category: 'Before Eating',
    arabic: 'بِسْمِ اللَّهِ',
    transliteration: 'Bismillah.',
    english: 'In the name of Allah.',
    hausa: 'Da sunan Allah.',
    repeat: 1,
    reference: 'Sahih al-Bukhari 5376',
  },
  {
    id: 'ae1',
    category: 'After Eating',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
    transliteration: 'Alhamdulillahil-ladhi at\'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah.',
    english: 'All praise is for Allah who fed me this and provided it for me without any might nor power from myself.',
    hausa: 'Godiya ta tabbata ga Allah Wanda Ya ciyar da ni wannan kuma Ya azurta ni da shi ba tare da dabara ko ƙarfina ba.',
    repeat: 1,
    reference: 'Sunan Abu Dawud 4023',
  },
  {
    id: 'tr1',
    category: 'Travelling',
    arabic: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنقَلِبُونَ',
    transliteration: 'Subhanal-ladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila Rabbina lamunqalibun.',
    english: 'Glory to Him who has subjected this to us, and we could never have done it ourselves; indeed, to our Lord we will return.',
    hausa: 'Tsarki ya tabbata ga Wanda Ya hore mana wannan, ba mu kasance masu iya rinjayarsa ba, kuma lallai mu zuwa ga Ubangijinmu masu komawa ne.',
    repeat: 1,
    reference: 'Surah Az-Zukhruf 43:13-14 / Sahih Muslim 1342',
  },
  {
    id: 'eh1',
    category: 'Entering the House',
    arabic: 'بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى رَبِّنَا تَوَكَّلْنَا',
    transliteration: 'Bismillahi walajna, wa bismillahi kharajna, wa \'ala Rabbina tawakkalna.',
    english: 'In the name of Allah we enter, in the name of Allah we leave, and upon our Lord we rely.',
    hausa: 'Da sunan Allah muka shiga, da sunan Allah muka fita, kuma ga Ubangijinmu muka dogara.',
    repeat: 1,
    reference: 'Sunan Abu Dawud 5096',
  },
  {
    id: 'lh1',
    category: 'Leaving the House',
    arabic: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    transliteration: 'Bismillah, tawakkaltu \'alallah, wa la hawla wa la quwwata illa billah.',
    english: 'In the name of Allah, I place my trust in Allah, and there is no might nor power except with Allah.',
    hausa: 'Da sunan Allah, na dogara ga Allah, babu dabara babu ƙarfi sai da Allah.',
    repeat: 1,
    reference: 'Sunan Abu Dawud 5095',
  },
  {
    id: 'rq1',
    category: 'Protection & Ruqyah',
    arabic: 'اللَّهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَاسَ، اشْفِهِ وَأَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ',
    transliteration: 'Allahumma Rabban-nas, adhhibil-ba\'sa, ishfihi wa Antash-Shafi, la shifa\'a illa shifa\'uk.',
    english: 'O Allah, Lord of mankind, remove the harm and heal, for You are the Healer; there is no healing except Your healing.',
    hausa: 'Ya Allah Ubangijin mutane, Ka tafiyar da cuta, Ka warkar, Kai ne Mai warkarwa, babu waraka sai warakarKa.',
    repeat: 3,
    reference: 'Sahih al-Bukhari 5675',
  },
  {
    id: 'ds1',
    category: 'Daily Supplications',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina \'adhaban-nar.',
    english: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
    hausa: 'Ya Ubangijinmu Ka ba mu kyakkyawa a duniya da kyakkyawa a lahira, kuma Ka tsare mu daga azabar wuta.',
    repeat: 1,
    reference: 'Surah Al-Baqarah 2:201',
  },
];

export interface DailyInspirationItem {
  id: string;
  type: 'quran' | 'hadith';
  title: string;
  arabic: string;
  english: string;
  hausa: string;
  reference: string;
  explanation: string;
  grading?: string;
}

export const DAILY_QURAN_LIST: DailyInspirationItem[] = [
  {
    id: 'dq1',
    type: 'quran',
    title: 'Surah Al-Baqarah (2:183)',
    arabic: 'يَا أَيُّهَا الَّذِينَ آمَنُوا كُتِبَ عَلَيْكُمُ الصِّيَامُ كَمَا كُتِبَ عَلَى الَّذِينَ مِن قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُونَ',
    english: 'O you who have believed, decreed upon you is fasting as it was decreed upon those before you that you may become righteous.',
    hausa: 'Ya kũ waɗanda suka yi ĩmãni! An wajabta azumi a kanku kamar yadda aka wajabta shi a kan waɗanda ke gabãninku, tsammãninku ku yi taƙawa.',
    reference: 'Surah Al-Baqarah 2:183',
    explanation: 'Fasting trains the soul in God-consciousness (Taqwa), self-discipline, and empathy for those in need.',
  },
  {
    id: 'dq2',
    type: 'quran',
    title: 'Surah Ash-Sharh (94:5-6)',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    english: 'For indeed, with hardship [will be] ease. Indeed, with hardship [will be] ease.',
    hausa: 'To, lallai ne, tãre da tsanani akwai sauƙi. Lallai ne, tãre da tsanani akwai sauƙi.',
    reference: 'Surah Ash-Sharh 94:5-6',
    explanation: 'Allah repeats this reassurance twice: no single difficulty can overcome two promises of ease.',
  },
  {
    id: 'dq3',
    type: 'quran',
    title: 'Surah Ar-Ra\'d (13:28)',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    english: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    hausa: 'Ku saurãra! Da ambaton Allah zukãta ke samun natsuwa.',
    reference: 'Surah Ar-Ra\'d 13:28',
    explanation: 'True tranquility comes through consistent dhikr, Qur\'an recitation, and prayer.',
  },
];

export const DAILY_HADITH_LIST: DailyInspirationItem[] = [
  {
    id: 'dh1',
    type: 'hadith',
    title: 'Excellence of Teaching the Qur\'an',
    arabic: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    english: 'The best among you are those who learn the Qur\'an and teach it.',
    hausa: 'Mafi alheri a cikinku shi ne wanda ya koyi Alƙur\'ani kuma ya karantar da shi.',
    reference: 'Sahih al-Bukhari 5027',
    grading: 'Sahih (Authentic)',
    explanation: 'Learning and sharing the Book of Allah elevates a believer in both this life and the Hereafter.',
  },
  {
    id: 'dh2',
    type: 'hadith',
    title: 'Actions Are by Intentions',
    arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    english: 'Actions are but by intentions, and every person shall have only that which they intended.',
    hausa: 'Lallai ayyuka suna tare da niyya, kuma kowane mutum yana da abin da ya yi niyya.',
    reference: 'Sahih al-Bukhari 1',
    grading: 'Sahih (Authentic)',
    explanation: 'Sincerity of intention (Ikhlas) transforms everyday deeds into rewarded acts of worship.',
  },
  {
    id: 'dh3',
    type: 'hadith',
    title: 'Beneficial Knowledge Continues',
    arabic: 'إِذَا مَاتَ الإِنْسَانُ انْقَطَعَ عَمَلُهُ إِلاَّ مِنْ ثَلاَثٍ: صَدَقَةٍ جَارِيَةٍ، أَوْ عِلْمٍ يُنْتَفَعُ بِهِ، أَوْ وَلَدٍ صَالِحٍ يَدْعُو لَهُ',
    english: 'When a person dies, their deeds end except for three: ongoing charity, beneficial knowledge, or a righteous child who prays for them.',
    hausa: 'Idan mutum ya rasu ayyukansa sun yanke sai guda uku: sadaka mai gudana, ko ilimi mai amfani, ko ɗa nagari mai yi masa addu\'a.',
    reference: 'Sahih Muslim 1631',
    grading: 'Sahih (Authentic)',
    explanation: 'Investing in knowledge and charity leaves a lasting legacy beyond one\'s lifetime.',
  },
];

export const BOOK_CATEGORIES = [
  'All',
  'Aqeedah',
  'Tafsir',
  'Hadith',
  'Fiqh',
  'Tawheed',
  'Seerah',
  'Islamic History',
  'Islamic Inheritance',
  'Islamic Finance',
  'Dua & Azkar',
  'Arabic Language',
  'Islamic Education',
  'Women\'s Education',
  'Children\'s Education',
  'Islamic Manners',
  'Ramadan & Fasting',
  'Hajj & Umrah',
] as const;

export interface LibraryBookChapter {
  heading: string;
  content: string;
  arabicHeading?: string;
  arabicContent?: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  arabicTitle?: string;
  author: string;
  arabicAuthor?: string;
  category: string;
  language: 'Arabic' | 'Hausa' | 'English' | 'Arabic / English' | 'Arabic / Hausa';
  year: string;
  pages: number;
  license: string;
  attribution: string;
  summary: string;
  arabicSummary?: string;
  chapters: LibraryBookChapter[];
}

export const LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'arbaoon-nawawi',
    title: 'Al-Arba\'un an-Nawawiyyah (40 Hadith)',
    arabicTitle: 'الأربعون النووية',
    author: 'Imam Yahya ibn Sharaf an-Nawawi',
    arabicAuthor: 'الإمام يحيى بن شرف النووي رحمه الله',
    category: 'Hadith',
    language: 'Arabic / English',
    year: '13th Century CE',
    pages: 84,
    license: 'Public Domain (Classical Work)',
    attribution: 'Classical open Islamic heritage text',
    summary: 'Forty-two foundational prophetic traditions covering sincerity, Islam, Iman, Ihsan, halal/haram, and noble character.',
    arabicSummary: 'اثنان وأربعون حديثاً نبوياً جامعاً لأصول الدين في الإخلاص والإسلام والإيمان والإحسان والحلال والحرام وحسن الخلق.',
    chapters: [
      {
        heading: 'Hadith 1 — Sincerity of Intention',
        arabicHeading: 'الحديث الأول: إنما الأعمال بالنيات',
        arabicContent:
          'عَنْ أَمِيرِ المُؤْمِنِينَ أَبِي حَفْصٍ عُمَرَ بْنِ الخَطَّابِ رَضِيَ اللَّهُ عَنْهُ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ ﷺ يَقُولُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ فَهِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ، وَمَنْ كَانَتْ هِجْرَتُهُ لِدُنْيَا يُصِيبُهَا أَوْ امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ». (رواه البخاري ومسلم)',
        content: 'Umar ibn al-Khattab (RA) reported: I heard the Messenger of Allah (peace be upon him) say: "Actions are judged by intentions, and every person will be rewarded according to what they intended." Scholars emphasize that every student of knowledge should renew their intention to seek Allah\'s pleasure alone.',
      },
      {
        heading: 'Hadith 2 — Islam, Iman, and Ihsan',
        arabicHeading: 'الحديث الثاني: مراتب الدين (الإسلام والإيمان والإحسان)',
        arabicContent:
          'عَنْ عُمَرَ رَضِيَ اللَّهُ عَنْهُ أَيْضاً قَالَ: بَيْنَمَا نَحْنُ عِنْدَ رَسُولِ اللَّهِ ﷺ ذَاتَ يَوْمٍ إِذْ طَلَعَ عَلَيْنَا رَجُلٌ شَدِيدُ بَيَاضِ الثِّيَابِ، شَدِيدُ سَوَادِ الشَّعَرِ، فَقَالَ: يَا مُحَمَّدُ أَخْبِرْنِي عَنِ الإِسْلَامِ؟ فَقَالَ ﷺ: «الإِسْلَامُ أَنْ تَشْهَدَ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَنَّ مُحَمَّدًا رَسُولُ اللَّهِ، وَتُقِيمَ الصَّلَاةَ، وَتُؤْتِيَ الزَّكَاةَ، وَتَصُومَ رَمَضَانَ، وَتَحُجَّ البَيْتَ إِنِ اسْتَطَعْتَ إِلَيْهِ سَبِيلًا». قَالَ: فَأَخْبِرْنِي عَنِ الإِيمَانِ؟ قَالَ: «أَنْ تُؤْمِنَ بِاللَّهِ، وَمَلَائِكَتِهِ، وَكُتُبِهِ، وَرُسُلِهِ، وَاليَوْمِ الآخِرِ، وَتُؤْمِنَ بِالقَدَرِ خَيْرِهِ وَشَرِّهِ». قَالَ: فَأَخْبِرْنِي عَنِ الإِحْسَانِ؟ قَالَ: «أَنْ تَعْبُدَ اللَّهَ كَأَنَّكَ تَرَاهُ، فَإِنْ لَمْ تَكُنْ تَرَاهُ فَإِنَّهُ يَرَاكَ». (رواه مسلم)',
        content: 'The famous Hadith of Jibril outlines the three levels of the religion: Islam (five pillars), Iman (six articles of faith), and Ihsan (worshipping Allah as though you see Him, knowing that He sees you).',
      },
      {
        heading: 'Hadith 13 — Loving Good for Your Brother',
        arabicHeading: 'الحديث الثالث عشر: كمال الإيمان بمحبة الخير للأخ',
        arabicContent:
          'عَنْ أَبِي حَمْزَةَ أَنَسِ بْنِ مَالِكٍ رَضِيَ اللَّهُ عَنْهُ خَادِمِ رَسُولِ اللَّهِ ﷺ عَنِ النَّبِيِّ ﷺ قَالَ: «لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ». (رواه البخاري ومسلم)\nوهذا أصل عظيم في الأخوة الإسلامية والعدل والرحمة بين المسلمين.',
        content: '"None of you truly believes until he loves for his brother what he loves for himself." (Al-Bukhari and Muslim). This principle underpins brotherhood, fair dealing, and social harmony across the Ummah.',
      },
    ],
  },
  {
    id: 'hisnul-muslim',
    title: 'Fortress of the Muslim (Hisn al-Muslim)',
    arabicTitle: 'حِصْنُ الْمُسْلِمِ',
    author: 'Sheikh Sa\'id ibn Ali ibn Wahf al-Qahtani',
    arabicAuthor: 'الشيخ سعيد بن علي بن وهف القحطاني رحمه الله',
    category: 'Dua & Azkar',
    language: 'Arabic / English',
    year: '1989',
    pages: 196,
    license: 'Openly Distributed Educational Text',
    attribution: 'Authenticated prophetic supplications collection',
    summary: 'A pocket companion of authentic daily supplications from the Qur\'an and Sunnah for morning, evening, travel, prayer, and distress.',
    arabicSummary: 'مجموعة مختارة من الأذكار والأدعية الصحيحة الثابتة من الكتاب والسنة للصباح والمساء والصلاة والسفر والحفظ.',
    chapters: [
      {
        heading: 'Importance of Daily Remembrance',
        arabicHeading: 'فضل الذكر اليومي والتحصن به',
        arabicContent:
          'قَالَ اللَّهُ تَعَالَى: ﴿فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ﴾ [البقرة: 152].\nوَمِنْ أَذْكَارِ الصَّبَاحِ وَالمَسَاءِ الثَّابِتَةِ: «بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ العَلِيمُ» (ثَلَاثَ مَرَّاتٍ).\n«اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ».',
        content: 'Consistent morning and evening Azkar serve as spiritual protection, peace for the heart, and steady connection with Allah throughout everyday work and study.',
      },
      {
        heading: 'Etiquettes of Making Du\'a',
        arabicHeading: 'آداب الدعاء وأسباب الإجابة',
        arabicContent:
          'مِنْ آدَابِ الدُّعَاءِ: الإِخْلَاصُ لِلَّهِ تَعَالَى، وَالبَدْءُ بِحَمْدِهِ وَالثَّنَاءِ عَلَيْهِ وَالصَّلَاةِ عَلَى النَّبِيِّ ﷺ، وَسُؤَالُ اللَّهِ بِأَسْمَائِهِ الحُسْنَى وَصِفَاتِهِ العُلَا، وَحُضُورُ القَلْبِ وَاليَقِينُ بِالإِجَابَةِ، مَعَ تَحَرِّي المَطْعَمِ الحَلَالِ وَعَدَمِ اسْتِعْجَالِ الإِجَابَةِ.\nقَالَ ﷺ: «إِنَّ رَبَّكُمْ تَبَارَكَ وَتَعَالَى حَيِيٌّ كَرِيمٌ، يَسْتَحْيِي مِنْ عَبْدِهِ إِذَا رَفَعَ يَدَيْهِ إِلَيْهِ أَنْ يَرُدَّهُمَا صِفْراً».',
        content: 'Begin with praise of Allah and salutations upon the Prophet (peace be upon him), raise the hands with humility, invoke Allah by His Beautiful Names, and remain patient and certain in His wisdom.',
      },
    ],
  },
  {
    id: 'kitab-faraid-primer',
    title: 'Primer on Ilm al-Fara\'id (Islamic Inheritance)',
    arabicTitle: 'مُقَدِّمَةٌ فِي عِلْمِ الْفَرَائِضِ وَالْمَوَارِيثِ',
    author: 'UMMAH CONNECT Research Board',
    arabicAuthor: 'هيئة البحث الشرعي — منصة تواصل الأمة',
    category: 'Islamic Inheritance',
    language: 'Arabic',
    year: '2026',
    pages: 64,
    license: 'CC BY-NC 4.0 (Educational)',
    attribution: 'Compiled from Surah An-Nisa 4:11-12, 4:176 and classical manuals',
    summary: 'Step-by-step introduction to estate deductions, fixed shares (Ashab al-Furud), residuaries (Asabah), Hijab, Awl, and Radd.',
    arabicSummary: 'مدخل ميسر إلى الحقوق المتعلقة بالتركة، وأصحاب الفروض، والتعصيب، والحجب، والعول، والرد وفق آيات المواريث.',
    chapters: [
      {
        heading: 'Order of Rights Against an Estate',
        arabicHeading: 'الحقوق المتعلقة بالتركة بالترتيب',
        arabicContent:
          'إِذَا مَاتَ المُسْلِمُ بُدِئَ مِن تَرِكَتِهِ بِمَا يَلِي عَلَى التَّرْتِيبِ:\n١. مُؤْنَةُ التَّجْهِيزِ وَالتَّكْفِينِ وَالدَّفْنِ بِالمَعْرُوفِ مِن غَيْرِ إِسْرَافٍ وَلَا تَقْتِيرٍ.\n٢. قَضَاءُ الدُّيُونِ الثَّابِتَةِ فِي ذِمَّتِهِ، سَوَاءٌ كَانَتْ حُقُوقاً لِلَّهِ كَالزَّكَاةِ أَمْ حُقُوقاً لِلْعِبَادِ.\n٣. تَنْفِيذُ الوَصِيَّةِ الصَّحِيحَةِ فِي حُدُودِ الثُّلُثِ فَأَقَلَّ لِغَيْرِ وَارِثٍ.\n٤. تَقْسِيمُ صَافِي التَّرِكَةِ بَيْنَ الوَرَثَةِ المُسْتَحِقِّينَ مِن أَصْحَابِ الفُرُوضِ وَالعَصَبَاتِ.',
        content: '1. Funeral and burial expenses (reasonable custom).\n2. Outstanding debts (both rights of Allah such as unpaid Zakat and rights of people).\n3. Valid Islamic will (Wasiyyah) up to one-third of the remaining estate for non-heirs.\n4. Distribution of the net estate among rightful Qur\'anic and residuary heirs.',
      },
      {
        heading: 'Key Qur\'anic Verses',
        arabicHeading: 'آيات المواريث في سورة النساء',
        arabicContent:
          'قَامَ عِلْمُ الفَرَائِضِ عَلَى الآيَاتِ المُحْكَمَاتِ فِي سُورَةِ النِّسَاءِ:\n• الآية ١١: ﴿يُوصِيكُمُ اللَّهُ فِي أَوْلَادِكُمْ ۖ لِلذَّكَرِ مِثْلُ حَظِّ الْأُنثَيَيْنِ...﴾ فِي بَيَانِ مِيرَاثِ الأَوْلَادِ وَالأَبَوَيْنِ.\n• الآية ١٢: ﴿وَلَكُمْ نِصْفُ مَا تَرَكَ أَزْوَاجُكُمْ...﴾ فِي بَيَانِ مِيرَاثِ الزَّوْجَيْنِ وَالإِخْوَةِ لِأُمٍّ.\n• الآية ١٧٦: ﴿يَسْتَفْتُونَكَ قُلِ اللَّهُ يُفْتِيكُمْ فِي الْكَلَالَةِ...﴾ فِي بَيَانِ مِيرَاثِ الإِخْوَةِ الأَشِقَّاءِ وَلِأَبٍ.',
        content: 'Allah commands the exact fractions in Surah An-Nisa 4:11 (children and parents), 4:12 (spouses and maternal siblings), and 4:176 (Kalalah — full and paternal siblings).',
      },
    ],
  },
  {
    id: 'riyad-us-saliheen',
    title: 'Riyad as-Salihin (Gardens of the Righteous)',
    arabicTitle: 'رِيَاضُ الصَّالِحِينَ',
    author: 'Imam Yahya ibn Sharaf an-Nawawi',
    arabicAuthor: 'الإمام يحيى بن شرف النووي رحمه الله',
    category: 'Islamic Manners',
    language: 'Arabic / English',
    year: '13th Century CE',
    pages: 480,
    license: 'Public Domain (Classical Work)',
    attribution: 'Classical Sunnah ethics compilation',
    summary: 'A timeless curriculum of prophetic verses and hadiths on truthfulness, patience, mercy, honoring parents, and community service.',
    arabicSummary: 'كتاب جامع في الأخلاق والآداب والرقائق من صحيح الآيات والأحاديث في الصدق والصبر وبر الوالدين والإحسان للناس.',
    chapters: [
      {
        heading: 'Chapter on Patience (Sabr)',
        arabicHeading: 'باب الصبر',
        arabicContent:
          'قَالَ اللَّهُ تَعَالَى: ﴿يَا أَيُّهَا الَّذِينَ آمَنُوا اصْبِرُوا وَصَابِرُوا﴾ [آل عمران: 200]، وَقَالَ: ﴿إِنَّمَا يُوَفَّى الصَّابِرُونَ أَجْرَهُم بِغَيْرِ حِسَابٍ﴾ [الزمر: 10].\nوَالصَّبْرُ ثَلَاثَةُ أَنْوَاعٍ: صَبْرٌ عَلَى طَاعَةِ اللَّهِ، وَصَبْرٌ عَنْ مَعَاصِي اللَّهِ، وَصَبْرٌ عَلَى أَقْدَارِ اللَّهِ المُؤْلِمَةِ.',
        content: 'Patience has three dimensions recognized by scholars: patience in fulfilling obedience to Allah, patience in refraining from what He prohibited, and patience during trials and decrees.',
      },
      {
        heading: 'Chapter on Honoring Parents',
        arabicHeading: 'باب بر الوالدين وصلة الرحم',
        arabicContent:
          'قَالَ اللَّهُ تَعَالَى: ﴿وَقَضَىٰ رَبُّكَ أَلَّا تَعْبُدُوا إِلَّا إِيَّاهُ وَبِالْوَالِدَيْنِ إِحْسَانًا﴾ [الإسراء: 23].\nوَقَالَ رَسُولُ اللَّهِ ﷺ لِمَن سَأَلَهُ: أَيُّ العَمَلِ أَحَبُّ إِلَى اللَّهِ؟ قَالَ: «الصَّلَاةُ عَلَى وَقْتِهَا». قَالَ: ثُمَّ أَيٌّ؟ قَالَ: «بِرُّ الوَالِدَيْنِ». (متفق عليه)',
        content: 'Qur\'an 17:23 joins kindness to parents directly with worshipping Allah alone, teaching gentle speech, gratitude, and lifelong service.',
      },
    ],
  },
  {
    id: 'zakat-fiqh-guide',
    title: 'Practical Guide to Zakat & Modern Wealth',
    arabicTitle: 'الدَّلِيلُ الْعَمَلِيُّ لِفِقْهِ الزَّكَاةِ',
    author: 'UMMAH CONNECT Islamic Finance Desk',
    arabicAuthor: 'قسم الاقتصاد والفقه المالي — منصة تواصل الأمة',
    category: 'Islamic Finance',
    language: 'Arabic',
    year: '2026',
    pages: 52,
    license: 'CC BY-NC 4.0 (Educational)',
    attribution: 'Based on Qur\'an 9:60, authentic Sunnah, and classical Fiqh',
    summary: 'Clear explanation of Nisab (gold vs. silver), Hawl, cash, business merchandise, shares, agricultural Ushr, and livestock Zakat.',
    arabicSummary: 'شرح ميسر للنصاب (الذهب والفضة)، والحول، وزكاة النقدين وعروض التجارة والأسهم والزروع والثمار والأنعام.',
    chapters: [
      {
        heading: 'The Eight Eligible Recipients (Surah At-Tawbah 9:60)',
        arabicHeading: 'مصارف الزكاة الثمانية',
        arabicContent:
          'قَالَ اللَّهُ تَعَالَى: ﴿إِنَّمَا الصَّدَقَاتُ لِلْفُقَرَاءِ وَالْمَسَاكِينِ وَالْعَامِلِينَ عَلَيْهَا وَالْمُؤَلَّفَةِ قُلُوبُهُمْ وَفِي الرِّقَابِ وَالْغَارِمِينَ وَفِي سَبِيلِ اللَّهِ وَابْنِ السَّبِيلِ ۖ فَرِيضَةً مِّنَ اللَّهِ ۗ وَاللَّهُ عَلِيمٌ حَكِيمٌ﴾ [التوبة: 60].\nوَمِقْدَارُ الزَّكَاةِ فِي النَّقْدِ وَالذَّهَبِ وَالفِضَّةِ وَعُرُوضِ التِّجَارَةِ هُوَ رُبُعُ العُشْرِ (٢.٥٪) إِذَا بَلَغَ المَالُ النِّصَابَ وَحَالَ عَلَيْهِ الحَوْلُ القَمَرِيُّ.',
        content: 'Zakat is distributed solely to the eight categories specified by Allah: the poor (Fuqara), the needy (Masakin), Zakat administrators, those whose hearts are to be reconciled, freeing captives, those in debt, in the path of Allah, and the stranded traveler.',
      },
    ],
  },
  {
    id: 'usul-ath-thalatha',
    title: 'The Three Fundamental Principles',
    arabicTitle: 'الْأُصُولُ الثَّلَاثَةُ وَأَدِلَّتُهَا',
    author: 'Imam Muhammad ibn Abd al-Wahhab',
    arabicAuthor: 'الإمام محمد بن عبد الوهاب رحمه الله',
    category: 'Tawheed',
    language: 'Arabic / Hausa',
    year: '18th Century CE',
    pages: 48,
    license: 'Public Domain (Classical Work)',
    attribution: 'Foundational Aqeedah primer',
    summary: 'Concise study text explaining knowledge of Allah, knowledge of Islam with proofs, and knowledge of Prophet Muhammad (peace be upon him).',
    arabicSummary: 'متن مختصر مؤصل بالأدلة في معرفة العبد ربه، ودينه الإسلام، ونبيه محمداً صلى الله عليه وسلم.',
    chapters: [
      {
        heading: 'The Four Matters Every Muslim Learns',
        arabicHeading: 'المسائل الأربع الواجب تعلمها',
        arabicContent:
          'اعْلَمْ رَحِمَكَ اللَّهُ أَنَّهُ يَجِبُ عَلَيْنَا تَعَلُّمُ أَرْبَعِ مَسَائِلَ:\nالأُولَى: العِلْمُ، وَهُوَ مَعْرِفَةُ اللَّهِ، وَمَعْرِفَةُ نَبِيِّهِ، وَمَعْرِفَةُ دِينِ الإِسْلَامِ بِالأَدِلَّةِ.\nالثَّانِيَةُ: العَمَلُ بِهِ.\nالثَّالِثَةُ: الدَّعْوَةُ إِلَيْهِ.\nالرَّابِعَةُ: الصَّبْرُ عَلَى الأَذَى فِيهِ.\nوَالدَّلِيلُ قَوْلُهُ تَعَالَى: ﴿وَالْعَصْرِ ۝ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ ۝ إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ﴾.',
        content: '1. Knowledge (knowing Allah, His Prophet, and the religion of Islam with evidence).\n2. Acting upon that knowledge.\n3. Calling others to it with wisdom.\n4. Patience in the face of hardship while calling to truth.',
      },
    ],
  },
  {
    id: 'ar-rahiq-summary',
    title: 'Highlights of the Prophetic Seerah',
    arabicTitle: 'مُقْتَطَفَاتٌ مِنَ السِّيرَةِ النَّبَوِيَّةِ',
    author: 'Open Heritage Curriculum',
    arabicAuthor: 'منهج التراث الإسلامي المفتوح',
    category: 'Seerah',
    language: 'Arabic',
    year: '2026',
    pages: 112,
    license: 'CC BY-NC 4.0',
    attribution: 'Summarized from verified Seerah sources',
    summary: 'Key milestones from Makkah to Madinah: revelation, steadfastness, the Hijrah, brotherhood of Muhajirin and Ansar, and the Farewell Sermon.',
    arabicSummary: 'أبرز محطات السيرة من مكة إلى المدينة: البعثة، والثبات، والهجرة، والمؤاخاة بين المهاجرين والأنصار، وحجة الوداع.',
    chapters: [
      {
        heading: 'The Brotherhood in Madinah',
        arabicHeading: 'بناء المسجد والمؤاخاة في المدينة المنورة',
        arabicContent:
          'لَمَّا قَدِمَ النَّبِيُّ ﷺ المَدِينَةَ المُنَوَّرَةَ أَسَّسَ مَسْجِدَهُ الشَّرِيفَ لِيَكُونَ مَرْكَزَ العِبَادَةِ وَالعِلْمِ وَتَرْبِيَةِ الأُمَّةِ، ثُمَّ آخَى بَيْنَ المُهَاجِرِينَ وَالأَنْصَارِ عَلَى الحَقِّ وَالمُوَاسَاةِ، فَجَسَّدَ أَرْقَى صُوَرِ التَّكَافُلِ وَالمَحَبَّةِ الإِيمَانِيَّةِ.',
        content: 'Upon arriving in Madinah, the Prophet (peace be upon him) established the mosque as the heart of the community and paired every emigrant with a helper, modeling compassion and economic solidarity.',
      },
    ],
  },
  {
    id: 'ramadan-guide-ng',
    title: 'Ramadan & Fasting Essentials (Hausa / English)',
    arabicTitle: 'أَحْكَامُ الصِّيَامِ وَرَمَضَانَ',
    author: 'UMMAH CONNECT Education Desk',
    arabicAuthor: 'قسم التعليم الشرعي — منصة تواصل الأمة',
    category: 'Ramadan & Fasting',
    language: 'Arabic / Hausa',
    year: '2026',
    pages: 40,
    license: 'CC BY-NC 4.0',
    attribution: 'Compiled from authentic Hadith and Maliki/Majority Fiqh notes',
    summary: 'Essential rules of fasting, Suhoor, Iftar, Laylatul Qadr, Zakat al-Fitr, and the six voluntary fasts of Shawwal.',
    arabicSummary: 'أحكام الصيام الأساسية، وآداب السحور والفطر، وليلة القدر، وزكاة الفطر، وصيام الست من شوال.',
    chapters: [
      {
        heading: 'Pillars and Etiquettes of Fasting',
        arabicHeading: 'أركان الصيام وآدابه المستحبة',
        arabicContent:
          'يَقُومُ الصِّيَامُ عَلَى رُكْنَيْنِ: النِّيَّةُ، وَالإِمْسَاكُ عَنِ المُفَطِّرَاتِ مِن طُلُوعِ الفَجْرِ الصَّادِقِ إِلَى غُرُوبِ الشَّمْسِ.\nوَمِنْ سُنَنِ الصِّيَامِ: تَأْخِيرُ السُّحُورِ، وَتَعْجِيلُ الفِطْرِ عَلَى رُطَبٍ أَوْ تَمْرٍ أَوْ مَاءٍ، وَحِفْظُ اللِّسَانِ وَالجَوَارِحِ، وَالإِكْثَارُ مِن تِلَاوَةِ القُرْآنِ وَالصَّدَقَةِ، وَالاجْتِهَادُ فِي العَشْرِ الأَوَاخِرِ التِمَاساً لِلَيْلَةِ القَدْرِ.',
        content: 'Fast with sincere intention from Fajr to Maghrib. Delay Suhoor, hasten Iftar with dates or water, guard the tongue, increase charity, and devote the final ten nights to prayer and Qur\'an.',
      },
    ],
  },
  {
    id: 'hajj-umrah-manual',
    title: 'Step-by-Step Hajj & Umrah Companion',
    arabicTitle: 'مَنَاسِكُ الْحَجِّ وَالْعُمْرَةِ خُطْوَةً بِخُطْوَةٍ',
    author: 'UMMAH CONNECT Education Desk',
    arabicAuthor: 'قسم التعليم الشرعي — منصة تواصل الأمة',
    category: 'Hajj & Umrah',
    language: 'Arabic',
    year: '2026',
    pages: 58,
    license: 'CC BY-NC 4.0',
    attribution: 'Verified pilgrim ritual guide',
    summary: 'Clear sequence covering Ihram, Talbiyah, Tawaf, Sa\'i, Mina, Arafah, Muzdalifah, Jamarat, and Tawaf al-Ifadah.',
    arabicSummary: 'دليل مبسط لترتيب المناسك: الإحرام والتلبية والطواف والسعي ومنى وعرفة ومزدلفة ورمي الجمرات وطواف الإفاضة.',
    chapters: [
      {
        heading: 'Day of Arafah (9th Dhul Hijjah)',
        arabicHeading: 'الوقوف بعرفة — يوم التاسع من ذي الحجة',
        arabicContent:
          'قَالَ النَّبِيُّ ﷺ: «الحَجُّ عَرَفَةُ». وَالوُقُوفُ بِعَرَفَةَ أَعْظَمُ أَرْكَانِ الحَجِّ، يُسْتَحَبُّ فِيهِ التَّفَرُّغُ لِلدُّعَاءِ وَالذِّكْرِ وَالاسْتِغْفَارِ وَالتَّلْبِيَةِ مِن بَعْدِ صَلَاةِ الظُّهْرِ حَتَّى غُرُوبِ الشَّمْسِ، وَيُسَنُّ صِيَامُهُ لِغَيْرِ الحَاجِّ.',
        content: 'Standing at Arafah is the pinnacle of Hajj. Dedicate the day from Dhuhr to Maghrib to heartfelt supplication, remembrance, and seeking forgiveness.',
      },
    ],
  },
  {
    id: 'tajweed-basics',
    title: 'Introduction to Tajweed & Makharij',
    arabicTitle: 'مُقَدِّمَةٌ فِي عِلْمِ التَّجْوِيدِ وَالْمَخَارِجِ',
    author: 'Open Qur\'anic Education Series',
    arabicAuthor: 'سلسلة التعليم القرآني المفتوح',
    category: 'Arabic Language',
    language: 'Arabic / English',
    year: '2026',
    pages: 72,
    license: 'CC BY-NC 4.0',
    attribution: 'Open Tajweed reference notes',
    summary: 'Articulation points of Arabic letters, Noon Sakinah & Tanween rules, Madd elongations, Ghunnah, and Qalqalah.',
    arabicSummary: 'مخارج الحروف العربية وأحكام النون الساكنة والتنوين والمدود والغنة والقلقلة بأسلوب ميسر للمبتدئين.',
    chapters: [
      {
        heading: 'Qalqalah Letters (ق ط ب ج د)',
        arabicHeading: 'حروف القلقلة (قطب جد)',
        arabicContent:
          'القَلْقَلَةُ هِيَ اضْطِرَابُ الحَرْفِ فِي مَخْرَجِهِ عِنْدَ النُّطْقِ بِهِ سَاكِناً حَتَّى يُسْمَعَ لَهُ نَبْرَةٌ قَوِيَّةٌ، وَحُرُوفُهَا خَمْسَةٌ يَجْمَعُهَا قَوْلُهُمْ: «قُطْبُ جَدٍّ» (ق، ط، ب، ج، د).',
        content: 'Remembered by the phrase "Qutb Jad" (قطب جد). When any of these five letters bears a sukoon, pronounce it with a crisp echoing bounce without adding a vowel sound.',
      },
      {
        heading: 'Noon Sakinah & Tanween',
        arabicHeading: 'أحكام النون الساكنة والتنوين',
        arabicContent:
          'لِلنُّونِ السَّاكِنَةِ وَالتَّنْوِينِ أَرْبَعَةُ أَحْكَامٍ:\n١. الإِظْهَارُ الحَلْقِيُّ: عِنْدَ حُرُوفِ الحَلْقِ السِّتَّةِ (ء، هـ، ع، ح، غ، خ).\n٢. الإِدْغَامُ: عِنْدَ حُرُوفِ (يَرْمَلُونَ)، وَيَنْقَسِمُ إِلَى بِغُنَّةٍ (يَنْمُو) وَبِغَيْرِ غُنَّةٍ (ل، ر).\n٣. الإِقْلَابُ: عِنْدَ حَرْفِ البَاءِ (ب) فَتُقْلَبُ مِيماً مُخْفَاةً بِغُنَّةٍ.\n٤. الإِخْفَاءُ الحَقِيقِيُّ: عِنْدَ بَاقِي الحُرُوفِ الخَمْسَةَ عَشَرَ مَعَ الغُنَّةِ.',
        content: 'Four core rules govern Noon Sakinah and Tanween: Izhar (clear pronunciation), Idgham (merging), Iqlab (converting to Meem before Ba), and Ikhfa (concealing with Ghunnah).',
      },
    ],
  },
];

export const ISLAMIC_OCCASIONS = [
  { name: 'Islamic New Year (1st Muharram)', month: 1, day: 1, note: 'Beginning of the Hijri calendar year.' },
  { name: 'Day of Ashura (10th Muharram)', month: 1, day: 10, note: 'Recommended voluntary fast (plus 9th Muharram).' },
  { name: 'Rajab (Sacred Month)', month: 7, day: 1, note: 'One of the four sacred months in Islam.' },
  { name: 'Start of Ramadan', month: 9, day: 1, note: 'Month of obligatory fasting and revelation of the Qur\'an.' },
  { name: 'Laylatul Qadr (Last 10 Nights)', month: 9, day: 27, note: 'Better than a thousand months — sought on odd nights.' },
  { name: 'Eid al-Fitr', month: 10, day: 1, note: 'Festival celebrating the completion of Ramadan.' },
  { name: 'Six Days of Shawwal', month: 10, day: 2, note: 'Fast any 6 days in Shawwal for the reward of fasting a year.' },
  { name: 'Day of Arafah (9th Dhul Hijjah)', month: 12, day: 9, note: 'Voluntary fast expiating sins of the previous and coming year.' },
  { name: 'Eid al-Adha', month: 12, day: 10, note: 'Festival of Sacrifice concluding the Hajj pilgrimage.' },
];
