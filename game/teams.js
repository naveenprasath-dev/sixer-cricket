// Teams. Player names are invented. Order is the batting order:
// 0-4 batters, 5 wicketkeeper, 6-8 fast bowlers, 9-10 spinners.
const TEAMS = [
  { name: 'India', code: 'IND', kit: '#1f6fd6', trim: '#ff9a2e', players: ['Arvelan', 'Devrath', 'Ilamaran', 'Sarthak', 'Nirvaan', 'Kavinesh', 'Balraj', 'Tejpal', 'Mugilan', 'Oviyan', 'Chirantan'] },
  { name: 'Australia', code: 'AUS', kit: '#f2c21a', trim: '#0f6b3c', players: ['Harrowby', 'Tolland', 'Brackley', 'Wexcombe', 'Dunmore', 'Larkfield', 'Stroud', 'Kettering', 'Boyland', 'Ashgrove', 'Penrose'] },
  { name: 'England', code: 'ENG', kit: '#23356e', trim: '#e23b3b', players: ['Winslade', 'Fairholt', 'Thorley', 'Cobden', 'Hexham', 'Marlowe', 'Garside', 'Ridgeway', 'Oakden', 'Selwyn', 'Tarrant'] },
  { name: 'Pakistan', code: 'PAK', kit: '#0f7a45', trim: '#e9f5ec', players: ['Zaryab', 'Mahad', 'Shahmeer', 'Rohail', 'Adeeb', 'Faizan', 'Khizar', 'Waleed', 'Junaid', 'Sameer', 'Hadi'] },
  { name: 'South Africa', code: 'RSA', kit: '#14785a', trim: '#f4c430', players: ['Van Rhyn', 'Mokwena', 'Steenberg', 'Dlomo', 'Labuscher', 'Kriel', 'Nkabinde', 'Vosloo', 'Sithebe', 'Maharajh', 'Tshabalo'] },
  { name: 'New Zealand', code: 'NZL', kit: '#24262b', trim: '#c9d2da', players: ['Kererua', 'Aldridge', 'Hollins', 'Tamahori', 'Birkett', 'Paewai', 'Lockhart', 'Wairau', 'Sandilands', 'Nikora', 'Creswell'] },
  { name: 'Sri Lanka', code: 'SRL', kit: '#1b3fa0', trim: '#f5c518', players: ['Wijetunge', 'Ranasuriya', 'Kumarage', 'Dissawe', 'Pathiraja', 'Senadhira', 'Gunatilaka', 'Weerakoon', 'Abeywarna', 'Tharindra', 'Liyanaarachchi'] },
  { name: 'West Indies', code: 'WIN', kit: '#7d1531', trim: '#f0b429', players: ['Bascombe', 'Delacourt', 'Fontenelle', 'Hinkson', 'Joseph-Ray', 'Marchand', 'Prescod', 'Quashie', 'Rawlins', 'St. Clair', 'Trotman'] },
];
if (typeof module !== 'undefined') module.exports = TEAMS;
