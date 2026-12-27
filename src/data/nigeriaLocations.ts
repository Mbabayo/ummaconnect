export interface NigerianTown {
  name: string;
  lga: string;
  lat: number;
  lng: number;
}

export interface NigerianState {
  state: string;
  zone: string;
  towns: NigerianTown[];
}

export const NIGERIA_LOCATIONS: NigerianState[] = [
  {
    state: 'FCT Abuja',
    zone: 'North Central',
    towns: [
      { name: 'Abuja (Central Area)', lga: 'AMAC', lat: 9.0765, lng: 7.3986 },
      { name: 'Wuse / Maitama', lga: 'AMAC', lat: 9.0723, lng: 7.4913 },
      { name: 'Garki', lga: 'AMAC', lat: 9.0352, lng: 7.4863 },
      { name: 'Gwarinpa', lga: 'AMAC', lat: 9.1099, lng: 7.4042 },
      { name: 'Gwagwalada', lga: 'Gwagwalada', lat: 8.9434, lng: 7.0816 },
      { name: 'Kuje', lga: 'Kuje', lat: 8.8795, lng: 7.2275 },
      { name: 'Bwari', lga: 'Bwari', lat: 9.2833, lng: 7.3833 },
      { name: 'Abaji', lga: 'Abaji', lat: 8.4748, lng: 6.9445 },
      { name: 'Kwali', lga: 'Kwali', lat: 8.8835, lng: 7.0186 },
    ],
  },
  {
    state: 'Kano',
    zone: 'North West',
    towns: [
      { name: 'Kano City', lga: 'Kano Municipal', lat: 12.0022, lng: 8.5920 },
      { name: 'Dala', lga: 'Dala', lat: 12.0124, lng: 8.5082 },
      { name: 'Nasarawa', lga: 'Nasarawa', lat: 11.9833, lng: 8.5500 },
      { name: 'Gwale', lga: 'Gwale', lat: 11.9765, lng: 8.5142 },
      { name: 'Fagge', lga: 'Fagge', lat: 12.0056, lng: 8.5322 },
      { name: 'Wudil', lga: 'Wudil', lat: 11.8094, lng: 8.8442 },
      { name: 'Bichi', lga: 'Bichi', lat: 12.2339, lng: 8.2406 },
      { name: 'Rano', lga: 'Rano', lat: 11.5568, lng: 8.5806 },
      { name: 'Gaya', lga: 'Gaya', lat: 11.8606, lng: 9.0027 },
      { name: 'Dawakin Kudu', lga: 'Dawakin Kudu', lat: 11.8350, lng: 8.5980 },
      { name: 'Kura', lga: 'Kura', lat: 11.7720, lng: 8.4260 },
    ],
  },
  {
    state: 'Kaduna',
    zone: 'North West',
    towns: [
      { name: 'Kaduna', lga: 'Kaduna North', lat: 10.5105, lng: 7.4165 },
      { name: 'Zaria', lga: 'Zaria', lat: 11.0855, lng: 7.7199 },
      { name: 'Sabon Gari', lga: 'Sabon Gari', lat: 11.1113, lng: 7.7227 },
      { name: 'Kafanchan', lga: 'Jema\'a', lat: 9.5833, lng: 8.3000 },
      { name: 'Soba', lga: 'Soba', lat: 10.9813, lng: 8.0575 },
      { name: 'Kagoro', lga: 'Kaura', lat: 9.6000, lng: 8.3833 },
      { name: 'Birnin Gwari', lga: 'Birnin Gwari', lat: 10.6637, lng: 6.5400 },
      { name: 'Makarfi', lga: 'Makarfi', lat: 11.3770, lng: 7.8800 },
      { name: 'Ikara', lga: 'Ikara', lat: 11.1750, lng: 8.2250 },
    ],
  },
  {
    state: 'Lagos',
    zone: 'South West',
    towns: [
      { name: 'Ikeja', lga: 'Ikeja', lat: 6.6018, lng: 3.3515 },
      { name: 'Lagos Island', lga: 'Lagos Island', lat: 6.4549, lng: 3.4246 },
      { name: 'Surulere', lga: 'Surulere', lat: 6.5000, lng: 3.3500 },
      { name: 'Lekki', lga: 'Eti-Osa', lat: 6.4698, lng: 3.5852 },
      { name: 'Ikorodu', lga: 'Ikorodu', lat: 6.6194, lng: 3.5105 },
      { name: 'Epe', lga: 'Epe', lat: 6.5841, lng: 3.9834 },
      { name: 'Badagry', lga: 'Badagry', lat: 6.4316, lng: 2.8876 },
      { name: 'Alimosho', lga: 'Alimosho', lat: 6.6169, lng: 3.2557 },
      { name: 'Agege', lga: 'Agege', lat: 6.6156, lng: 3.3238 },
      { name: 'Mushin', lga: 'Mushin', lat: 6.5273, lng: 3.3414 },
    ],
  },
  {
    state: 'Katsina',
    zone: 'North West',
    towns: [
      { name: 'Katsina', lga: 'Katsina', lat: 12.9908, lng: 7.6018 },
      { name: 'Daura', lga: 'Daura', lat: 13.0359, lng: 8.3167 },
      { name: 'Funtua', lga: 'Funtua', lat: 11.5235, lng: 7.3117 },
      { name: 'Malumfashi', lga: 'Malumfashi', lat: 11.7893, lng: 7.6206 },
      { name: 'Dutsin-Ma', lga: 'Dutsin-Ma', lat: 12.4539, lng: 7.4972 },
      { name: 'Kankia', lga: 'Kankia', lat: 12.5484, lng: 7.8226 },
      { name: 'Bakori', lga: 'Bakori', lat: 11.5567, lng: 7.4242 },
    ],
  },
  {
    state: 'Sokoto',
    zone: 'North West',
    towns: [
      { name: 'Sokoto', lga: 'Sokoto North', lat: 13.0059, lng: 5.2476 },
      { name: 'Wamako', lga: 'Wamako', lat: 13.0369, lng: 5.1977 },
      { name: 'Tambuwal', lga: 'Tambuwal', lat: 12.4050, lng: 4.6461 },
      { name: 'Gwadabawa', lga: 'Gwadabawa', lat: 13.3582, lng: 5.2381 },
      { name: 'Illela', lga: 'Illela', lat: 13.7306, lng: 5.2977 },
      { name: 'Bodinga', lga: 'Bodinga', lat: 12.8469, lng: 5.1519 },
    ],
  },
  {
    state: 'Borno',
    zone: 'North East',
    towns: [
      { name: 'Maiduguri', lga: 'Maiduguri', lat: 11.8311, lng: 13.1510 },
      { name: 'Biu', lga: 'Biu', lat: 10.6129, lng: 12.1946 },
      { name: 'Bama', lga: 'Bama', lat: 11.5221, lng: 13.6856 },
      { name: 'Dikwa', lga: 'Dikwa', lat: 12.0361, lng: 13.9182 },
      { name: 'Monguno', lga: 'Monguno', lat: 12.6706, lng: 13.6122 },
      { name: 'Konduga', lga: 'Konduga', lat: 11.6533, lng: 13.4179 },
    ],
  },
  {
    state: 'Bauchi',
    zone: 'North East',
    towns: [
      { name: 'Bauchi', lga: 'Bauchi', lat: 10.3158, lng: 9.8442 },
      { name: 'Azare', lga: 'Katagum', lat: 11.6748, lng: 10.1907 },
      { name: 'Misau', lga: 'Misau', lat: 11.3137, lng: 10.4666 },
      { name: 'Jama\'are', lga: 'Jama\'are', lat: 11.6698, lng: 9.9280 },
      { name: 'Ningi', lga: 'Ningi', lat: 11.0784, lng: 9.5683 },
      { name: 'Tafawa Balewa', lga: 'Tafawa Balewa', lat: 9.7568, lng: 9.5553 },
    ],
  },
  {
    state: 'Jigawa',
    zone: 'North West',
    towns: [
      { name: 'Dutse', lga: 'Dutse', lat: 11.7592, lng: 9.3390 },
      { name: 'Hadejia', lga: 'Hadejia', lat: 12.4535, lng: 10.0412 },
      { name: 'Gumel', lga: 'Gumel', lat: 12.6269, lng: 9.3881 },
      { name: 'Kazaure', lga: 'Kazaure', lat: 12.6485, lng: 8.4118 },
      { name: 'Birnin Kudu', lga: 'Birnin Kudu', lat: 11.4521, lng: 9.4786 },
      { name: 'Ringim', lga: 'Ringim', lat: 12.1514, lng: 9.1622 },
    ],
  },
  {
    state: 'Zamfara',
    zone: 'North West',
    towns: [
      { name: 'Gusau', lga: 'Gusau', lat: 12.1628, lng: 6.6745 },
      { name: 'Kaura Namoda', lga: 'Kaura Namoda', lat: 12.5937, lng: 6.5865 },
      { name: 'Talata Mafara', lga: 'Talata Mafara', lat: 12.5684, lng: 6.0622 },
      { name: 'Anka', lga: 'Anka', lat: 12.1135, lng: 5.9268 },
      { name: 'Tsafe', lga: 'Tsafe', lat: 11.9578, lng: 6.9208 },
    ],
  },
  {
    state: 'Kebbi',
    zone: 'North West',
    towns: [
      { name: 'Birnin Kebbi', lga: 'Birnin Kebbi', lat: 12.4539, lng: 4.1975 },
      { name: 'Argungu', lga: 'Argungu', lat: 12.7448, lng: 4.5251 },
      { name: 'Yauri', lga: 'Yauri', lat: 10.8389, lng: 4.7497 },
      { name: 'Zuru', lga: 'Zuru', lat: 11.4352, lng: 5.2349 },
      { name: 'Jega', lga: 'Jega', lat: 12.2234, lng: 4.3797 },
    ],
  },
  {
    state: 'Yobe',
    zone: 'North East',
    towns: [
      { name: 'Damaturu', lga: 'Damaturu', lat: 11.7470, lng: 11.9608 },
      { name: 'Potiskum', lga: 'Potiskum', lat: 11.7139, lng: 11.0811 },
      { name: 'Gashua', lga: 'Bade', lat: 12.8740, lng: 11.0406 },
      { name: 'Nguru', lga: 'Nguru', lat: 12.8769, lng: 10.4554 },
      { name: 'Geidam', lga: 'Geidam', lat: 12.8970, lng: 11.9304 },
    ],
  },
  {
    state: 'Gombe',
    zone: 'North East',
    towns: [
      { name: 'Gombe', lga: 'Gombe', lat: 10.2897, lng: 11.1673 },
      { name: 'Kumo', lga: 'Akko', lat: 10.0481, lng: 11.2106 },
      { name: 'Billiri', lga: 'Billiri', lat: 9.8648, lng: 11.2251 },
      { name: 'Bajoga', lga: 'Funakaye', lat: 10.8506, lng: 11.4317 },
      { name: 'Dukku', lga: 'Dukku', lat: 10.8238, lng: 10.7722 },
    ],
  },
  {
    state: 'Adamawa',
    zone: 'North East',
    towns: [
      { name: 'Yola', lga: 'Yola North', lat: 9.2035, lng: 12.4954 },
      { name: 'Jimeta', lga: 'Yola North', lat: 9.2795, lng: 12.4581 },
      { name: 'Mubi', lga: 'Mubi North', lat: 10.2686, lng: 13.2670 },
      { name: 'Numan', lga: 'Numan', lat: 9.4667, lng: 12.0333 },
      { name: 'Ganye', lga: 'Ganye', lat: 8.4350, lng: 12.0511 },
    ],
  },
  {
    state: 'Taraba',
    zone: 'North East',
    towns: [
      { name: 'Jalingo', lga: 'Jalingo', lat: 8.8937, lng: 11.3596 },
      { name: 'Wukari', lga: 'Wukari', lat: 7.8712, lng: 9.7808 },
      { name: 'Bali', lga: 'Bali', lat: 7.8500, lng: 10.9667 },
      { name: 'Gembu', lga: 'Sardauna', lat: 6.7209, lng: 11.2535 },
      { name: 'Takum', lga: 'Takum', lat: 7.2667, lng: 9.9833 },
    ],
  },
  {
    state: 'Niger',
    zone: 'North Central',
    towns: [
      { name: 'Minna', lga: 'Chanchaga', lat: 9.6139, lng: 6.5569 },
      { name: 'Bida', lga: 'Bida', lat: 9.0833, lng: 6.0167 },
      { name: 'Suleja', lga: 'Suleja', lat: 9.1806, lng: 7.1794 },
      { name: 'Kontagora', lga: 'Kontagora', lat: 10.4000, lng: 5.4667 },
      { name: 'Lapai', lga: 'Lapai', lat: 9.0444, lng: 6.5708 },
      { name: 'New Bussa', lga: 'Borgu', lat: 9.8833, lng: 4.5167 },
    ],
  },
  {
    state: 'Kwara',
    zone: 'North Central',
    towns: [
      { name: 'Ilorin', lga: 'Ilorin West', lat: 8.4799, lng: 4.5418 },
      { name: 'Offa', lga: 'Offa', lat: 8.1491, lng: 4.7207 },
      { name: 'Jebba', lga: 'Moro', lat: 9.1297, lng: 4.8235 },
      { name: 'Omu-Aran', lga: 'Irepodun', lat: 8.1386, lng: 5.1026 },
      { name: 'Lafiagi', lga: 'Edu', lat: 8.8530, lng: 5.4164 },
    ],
  },
  {
    state: 'Kogi',
    zone: 'North Central',
    towns: [
      { name: 'Lokoja', lga: 'Lokoja', lat: 7.7974, lng: 6.7405 },
      { name: 'Okene', lga: 'Okene', lat: 7.5513, lng: 6.2359 },
      { name: 'Idah', lga: 'Idah', lat: 7.1135, lng: 6.7387 },
      { name: 'Kabba', lga: 'Kabba/Bunu', lat: 7.8272, lng: 6.0750 },
      { name: 'Anyigba', lga: 'Dekina', lat: 7.4934, lng: 7.1736 },
    ],
  },
  {
    state: 'Nasarawa',
    zone: 'North Central',
    towns: [
      { name: 'Lafia', lga: 'Lafia', lat: 8.4939, lng: 8.5153 },
      { name: 'Keffi', lga: 'Keffi', lat: 8.8486, lng: 7.8736 },
      { name: 'Karu', lga: 'Karu', lat: 8.9928, lng: 7.5725 },
      { name: 'Akwanga', lga: 'Akwanga', lat: 8.9108, lng: 8.4066 },
      { name: 'Nasarawa', lga: 'Nasarawa', lat: 8.5389, lng: 7.7082 },
    ],
  },
  {
    state: 'Plateau',
    zone: 'North Central',
    towns: [
      { name: 'Jos', lga: 'Jos North', lat: 9.8965, lng: 8.8583 },
      { name: 'Bukuru', lga: 'Jos South', lat: 9.7940, lng: 8.8640 },
      { name: 'Pankshin', lga: 'Pankshin', lat: 9.3254, lng: 9.4352 },
      { name: 'Shendam', lga: 'Shendam', lat: 8.8787, lng: 9.5346 },
      { name: 'Wase', lga: 'Wase', lat: 9.1000, lng: 9.9567 },
    ],
  },
  {
    state: 'Benue',
    zone: 'North Central',
    towns: [
      { name: 'Makurdi', lga: 'Makurdi', lat: 7.7337, lng: 8.5214 },
      { name: 'Gboko', lga: 'Gboko', lat: 7.3227, lng: 9.0011 },
      { name: 'Otukpo', lga: 'Otukpo', lat: 7.1932, lng: 8.1333 },
      { name: 'Katsina-Ala', lga: 'Katsina-Ala', lat: 7.1694, lng: 9.2846 },
    ],
  },
  {
    state: 'Oyo',
    zone: 'South West',
    towns: [
      { name: 'Ibadan', lga: 'Ibadan North', lat: 7.3775, lng: 3.9470 },
      { name: 'Ogbomoso', lga: 'Ogbomoso North', lat: 8.1337, lng: 4.2401 },
      { name: 'Oyo', lga: 'Oyo East', lat: 7.8526, lng: 3.9312 },
      { name: 'Iseyin', lga: 'Iseyin', lat: 7.9765, lng: 3.5914 },
      { name: 'Saki', lga: 'Saki West', lat: 8.6676, lng: 3.3939 },
    ],
  },
  {
    state: 'Ogun',
    zone: 'South West',
    towns: [
      { name: 'Abeokuta', lga: 'Abeokuta South', lat: 7.1475, lng: 3.3619 },
      { name: 'Ijebu-Ode', lga: 'Ijebu Ode', lat: 6.8194, lng: 3.9173 },
      { name: 'Sagamu', lga: 'Sagamu', lat: 6.8485, lng: 3.6463 },
      { name: 'Ota', lga: 'Ado-Odo/Ota', lat: 6.6887, lng: 3.2320 },
      { name: 'Ilaro', lga: 'Yewa South', lat: 6.8890, lng: 3.0142 },
    ],
  },
  {
    state: 'Osun',
    zone: 'South West',
    towns: [
      { name: 'Osogbo', lga: 'Osogbo', lat: 7.7827, lng: 4.5418 },
      { name: 'Ile-Ife', lga: 'Ife Central', lat: 7.4905, lng: 4.5521 },
      { name: 'Ilesa', lga: 'Ilesa East', lat: 7.6279, lng: 4.7416 },
      { name: 'Iwo', lga: 'Iwo', lat: 7.6353, lng: 4.1816 },
      { name: 'Ede', lga: 'Ede North', lat: 7.7349, lng: 4.4366 },
    ],
  },
  {
    state: 'Ondo',
    zone: 'South West',
    towns: [
      { name: 'Akure', lga: 'Akure South', lat: 7.2571, lng: 5.2058 },
      { name: 'Ondo Town', lga: 'Ondo West', lat: 7.0932, lng: 4.8353 },
      { name: 'Owo', lga: 'Owo', lat: 7.1962, lng: 5.5868 },
      { name: 'Ikare', lga: 'Akoko North-East', lat: 7.5197, lng: 5.7580 },
    ],
  },
  {
    state: 'Ekiti',
    zone: 'South West',
    towns: [
      { name: 'Ado-Ekiti', lga: 'Ado Ekiti', lat: 7.6211, lng: 5.2215 },
      { name: 'Ikole', lga: 'Ikole', lat: 7.7915, lng: 5.5085 },
      { name: 'Ijero', lga: 'Ijero', lat: 7.8151, lng: 5.0672 },
      { name: 'Ikere', lga: 'Ikere', lat: 7.4975, lng: 5.2304 },
    ],
  },
  {
    state: 'Edo',
    zone: 'South South',
    towns: [
      { name: 'Benin City', lga: 'Oredo', lat: 6.3350, lng: 5.6037 },
      { name: 'Auchi', lga: 'Etsako West', lat: 7.0676, lng: 6.2636 },
      { name: 'Ekpoma', lga: 'Esan West', lat: 6.7430, lng: 6.1403 },
      { name: 'Uromi', lga: 'Esan North-East', lat: 6.7000, lng: 6.3333 },
    ],
  },
  {
    state: 'Delta',
    zone: 'South South',
    towns: [
      { name: 'Asaba', lga: 'Oshimili South', lat: 6.2059, lng: 6.6959 },
      { name: 'Warri', lga: 'Warri South', lat: 5.5160, lng: 5.7500 },
      { name: 'Sapele', lga: 'Sapele', lat: 5.8941, lng: 5.6767 },
      { name: 'Ughelli', lga: 'Ughelli North', lat: 5.4896, lng: 6.0041 },
    ],
  },
  {
    state: 'Rivers',
    zone: 'South South',
    towns: [
      { name: 'Port Harcourt', lga: 'Port Harcourt', lat: 4.8156, lng: 7.0498 },
      { name: 'Obio-Akpor', lga: 'Obio-Akpor', lat: 4.8895, lng: 7.0470 },
      { name: 'Bonny', lga: 'Bonny', lat: 4.4516, lng: 7.1707 },
      { name: 'Bori', lga: 'Khana', lat: 4.6767, lng: 7.3652 },
    ],
  },
  {
    state: 'Bayelsa',
    zone: 'South South',
    towns: [
      { name: 'Yenagoa', lga: 'Yenagoa', lat: 4.9267, lng: 6.2676 },
      { name: 'Brass', lga: 'Brass', lat: 4.3123, lng: 6.2409 },
      { name: 'Sagbama', lga: 'Sagbama', lat: 5.1522, lng: 6.1925 },
    ],
  },
  {
    state: 'Akwa Ibom',
    zone: 'South South',
    towns: [
      { name: 'Uyo', lga: 'Uyo', lat: 5.0377, lng: 7.9128 },
      { name: 'Eket', lga: 'Eket', lat: 4.6423, lng: 7.9244 },
      { name: 'Ikot Ekpene', lga: 'Ikot Ekpene', lat: 5.1819, lng: 7.7148 },
    ],
  },
  {
    state: 'Cross River',
    zone: 'South South',
    towns: [
      { name: 'Calabar', lga: 'Calabar Municipal', lat: 4.9757, lng: 8.3417 },
      { name: 'Ikom', lga: 'Ikom', lat: 5.9667, lng: 8.7167 },
      { name: 'Ogoja', lga: 'Ogoja', lat: 6.6584, lng: 8.7992 },
    ],
  },
  {
    state: 'Abia',
    zone: 'South East',
    towns: [
      { name: 'Umuahia', lga: 'Umuahia North', lat: 5.5249, lng: 7.4946 },
      { name: 'Aba', lga: 'Aba North', lat: 5.1066, lng: 7.3667 },
      { name: 'Ohafia', lga: 'Ohafia', lat: 5.6146, lng: 7.8119 },
    ],
  },
  {
    state: 'Anambra',
    zone: 'South East',
    towns: [
      { name: 'Awka', lga: 'Awka South', lat: 6.2209, lng: 7.0670 },
      { name: 'Onitsha', lga: 'Onitsha North', lat: 6.1498, lng: 6.7857 },
      { name: 'Nnewi', lga: 'Nnewi North', lat: 6.0199, lng: 6.9148 },
    ],
  },
  {
    state: 'Ebonyi',
    zone: 'South East',
    towns: [
      { name: 'Abakaliki', lga: 'Abakaliki', lat: 6.3249, lng: 8.1137 },
      { name: 'Afikpo', lga: 'Afikpo North', lat: 5.8926, lng: 7.9353 },
    ],
  },
  {
    state: 'Enugu',
    zone: 'South East',
    towns: [
      { name: 'Enugu', lga: 'Enugu North', lat: 6.4584, lng: 7.5464 },
      { name: 'Nsukka', lga: 'Nsukka', lat: 6.8567, lng: 7.3958 },
      { name: 'Agbani', lga: 'Nkanu West', lat: 6.3069, lng: 7.5486 },
    ],
  },
  {
    state: 'Imo',
    zone: 'South East',
    towns: [
      { name: 'Owerri', lga: 'Owerri Municipal', lat: 5.4840, lng: 7.0351 },
      { name: 'Orlu', lga: 'Orlu', lat: 5.7957, lng: 7.0351 },
      { name: 'Okigwe', lga: 'Okigwe', lat: 5.8292, lng: 7.3506 },
    ],
  },
];

export const ALL_NIGERIA_TOWNS_FLAT = NIGERIA_LOCATIONS.flatMap((s) =>
  s.towns.map((t) => ({ ...t, state: s.state, zone: s.zone }))
);
