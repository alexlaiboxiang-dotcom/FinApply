export const COUNTRIES = [
  "United States", "United Kingdom", "Canada", "Australia", "Germany", "France",
  "India", "China", "Japan", "South Korea", "Singapore", "Hong Kong", "Brazil",
  "Mexico", "Italy", "Spain", "Netherlands", "Switzerland", "Sweden", "Norway",
  "Denmark", "Finland", "Ireland", "Belgium", "Austria", "Portugal", "Poland",
  "Czech Republic", "Israel", "United Arab Emirates", "Saudi Arabia", "Qatar",
  "South Africa", "Nigeria", "Kenya", "Argentina", "Chile", "Colombia",
  "New Zealand", "Thailand", "Malaysia", "Philippines", "Indonesia", "Vietnam",
  "Taiwan", "Turkey", "Russia", "Ukraine", "Egypt", "Morocco", "Pakistan",
  "Bangladesh", "Sri Lanka", "Nepal", "Romania", "Hungary", "Greece",
  "Luxembourg", "Iceland", "Estonia", "Latvia", "Lithuania", "Croatia",
  "Slovenia", "Slovakia", "Bulgaria", "Serbia", "Peru", "Ecuador", "Uruguay",
  "Costa Rica", "Panama", "Jamaica", "Trinidad and Tobago", "Bahamas",
  "Dominican Republic", "Puerto Rico", "Cuba", "Ghana", "Ethiopia", "Tanzania",
  "Rwanda", "Botswana", "Mauritius", "Oman", "Kuwait", "Bahrain", "Jordan",
  "Lebanon", "Iraq", "Iran", "Afghanistan", "Myanmar", "Cambodia", "Laos",
  "Mongolia", "Kazakhstan", "Uzbekistan", "Georgia", "Armenia", "Azerbaijan"
];

export const STATES_BY_COUNTRY = {
  "United States": [
    "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado",
    "Connecticut", "Delaware", "Florida", "Georgia", "Hawaii", "Idaho",
    "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana",
    "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota",
    "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada",
    "New Hampshire", "New Jersey", "New Mexico", "New York",
    "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon",
    "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota",
    "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington",
    "West Virginia", "Wisconsin", "Wyoming", "District of Columbia"
  ],
  "United Kingdom": [
    "England", "Scotland", "Wales", "Northern Ireland"
  ],
  "Canada": [
    "Alberta", "British Columbia", "Manitoba", "New Brunswick",
    "Newfoundland and Labrador", "Nova Scotia", "Ontario",
    "Prince Edward Island", "Quebec", "Saskatchewan",
    "Northwest Territories", "Nunavut", "Yukon"
  ],
  "Australia": [
    "New South Wales", "Victoria", "Queensland", "South Australia",
    "Western Australia", "Tasmania", "Northern Territory",
    "Australian Capital Territory"
  ],
  "India": [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
    "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
    "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
    "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
    "West Bengal", "Delhi"
  ],
  "Germany": [
    "Baden-Württemberg", "Bavaria", "Berlin", "Brandenburg", "Bremen",
    "Hamburg", "Hesse", "Lower Saxony", "Mecklenburg-Vorpommern",
    "North Rhine-Westphalia", "Rhineland-Palatinate", "Saarland",
    "Saxony", "Saxony-Anhalt", "Schleswig-Holstein", "Thuringia"
  ],
  "China": [
    "Beijing", "Shanghai", "Guangdong", "Zhejiang", "Jiangsu", "Shandong",
    "Fujian", "Sichuan", "Hubei", "Hunan", "Hebei", "Henan", "Liaoning",
    "Anhui", "Jiangxi", "Shaanxi", "Chongqing", "Tianjin", "Yunnan",
    "Guangxi", "Guizhou", "Gansu", "Hainan", "Jilin", "Heilongjiang",
    "Inner Mongolia", "Shanxi", "Ningxia", "Xinjiang", "Tibet", "Qinghai"
  ],
  "Japan": [
    "Tokyo", "Osaka", "Kanagawa", "Aichi", "Fukuoka", "Hokkaido",
    "Hyogo", "Kyoto", "Saitama", "Chiba", "Hiroshima", "Shizuoka"
  ],
  "France": [
    "Île-de-France", "Provence-Alpes-Côte d'Azur", "Auvergne-Rhône-Alpes",
    "Occitanie", "Nouvelle-Aquitaine", "Hauts-de-France", "Grand Est",
    "Bretagne", "Normandie", "Pays de la Loire", "Bourgogne-Franche-Comté",
    "Centre-Val de Loire", "Corse"
  ],
  "Brazil": [
    "São Paulo", "Rio de Janeiro", "Minas Gerais", "Bahia", "Paraná",
    "Rio Grande do Sul", "Pernambuco", "Ceará", "Pará", "Santa Catarina",
    "Goiás", "Maranhão", "Amazonas", "Distrito Federal"
  ]
};

export const CITIES_BY_STATE = {
  // US major states
  "California": ["Los Angeles", "San Francisco", "San Diego", "San Jose", "Sacramento", "Oakland", "Irvine", "Palo Alto", "Santa Monica", "Berkeley"],
  "New York": ["New York City", "Buffalo", "Rochester", "Albany", "Syracuse", "Yonkers", "White Plains"],
  "Texas": ["Houston", "Dallas", "Austin", "San Antonio", "Fort Worth", "El Paso", "Arlington", "Plano"],
  "Illinois": ["Chicago", "Aurora", "Naperville", "Rockford", "Joliet", "Springfield", "Evanston"],
  "Massachusetts": ["Boston", "Cambridge", "Worcester", "Springfield", "Lowell", "Quincy", "Somerville"],
  "Pennsylvania": ["Philadelphia", "Pittsburgh", "Allentown", "Erie", "Reading"],
  "Florida": ["Miami", "Orlando", "Tampa", "Jacksonville", "Fort Lauderdale", "St. Petersburg"],
  "Georgia": ["Atlanta", "Savannah", "Augusta", "Columbus", "Athens"],
  "Washington": ["Seattle", "Tacoma", "Spokane", "Vancouver", "Bellevue", "Redmond"],
  "Colorado": ["Denver", "Colorado Springs", "Aurora", "Boulder", "Fort Collins"],
  "Connecticut": ["Hartford", "New Haven", "Stamford", "Bridgeport", "Greenwich", "Norwalk"],
  "New Jersey": ["Newark", "Jersey City", "Princeton", "Hoboken", "Trenton"],
  "District of Columbia": ["Washington"],
  "Maryland": ["Baltimore", "Annapolis", "Bethesda", "Rockville", "Silver Spring"],
  "Virginia": ["Richmond", "Virginia Beach", "Arlington", "Norfolk", "Alexandria", "McLean"],
  "Michigan": ["Detroit", "Ann Arbor", "Grand Rapids", "Lansing", "Dearborn"],
  "Ohio": ["Columbus", "Cleveland", "Cincinnati", "Dayton", "Toledo"],
  "North Carolina": ["Charlotte", "Raleigh", "Durham", "Greensboro", "Chapel Hill"],
  "Minnesota": ["Minneapolis", "Saint Paul", "Rochester", "Duluth"],
  "Missouri": ["St. Louis", "Kansas City", "Springfield", "Columbia"],
  "Indiana": ["Indianapolis", "Fort Wayne", "Bloomington", "South Bend"],
  "Wisconsin": ["Milwaukee", "Madison", "Green Bay", "Kenosha"],
  "Tennessee": ["Nashville", "Memphis", "Knoxville", "Chattanooga"],
  "Arizona": ["Phoenix", "Tucson", "Scottsdale", "Mesa", "Tempe"],
  "Oregon": ["Portland", "Eugene", "Salem", "Bend"],
  // UK
  "England": ["London", "Manchester", "Birmingham", "Liverpool", "Leeds", "Bristol", "Oxford", "Cambridge", "Edinburgh", "Newcastle", "Nottingham", "Sheffield", "Southampton", "Brighton"],
  "Scotland": ["Edinburgh", "Glasgow", "Aberdeen", "Dundee", "St Andrews"],
  "Wales": ["Cardiff", "Swansea", "Newport", "Bangor"],
  "Northern Ireland": ["Belfast", "Derry", "Lisburn"],
  // Canada
  "Ontario": ["Toronto", "Ottawa", "Hamilton", "London", "Waterloo", "Kingston"],
  "British Columbia": ["Vancouver", "Victoria", "Kelowna", "Burnaby"],
  "Quebec": ["Montreal", "Quebec City", "Gatineau", "Sherbrooke"],
  "Alberta": ["Calgary", "Edmonton", "Red Deer", "Lethbridge"],
  // Australia
  "New South Wales": ["Sydney", "Newcastle", "Wollongong"],
  "Victoria": ["Melbourne", "Geelong", "Ballarat"],
  "Queensland": ["Brisbane", "Gold Coast", "Cairns"],
  // India
  "Maharashtra": ["Mumbai", "Pune", "Nagpur"],
  "Karnataka": ["Bangalore", "Mysore"],
  "Delhi": ["New Delhi"],
  "Tamil Nadu": ["Chennai", "Coimbatore"],
  // Singapore / HK (no states)
};

// Counties / sub-regions by country or state
// UK uses local authority / council areas (matches Workday-style application portals)
export const COUNTIES_BY_COUNTRY = {
  "United Kingdom": [
    "Aberdeen City", "Aberdeenshire", "Angus", "Antrim", "Antrim and Newtownabbey",
    "Ards", "Ards and North Down", "Argyll and Bute", "Armagh", "Armagh City, Banbridge and Craigavon",
    "Ballymena", "Ballymoney", "Banbridge", "Barking and Dagenham", "Barnet",
    "Barnsley", "Bath and North East Somerset", "Bedford", "Belfast",
    "Bexley", "Birmingham", "Blackburn with Darwen", "Blackpool",
    "Blaenau Gwent", "Bolton", "Bournemouth, Christchurch and Poole",
    "Bracknell Forest", "Bradford", "Brent", "Bridgend", "Brighton and Hove",
    "Bristol", "Bromley", "Buckinghamshire", "Bury", "Caerphilly",
    "Calderdale", "Cambridgeshire", "Camden", "Cardiff", "Carmarthenshire",
    "Carrickfergus", "Castlereagh", "Causeway Coast and Glens", "Central Bedfordshire",
    "Ceredigion", "Cheshire East", "Cheshire West and Chester",
    "City of London", "Clackmannanshire", "Coleraine", "Conwy",
    "Cookstown", "Cornwall", "Coventry", "Craigavon",
    "Croydon", "Cumberland", "Cumbria",
    "Darlington", "Denbighshire", "Derby", "Derbyshire",
    "Derry and Strabane", "Derry City and Strabane", "Devon", "Doncaster",
    "Dorset", "Down", "Dudley", "Dumfries and Galloway", "Dundee City",
    "Dungannon", "Durham", "Ealing", "East Ayrshire", "East Dunbartonshire",
    "East Lothian", "East Renfrewshire", "East Riding of Yorkshire",
    "East Sussex", "Edinburgh", "Eilean Siar", "Enfield", "Essex",
    "Falkirk", "Fermanagh", "Fermanagh and Omagh", "Fife", "Flintshire",
    "Gateshead", "Glasgow City", "Gloucestershire", "Greenwich",
    "Gwynedd", "Hackney", "Halton", "Hammersmith and Fulham",
    "Hampshire", "Haringey", "Harrow", "Hartlepool", "Havering",
    "Herefordshire", "Hertfordshire", "Highland", "Hillingdon",
    "Hounslow", "Inverclyde", "Isle of Anglesey", "Isle of Wight",
    "Islington", "Kensington and Chelsea", "Kent", "Kingston upon Hull",
    "Kingston upon Thames", "Kirklees", "Knowsley", "Lambeth",
    "Lancashire", "Larne", "Leeds", "Leicester", "Leicestershire",
    "Lewisham", "Limavady", "Lincolnshire", "Lisburn",
    "Lisburn and Castlereagh", "Liverpool", "Luton",
    "Magherafelt", "Manchester", "Medway", "Merthyr Tydfil",
    "Merton", "Mid and East Antrim", "Mid Ulster", "Middlesbrough",
    "Midlothian", "Milton Keynes", "Monmouthshire", "Moray", "Moyle",
    "Neath Port Talbot", "Newcastle upon Tyne", "Newham", "Newport",
    "Newry and Mourne", "Newry, Mourne and Down", "Newtownabbey",
    "Norfolk", "North Ayrshire", "North Down", "North East Lincolnshire",
    "North Lanarkshire", "North Lincolnshire", "North Somerset",
    "North Tyneside", "North Yorkshire", "Northamptonshire",
    "Northumberland", "Nottingham", "Nottinghamshire",
    "Oldham", "Omagh", "Orkney Islands", "Oxfordshire",
    "Pembrokeshire", "Pendle", "Perth and Kinross", "Peterborough",
    "Plymouth", "Portsmouth", "Powys", "Reading", "Redbridge",
    "Redcar and Cleveland", "Renfrewshire", "Rhondda Cynon Taf",
    "Richmond upon Thames", "Rochdale", "Rotherham", "Rutland",
    "Salford", "Sandwell", "Scottish Borders", "Sefton",
    "Sheffield", "Shetland Islands", "Shropshire", "Slough",
    "Solihull", "Somerset", "South Ayrshire", "South Gloucestershire",
    "South Lanarkshire", "South Tyneside", "Southampton",
    "Southend-on-Sea", "Southwark", "St Helens", "Staffordshire",
    "Stirling", "Stockport", "Stockton-on-Tees", "Stoke-on-Trent",
    "Strabane", "Suffolk", "Sunderland", "Surrey", "Sutton",
    "Swansea", "Swindon", "Tameside", "Telford and Wrekin",
    "Thurrock", "Torbay", "Torfaen", "Tower Hamlets", "Trafford",
    "Vale of Glamorgan", "Wakefield", "Walsall", "Waltham Forest",
    "Wandsworth", "Warrington", "Warwickshire", "West Berkshire",
    "West Dunbartonshire", "West Lothian", "West Sussex",
    "Westminster", "Westmorland and Furness", "Wigan",
    "Wiltshire", "Windsor and Maidenhead", "Wirral",
    "Wokingham", "Wolverhampton", "Worcestershire", "Wrexham", "York"
  ],
  "Ireland": [
    "Carlow", "Cavan", "Clare", "Cork", "Donegal", "Dublin", "Galway",
    "Kerry", "Kildare", "Kilkenny", "Laois", "Leitrim", "Limerick",
    "Longford", "Louth", "Mayo", "Meath", "Monaghan", "Offaly",
    "Roscommon", "Sligo", "Tipperary", "Waterford", "Westmeath",
    "Wexford", "Wicklow"
  ]
};

// For countries without state subdivision
export const CITIES_BY_COUNTRY = {
  "Singapore": ["Singapore"],
  "Hong Kong": ["Hong Kong", "Kowloon", "New Territories"],
  "Luxembourg": ["Luxembourg City"],
  "Iceland": ["Reykjavik"],
  "Qatar": ["Doha"],
  "Bahrain": ["Manama"],
  "Kuwait": ["Kuwait City"],
};