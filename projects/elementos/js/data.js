/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* data.js — Os 118 elementos: dados, posição e configuração     */
/* ============================================================ */
/*
 * Fontes:
 *  · Massas: IUPAC/CIAAW 2021, valores convencionais abreviados.
 *    Instáveis: número de massa do isótopo mais estável, entre [ ].
 *  · Eletronegatividade (Pauling), fusão, ebulição e densidade:
 *    CRC Handbook of Chemistry and Physics / WebElements.
 *    Valor estimado ou duvidoso fica null: melhor vazio que inventado.
 *  · Densidade a ~20 °C em g/cm³; gases (gas: true) em g/L a 0 °C e 1 atm.
 *  · Ano null = conhecido desde a Antiguidade.
 *
 * Convenção da tabela (IUPAC, relatório provisório de 2021):
 *  o grupo 3 é Sc, Y, Lu, Lr. O bloco f tem 14 colunas: La–Yb e Ac–No.
 *  Lu e Lr são do bloco d (o elétron diferenciador entra em 5d/6d com 4f/5f
 *  já cheio); La e Ac abrem o bloco f. A categoria "lantanídeo" segue a
 *  nomenclatura (La–Lu, 15 elementos) e não depende da posição.
 */

'use strict';

// ================================================================
// CAPÍTULO 01: TABELA BRUTA
// ================================================================
// [símbolo, nome, massa, categoria, EN, fusão K, ebulição K, densidade, ano]
// Categorias: am alcalino · at alcalino-terroso · tr transição ·
// pt pós-transição · mt metaloide · nm não metal reativo · gn gás nobre ·
// la lantanídeo · ac actinídeo · dc desconhecida

const RAW = [
  ['H', 'Hidrogênio', '1.008', 'nm', 2.20, 13.99, 20.271, 0.08988, 1766],
  ['He', 'Hélio', '4.0026', 'gn', null, null, 4.222, 0.1786, 1868],
  ['Li', 'Lítio', '6.94', 'am', 0.98, 453.65, 1603, 0.534, 1817],
  ['Be', 'Berílio', '9.0122', 'at', 1.57, 1560, 2742, 1.85, 1798],
  ['B', 'Boro', '10.81', 'mt', 2.04, 2349, 4200, 2.34, 1808],
  ['C', 'Carbono', '12.011', 'nm', 2.55, null, 3915, 2.267, null],
  ['N', 'Nitrogênio', '14.007', 'nm', 3.04, 63.15, 77.355, 1.2506, 1772],
  ['O', 'Oxigênio', '15.999', 'nm', 3.44, 54.36, 90.188, 1.429, 1774],
  ['F', 'Flúor', '18.998', 'nm', 3.98, 53.48, 85.03, 1.696, 1886],
  ['Ne', 'Neônio', '20.180', 'gn', null, 24.56, 27.104, 0.9002, 1898],
  ['Na', 'Sódio', '22.990', 'am', 0.93, 370.944, 1156.09, 0.968, 1807],
  ['Mg', 'Magnésio', '24.305', 'at', 1.31, 923, 1363, 1.738, 1755],
  ['Al', 'Alumínio', '26.982', 'pt', 1.61, 933.47, 2743, 2.70, 1825],
  ['Si', 'Silício', '28.085', 'mt', 1.90, 1687, 3538, 2.329, 1824],
  ['P', 'Fósforo', '30.974', 'nm', 2.19, 317.3, 553.7, 1.823, 1669],
  ['S', 'Enxofre', '32.06', 'nm', 2.58, 388.36, 717.8, 2.07, null],
  ['Cl', 'Cloro', '35.45', 'nm', 3.16, 171.6, 239.11, 3.214, 1774],
  ['Ar', 'Argônio', '39.95', 'gn', null, 83.81, 87.302, 1.784, 1894],
  ['K', 'Potássio', '39.098', 'am', 0.82, 336.7, 1032, 0.862, 1807],
  ['Ca', 'Cálcio', '40.078', 'at', 1.00, 1115, 1757, 1.55, 1808],
  ['Sc', 'Escândio', '44.956', 'tr', 1.36, 1814, 3109, 2.985, 1879],
  ['Ti', 'Titânio', '47.867', 'tr', 1.54, 1941, 3560, 4.506, 1791],
  ['V', 'Vanádio', '50.942', 'tr', 1.63, 2183, 3680, 6.11, 1801],
  ['Cr', 'Crômio', '51.996', 'tr', 1.66, 2180, 2944, 7.19, 1797],
  ['Mn', 'Manganês', '54.938', 'tr', 1.55, 1519, 2334, 7.21, 1774],
  ['Fe', 'Ferro', '55.845', 'tr', 1.83, 1811, 3134, 7.874, null],
  ['Co', 'Cobalto', '58.933', 'tr', 1.88, 1768, 3200, 8.90, 1735],
  ['Ni', 'Níquel', '58.693', 'tr', 1.91, 1728, 3003, 8.908, 1751],
  ['Cu', 'Cobre', '63.546', 'tr', 1.90, 1357.77, 2835, 8.96, null],
  ['Zn', 'Zinco', '65.38', 'tr', 1.65, 692.68, 1180, 7.14, 1746],
  ['Ga', 'Gálio', '69.723', 'pt', 1.81, 302.91, 2673, 5.91, 1875],
  ['Ge', 'Germânio', '72.630', 'mt', 2.01, 1211.4, 3106, 5.323, 1886],
  ['As', 'Arsênio', '74.922', 'mt', 2.18, null, 887, 5.727, null],
  ['Se', 'Selênio', '78.971', 'nm', 2.55, 494, 958, 4.81, 1817],
  ['Br', 'Bromo', '79.904', 'nm', 2.96, 265.8, 332.0, 3.1028, 1826],
  ['Kr', 'Criptônio', '83.798', 'gn', 3.00, 115.78, 119.93, 3.749, 1898],
  ['Rb', 'Rubídio', '85.468', 'am', 0.82, 312.45, 961, 1.532, 1861],
  ['Sr', 'Estrôncio', '87.62', 'at', 0.95, 1050, 1650, 2.64, 1790],
  ['Y', 'Ítrio', '88.906', 'tr', 1.22, 1799, 3203, 4.472, 1794],
  ['Zr', 'Zircônio', '91.224', 'tr', 1.33, 2128, 4650, 6.52, 1789],
  ['Nb', 'Nióbio', '92.906', 'tr', 1.6, 2750, 5017, 8.57, 1801],
  ['Mo', 'Molibdênio', '95.95', 'tr', 2.16, 2896, 4912, 10.28, 1778],
  ['Tc', 'Tecnécio', '[98]', 'tr', 1.9, 2430, 4538, 11, 1937],
  ['Ru', 'Rutênio', '101.07', 'tr', 2.2, 2607, 4423, 12.45, 1844],
  ['Rh', 'Ródio', '102.91', 'tr', 2.28, 2237, 3968, 12.41, 1804],
  ['Pd', 'Paládio', '106.42', 'tr', 2.20, 1828.05, 3236, 12.023, 1802],
  ['Ag', 'Prata', '107.87', 'tr', 1.93, 1234.93, 2435, 10.49, null],
  ['Cd', 'Cádmio', '112.41', 'tr', 1.69, 594.22, 1040, 8.65, 1817],
  ['In', 'Índio', '114.82', 'pt', 1.78, 429.75, 2345, 7.31, 1863],
  ['Sn', 'Estanho', '118.71', 'pt', 1.96, 505.08, 2875, 7.287, null],
  ['Sb', 'Antimônio', '121.76', 'mt', 2.05, 903.78, 1908, 6.697, null],
  ['Te', 'Telúrio', '127.60', 'mt', 2.1, 722.66, 1261, 6.24, 1782],
  ['I', 'Iodo', '126.90', 'nm', 2.66, 386.85, 457.4, 4.933, 1811],
  ['Xe', 'Xenônio', '131.29', 'gn', 2.6, 161.40, 165.051, 5.894, 1898],
  ['Cs', 'Césio', '132.91', 'am', 0.79, 301.7, 944, 1.93, 1860],
  ['Ba', 'Bário', '137.33', 'at', 0.89, 1000, 2118, 3.51, 1772],
  ['La', 'Lantânio', '138.91', 'la', 1.10, 1193, 3737, 6.162, 1839],
  ['Ce', 'Cério', '140.12', 'la', 1.12, 1068, 3716, 6.770, 1803],
  ['Pr', 'Praseodímio', '140.91', 'la', 1.13, 1208, 3403, 6.77, 1885],
  ['Nd', 'Neodímio', '144.24', 'la', 1.14, 1297, 3347, 7.01, 1885],
  ['Pm', 'Promécio', '[145]', 'la', null, 1315, 3273, 7.26, 1945],
  ['Sm', 'Samário', '150.36', 'la', 1.17, 1345, 2067, 7.52, 1879],
  ['Eu', 'Európio', '151.96', 'la', null, 1099, 1802, 5.264, 1901],
  ['Gd', 'Gadolínio', '157.25', 'la', 1.20, 1585, 3273, 7.90, 1880],
  ['Tb', 'Térbio', '158.93', 'la', null, 1629, 3396, 8.23, 1843],
  ['Dy', 'Disprósio', '162.50', 'la', 1.22, 1680, 2840, 8.540, 1886],
  ['Ho', 'Hólmio', '164.93', 'la', 1.23, 1734, 2873, 8.79, 1878],
  ['Er', 'Érbio', '167.26', 'la', 1.24, 1802, 3141, 9.066, 1843],
  ['Tm', 'Túlio', '168.93', 'la', 1.25, 1818, 2223, 9.32, 1879],
  ['Yb', 'Itérbio', '173.05', 'la', null, 1097, 1469, 6.90, 1878],
  ['Lu', 'Lutécio', '174.97', 'la', 1.27, 1925, 3675, 9.841, 1907],
  ['Hf', 'Háfnio', '178.49', 'tr', 1.3, 2506, 4876, 13.31, 1923],
  ['Ta', 'Tântalo', '180.95', 'tr', 1.5, 3290, 5731, 16.69, 1802],
  ['W', 'Tungstênio', '183.84', 'tr', 2.36, 3695, 6203, 19.25, 1783],
  ['Re', 'Rênio', '186.21', 'tr', 1.9, 3459, 5869, 21.02, 1925],
  ['Os', 'Ósmio', '190.23', 'tr', 2.2, 3306, 5285, 22.59, 1803],
  ['Ir', 'Irídio', '192.22', 'tr', 2.20, 2719, 4403, 22.56, 1803],
  ['Pt', 'Platina', '195.08', 'tr', 2.28, 2041.4, 4098, 21.45, 1735],
  ['Au', 'Ouro', '196.97', 'tr', 2.54, 1337.33, 3243, 19.3, null],
  ['Hg', 'Mercúrio', '200.59', 'tr', 2.00, 234.32, 629.88, 13.534, null],
  ['Tl', 'Tálio', '204.38', 'pt', 1.62, 577, 1746, 11.85, 1861],
  ['Pb', 'Chumbo', '207.2', 'pt', 2.33, 600.61, 2022, 11.34, null],
  ['Bi', 'Bismuto', '208.98', 'pt', 2.02, 544.7, 1837, 9.78, 1753],
  ['Po', 'Polônio', '[209]', 'pt', 2.0, 527, 1235, 9.196, 1898],
  ['At', 'Astato', '[210]', 'mt', null, null, null, null, 1940],
  ['Rn', 'Radônio', '[222]', 'gn', null, 202, 211.5, 9.73, 1899],
  ['Fr', 'Frâncio', '[223]', 'am', null, null, null, null, 1939],
  ['Ra', 'Rádio', '[226]', 'at', 0.9, 973, 2010, 5.5, 1898],
  ['Ac', 'Actínio', '[227]', 'ac', 1.1, 1323, null, 10.07, 1899],
  ['Th', 'Tório', '232.04', 'ac', 1.3, 2023, 5061, 11.7, 1829],
  ['Pa', 'Protactínio', '231.04', 'ac', 1.5, 1841, 4300, 15.37, 1913],
  ['U', 'Urânio', '238.03', 'ac', 1.38, 1405.3, 4404, 19.1, 1789],
  ['Np', 'Netúnio', '[237]', 'ac', 1.36, 912, null, 20.45, 1940],
  ['Pu', 'Plutônio', '[244]', 'ac', 1.28, 912.5, 3505, 19.85, 1940],
  ['Am', 'Amerício', '[243]', 'ac', 1.3, 1449, null, 12, 1944],
  ['Cm', 'Cúrio', '[247]', 'ac', 1.28, 1613, 3383, 13.51, 1944],
  ['Bk', 'Berquélio', '[247]', 'ac', null, 1259, null, 14.78, 1949],
  ['Cf', 'Califórnio', '[251]', 'ac', null, 1173, null, 15.1, 1950],
  ['Es', 'Einstênio', '[252]', 'ac', null, 1133, null, 8.84, 1952],
  ['Fm', 'Férmio', '[257]', 'ac', null, null, null, null, 1952],
  ['Md', 'Mendelévio', '[258]', 'ac', null, null, null, null, 1955],
  ['No', 'Nobélio', '[259]', 'ac', null, null, null, null, 1966],
  ['Lr', 'Laurêncio', '[266]', 'ac', null, null, null, null, 1961],
  ['Rf', 'Rutherfórdio', '[267]', 'tr', null, null, null, null, 1964],
  ['Db', 'Dúbnio', '[268]', 'tr', null, null, null, null, 1967],
  ['Sg', 'Seabórgio', '[269]', 'tr', null, null, null, null, 1974],
  ['Bh', 'Bóhrio', '[270]', 'tr', null, null, null, null, 1981],
  ['Hs', 'Hássio', '[269]', 'tr', null, null, null, null, 1984],
  ['Mt', 'Meitnério', '[278]', 'dc', null, null, null, null, 1982],
  ['Ds', 'Darmstádio', '[281]', 'dc', null, null, null, null, 1994],
  ['Rg', 'Roentgênio', '[282]', 'dc', null, null, null, null, 1994],
  ['Cn', 'Copernício', '[285]', 'dc', null, null, null, null, 1996],
  ['Nh', 'Nihônio', '[286]', 'dc', null, null, null, null, 2004],
  ['Fl', 'Fleróvio', '[289]', 'dc', null, null, null, null, 1998],
  ['Mc', 'Moscóvio', '[290]', 'dc', null, null, null, null, 2004],
  ['Lv', 'Livermório', '[293]', 'dc', null, null, null, null, 2000],
  ['Ts', 'Tenesso', '[294]', 'dc', null, null, null, null, 2010],
  ['Og', 'Oganessônio', '[294]', 'dc', null, null, null, null, 2002],
];

// Gases a 20 °C: densidade em g/L
const GASES = new Set(['H', 'He', 'N', 'O', 'F', 'Ne', 'Cl', 'Ar', 'Kr', 'Xe', 'Rn']);
// Sublimam a 1 atm: a coluna "ebulição" guarda a temperatura de sublimação
const SUBLIMA = new Set(['C', 'As']);

// Dados extras, só onde há valor consensual e medido (não previsto):
//  · ie1: 1ª energia de ionização em kJ/mol — NIST Atomic Spectra Database.
//  · rcov: raio covalente em pm — Cordero et al., Dalton Trans. 2008.
//  · ea: afinidade eletrônica em kJ/mol — NIST / CRC Handbook; omitida
//    onde o valor é negativo, instável ou não medido com confiança.
// Faltam de propósito: transurânicos e a maioria dos lantanídeos/actinídeos
// pesados, cujos valores de referência só existem como previsão teórica.
const EXTRA = {
  H: { ie1: 1312.0, rcov: 31, ea: 72.8 }, He: { ie1: 2372.3, rcov: 28, ea: null },
  Li: { ie1: 520.2, rcov: 128, ea: 59.6 }, Be: { ie1: 899.5, rcov: 96, ea: null },
  B: { ie1: 800.6, rcov: 84, ea: 26.7 }, C: { ie1: 1086.5, rcov: 76, ea: 121.9 },
  N: { ie1: 1402.3, rcov: 71, ea: null }, O: { ie1: 1313.9, rcov: 66, ea: 141.0 },
  F: { ie1: 1681.0, rcov: 57, ea: 328.0 }, Ne: { ie1: 2080.7, rcov: 58, ea: null },
  Na: { ie1: 495.8, rcov: 166, ea: 52.8 }, Mg: { ie1: 737.7, rcov: 141, ea: null },
  Al: { ie1: 577.5, rcov: 121, ea: 42.5 }, Si: { ie1: 786.5, rcov: 111, ea: 133.6 },
  P: { ie1: 1011.8, rcov: 107, ea: 72.0 }, S: { ie1: 999.6, rcov: 105, ea: 200.0 },
  Cl: { ie1: 1251.2, rcov: 102, ea: 349.0 }, Ar: { ie1: 1520.6, rcov: 106, ea: null },
  K: { ie1: 418.8, rcov: 203, ea: 48.4 }, Ca: { ie1: 589.8, rcov: 176, ea: 2.37 },
  Sc: { ie1: 633.1, rcov: 170, ea: 18.1 }, Ti: { ie1: 658.8, rcov: 160, ea: 7.6 },
  V: { ie1: 650.9, rcov: 153, ea: 50.6 }, Cr: { ie1: 652.9, rcov: 139, ea: 64.3 },
  Mn: { ie1: 717.3, rcov: 161, ea: null }, Fe: { ie1: 762.5, rcov: 152, ea: 15.7 },
  Co: { ie1: 760.4, rcov: 150, ea: 63.7 }, Ni: { ie1: 737.1, rcov: 124, ea: 112.0 },
  Cu: { ie1: 745.5, rcov: 132, ea: 118.4 }, Zn: { ie1: 906.4, rcov: 122, ea: null },
  Ga: { ie1: 578.8, rcov: 122, ea: 28.9 }, Ge: { ie1: 762.0, rcov: 120, ea: 119.0 },
  As: { ie1: 947.0, rcov: 119, ea: 78.0 }, Se: { ie1: 941.0, rcov: 120, ea: 195.0 },
  Br: { ie1: 1139.9, rcov: 120, ea: 324.6 }, Kr: { ie1: 1350.8, rcov: 116, ea: null },
  Rb: { ie1: 403.0, rcov: 220, ea: 46.9 }, Sr: { ie1: 549.5, rcov: 195, ea: 5.03 },
  Ag: { ie1: 731.0, rcov: 145, ea: 125.6 }, Cd: { ie1: 867.8, rcov: 144, ea: null },
  I: { ie1: 1008.4, rcov: 139, ea: 295.2 }, Xe: { ie1: 1170.4, rcov: 140, ea: null },
  Cs: { ie1: 375.7, rcov: 244, ea: 45.5 }, Ba: { ie1: 502.9, rcov: 215, ea: 13.95 },
  W: { ie1: 770.0, rcov: 162, ea: 78.6 }, Pt: { ie1: 870.0, rcov: 136, ea: 205.3 },
  Au: { ie1: 890.1, rcov: 136, ea: 222.8 }, Hg: { ie1: 1007.1, rcov: 132, ea: null },
  Pb: { ie1: 715.6, rcov: 146, ea: 35.1 }, Rn: { ie1: 1037.0, rcov: 150, ea: null },
};

// Meia-vida do isótopo mais estável de cada elemento instável (massa entre [ ]).
// Fonte: NUBASE2020 (Kondev, Wang, Huang, Naimi & Audi, Chinese Physics C 45, 030001, 2021).
// Transurânicos super-pesados têm meia-vida revisada com frequência; valor aproximado quando a
// literatura diverge entre medições.
const MEIA_VIDA = {
  Tc: '4,2 × 10⁶ anos', Pm: '17,7 anos', Po: '125,2 anos', At: '8,1 horas',
  Rn: '3,82 dias', Fr: '22,0 minutos', Ra: '1600 anos', Ac: '21,77 anos',
  Np: '2,14 × 10⁶ anos', Pu: '8,00 × 10⁷ anos', Am: '7370 anos', Cm: '1,56 × 10⁷ anos',
  Bk: '1380 anos', Cf: '898 anos', Es: '471,7 dias', Fm: '100,5 dias',
  Md: '51,5 dias', No: '58 minutos', Lr: '11 horas', Rf: '1,3 hora',
  Db: '28 horas', Sg: '14 minutos', Bh: '3,8 minutos', Hs: '9,7 segundos',
  Mt: '7,6 segundos', Ds: '12,7 segundos', Rg: '100 segundos', Cn: '29 segundos',
  Nh: '9,5 segundos', Fl: '1,9 segundo', Mc: '0,65 segundo', Lv: '57 milissegundos',
  Ts: '51 milissegundos', Og: '0,69 milissegundo',
};

export const CATEGORIAS = {
  am: 'Metal alcalino',
  at: 'Alcalino-terroso',
  tr: 'Metal de transição',
  pt: 'Metal pós-transição',
  mt: 'Metaloide',
  nm: 'Não metal reativo',
  gn: 'Gás nobre',
  la: 'Lantanídeo',
  ac: 'Actinídeo',
  dc: 'Desconhecida',
};


// ================================================================
// CAPÍTULO 02: CONFIGURAÇÃO ELETRÔNICA (AUFBAU + EXCEÇÕES)
// ================================================================

// Ordem de Madelung (n + l crescente; empate, n crescente)
const ORDEM = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p',
  '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p'];
const CAP = { s: 2, p: 6, d: 10, f: 14 };
const L = { s: 0, p: 1, d: 2, f: 3 };
const NOBRES = [[86, 'Rn'], [54, 'Xe'], [36, 'Kr'], [18, 'Ar'], [10, 'Ne'], [2, 'He']];

// Exceções reais do estado fundamental (só a parte de valência que muda)
const EXCECOES = {
  24: { '3d': 5, '4s': 1 },            // Cr
  29: { '3d': 10, '4s': 1 },           // Cu
  41: { '4d': 4, '5s': 1 },            // Nb
  42: { '4d': 5, '5s': 1 },            // Mo
  44: { '4d': 7, '5s': 1 },            // Ru
  45: { '4d': 8, '5s': 1 },            // Rh
  46: { '4d': 10, '5s': 0 },           // Pd
  47: { '4d': 10, '5s': 1 },           // Ag
  57: { '4f': 0, '5d': 1 },            // La
  58: { '4f': 1, '5d': 1 },            // Ce
  64: { '4f': 7, '5d': 1 },            // Gd
  78: { '5d': 9, '6s': 1 },            // Pt
  79: { '5d': 10, '6s': 1 },           // Au
  89: { '5f': 0, '6d': 1 },            // Ac
  90: { '5f': 0, '6d': 2 },            // Th
  91: { '5f': 2, '6d': 1 },            // Pa
  92: { '5f': 3, '6d': 1 },            // U
  93: { '5f': 4, '6d': 1 },            // Np
  96: { '5f': 7, '6d': 1 },            // Cm
  103: { '6d': 0, '7p': 1 },           // Lr
};

/** Ocupação de cada subnível para o átomo neutro de número Z. */
export function ocupacao(Z) {
  const occ = {};
  let resto = Z;
  for (const sub of ORDEM) {
    if (resto <= 0) break;
    const n = Math.min(CAP[sub[1]], resto);
    occ[sub] = n;
    resto -= n;
  }
  Object.assign(occ, EXCECOES[Z] || {});
  for (const k of Object.keys(occ)) if (!occ[k]) delete occ[k];
  return occ;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n) => String(n).split('').map((c) => SUP[c]).join('');
const ordemNL = (a, b) => (a[0] - b[0]) || (L[a[1]] - L[b[1]]);

/** Configuração abreviada com o gás nobre anterior: "[Ar] 3d⁵ 4s¹". */
export function configuracao(Z) {
  const occ = ocupacao(Z);
  const nobre = NOBRES.find(([zn]) => zn < Z);
  let cerne = {};
  if (nobre) cerne = ocupacao(nobre[0]);
  const partes = Object.keys(occ)
    .filter((k) => occ[k] !== cerne[k])
    .sort(ordemNL)
    .map((k) => k + sup(occ[k]));
  return (nobre ? '[' + nobre[1] + '] ' : '') + partes.join(' ');
}

/** Elétrons por camada (n = 1, 2, 3 …) para o modelo de Bohr. */
export function camadas(Z) {
  const occ = ocupacao(Z);
  const c = [];
  for (const k of Object.keys(occ)) {
    const n = +k[0];
    c[n - 1] = (c[n - 1] || 0) + occ[k];
  }
  return Array.from(c, (v) => v || 0);
}


// ================================================================
// CAPÍTULO 03: POSIÇÃO NA TABELA (PERÍODO, GRUPO, BLOCO)
// ================================================================

const FIM_PERIODO = [2, 10, 18, 36, 54, 86, 118];

/** Período, grupo (null no bloco f) e bloco pela convenção IUPAC 2021. */
export function posicao(Z) {
  const p = FIM_PERIODO.findIndex((f) => Z <= f) + 1;
  const i = Z - (p > 1 ? FIM_PERIODO[p - 2] : 0);          // 1.. dentro do período
  const len = FIM_PERIODO[p - 1] - (p > 1 ? FIM_PERIODO[p - 2] : 0);
  let g;
  if (p === 1) g = Z === 1 ? 1 : 18;
  else if (len === 8) g = i <= 2 ? i : i + 10;
  else if (len === 18) g = i;
  else g = i <= 2 ? i : i <= 16 ? null : i - 14;            // i 3..16: La–Yb / Ac–No
  const bloco = g === null ? 'f' : (g <= 2 || Z === 2) ? 's' : g >= 13 ? 'p' : 'd';
  return { periodo: p, grupo: g, bloco };
}

/** Coluna e linha na tabela desenhada: bloco f em duas linhas abaixo. */
export function celula(e) {
  if (e.grupo !== null) return { col: e.grupo, lin: e.periodo };
  const z0 = e.periodo === 6 ? 57 : 89;
  return { col: 4 + (e.Z - z0), lin: e.periodo + 2.5 };
}


// ================================================================
// CAPÍTULO 04: MONTAGEM FINAL
// ================================================================

export const ELEMENTOS = RAW.map((r, i) => {
  const Z = i + 1;
  const [simbolo, nome, massa, cat, en, fusao, ebulicao, densidade, ano] = r;
  const e = {
    Z, simbolo, nome, massa,
    massaNum: parseFloat(massa.replace(/[[\]]/g, '')),
    instavel: massa.startsWith('['),
    cat, en, fusao, ebulicao, densidade, ano,
    gas: GASES.has(simbolo),
    sublima: SUBLIMA.has(simbolo),
    ...posicao(Z),
    config: configuracao(Z),
    camadas: camadas(Z),
    ie1: EXTRA[simbolo]?.ie1 ?? null,
    rcov: EXTRA[simbolo]?.rcov ?? null,
    ea: EXTRA[simbolo]?.ea ?? null,
    meiaVida: MEIA_VIDA[simbolo] ?? null,
  };
  Object.assign(e, celula(e));
  return e;
});

/** Estado físico a 1 atm e temperatura T (K). */
export function estado(e, T) {
  if (e.sublima) return T < e.ebulicao ? 'solido' : 'gasoso';
  if (e.Z === 2) return T < e.ebulicao ? 'liquido' : 'gasoso'; // He: não solidifica a 1 atm
  if (e.fusao === null) return 'desconhecido';
  if (T < e.fusao) return 'solido';
  if (e.ebulicao === null) return 'desconhecido';
  return T < e.ebulicao ? 'liquido' : 'gasoso';
}

