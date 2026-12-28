export interface NigeriaTown {
  name: string;
  lga: string;
  lat: number;
  lng: number;
}

export interface NigeriaStateLocation {
  state: string;
  zone: string;
  towns: NigeriaTown[];
}

export interface NigeriaTownFlat extends NigeriaTown {
  state: string;
  zone: string;
}

export const NIGERIA_LOCATIONS: NigeriaStateLocation[] = [
  {
    state: 'Kano',
    zone: 'North West',
    towns: [
      { name: 'Kano City', lga: 'Kano Municipal', lat: 12.0022, lng: 8.592 },
      { name: 'Fagge', lga: 'Fagge', lat: 12.0055, lng: 8.5349 },
      { name: 'Nassarawa', lga: 'Nassarawa', lat: 11.9888, lng: 8.5542 },
      { name: 'Tarauni', lga: 'Tarauni', lat: 11.9667, lng: 8.5667 },
      { name: 'Wudil', lga: 'Wudil', lat: 11.8094, lng: 8.8442 },
      { name: 'Bichi', lga: 'Bichi', lat: 12.2339, lng: 8.2403 },
      { name: 'Rano', lga: 'Rano', lat: 11.5568, lng: 8.5806 },
      { name: 'Gaya', lga: 'Gaya', lat: 11.8606, lng: 9.0027 },
    ],
  },
  {
    state: 'Kaduna',
    zone: 'North West',
    towns: [
      { name: 'Kaduna', lga: 'Kaduna North', lat: 10.5264, lng: 7.4388 },
      { name: 'Zaria', lga: 'Zaria', lat: 11.0855, lng: 7.7199 },
      { name: 'Kafanchan', lga: 'Jema\'a', lat: 9.5833, lng: 8.2833 },
      { name: 'Sabon Gari', lga: 'Sabon Gari', lat: 11.1167, lng: 7.7333 },
    ],
  },
  {
    state: 'Katsina',
    zone: 'North West',
    towns: [
      { name: 'Katsina', lga: 'Katsina', lat: 12.9908, lng: 7.6018 },
      { name: 'Daura', lga: 'Daura', lat: 13.033, lng: 8.3235 },
      { name: 'Funtua', lga: 'Funtua', lat: 11.5235, lng: 7.3117 },
      { name: 'Malumfashi', lga: 'Malumfashi', lat: 11.7894, lng: 7.6206 },
    ],
  },
  {
    state: 'Sokoto',
    zone: 'North West',
    towns: [
      { name: 'Sokoto', lga: 'Sokoto North', lat: 13.0622, lng: 5.2339 },
      { name: 'Tambuwal', lga: 'Tambuwal', lat: 12.4006, lng: 4.6461 },
      { name: 'Wurno', lga: 'Wurno', lat: 13.2896, lng: 5.4237 },
    ],
  },
  {
    state: 'Zamfara',
    zone: 'North West',
    towns: [
      { name: 'Gusau', lga: 'Gusau', lat: 12.1704, lng: 6.6642 },
      { name: 'Kaura Namoda', lga: 'Kaura Namoda', lat: 12.5937, lng: 6.5865 },
      { name: 'Talata Mafara', lga: 'Talata Mafara', lat: 12.5684, lng: 6.0623 },
    ],
  },
  {
    state: 'Kebbi',
    zone: 'North West',
    towns: [
      { name: 'Birnin Kebbi', lga: 'Birnin Kebbi', lat: 12.4539, lng: 4.1975 },
      { name: 'Argungu', lga: 'Argungu', lat: 12.7448, lng: 4.5251 },
      { name: 'Yauri', lga: 'Yauri', lat: 10.7833, lng: 4.7667 },
    ],
  },
  {
    state: 'Jigawa',
    zone: 'North West',
    towns: [
      { name: 'Dutse', lga: 'Dutse', lat: 11.7562, lng: 9.339 },
      { name: 'Hadejia', lga: 'Hadejia', lat: 12.4535, lng: 10.0412 },
      { name: 'Gumel', lga: 'Gumel', lat: 12.6269, lng: 9.3881 },
      { name: 'Kazaure', lga: 'Kazaure', lat: 12.6485, lng: 8.4118 },
    ],
  },
  {
    state: 'FCT Abuja',
    zone: 'North Central',
    towns: [
      { name: 'Abuja Central', lga: 'AMAC', lat: 9.0765, lng: 7.3986 },
      { name: 'Wuse', lga: 'AMAC', lat: 9.0643, lng: 7.4892 },
      { name: 'Garki', lga: 'AMAC', lat: 9.0333, lng: 7.4833 },
      { name: 'Gwagwalada', lga: 'Gwagwalada', lat: 8.9434, lng: 7.0816 },
      { name: 'Kubwa', lga: 'Bwari', lat: 9.1538, lng: 7.322 },
      { name: 'Kuje', lga: 'Kuje', lat: 8.8795, lng: 7.2276 },
    ],
  },
  {
    state: 'Borno',
    zone: 'North East',
    towns: [
      { name: 'Maiduguri', lga: 'Maiduguri', lat: 11.8333, lng: 13.15 },
      { name: 'Biu', lga: 'Biu', lat: 10.6111, lng: 12.1946 },
      { name: 'Bama', lga: 'Bama', lat: 11.5221, lng: 13.6856 },
    ],
  },
  {
    state: 'Yobe',
    zone: 'North East',
    towns: [
      { name: 'Damaturu', lga: 'Damaturu', lat: 11.747, lng: 11.9608 },
      { name: 'Potiskum', lga: 'Potiskum', lat: 11.7139, lng: 11.0811 },
      { name: 'Nguru', lga: 'Nguru', lat: 12.8769, lng: 10.4554 },
    ],
  },
  {
    state: 'Bauchi',
    zone: 'North East',
    towns: [
      { name: 'Bauchi', lga: 'Bauchi', lat: 10.3158, lng: 9.8442 },
      { name: 'Azare', lga: 'Katagum', lat: 11.6748, lng: 10.1907 },
      { name: 'Misau', lga: 'Misau', lat: 11.3137, lng: 10.4666 },
    ],
  },
  {
    state: 'Gombe',
    zone: 'North East',
    towns: [
      { name: 'Gombe', lga: 'Gombe', lat: 10.2897, lng: 11.1673 },
      { name: 'Kaltungo', lga: 'Kaltungo', lat: 9.8199, lng: 11.3087 },
      { name: 'Bajoga', lga: 'Funakaye', lat: 10.8506, lng: 11.4322 },
    ],
  },
  {
    state: 'Adamawa',
    zone: 'North East',
    towns: [
      { name: 'Yola', lga: 'Yola North', lat: 9.2035, lng: 12.4954 },
      { name: 'Mubi', lga: 'Mubi North', lat: 10.2686, lng: 13.267 },
      { name: 'Numan', lga: 'Numan', lat: 9.4667, lng: 12.0333 },
    ],
  },
  {
    state: 'Taraba',
    zone: 'North East',
    towns: [
      { name: 'Jalingo', lga: 'Jalingo', lat: 8.8937, lng: 11.3596 },
      { name: 'Wukari', lga: 'Wukari', lat: 7.8712, lng: 9.7779 },
      { name: 'Gembu', lga: 'Sardauna', lat: 6.7256, lng: 11.2565 },
    ],
  },
  {
    state: 'Niger',
    zone: 'North Central',
    towns: [
      { name: 'Minna', lga: 'Chanchaga', lat: 9.6139, lng: 6.5569 },
      { name: 'Bida', lga: 'Bida', lat: 9.0833, lng: 6.0167 },
      { name: 'Suleja', lga: 'Suleja', lat: 9.1806, lng: 7.1794 },
      { name: 'Kontagora', lga: 'Kontagora', lat: 10.4032, lng: 5.4708 },
    ],
  },
  {
    state: 'Kwara',
    zone: 'North Central',
    towns: [
      { name: 'Ilorin', lga: 'Ilorin West', lat: 8.4799, lng: 4.5418 },
      { name: 'Offa', lga: 'Offa', lat: 8.1491, lng: 4.7207 },
      { name: 'Lafiagi', lga: 'Edu', lat: 8.853, lng: 5.4164 },
    ],
  },
  {
    state: 'Nasarawa',
    zone: 'North Central',
    towns: [
      { name: 'Lafia', lga: 'Lafia', lat: 8.4939, lng: 8.5153 },
      { name: 'Keffi', lga: 'Keffi', lat: 8.8486, lng: 7.8736 },
      { name: 'Karu', lga: 'Karu', lat: 9.0005, lng: 7.6615 },
    ],
  },
  {
    state: 'Plateau',
    zone: 'North Central',
    towns: [
      { name: 'Jos', lga: 'Jos North', lat: 9.8965, lng: 8.8583 },
      { name: 'Bukuru', lga: 'Jos South', lat: 9.7939, lng: 8.8636 },
      { name: 'Pankshin', lga: 'Pankshin', lat: 9.3254, lng: 9.4352 },
    ],
  },
  {
    state: 'Kogi',
    zone: 'North Central',
    towns: [
      { name: 'Lokoja', lga: 'Lokoja', lat: 7.8023, lng: 6.7333 },
      { name: 'Okene', lga: 'Okene', lat: 7.5512, lng: 6.2359 },
      { name: 'Idah', lga: 'Idah', lat: 7.1135, lng: 6.7387 },
    ],
  },
  {
    state: 'Benue',
    zone: 'North Central',
    towns: [
      { name: 'Makurdi', lga: 'Makurdi', lat: 7.7322, lng: 8.5391 },
      { name: 'Gboko', lga: 'Gboko', lat: 7.3228, lng: 9.0011 },
      { name: 'Otukpo', lga: 'Otukpo', lat: 7.1931, lng: 8.1338 },
    ],
  },
  {
    state: 'Lagos',
    zone: 'South West',
    towns: [
      { name: 'Ikeja', lga: 'Ikeja', lat: 6.6018, lng: 3.3515 },
      { name: 'Lagos Island', lga: 'Lagos Island', lat: 6.4541, lng: 3.3947 },
      { name: 'Lekki', lga: 'Eti-Osa', lat: 6.4698, lng: 3.5852 },
      { name: 'Surulere', lga: 'Surulere', lat: 6.4969, lng: 3.3563 },
      { name: 'Agege', lga: 'Agege', lat: 6.6156, lng: 3.3209 },
      { name: 'Ikorodu', lga: 'Ikorodu', lat: 6.6194, lng: 3.5105 },
    ],
  },
  {
    state: 'Oyo',
    zone: 'South West',
    towns: [
      { name: 'Ibadan', lga: 'Ibadan North', lat: 7.3775, lng: 3.947 },
      { name: 'Ogbomoso', lga: 'Ogbomoso North', lat: 8.1337, lng: 4.2401 },
      { name: 'Oyo', lga: 'Oyo East', lat: 7.8526, lng: 3.9312 },
    ],
  },
  {
    state: 'Ogun',
    zone: 'South West',
    towns: [
      { name: 'Abeokuta', lga: 'Abeokuta South', lat: 7.1475, lng: 3.3619 },
      { name: 'Ijebu-Ode', lga: 'Ijebu-Ode', lat: 6.8194, lng: 3.9173 },
      { name: 'Sagamu', lga: 'Sagamu', lat: 6.8485, lng: 3.6463 },
    ],
  },
  {
    state: 'Osun',
    zone: 'South West',
    towns: [
      { name: 'Osogbo', lga: 'Osogbo', lat: 7.7827, lng: 4.5418 },
      { name: 'Ile-Ife', lga: 'Ife Central', lat: 7.4905, lng: 4.5521 },
      { name: 'Iwo', lga: 'Iwo', lat: 7.6353, lng: 4.1816 },
    ],
  },
  {
    state: 'Ondo',
    zone: 'South West',
    towns: [
      { name: 'Akure', lga: 'Akure South', lat: 7.2571, lng: 5.2058 },
      { name: 'Ondo Town', lga: 'Ondo West', lat: 7.0932, lng: 4.8353 },
      { name: 'Owo', lga: 'Owo', lat: 7.1962, lng: 5.5868 },
    ],
  },
  {
    state: 'Ekiti',
    zone: 'South West',
    towns: [
      { name: 'Ado-Ekiti', lga: 'Ado-Ekiti', lat: 7.6211, lng: 5.2215 },
      { name: 'Ikere', lga: 'Ikere', lat: 7.4975, lng: 5.2304 },
    ],
  },
  {
    state: 'Edo',
    zone: 'South South',
    towns: [
      { name: 'Benin City', lga: 'Oredo', lat: 6.335, lng: 5.6037 },
      { name: 'Auchi', lga: 'Etsako West', lat: 7.0676, lng: 6.2636 },
    ],
  },
  {
    state: 'Delta',
    zone: 'South South',
    towns: [
      { name: 'Asaba', lga: 'Oshimili South', lat: 6.1982, lng: 6.7319 },
      { name: 'Warri', lga: 'Warri South', lat: 5.5167, lng: 5.75 },
    ],
  },
  {
    state: 'Rivers',
    zone: 'South South',
    towns: [
      { name: 'Port Harcourt', lga: 'Port Harcourt', lat: 4.8156, lng: 7.0498 },
      { name: 'Obio-Akpor', lga: 'Obio-Akpor', lat: 4.8897, lng: 6.9936 },
    ],
  },
  {
    state: 'Akwa Ibom',
    zone: 'South South',
    towns: [
      { name: 'Uyo', lga: 'Uyo', lat: 5.0377, lng: 7.9128 },
      { name: 'Eket', lga: 'Eket', lat: 4.6423, lng: 7.9244 },
    ],
  },
  {
    state: 'Cross River',
    zone: 'South South',
    towns: [
      { name: 'Calabar', lga: 'Calabar Municipal', lat: 4.9517, lng: 8.322 },
      { name: 'Ikom', lga: 'Ikom', lat: 5.9667, lng: 8.7167 },
    ],
  },
  {
    state: 'Bayelsa',
    zone: 'South South',
    towns: [{ name: 'Yenagoa', lga: 'Yenagoa', lat: 4.9267, lng: 6.2676 }],
  },
  {
    state: 'Enugu',
    zone: 'South East',
    towns: [
      { name: 'Enugu', lga: 'Enugu North', lat: 6.4584, lng: 7.5464 },
      { name: 'Nsukka', lga: 'Nsukka', lat: 6.8578, lng: 7.3958 },
    ],
  },
  {
    state: 'Anambra',
    zone: 'South East',
    towns: [
      { name: 'Awka', lga: 'Awka South', lat: 6.2209, lng: 7.072 },
      { name: 'Onitsha', lga: 'Onitsha North', lat: 6.1498, lng: 6.7857 },
    ],
  },
  {
    state: 'Abia',
    zone: 'South East',
    towns: [
      { name: 'Umuahia', lga: 'Umuahia North', lat: 5.5249, lng: 7.4946 },
      { name: 'Aba', lga: 'Aba North', lat: 5.1066, lng: 7.3667 },
    ],
  },
  {
    state: 'Imo',
    zone: 'South East',
    towns: [{ name: 'Owerri', lga: 'Owerri Municipal', lat: 5.4836, lng: 7.0333 }],
  },
  {
    state: 'Ebonyi',
    zone: 'South East',
    towns: [{ name: 'Abakaliki', lga: 'Abakaliki', lat: 6.3249, lng: 8.1137 }],
  },
];

export const ALL_NIGERIA_TOWNS_FLAT: NigeriaTownFlat[] = NIGERIA_LOCATIONS.flatMap((s) =>
  s.towns.map((t) => ({
    ...t,
    state: s.state,
    zone: s.zone,
  }))
);
