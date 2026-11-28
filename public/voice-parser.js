const names = {
  rice: ['rice', 'chawal', 'चावल', 'tandul', 'तांदूळ'],
  sugar: ['sugar', 'cheeni', 'chini', 'चीनी', 'शक्कर', 'sakhar', 'साखर'],
  atta: ['atta', 'wheat flour', 'आटा', 'पीठ', 'pith'],
  oil: ['oil', 'cooking oil', 'tel', 'तेल'],
  dal: ['dal', 'toor dal', 'arhar dal', 'दाल', 'अरहर दाल', 'तूर डाळ'],
  milk: ['milk', 'doodh', 'दूध']
};

const spokenNumbers = {
  one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
  eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,
  twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,hundred:100,
  ek:1,एक:1,do:2,दो:2,दोन:2,teen:3,तीन:3,char:4,chaar:4,चार:4,
  paanch:5,panch:5,पांच:5,पाँच:5,पाच:5,chhe:6,che:6,छह:6,छः:6,सहा:6,
  saat:7,sat:7,सात:7,aath:8,आठ:8,nau:9,नौ:9,das:10,दस:10,दहा:10,
  gyarah:11,ग्यारह:11,akara:11,अकरा:11,barah:12,बारह:12,बारा:12,
  terah:13,तेरह:13,तेरा:13,chaudah:14,चौदह:14,चौदा:14,pandrah:15,पंद्रह:15,पंधरा:15,
  solah:16,सोलह:16,सोळा:16,satrah:17,सत्रह:17,सतरा:17,atharah:18,अठारह:18,अठरा:18,
  unnis:19,उन्नीस:19,एकोणीस:19,bees:20,बीस:20,वीस:20,tees:30,तीस:30,
  chalees:40,chalis:40,चालीस:40,चाळीस:40,pachaas:50,pachhas:50,पचास:50,पन्नास:50,
  sattar:70,सत्तर:70,assi:80,अस्सी:80,ऐंशी:80,nabbe:90,नब्बे:90,नव्वद:90,
  sau:100,सौ:100,शंभर:100,shambhar:100
};

function spokenAmounts(text) {
  const normalized = text.replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d)));
  const tokens = normalized.match(/[\p{L}\p{N}]+(?:\.[\p{N}]+)?/gu) || [];
  const values = [];
  for (const token of tokens) {
    if (/^\d+(?:\.\d+)?$/.test(token)) { values.push(Number(token)); continue; }
    const value = spokenNumbers[token];
    if (value === undefined) continue;
    const previous = values[values.length - 1];
    if (value < 10 && previous >= 20 && previous % 10 === 0) values[values.length - 1] = previous + value;
    else if (value === 100 && previous !== undefined && previous < 10) values[values.length - 1] = previous * 100;
    else values.push(value);
  }
  return values;
}

export function parseSaleCommand(text, products) {
  const t = String(text || '').toLowerCase().replace(/[₹,]/g, ' ').replace(/\s+/g, ' ').trim();
  const product = products.find(p => (names[p.id] || [p.name, p.localName]).some(n => t.includes(n.toLowerCase())));
  if (!product) return { error: 'I could not identify the product. Try chawal, cheeni, atta, tel, dal or doodh.' };

  const nums = spokenAmounts(t);
  if (nums.length < 2) {
    return { error: 'I found ' + product.localName + ', but need quantity and rate. Example: 2 kilo ' + product.localName + ', 50 rupees per kilo. You can also say numbers in Hindi or Marathi.' };
  }
  const [quantity, unitPrice] = nums;
  if (!Number.isFinite(quantity) || !Number.isFinite(unitPrice) || quantity <= 0 || unitPrice <= 0) {
    return { error: 'Please provide a quantity and rate greater than zero.' };
  }
  const voiceUnit = /\\b(litre|liter|litres|liters|l)\\b|लीटर|लिटर/.test(t) ? 'L' : 'kg';
  if (voiceUnit !== product.unit) {
    return { error: product.localName + ' is tracked in ' + product.unit + '. Please state quantity in ' + product.unit + '.' };
  }
  return {
    productId: product.id,
    productName: product.localName,
    quantity: Math.round(quantity * 100) / 100,
    unit: product.unit,
    unitPrice: Math.round(unitPrice * 100) / 100,
    total: Math.round(quantity * unitPrice * 100) / 100
  };
}
