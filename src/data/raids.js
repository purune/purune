/** 딜량 단위: 억 (1조 = 10000억) */
/** clearTimeSeconds: 관문 제한 시간(초). null이면 DPS 계산 제외 */

export const raids = [
  {
    id: 'belgardin',
    image: '/images/raids/belgardin.webp',
    name: '죽음의 계율자, 벨가르딘',
    partySize: 8,
    difficulties: [
      {
        id: 'normal',
        name: '노말',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 2609,
            janhyul: 3479,
            oneShare: 2899,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 13 * 60,
            gangtu: 2926,
            janhyul: 3901,
            oneShare: 3251,
          },
        ],
      },
      {
        id: 'hard',
        name: '하드',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 4153,
            janhyul: 5537,
            oneShare: 4614,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 13 * 60,
            gangtu: 4701,
            janhyul: 6268,
            oneShare: 5223,
          },
        ],
      },
      {
        id: 'nightmare',
        name: '나이트메어',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 7427,
            janhyul: 9903,
            oneShare: 8253,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 13 * 60,
            gangtu: 8408,
            janhyul: 11210,
            oneShare: 9342,
          },
        ],
      },
    ],
  },
  {
    id: 'serka',
    image: '/images/raids/serka.webp',
    name: '고통의 마녀, 세르카',
    partySize: 4,
    difficulties: [
      {
        id: 'normal',
        name: '노말',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 1110,
            janhyul: 1480,
            oneShare: 1233,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 1430,
            janhyul: 1907,
            oneShare: 1589,
          },
        ],
      },
      {
        id: 'hard',
        name: '하드',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 2309,
            janhyul: 3078,
            oneShare: 2565,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 2976,
            janhyul: 3968,
            oneShare: 3307,
          },
        ],
      },
      {
        id: 'nightmare',
        name: '나이트메어',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 3582,
            janhyul: 4777,
            oneShare: 3980,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 4618,
            janhyul: 6157,
            oneShare: 5131,
          },
        ],
      },
    ],
  },
  {
    id: 'horizon',
    image: '/images/raids/horizon.webp',
    name: '지평의 성당',
    partySize: 4,
    difficulties: [
      {
        id: 'stage1',
        name: '1단계',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 994,
            janhyul: 1326,
            oneShare: 1105,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 937,
            janhyul: 1250,
            oneShare: 1042,
          },
        ],
      },
      {
        id: 'stage2',
        name: '2단계',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 2161,
            janhyul: 2882,
            oneShare: 2401,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 2089,
            janhyul: 2786,
            oneShare: 2322,
          },
        ],
      },
      {
        id: 'stage3',
        name: '3단계',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 3649,
            janhyul: 4866,
            oneShare: 4055,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 10 * 60,
            gangtu: 3594,
            janhyul: 4792,
            oneShare: 3993,
          },
        ],
      },
    ],
  },
  {
    id: 'finale',
    name: '종막 : 최후의 날',
    partySize: 8,
    difficulties: [
      {
        id: 'normal',
        name: '노말',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 18 * 60,
            gangtu: 1186,
            janhyul: 1581,
            oneShare: 1318,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 16 * 60,
            gangtu: 1074,
            janhyul: 1433,
            oneShare: 1194,
          },
        ],
      },
      {
        id: 'hard',
        name: '하드',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: 18 * 60,
            gangtu: 2015,
            janhyul: 2687,
            oneShare: 2239,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 27 * 60 + 10,
            gangtu: 3477,
            janhyul: 4637,
            oneShare: 3864,
          },
        ],
      },
    ],
  },
  {
    id: 'act4',
    name: '4막 : 파멸의 성채',
    partySize: 8,
    difficulties: [
      {
        id: 'normal',
        name: '노말',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: null,
            gangtu: 737,
            janhyul: 982,
            oneShare: 819,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 15 * 60,
            gangtu: 940,
            janhyul: 1254,
            oneShare: 1045,
          },
        ],
      },
      {
        id: 'hard',
        name: '하드',
        gates: [
          {
            id: 1,
            name: '1관문',
            clearTimeSeconds: null,
            gangtu: 1423,
            janhyul: 1898,
            oneShare: 1582,
          },
          {
            id: 2,
            name: '2관문',
            clearTimeSeconds: 15 * 60,
            gangtu: 1577,
            janhyul: 2103,
            oneShare: 1753,
          },
        ],
      },
    ],
  },
];

/** 전체 딜 지분 기준 등급 컷 (%) */
export const GRADE_THRESHOLDS = {
  8: { gangtu: 15, janhyul: 20 },
  4: { gangtu: 30, janhyul: 40 },
};

/**
 * 1인분 기준 딜러 수
 * 8인: 딜러 6 + 서폿 2 / 4인: 딜러 3 + 서폿 1
 */
export const DEALER_COUNTS = {
  8: 6,
  4: 3,
};
