// Food tracker. Everything here is an estimate, stays on this device, and never comments on how much someone eats.
// Built-in list: name | normal serving | calories | protein g | carbs g | fat g | other words to search by
const RAW = `Egg, boiled|1 large|78|6|1|5|hard boiled
Egg, fried|1 large|92|6|0|7|
Eggs, scrambled|2 large|180|12|3|13|
Omelet with cheese|2 eggs|290|19|3|22|omelette
Bacon|3 slices|160|12|0|12|
Turkey bacon|3 slices|110|9|1|8|
Sausage links|2 links|170|9|1|14|breakfast
Oatmeal|1 cup cooked|160|6|27|3|porridge oats
Overnight oats|1 cup|300|12|46|8|
Cereal, flakes|1 cup|110|2|25|0|corn flakes
Cereal, sweet|1 cup|150|2|33|2|
Granola|1/2 cup|240|6|36|9|
Pancakes|2 medium|230|6|36|7|flapjacks
Waffle|1 round|220|6|25|11|
French toast|2 slices|300|11|34|13|
Maple syrup|2 tablespoons|104|0|27|0|
Bagel, plain|1 medium|270|10|53|2|
Bagel with cream cheese|1 medium|370|12|55|12|
Croissant|1 medium|230|5|26|12|
Muffin, blueberry|1 medium|380|5|54|16|
English muffin|1|135|5|26|1|
Toast, white|1 slice|75|2|14|1|bread
Toast, whole wheat|1 slice|80|4|14|1|bread brown
Toast with butter|1 slice|110|2|14|5|bread
Avocado toast|1 slice|200|5|20|12|
Peanut butter toast|1 slice|190|7|19|10|
Breakfast sandwich, egg and cheese|1|390|17|33|21|bacon
Breakfast burrito|1|480|21|42|25|
Hash browns|1 patty|145|1|15|9|potato
Biscuit with gravy|1|400|9|42|22|
Apple|1 medium|95|0|25|0|fruit
Banana|1 medium|105|1|27|0|fruit
Orange|1 medium|65|1|16|0|fruit
Clementine|1|35|1|9|0|mandarin tangerine fruit
Grapes|1 cup|104|1|27|0|fruit
Strawberries|1 cup|50|1|12|0|berries fruit
Blueberries|1 cup|84|1|21|0|berries fruit
Raspberries|1 cup|64|1|15|1|berries fruit
Watermelon|2 cups|92|2|23|0|fruit
Pineapple|1 cup|82|1|22|0|fruit
Mango|1 cup|100|1|25|1|fruit
Peach|1 medium|59|1|14|0|fruit
Pear|1 medium|101|1|27|0|fruit
Cherries|1 cup|97|2|25|0|fruit
Kiwi|1|42|1|10|0|fruit
Pomegranate seeds|1/2 cup|72|1|16|1|fruit
Dates, medjool|2|133|1|36|0|tamr fruit
Figs, fresh|2 medium|74|1|19|0|teen fruit
Dried apricots|1/4 cup|78|1|20|0|fruit
Raisins|1/4 cup|108|1|29|0|fruit
Avocado|1/2|160|2|9|15|
Carrots|1 cup|52|1|12|0|vegetable
Cucumber|1 cup|16|1|4|0|vegetable
Tomato|1 medium|22|1|5|0|vegetable
Bell pepper|1 medium|31|1|7|0|vegetable
Broccoli, steamed|1 cup|55|4|11|1|vegetable
Green beans|1 cup|44|2|10|0|vegetable
Corn on the cob|1 ear|90|3|19|1|vegetable
Peas|1/2 cup|62|4|11|0|vegetable
Spinach, cooked|1/2 cup|21|3|3|0|vegetable
Asparagus|6 spears|20|2|4|0|vegetable
Roasted vegetables with oil|1 cup|130|3|14|7|veggies
Side salad, no dressing|1 bowl|25|1|5|0|greens
Caesar salad|1 bowl|300|8|13|24|
Caesar salad with chicken|1 large bowl|470|37|15|29|
Greek salad|1 bowl|210|6|12|16|feta
Cobb salad|1 bowl|520|36|13|36|
Ranch dressing|2 tablespoons|130|0|2|13|sauce
Vinaigrette|2 tablespoons|90|0|3|9|dressing
Coleslaw|1/2 cup|150|1|14|10|
Potato salad|1/2 cup|180|3|14|12|
Baked potato|1 medium|161|4|37|0|
Mashed potatoes|1 cup|235|4|35|9|
Sweet potato, baked|1 medium|103|2|24|0|
French fries, small|1 small|230|3|30|11|chips fast food
French fries, medium|1 medium|340|4|44|16|chips fast food
Onion rings|8 rings|330|4|38|18|fast food
Rice, white|1 cup cooked|205|4|45|0|
Rice, brown|1 cup cooked|216|5|45|2|
Fried rice|1 cup|330|9|45|12|chinese
Quinoa|1 cup cooked|222|8|39|4|
Couscous|1 cup cooked|176|6|36|0|
Pasta, plain|1 cup cooked|200|7|39|1|noodles spaghetti
Spaghetti with meat sauce|1 1/2 cups|430|22|54|14|pasta bolognese
Pasta with tomato sauce|1 1/2 cups|330|11|62|4|marinara
Alfredo pasta|1 1/2 cups|640|19|60|36|fettuccine
Mac and cheese|1 cup|380|15|45|15|macaroni
Lasagna|1 piece|400|24|35|18|
Ramen, instant|1 pack|380|8|52|15|noodles soup
Pad thai|1 1/2 cups|540|22|68|20|noodles
Lo mein|1 1/2 cups|420|16|56|15|noodles chinese
Bread, sandwich|1 slice|75|3|14|1|
Garlic bread|1 slice|170|4|21|8|
Dinner roll|1|85|3|14|2|bread
Tortilla, flour|1 medium|145|4|25|3|wrap
Tortilla, corn|2 small|105|3|21|1|
Chicken breast, grilled|4 oz|187|35|0|4|
Chicken thigh, roasted|4 oz|235|29|0|13|
Rotisserie chicken|4 oz|215|29|0|10|roast
Chicken wings|6 small wings|430|37|0|31|
Chicken tenders|3 pieces|400|28|24|21|strips fried fast food
Chicken nuggets|6 pieces|270|14|16|17|fast food
Turkey breast|4 oz|153|34|0|1|
Ground beef, cooked|4 oz|287|29|0|18|hamburger meat
Steak, sirloin|6 oz|350|46|0|17|beef
Steak, ribeye|6 oz|460|42|0|32|beef
Pot roast|4 oz|260|33|0|13|beef
Pork chop|1 medium|250|29|0|14|
Pulled pork|4 oz|250|22|10|13|bbq barbecue
Ham|3 oz|120|16|2|5|
Ribs, pork|4 ribs|480|33|12|33|bbq barbecue
Meatballs|4|280|18|10|18|
Meatloaf|1 slice|290|21|11|18|
Lamb chop|1 medium|240|22|0|16|
Salmon, baked|5 oz|290|31|0|18|fish
Tuna, canned|1 can|120|27|0|1|fish
Tuna salad|1/2 cup|190|16|4|12|fish
White fish, baked|5 oz|150|32|0|2|cod tilapia walleye
Fried fish|1 fillet|280|20|18|14|
Shrimp, cooked|3 oz|85|20|0|0|seafood
Tofu|1/2 block|180|20|5|10|
Black beans|1/2 cup|114|8|20|0|
Lentils|1/2 cup cooked|115|9|20|0|adas
Chickpeas|1/2 cup|135|7|22|2|garbanzo
Baked beans|1/2 cup|155|6|28|2|
Hamburger|1|290|14|32|12|burger fast food
Cheeseburger|1|340|18|33|16|burger fast food
Double cheeseburger|1|470|28|35|25|burger fast food
Large burger with everything|1|650|32|48|37|fast food
Veggie burger|1 with bun|350|19|42|12|
Fried chicken sandwich|1|480|28|44|21|fast food
Grilled chicken sandwich|1|380|35|40|9|fast food
Hot dog|1 with bun|290|11|24|17|
Bratwurst|1 with bun|420|16|28|27|brat sausage
Pizza, cheese|1 slice|285|12|36|10|
Pizza, pepperoni|1 slice|310|13|36|13|
Taco, beef|1|185|9|15|10|mexican fast food
Taco, chicken|1|165|12|15|6|mexican fast food
Burrito, chicken|1 large|790|44|92|27|mexican
Burrito bowl, chicken|1 bowl|650|42|68|24|chicken bowl mexican rice
Quesadilla, chicken|1|520|30|40|27|mexican
Nachos with cheese|1 plate|560|15|56|31|mexican
Chips and salsa|1 basket portion|300|4|38|15|tortilla mexican
Guacamole|1/4 cup|100|1|6|9|
Turkey sandwich|1|330|23|35|11|deli
Ham and cheese sandwich|1|360|21|33|16|deli
BLT sandwich|1|390|14|32|23|bacon
Grilled cheese|1|390|15|30|23|sandwich
Peanut butter and jelly|1 sandwich|380|13|49|16|pbj
Sub sandwich|6 inch|400|21|46|14|hoagie
Chicken wrap|1|430|28|40|18|
Chicken noodle soup|1 cup|80|5|9|2|
Tomato soup|1 cup|100|2|20|1|
Chili with beans|1 cup|290|20|28|11|
Beef stew|1 cup|230|18|18|9|
Sushi roll|8 pieces|300|9|50|7|california
Orange chicken|1 cup|490|24|48|22|chinese
Beef and broccoli|1 cup|270|21|14|14|chinese
Egg roll|1|200|7|20|10|chinese
Curry, chicken|1 cup|290|25|11|16|indian
Hummus|1/4 cup|145|4|12|9|middle eastern
Falafel|3 pieces|170|7|16|9|middle eastern
Falafel wrap|1|530|16|65|23|sandwich middle eastern
Shawarma, chicken|1 wrap|510|33|48|20|middle eastern
Shawarma, beef|1 wrap|580|32|48|29|middle eastern
Shawarma plate with rice|1 plate|760|45|75|31|middle eastern chicken
Kebab, chicken|2 skewers|260|40|4|9|shish tawook taouk kabob middle eastern
Kebab, beef|2 skewers|340|36|4|20|shish kabob middle eastern
Kafta|2 skewers|350|26|4|25|kofta kefta middle eastern
Gyro|1|590|28|50|31|greek
Tabbouleh|1 cup|180|3|18|11|tabouli salad middle eastern
Fattoush|1 bowl|210|4|21|13|salad middle eastern
Baba ghanoush|1/4 cup|90|2|6|7|eggplant middle eastern
Labneh|2 tablespoons|60|3|2|5|yogurt cheese middle eastern
Ful medames|1 cup|230|14|33|5|fava beans foul middle eastern
Mujaddara|1 cup|290|10|46|8|lentils rice middle eastern
Lentil soup|1 cup|180|10|28|3|shorbat adas middle eastern
Maqluba|1 1/2 cups|480|24|55|18|maklouba upside down rice middle eastern
Mansaf|1 plate|780|46|68|36|lamb rice middle eastern
Musakhan|1 piece|590|34|48|29|sumac chicken bread middle eastern
Kibbeh, fried|2 pieces|310|14|24|18|kibbe middle eastern
Stuffed grape leaves|5 pieces|190|3|24|9|warak dolma middle eastern
Stuffed zucchini|2 pieces|260|13|28|11|kousa mahshi middle eastern
Mulukhiyah with chicken|1 cup|230|24|9|11|molokhia middle eastern
Shakshuka|2 eggs|270|15|16|17|eggs tomato middle eastern
Rice with vermicelli|1 cup|250|5|46|5|middle eastern
Pita bread|1 large|165|5|33|1|khubz middle eastern
Manakish with zaatar|1|410|9|52|19|zaatar middle eastern
Cheese manakish|1|460|18|50|21|jibneh middle eastern
Spinach pie|1|230|6|28|11|fatayer sabanekh middle eastern
Baklava|1 piece|230|4|26|13|dessert middle eastern
Knafeh|1 piece|400|10|48|19|kunafa dessert middle eastern
Maamoul|1 cookie|140|2|19|6|dates dessert middle eastern
Tahini|1 tablespoon|89|3|3|8|sauce middle eastern
Toum garlic sauce|1 tablespoon|100|0|1|11|middle eastern
Olives|10|50|0|3|5|zaytoun
Milk, whole|1 cup|149|8|12|8|drink
Milk, 2%|1 cup|122|8|12|5|drink
Milk, skim|1 cup|83|8|12|0|drink
Chocolate milk|1 cup|195|8|26|7|drink
Oat milk|1 cup|120|3|16|5|drink
Almond milk, unsweetened|1 cup|35|1|1|3|drink
Greek yogurt, plain|3/4 cup|100|17|6|1|
Yogurt, fruit|1 small cup|150|6|27|2|
Cottage cheese|1/2 cup|100|13|5|3|
Cheese, cheddar|1 slice|115|7|1|9|
Cheese, mozzarella|1 stick|80|7|1|6|string
Feta cheese|1 oz|75|4|1|6|
Cream cheese|2 tablespoons|100|2|2|10|
Butter|1 tablespoon|102|0|0|12|
Olive oil|1 tablespoon|119|0|0|14|cooking oil
Mayonnaise|1 tablespoon|94|0|0|10|mayo sauce
Ketchup|1 tablespoon|17|0|5|0|sauce
Peanut butter|2 tablespoons|190|7|7|16|
Jam|1 tablespoon|56|0|14|0|jelly
Honey|1 tablespoon|64|0|17|0|
Almonds|1 oz, about 23|164|6|6|14|nuts
Mixed nuts|1 oz|170|5|7|15|
Peanuts|1 oz|166|7|6|14|nuts
Walnuts|1 oz|185|4|4|18|nuts
Pistachios|1 oz|159|6|8|13|nuts
Trail mix|1/4 cup|175|5|17|11|nuts
Protein bar|1|210|20|22|7|snack
Granola bar|1|130|2|20|5|snack
Protein shake|1 scoop with water|120|24|3|2|whey drink
Potato chips|1 oz bag|152|2|15|10|crisps snack
Pretzels|1 oz|108|3|23|1|snack
Popcorn, plain|3 cups|93|3|19|1|snack
Popcorn, buttered|3 cups|170|3|18|10|snack movie
Crackers|6|100|2|13|4|snack
Crackers with cheese|6 with cheese|215|9|14|13|snack
Rice cakes|2|70|1|15|1|snack
Beef jerky|1 oz|116|9|3|7|snack
Chocolate chip cookie|1 medium|150|2|20|7|dessert
Brownie|1 square|240|3|34|11|dessert
Doughnut, glazed|1|260|4|31|14|donut dessert
Cake with frosting|1 slice|380|4|54|17|birthday dessert
Cheesecake|1 slice|400|7|32|28|dessert
Apple pie|1 slice|400|4|55|19|dessert
Ice cream|2/3 cup|210|4|24|11|dessert
Milkshake|1 medium|560|13|80|21|fast food drink dessert
Milk chocolate|1 bar|230|3|26|13|candy
Dark chocolate|1 oz|170|2|13|12|candy
Gummy candy|small handful|130|2|30|0|sweets
Water|1 glass|0|0|0|0|drink
Coffee, black|1 cup|2|0|0|0|drink
Coffee with cream and sugar|1 cup|70|1|9|3|drink
Latte|12 oz|150|10|15|6|coffee drink
Iced coffee, sweet|16 oz|160|2|28|5|drink
Blended coffee drink|16 oz|380|5|60|14|frozen drink
Tea, plain|1 cup|2|0|0|0|drink
Tea with sugar|1 cup|34|0|8|0|shai mint drink
Iced tea, sweet|16 oz|140|0|36|0|drink
Orange juice|1 cup|112|2|26|0|drink
Apple juice|1 cup|114|0|28|0|drink
Lemonade|1 cup|110|0|28|0|drink
Cola|12 oz can|140|0|39|0|soda pop drink
Diet soda|12 oz can|0|0|0|0|pop drink
Sports drink|20 oz|140|0|36|0|drink
Energy drink|12 oz|160|0|40|0|drink
Fruit smoothie|16 oz|270|4|63|1|drink
Hot chocolate|1 cup|190|9|27|6|cocoa drink
Beer|12 oz|153|2|13|0|drink alcohol
Light beer|12 oz|103|1|6|0|drink alcohol
Wine|5 oz|123|0|4|0|drink alcohol red white
Mixed drink|1|170|0|14|0|cocktail alcohol`;
export const FOODS = RAW.split('\n').map(l => { const [t, s, cal, p, c, f, a] = l.split('|'); return { t, s, cal: +cal, p: +p, c: +c, f: +f, a }; });

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const NUMS = [['cal', 'Calories'], ['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']], MAX = { cal: 9999, p: 999, c: 999, f: 999 };
const LOW = 'That’s very low for most adults. A doctor or dietitian can help you pick a number.';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '');
const r1 = n => Math.round(n * 10) / 10, show = n => Math.round(n).toLocaleString('en-US');
const mealNow = () => { const d = new Date(), t = d.getHours() + d.getMinutes() / 60; return t >= 4 && t < 10.5 ? 'Breakfast' : t >= 10.5 && t < 15 ? 'Lunch' : t >= 17 && t < 21.5 ? 'Dinner' : 'Snacks'; };
const mealOf = v => { const s = norm(v ?? ''); return /break|brunch|morning/.test(s) ? 'Breakfast' : /lunch|noon/.test(s) ? 'Lunch' : /dinner|supper|evening/.test(s) ? 'Dinner' : /snack|dessert|drink/.test(s) ? 'Snacks' : ''; };
const shift = (J, d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return J.ymd(x); };
// Reads 650, "650 kcal", "~45g", "1,200" and "600-700" (the middle). Anything else is "not known", never zero.
function num(v, k) {
  let n = null;
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string') {
    const s = v.replace(/(\d)[,\s](?=\d{3}(?!\d))/g, '$1').replace(/(\d+(?:\.\d+)?)(\s*(?:-|–|—|to)\s*)(\d+(?:\.\d+)?)\s*k(?![a-z])/gi, (_, a, sep, b) => (+a < 100 ? a * 1000 : a) + sep + b * 1000).replace(/(\d+(?:\.\d+)?)\s*k(?![a-z])/gi, (_, a) => String(a * 1000));
    const N = '(\\d+(?:\\.\\d+)?)', R = N + '(?:\\s*[a-z]*\\s*(?:-|–|—|to)\\s*' + N + ')?', at = unit => new RegExp(R + unit, 'i').exec(s);
    // A number with its own unit wins, so "1/2 cup, 200 cal" is 200 and "650 kcal (2720 kJ)" is 650.
    let m = at(k === 'cal' ? '\\s*(?:k?cals?|(?:kilo)?calories?)(?![a-z])' : '\\s*(?:g|grams?)(?![a-z])'), kj = false;
    if (!m && k === 'cal') { m = at('\\s*(?:kj|kilojoules?)(?![a-z])'); kj = !!m; }
    m ||= at('');
    if (m && !/^\s*-/.test(s)) { n = m[2] ? (+m[1] + +m[2]) / 2 : +m[1]; if (kj) n /= 4.184; }
  }
  return n != null && isFinite(n) && n >= 0 && n <= MAX[k] ? r1(n) : null;
}
const has = e => NUMS.some(([k]) => e[k] != null);
const all = J => J.get('food', []).filter(e => e && typeof e.t === 'string' && typeof e.d === 'string');
const save = (J, l) => J.set('food', l);
const quiet = (J, fn) => J.quiet ? J.quiet(fn) : fn();
const conf = J => ({ mode: 'all', target: {}, ...J.get('foodSet', {}) });
const favs = J => J.get('foodFav', []).filter(x => x && typeof x.t === 'string');
const meals = J => J.get('foodSaved', []).filter(x => x && Array.isArray(x.items));
const core = e => ({ t: e.t, s: e.s, n: e.n, cal: e.cal ?? null, p: e.p ?? null, c: e.c ?? null, f: e.f ?? null });
const sum = l => { const o = {}; for (const [k] of NUMS) o[k] = l.some(e => e[k] != null) ? l.reduce((a, e) => a + (e[k] || 0), 0) : null; return o; };
const byKey = (a, b) => norm(a.t) === norm(b.t);
const keysFor = m => m === 'all' ? NUMS : m === 'protein' ? [NUMS[1]] : [];
function line(e, m) {
  if (m === 'photos') return '';
  const l = keysFor(m).filter(([k]) => e[k] != null).map(([k, n]) => k === 'cal' ? show(e.cal) + '\u00a0cal' : show(e[k]) + '\u00a0g\u00a0' + n.toLowerCase());
  return l.length ? 'About ' + l.join(', ') : e.wait ? 'Waiting for numbers' : 'No numbers';
}
const put = (J, items, d, meal, extra) => save(J, [...all(J), ...items.map(x => ({ id: uid(), at: Date.now(), d, meal, ...core(x), ...(x.ph ? { ph: x.ph } : {}), ...extra }))]);

const CSS = `.fd-nav{display:flex;align-items:center;gap:8px}.fd-nav b{flex:1;text-align:center;font:700 18px/1.2 Display,Arabic,system-ui}.fd-nav .btn{width:46px;padding:0;font-size:22px}
.fd-tot{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.fd-tot>div{background:var(--card2);border-radius:16px;padding:12px;min-width:0}.fd-tot>.w{grid-column:1/-1}.fd-tot b{display:block;font:700 22px/1.15 Display,Arabic}.fd-tot .w b{font-size:34px}.fd-tot span{font-size:14px;color:var(--mut)}.fd-tot .bar{height:7px;margin-top:8px}.fd-tot .bar i{background:var(--accl,var(--acc))}
.fd-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.fd-two .btn{padding:11px 8px}.fd-two>:only-child,.fd-two .w{grid-column:1/-1}
.fd-th{flex:none;width:56px;height:56px;border-radius:14px;background:var(--card2);overflow:hidden;display:grid;place-items:center;color:var(--mut)}.fd-th svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.fd-th img{width:100%;height:100%;object-fit:cover;display:block}
.fd-big{width:100%;height:auto;min-height:120px;max-height:44dvh;border-radius:18px;place-self:center}.fd-big img{height:auto;max-height:44dvh;object-fit:contain}
.fd-it{flex:1;min-width:0;min-height:44px;display:flex;align-items:center;gap:12px;border:0;background:none;color:inherit;font:inherit;text-align:start;padding:0;cursor:pointer}.fd-it>span:last-child{min-width:0}.fd-it small{line-height:1.35}
.fd-meal{padding-top:6px}.fd-meal+.fd-meal{border-top:1px solid var(--line);padding-top:12px}.fd-meal .row{min-height:44px}
.fd-bars{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}.fd-bars button{border:0;background:none;color:inherit;font:600 14px/1.2 Body,Arabic,system-ui;padding:4px 0;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;border-radius:12px;min-width:0}.fd-bars button.on{background:var(--card2)}.fd-bars em{font-style:normal;font-size:12.5px;min-height:16px}.fd-bars i{height:96px;width:62%;max-width:34px;display:flex;align-items:flex-end}.fd-bars i u{display:block;width:100%;background:var(--accl,var(--acc));border-radius:6px 6px 2px 2px}.fd-bars .fd-th{width:100%;height:auto;aspect-ratio:1;border-radius:10px}
.fd-meals{display:grid;grid-template-columns:repeat(4,auto);gap:6px}.fd-meals .chip{padding:12px 4px;font-size:14px;min-width:0}
.fd-num{display:grid;grid-template-columns:1fr 1fr;gap:12px}.fd-step{display:flex;align-items:center;gap:10px}.fd-step .btn{width:48px;padding:0;font-size:22px}.fd-step b{min-width:92px;text-align:center}
.fd-radio{display:flex;gap:12px;align-items:center;min-height:48px;cursor:pointer}.fd-radio input{width:22px;height:22px;flex:none;accent-color:var(--acc);margin:0}
.fd-res{max-height:46dvh;overflow:auto;overscroll-behavior:contain}`;
const style = () => { if (!document.getElementById('fd-css')) { const s = document.createElement('style'); s.id = 'fd-css'; s.textContent = CSS; document.head.append(s); } };

// Which day is open. Goes back to today when the date changes.
let view = '', viewOn = '', drafts = null, pasteFor = ''; // pasteFor: the photo whose own Paste button was tapped
const dayOf = J => { if (viewOn !== J.today()) { viewOn = J.today(); view = viewOn; } return view; };
const PICTURE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 3 2.500 4-4 4 4"/></svg>';
function thumb(J, key, name, big) {
  const box = J.h('span', { class: 'fd-th' + (big ? ' fd-big' : ''), html: PICTURE });
  Promise.resolve(J.photos.get(key)).then(b => {
    if (!b) return; const u = URL.createObjectURL(b), im = J.h('img', { alt: big ? 'Photo of ' + name : '' }), end = () => URL.revokeObjectURL(u);
    im.onload = () => { box.replaceChildren(im); end(); }; im.onerror = end; im.src = u;
  }).catch(() => { });
  return box;
}
function chips(J, list, cur, label, pick) {
  const box = J.h('div', { class: list === MEALS ? 'fd-meals' : 'row', role: 'group', 'aria-label': label }, list.map(v => J.h('button', { type: 'button', class: 'chip' + (v === cur ? ' on' : ''), 'aria-pressed': String(v === cur), onclick: e => { for (const b of box.children) { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } pick(v); } }, v)));
  return box;
}
const STEPS = [.25, .5, .75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10], FR = { .25: '1/4', .5: '1/2', .75: '3/4', 1.5: '1 1/2', 2.5: '2 1/2' };
function stepper(J, n, on) {
  const out = J.h('b', { 'aria-live': 'polite' }), say = () => { out.textContent = `${FR[n] || n} serving${n > 1 ? 's' : ''}`; };
  const go = d => { const next = d > 0 ? STEPS.find(x => x > n) : [...STEPS].reverse().find(x => x < n); if (next) { const was = n; n = next; say(); on(n, was); } }; say();
  return J.h('div', { class: 'fd-step' }, J.h('button', { type: 'button', class: 'btn', 'aria-label': 'Less', onclick: () => go(-1) }, '−'), out, J.h('button', { type: 'button', class: 'btn', 'aria-label': 'More', onclick: () => go(1) }, '+'));
}

/* ---- Photos ---- */
// A label holding the file input: works on every phone and needs no script to open the picker.
function photoButton(J, cls, meal) {
  const inp = J.h('input', { type: 'file', accept: 'image/*', style: 'position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:0', 'aria-label': 'Add a photo of food' });
  const lab = J.h('span', {}, 'Add a photo');
  inp.addEventListener('change', async () => {
    const file = inp.files[0]; inp.value = ''; if (!file) return; lab.textContent = 'Saving…'; inp.disabled = true;
    let step = 'open';
    try {
      const blob = await J.shrink(file, 900); step = 'save'; const key = 'food-' + uid(); await J.photos.put(key, blob); J.tap?.();
      quiet(J, () => J.set('foodPh', { ...J.get('foodPh', {}), [key]: 0 }));
      const c = conf(J), e = { id: uid(), at: Date.now(), d: dayOf(J), meal: meal || mealNow(), t: 'Photo', ph: key, ...(c.mode === 'photos' ? {} : { wait: true }) };
      save(J, [...all(J), e]); J.redraw(); photoSheet(J, e.id, blob);
    } catch (err) { console.warn(err); J.toast(step === 'open' ? 'That photo would not open. Try another one, or a screenshot of it.' : 'This phone could not save the photo. Free up some space and try again.'); }
    lab.textContent = 'Add a photo'; inp.disabled = false;
  });
  return J.h('span', { class: 'btn ' + cls, style: 'position:relative;overflow:hidden' }, lab, inp);
}
const patch = (J, id, o) => save(J, all(J).map(e => e.id === id ? { ...e, ...o } : e));
export function prompt(meal, protein) {
  const m = meal === 'Snacks' ? 'snack' : meal.toLowerCase(), ex = protein ? `{"food":[{"t":"Chicken bowl","meal":"${meal === 'Snacks' ? 'Snack' : meal}","p":45}]}` : `{"food":[{"t":"Chicken bowl","meal":"${meal === 'Snacks' ? 'Snack' : meal}","cal":650,"p":45,"c":60,"f":20}]}`;
  return `This is a photo of my ${m}. Help me write down a rough estimate of ${protein ? 'the protein' : 'what is in it'}. If you can't see a photo, ask me to add it first.

1. Tell me in a line or two what you see.
2. If you are not sure about the portion size, cooking oil, sauces or drinks, ask me up to 3 short questions, one at a time, and wait for my answers.
3. Then give an honest range for each food${protein ? ', in grams of protein. Leave calories out completely' : ', for calories, protein, carbs and fat'}. Say what you are least sure about. A photo can't show exact amounts.
4. Finish with one code box in exactly this shape, one entry per food, plain numbers from the middle of each range:
${ex}
"t" is a short name. "meal" is Breakfast, Lunch, Dinner or Snack.${protein ? ' "p" is grams of protein.' : ' "cal" is calories, "p", "c" and "f" are grams of protein, carbs and fat.'}

Please keep it neutral and kind. Don't call any food good or bad, don't comment on how much I ate or on my body, and don't suggest dieting, eating less, losing weight or a daily calorie target.`;
}
// The photo is loaded before the button is drawn, because a phone only allows sharing straight from the tap.
function claudePart(J, id, blob, shut) {
  const box = J.h('div', { class: 'stack' }), h = J.h;
  const text = () => prompt(all(J).find(x => x.id === id)?.meal || mealNow(), conf(J).mode === 'protein');
  const mark = () => quiet(J, () => patch(J, id, { wait: true, sent: Date.now() }));
  const fallback = () => { shut(); J.ask(text(), { title: 'Send photo to Claude', code: true, tip: 'In Claude, tap + and add the photo' }); };
  const draw = b => {
    let files = null; try { const f = b && new File([b], 'food.jpg', { type: 'image/jpeg' }); if (f && navigator.share && navigator.canShare?.({ files: [f] })) files = [f]; } catch { }
    box.replaceChildren(...[
      h('button', { class: 'btn pri full', onclick: () => {
        mark(); const t = text(); if (!files) return fallback();
        J.copy(t); navigator.share({ files, text: t }).catch(e => { if (e?.name !== 'AbortError') fallback(); });
      } }, 'Send photo to Claude'),
      h('p', { class: 'muted small' }, files ? 'Pick Claude in the list that opens. The question is copied too, so if it’s missing in Claude, press and hold to paste it. When Claude answers, copy its code box and come back here.' : 'This opens your own free Claude with the question ready. Tap + there and add the same photo.'),
      h('button', { class: 'btn full', onclick: () => { shut(); pasteTo(J, id); } }, 'Paste Claude’s answer')]);
  };
  if (blob) draw(blob); else { box.append(h('p', { class: 'muted' }, 'Getting the photo…')); Promise.resolve(J.photos.get(all(J).find(x => x.id === id)?.ph)).catch(() => null).then(draw); }
  return box;
}
function photoSheet(J, id, blob) {
  const { h } = J, e = all(J).find(x => x.id === id), c = conf(J); if (!e) return;
  const name = h('input', { class: 'inp', placeholder: 'Like: chicken and rice', maxlength: 80, value: e.t === 'Photo' ? '' : e.t });
  const keep = extra => { const now = all(J).find(x => x.id === id); if (now) patch(J, id, { t: name.value.trim() || now.t, ...extra }); };
  const close = J.sheet('Photo saved', thumb(J, e.ph, e.t, true), chips(J, MEALS, e.meal, 'Which meal', v => { patch(J, id, { meal: v }); J.redraw(); }),
    c.mode === 'photos' ? h('label', { class: 'f' }, 'What is it? You can leave this empty.', name) : [claudePart(J, id, blob, () => close()),
      h('button', { class: 'btn full', onclick: () => { close(); form(J, id); } }, 'Type the numbers myself')],
    h('button', { class: 'btn full' + (c.mode === 'photos' ? ' pri' : ''), onclick: () => { keep(c.mode === 'photos' ? {} : { wait: false }); close(); J.redraw(); } }, c.mode === 'photos' ? 'Done' : 'Just keep the photo'));
}
// Photos nobody points to any more are removed a day later, so Undo still has them.
function tidy(J) {
  const m = J.get('foodPh', {}), used = new Set([...all(J), ...meals(J).flatMap(x => x.items)].map(e => e.ph).filter(Boolean)), out = {}; let changed = false;
  for (const [k, gone] of Object.entries(m)) {
    if (used.has(k)) { out[k] = 0; if (gone) changed = true; }
    else if (!gone) { out[k] = Date.now(); changed = true; }
    else if (Date.now() - gone > 864e5) { changed = true; Promise.resolve(J.photos.del(k)).catch(() => { }); }
    else out[k] = gone;
  }
  if (changed) quiet(J, () => J.set('foodPh', out));
}

/* ---- Add and edit ---- */
function form(J, id, start = {}) {
  const { h } = J, m = conf(J).mode, old = id && all(J).find(e => e.id === id), e = old || { t: '', meal: start.meal || mealNow(), ...start }; let meal = e.meal, d = e.d || dayOf(J); const curDay = J.today(), vals = core(e);
  const name = h('input', { class: 'inp', value: e.t === 'Photo' ? '' : e.t, maxlength: 80, placeholder: 'Like: chicken and rice', autocomplete: 'off' }), err = h('p', { role: 'alert', style: 'font-weight:600' });
  const inps = {}, touched = new Set(), nums = keysFor(m).map(([k, n]) => h('label', { class: 'f' }, k === 'cal' ? n : n + ', grams', inps[k] = h('input', { class: 'inp', inputmode: 'decimal', autocomplete: 'off', value: vals[k] == null ? '' : String(Math.round(vals[k])), oninput: () => touched.add(k) })));
  const read = () => { for (const k of touched) { const s = inps[k].value.trim(), v = num(s, k); if (s && v == null) { inps[k].focus(); return `Check ${NUMS.find(x => x[0] === k)[1].toLowerCase()}. It should be a number up to ${show(MAX[k])}.`; } vals[k] = v; } touched.clear(); return ''; };
  const done = () => {
    const bad = read(); if (bad) { err.textContent = bad; return; }
    const t = name.value.trim() || (old?.ph ? e.t : ''); if (!t) { err.textContent = 'Type what it was first.'; return name.focus(); }
    const o = { t, meal, d, n: vals.n, s: vals.s, cal: vals.cal, p: vals.p, c: vals.c, f: vals.f };
    if (old) { if (has(o)) o.wait = false; patch(J, id, o); } else save(J, [...all(J), { id: uid(), at: Date.now(), ...o }]);
    close(); if (curDay !== J.today() && d <= J.today()) { viewOn = J.today(); view = d; } J.redraw(); J.toast(old ? 'Saved' : 'Added');
  };
  const date = h('input', { class: 'inp', type: 'date', value: d, max: J.today(), onchange: () => { if (/^\d{4}-\d\d-\d\d$/.test(date.value)) d = date.value; } });
  const isFav = () => favs(J).some(x => byKey(x, e));
  const close = J.sheet(old ? 'Edit' : 'Type it in', old?.ph && thumb(J, old.ph, e.t, true),
    h('form', { class: 'stack', onsubmit: ev => { ev.preventDefault(); done(); } }, h('label', { class: 'f' }, 'What was it?', name), chips(J, MEALS, meal, 'Which meal', v => { meal = v; }),
      old && has(old) && m !== 'photos' && stepper(J, vals.n || 1, (n, was) => { read(); for (const [k] of NUMS) if (vals[k] != null) { vals[k] = vals[k] * n / was; if (inps[k]) inps[k].value = String(Math.round(vals[k])); } vals.n = n; }),
      nums.length > 0 && [h('div', { class: nums.length > 1 ? 'fd-num' : 'stack' }, nums), h('p', { class: 'muted small' }, 'Guesses are fine. Leave any box empty if you don’t know.')],
      old && h('label', { class: 'f' }, 'Day', date), err, h('button', { class: 'btn pri full' }, old ? 'Save' : 'Add')),
    old?.ph && !has(old) && m !== 'photos' && h('div', { class: 'stack' }, h('h3', {}, 'Or get an estimate'), claudePart(J, id, null, () => close())),
    old && h('div', { class: 'fd-two' },
      h('button', { class: 'btn', onclick: ev => { const on = isFav(); J.set('foodFav', on ? favs(J).filter(x => !byKey(x, e)) : [...favs(J), core(old)]); ev.currentTarget.textContent = on ? 'Add to favorites' : 'Remove favorite'; J.toast(on ? 'Removed from favorites' : 'Added to favorites'); } }, isFav() ? 'Remove favorite' : 'Add to favorites'),
      h('button', { class: 'btn', onclick: () => { close(); copySheet(J, [old], old.meal, old.t); } }, 'Copy'),
      old.ph && h('button', { class: 'btn', onclick: () => { patch(J, id, { ph: undefined, wait: false }); close(); J.redraw(); J.toast('Photo removed', () => { patch(J, id, { ph: old.ph, wait: old.wait }); J.redraw(); }); } }, 'Remove photo'),
      h('button', { class: 'btn', onclick: () => { close(); drop(J, id); } }, 'Delete')));
}
function drop(J, id) {
  const l = all(J), i = l.findIndex(e => e.id === id); if (i < 0) return; const e = l[i];
  save(J, l.filter(x => x.id !== id)); J.redraw();
  J.toast('Deleted', () => { const now = all(J); if (!now.some(x => x.id === id)) { now.splice(Math.min(i, now.length), 0, e); save(J, now); } J.redraw(); });
}
function copySheet(J, items, meal, title) {
  const { h } = J; let to = J.today(), m = meal;
  const date = h('input', { class: 'inp', type: 'date', value: to, max: J.today(), onchange: () => { if (/^\d{4}-\d\d-\d\d$/.test(date.value)) to = date.value; } }), err = h('p', { role: 'alert', style: 'font-weight:600' });
  const close = J.sheet('Copy ' + title, h('label', { class: 'f' }, 'To which day', date), chips(J, MEALS, m, 'Which meal', v => { m = v; }), err, h('button', { class: 'btn pri full', onclick: () => { if (to > J.today()) { err.textContent = 'Pick today or a day before it.'; return date.focus(); } put(J, items, to, m); close(); J.redraw(); J.toast(`Copied to ${J.nice(to)}`); } }, 'Copy'));
}
function mealSheet(J, meal, d) {
  const { h } = J, l = all(J).filter(e => e.d === d && e.meal === meal), name = h('input', { class: 'inp', maxlength: 60, value: l.map(e => e.t).filter(t => t !== 'Photo').join(', ').slice(0, 60), placeholder: 'Like: usual breakfast' });
  const close = J.sheet(meal, h('button', { class: 'btn full', onclick: () => { close(); copySheet(J, l, meal, meal.toLowerCase()); } }, 'Copy this meal to another day'),
    h('label', { class: 'f' }, 'Save it to use again. Name it:', name), h('button', { class: 'btn pri full', onclick: () => { const t = name.value.trim() || meal; J.set('foodSaved', [...meals(J).filter(x => norm(x.t) !== norm(t)), { id: uid(), t, items: l.map(e => ({ ...core(e), ...(e.ph ? { ph: e.ph } : {}) })) }]); close(); J.redraw(); J.toast('Saved. Find it under Favorites and saved.'); } }, 'Save this meal'));
}
// Every word typed must start a word in the name or its other names.
export function find(q, list) {
  const w = norm(q).split(/[^a-z0-9%\u0600-\u06ff]+/).filter(Boolean); if (!w.length) return [];
  const hit = f => { const n = norm(f.t).split(/[^a-z0-9%\u0600-\u06ff]+/), a = norm(f.a || '').split(' '); let s = 0; for (const x of w) { const i = n.findIndex(y => y.startsWith(x)); if (i >= 0) s += (n[i] === x ? 0 : 1) + i; else if (a.some(y => y.startsWith(x))) s += 8; else return -1; } return s; };
  return list.map(f => [hit(f), f]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
function searchSheet(J, meal0) {
  const { h } = J, m = conf(J).mode; let meal = meal0 || mealNow(), added = 0; const d = dayOf(J);
  const body = h('div', { class: 'stack' }), q = h('input', { class: 'inp', type: 'search', placeholder: 'Search foods', 'aria-label': 'Search foods', autocomplete: 'off', enterkeyhint: 'search', oninput: () => list() }), res = h('ul', { class: 'list fd-res' });
  const mine = () => { const seen = new Set(), o = []; for (const e of [...favs(J), ...all(J).slice(-150).reverse()]) { const k = norm(e.t); if (has(e) && !seen.has(k)) { seen.add(k); const n = e.n || 1; o.push({ ...core(e), ...Object.fromEntries(NUMS.map(([x]) => [x, e[x] == null ? null : e[x] / n])), n: undefined }); } } return o; };
  const row = f => h('li', { class: 'item' }, h('button', { class: 'fd-it', onclick: () => pick(f) }, h('span', { dir: 'auto' }, f.t, h('small', {}, [f.s, line(f, m)].filter(Boolean).join(' · ')))));
  const list = () => {
    const s = q.value.trim(), own = mine(), names = new Set(own.map(x => norm(x.t))), got = s ? find(s, [...own, ...FOODS.filter(f => !names.has(norm(f.t)))]).slice(0, 40) : own.slice(0, 12); res.scrollTop = 0;
    res.replaceChildren(...(got.length ? got.map(row) : [h('li', { class: 'muted', style: 'padding:10px 0' }, s ? 'Not in the list. You can type it in yourself.' : 'Type a food, like egg, rice, shawarma or latte.')]), s && h('li', { class: 'item' }, h('button', { class: 'btn full', onclick: () => { close(); form(J, null, { t: s, meal }); } }, `Type in “${s}” myself`)));
  };
  const pick = f => {
    let n = 1; const out = h('p', { style: 'font-weight:600' }), at = () => ({ ...f, n, ...Object.fromEntries(NUMS.map(([k]) => [k, f[k] == null ? null : r1(f[k] * n)])) }), say = () => { out.textContent = line(at(), m); }; say();
    body.replaceChildren(h('h3', { dir: 'auto' }, f.t), h('p', { class: 'muted' }, f.s ? 'One serving is ' + f.s : 'One serving, as you logged it before'), stepper(J, 1, v => { n = v; say(); }), out, chips(J, MEALS, meal, 'Which meal', v => { meal = v; }),
      h('button', { class: 'btn pri full', onclick: () => { put(J, [at()], d, meal); added++; q.value = ''; J.redraw(); home(); J.toast(`Added ${f.t}`); } }, 'Add to ' + (d === J.today() ? 'today' : J.nice(d))), h('button', { class: 'btn full', onclick: home }, 'Back to search'));
  };
  const home = () => { body.replaceChildren(q, res, added > 0 && h('button', { class: 'btn pri full', onclick: () => close() }, 'Done')); list(); };
  home(); const close = J.sheet('Search foods', body, h('p', { class: 'muted small' }, 'Typical values for a normal serving. Yours may differ.')); q.focus();
}
function savedSheet(J, meal0) {
  const { h } = J, d = dayOf(J), m = conf(J).mode, y = shift(J, d, -1), yl = all(J).filter(e => e.d === y), word = d === J.today() ? 'yesterday' : 'the day before', box = h('div', { class: 'stack' });
  const add = (items, meal, what) => { put(J, items, d, meal); close(); J.redraw(); J.toast('Added ' + what); };
  const row = (t, sub, onadd, ondel) => h('li', { class: 'item' }, h('span', { class: 'grow', dir: 'auto' }, t, sub && h('small', {}, sub)), h('button', { class: 'btn sm', 'aria-label': 'Add ' + t, onclick: onadd }, 'Add'), ondel && h('button', { class: 'x', 'aria-label': 'Delete ' + t, onclick: ondel }, '×'));
  const del = (key, list, x) => { const was = list(J), i = was.indexOf(was.find(z => z.t === x.t)); J.set(key, was.filter(z => z.t !== x.t)); draw(); J.toast('Deleted', () => { const now = list(J); if (!now.some(z => z.t === x.t)) { now.splice(i, 0, x); J.set(key, now); } draw(); J.redraw(); }); };
  const names = l => l.map(e => e.t).join(', ');
  const draw = () => {
    const f = favs(J), s = meals(J), ym = MEALS.filter(k => yl.some(e => e.meal === k));
    box.replaceChildren(
      h('h3', {}, 'Same as ' + word), ym.length ? h('ul', { class: 'list' }, ym.length > 1 && row('The whole day', '', () => { save(J, [...all(J), ...yl.map(e => ({ id: uid(), at: Date.now(), d, meal: e.meal, ...core(e), ...(e.ph ? { ph: e.ph } : {}) }))]); close(); J.redraw(); J.toast('Added the whole day'); }), ym.map(k => row(k, names(yl.filter(e => e.meal === k)), () => add(yl.filter(e => e.meal === k), k, k.toLowerCase())))) : h('p', { class: 'muted' }, 'Nothing was logged that day.'),
      h('h3', {}, 'Saved meals'), s.length ? h('ul', { class: 'list' }, s.map(x => row(x.t, m === 'photos' ? '' : line(sum(x.items), m), () => add(x.items, meal0 || mealNow(), x.t), () => del('foodSaved', meals, x)))) : h('p', { class: 'muted' }, 'To save one, tap Options beside a meal you logged.'),
      h('h3', {}, 'Favorites'), f.length ? h('ul', { class: 'list' }, f.map(x => row(x.t, line(x, m), () => add([x], meal0 || mealNow(), x.t), () => del('foodFav', favs, x)))) : h('p', { class: 'muted' }, 'To add one, tap a food you logged, then Add to favorites.'));
  };
  draw(); const close = J.sheet('Favorites and saved', box);
}

/* ---- Which photo an answer belongs to ---- */
const waiting = J => { const when = e => e.sent || e.at || 0; return all(J).filter(e => e.wait && e.ph && Date.now() - when(e) < 1728e5).sort((a, b) => (!!b.sent - !!a.sent) || when(b) - when(a)); };
// Remembered only while that paste box is open, so a later paste from somewhere else isn't tied to it.
function pasteTo(J, id) { pasteFor = id; J.paste(); const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) new MutationObserver((_, o) => { if (!d.isConnected) { o.disconnect(); if (pasteFor === id) pasteFor = ''; } }).observe(document.body, { childList: true }); }
function pasteAsk(J) {
  const l = waiting(J), { h } = J; if (l.length < 2) return pasteTo(J, l[0]?.id || '');
  const close = J.sheet('Which photo is the answer for?', h('ul', { class: 'list' }, l.map(e => h('li', { class: 'item' }, h('button', { class: 'fd-it', onclick: () => { close(); pasteTo(J, e.id); } }, thumb(J, e.ph, e.t), h('span', { dir: 'auto' }, e.t === 'Photo' ? e.meal : e.t, h('small', {}, [J.nice(e.d), new Date(e.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })].join(', '))))))));
}

/* ---- Cards ---- */
// Only the numbers that are known are said out loud.
const soFar = (t, m, n, short) => { const l = [m !== 'protein' && t.cal != null && `${show(t.cal)} calories`, (m === 'protein' || !short) && t.p != null && `${show(t.p)} g protein`].filter(Boolean); return l.length ? 'About ' + l.join(' and ') : `${n} logged`; };
function buttons(J) {
  const m = conf(J).mode, { h } = J;
  return h('div', { class: 'fd-two' }, photoButton(J, 'pri w'), m !== 'photos' && h('button', { class: 'btn', onclick: () => searchSheet(J) }, 'Search foods'), h('button', { class: 'btn', onclick: () => form(J, null, {}) }, 'Type it in'), h('button', { class: 'btn' + (m === 'photos' ? '' : ' w'), onclick: () => savedSheet(J) }, m === 'photos' ? 'Saved' : 'Favorites and saved'));
}
function totals(J, l) {
  const { h } = J, c = conf(J), t = sum(l), none = l.filter(e => !has(e)).length;
  if (c.mode === 'photos') return null;
  return [h('div', { class: 'fd-tot' }, keysFor(c.mode).map(([k, n]) => { const g = c.target[k]; return h('div', { class: k === 'cal' || c.mode === 'protein' ? 'w' : '' }, h('b', {}, t[k] == null && l.length ? '–' : show(t[k]) + (k === 'cal' ? '' : ' g')), h('span', {}, n + (g ? `, target ${show(g)}` : '')), g > 0 && h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, t[k] / g * 100)}%` }))); })),
    h('p', { class: 'muted small' }, 'These are estimates, not exact amounts.' + (none ? ` ${none} ${none === 1 ? 'thing has' : 'things have'} no numbers.` : ''))];
}
const itemRow = (J, e) => { const m = conf(J).mode, sub = line(e, m); return J.h('li', { class: 'item' }, J.h('button', { class: 'fd-it', 'aria-label': 'Edit ' + e.t, onclick: () => form(J, e.id) }, e.ph && thumb(J, e.ph, e.t), J.h('span', { dir: 'auto' }, e.t, sub && J.h('small', {}, sub))), J.h('button', { class: 'x', 'aria-label': 'Delete ' + e.t, onclick: () => drop(J, e.id) }, '×')); };

export default {
  id: 'food', title: 'Food', icon: 'food', s: 'Log food with a photo or a quick search', code: 'food',
  card(root, J) {
    style(); const { h } = J, m = conf(J).mode, l = all(J).filter(e => e.d === J.today()), t = sum(l), pics = l.filter(e => e.ph).slice(-5), wait = m !== 'photos' && l.filter(e => e.wait).length;
    const text = !l.length ? 'Nothing logged yet today. Start with a photo or a search.' : m === 'photos' || !l.some(has) ? `${l.length} logged today` : soFar(t, m, l.length) + ' so far today';
    // From the Today page everything goes on today, whatever day was open on the full page.
    const now = fn => () => { view = viewOn = J.today(); fn(); }, pic = photoButton(J, 'pri'); pic.addEventListener('click', now(() => { }), true);
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Food', h('button', { class: 'btn sm', onclick: now(() => J.open('food')) }, 'Open')), h('p', { class: l.length ? '' : 'muted' }, text), pics.length > 0 && h('div', { class: 'row' }, pics.map(e => thumb(J, e.ph, e.t))), wait > 0 && h('p', { class: 'muted small' }, wait === 1 ? '1 photo is waiting for numbers.' : `${wait} photos are waiting for numbers.`),
      h('div', { class: 'fd-two' }, pic, m === 'photos' ? h('button', { class: 'btn', onclick: now(() => form(J, null, {})) }, 'Type it in') : h('button', { class: 'btn', onclick: now(() => searchSheet(J)) }, 'Search foods'))));
  },
  page(root, J) {
    style(); tidy(J); const { h } = J, d = dayOf(J), c = conf(J), m = c.mode, every = all(J), l = every.filter(e => e.d === d), y = shift(J, d, -1), to = x => { view = x; J.redraw(); };
    const main = h('section', { class: 'card' }, h('h2', {}, 'My day'), h('div', { class: 'fd-nav' }, h('button', { class: 'btn', 'aria-label': 'Day before', onclick: () => to(y) }, '‹'), h('b', {}, d === shift(J, J.today(), -1) ? 'Yesterday' : J.nice(d)), h('button', { class: 'btn', 'aria-label': 'Day after', disabled: d >= J.today(), onclick: () => to(shift(J, d, 1)) }, '›')),
      d !== J.today() && h('button', { class: 'btn sm', onclick: () => to(J.today()) }, 'Back to today'), totals(J, l), buttons(J), every.some(e => e.wait) && m !== 'photos' && h('button', { class: 'btn full', onclick: () => pasteAsk(J) }, 'Paste Claude’s answer'));
    const ate = h('section', { class: 'card' }, h('h2', {}, 'What I ate'), !l.length && h('p', { class: 'muted' }, 'Nothing here yet. Add a photo, or tap Add beside a meal.'), MEALS.map(k => {
      const it = l.filter(e => e.meal === k), was = every.filter(e => e.d === y && e.meal === k);
      return h('div', { class: 'fd-meal' }, h('div', { class: 'row between' }, h('h3', { class: 'grow' }, k), it.length > 0 && h('button', { class: 'btn sm', 'aria-label': `Options for ${k.toLowerCase()}`, onclick: () => mealSheet(J, k, d) }, 'Options'), h('button', { class: 'btn sm', 'aria-label': `Add to ${k.toLowerCase()}`, onclick: () => m === 'photos' ? form(J, null, { meal: k }) : searchSheet(J, k) }, 'Add')),
        it.length ? h('ul', { class: 'list' }, it.map(e => itemRow(J, e))) : was.length > 0 && h('button', { class: 'btn sm', onclick: () => { put(J, was, d, k); J.redraw(); J.toast('Added ' + k.toLowerCase()); } }, d === J.today() ? 'Same as yesterday' : 'Same as the day before'));
    }));
    const days = [6, 5, 4, 3, 2, 1, 0].map(n => shift(J, J.today(), -n)), kinds = keysFor(m), pickK = kinds.some(x => x[0] === c.chart) ? c.chart : kinds[0]?.[0];
    const tot = days.map(x => sum(every.filter(e => e.d === x))[pickK] || 0), top = Math.max(1, ...tot), wd = x => new Date(x + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' });
    const week = h('section', { class: 'card' }, h('h2', {}, 'Food, last 7 days'), kinds.length > 1 && chips(J, kinds.map(x => x[1]), kinds.find(x => x[0] === pickK)[1], 'What to show', v => { quiet(J, () => J.set('foodSet', { ...conf(J), chart: kinds.find(x => x[1] === v)[0] })); J.redraw(); }),
      h('div', { class: 'fd-bars' }, days.map((x, i) => { const ph = !kinds.length && every.filter(e => e.d === x && e.ph).pop(), unit = pickK === 'cal' ? ' calories' : ' grams'; return h('button', { class: x === d ? 'on' : '', 'aria-label': `${J.nice(x)}${kinds.length ? ', about ' + show(tot[i]) + unit : ''}. Open this day.`, onclick: () => to(x) }, kinds.length ? [h('em', {}, tot[i] ? show(tot[i]) : ''), h('i', {}, h('u', { style: `height:${tot[i] / top * 100}%` }))] : ph ? thumb(J, ph.ph, ph.t) : h('span', { class: 'fd-th' }), wd(x)); })),
      h('p', { class: 'muted small' }, kinds.length ? `Estimated ${kinds.find(x => x[0] === pickK)[1].toLowerCase()}${pickK === 'cal' ? '' : ' in grams'}. Empty days just mean nothing was logged. Tap a day to open it.` : 'The last photo from each day. Tap a day to open it.'));
    root.append(h('div', { class: 'cols' }, h('div', { class: 'stack' }, main, ate), h('div', { class: 'stack' }, week, settings(J))));
  },
  paste(json, J) {
    const src = Array.isArray(json?.food) ? json.food : json?.food && typeof json.food === 'object' ? [json.food] : typeof json?.food === 'string' ? [json.food] : [];
    const get = (x, ...ks) => { for (const k of ks) if (x[k] != null && x[k] !== '') return x[k]; };
    const items = src.slice(0, 40).map(x => {
      if (typeof x === 'string') x = { t: x }; if (!x || typeof x !== 'object') return null;
      const t = get(x, 't', 'name', 'food', 'item', 'title'), o = { t: ['string', 'number'].includes(typeof t) ? String(t).replace(/\s+/g, ' ').trim().slice(0, 80) : '', meal: mealOf(x.meal), cal: num(get(x, 'cal', 'calories', 'kcal'), 'cal'), p: num(get(x, 'p', 'protein'), 'p'), c: num(get(x, 'c', 'carbs', 'carbohydrates'), 'c'), f: num(get(x, 'f', 'fat'), 'f') };
      if (!o.t && has(o)) o.t = 'Food'; return o.t ? o : null;
    }).filter(Boolean);
    if (!items.length) throw new Error('There was no food in that code. Ask Claude to send the code box again.');
    if (!items.some(has)) throw new Error('That code has food names but no numbers I can read. Ask Claude to send the code box again with plain numbers.');
    const list = all(J), wait = list.find(e => e.id === pasteFor && e.wait && e.ph) || waiting(J)[0]; pasteFor = '';
    const fresh = x => ({ id: uid(), at: Date.now(), d: wait ? wait.d : J.today(), ...core(x), meal: wait ? wait.meal : x.meal || mealNow() });
    if (wait) { const i = list.indexOf(wait), [a, ...rest] = items; list.splice(i, 1, { ...wait, ...core(a), t: wait.t && wait.t !== 'Photo' && items.length === 1 ? wait.t : a.t, wait: false }, ...rest.map(fresh)); save(J, list); }
    else save(J, [...list, ...items.map(fresh)]);
    const n = items.length; view = viewOn = J.today(); if (wait) view = wait.d;
    return wait ? `Added ${n === 1 ? 'the numbers' : n + ' foods'} to your ${wait.meal === 'Snacks' ? 'snack' : wait.meal.toLowerCase()} photo` : `Added ${n} food${n === 1 ? '' : 's'}`;
  },
  facts(J) {
    const l = all(J).filter(e => e.d === J.today()); return l.length ? ['Eaten today: ' + MEALS.map(k => [k, l.filter(e => e.meal === k).map(e => e.t === 'Photo' ? 'a meal I took a photo of' : e.t).slice(0, 8)]).filter(x => x[1].length).map(([k, n]) => `${k}: ${n.join(', ')}`).join('. ')] : [];
  },
  week(d, J) {
    const l = all(J).filter(e => e.d === d), m = conf(J).mode; if (!l.length) return []; const t = sum(l);
    return [m === 'photos' || !l.some(has) ? `Food: ${l.length} logged` : `Food: ${soFar(t, m, l.length, true).replace(/^About/, 'about')}`];
  },
  info: {
    'Food': 'A simple log of what you eat. Add a photo or search for a food, then tap Open to see the whole day.',
    'My day': 'Everything you logged for one day, added up. Use the arrows to change the day. All numbers are estimates.',
    'What I ate': 'Your food by meal. Tap a food to change it, or Options to copy a meal or save it to use again.',
    'Food, last 7 days': 'A look back at the week. Tap a day to open it.',
    'Food settings': 'Choose which numbers you see. Targets are optional, and you pick them yourself.'
  }
};
function settings(J) {
  const { h } = J, c = conf(J), m = c.mode, keys = keysFor(m), note = h('p', { role: 'status', style: 'font-weight:600' });
  const pick = [['all', 'Show all numbers'], ['protein', 'Protein only, hide calories'], ['photos', 'Just photos, no numbers']];
  const dr = drafts || Object.fromEntries(NUMS.map(([k]) => [k, c.target[k] ? String(c.target[k]) : ''])), inps = {};
  const go = ev => {
    ev.preventDefault(); const t = { ...c.target };
    for (const [k, n] of keys) { const s = inps[k].value.trim(), v = num(s, k); if (s && v == null) { note.textContent = `Check ${n.toLowerCase()}. It should be a number up to ${show(MAX[k])}.`; return inps[k].focus(); } if (v) t[k] = Math.round(v); else delete t[k]; }
    // The three grams together also make a calorie number, so the same check covers them.
    if ((t.cal && t.cal < 1500 && m === 'all') || (m === 'all' && t.p && t.c && t.f && t.p * 4 + t.c * 4 + t.f * 9 < 1500)) { note.textContent = LOW; return; }
    drafts = null; J.set('foodSet', { ...conf(J), target: t }); J.redraw(); J.toast('Saved');
  };
  return h('section', { class: 'card' }, h('h2', {}, 'Food settings'),
    h('div', { role: 'radiogroup', 'aria-label': 'What to show' }, pick.map(([v, t]) => h('label', { class: 'fd-radio' }, h('input', { type: 'radio', name: 'fd-mode', value: v, checked: v === m, onchange: () => { J.set('foodSet', { ...conf(J), mode: v }); J.redraw(); } }), t))),
    keys.length > 0 && h('form', { class: 'stack', onsubmit: go }, h('h3', {}, 'Daily targets, if you want them'), h('p', { class: 'muted small' }, 'Only if a number helps you. Leave them empty to have none.'),
      h('div', { class: keys.length > 1 ? 'fd-num' : 'stack' }, keys.map(([k, n]) => h('label', { class: 'f' }, k === 'cal' ? n : n + ', grams', inps[k] = h('input', { class: 'inp', inputmode: 'numeric', autocomplete: 'off', value: dr[k], oninput: () => { drafts = { ...dr, ...drafts, [k]: inps[k].value }; } })))), note, h('button', { class: 'btn full' }, 'Save targets')),
    h('p', { class: 'muted small' }, 'Photos stay on this device. They are not part of a backup.'));
}
