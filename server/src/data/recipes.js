// Original, deliberately small catalogue. Quantities are for the stated base servings.
// Aliases are explicit: coconut milk, dry chickpeas, and cooked rice are not substitutes.
export const ingredients = {
  tomato: { name: 'Tomatoes', unit: 'grams', aliases: ['tomato', 'tomatoes', 'vine tomatoes', 'vine ripened tomatoes', 'cherry tomatoes'], category: 'Fruits & Vegetable' },
  spinach: { name: 'Spinach', unit: 'grams', aliases: ['spinach', 'baby spinach', 'fresh spinach'], category: 'Fruits & Vegetable' },
  egg: { name: 'Eggs', unit: 'Pieces', aliases: ['egg', 'eggs', 'free range eggs', 'farm eggs'], category: 'Dairy & Eggs' },
  oil: { name: 'Cooking oil', unit: 'ml', aliases: ['cooking oil', 'olive oil', 'extra virgin olive oil', 'vegetable oil', 'sunflower oil'], category: 'Pantry Items' },
  salt: { name: 'Salt', unit: 'grams', aliases: ['salt', 'table salt', 'sea salt'], category: 'Pantry Items' },
  pasta: { name: 'Dry pasta', unit: 'grams', aliases: ['pasta', 'dry pasta', 'penne', 'spaghetti'], category: 'Pantry Items' },
  garlic: { name: 'Garlic', unit: 'grams', aliases: ['garlic', 'peeled garlic', 'fresh garlic'], category: 'Fruits & Vegetable' },
  rice: { name: 'Rice', unit: 'grams', aliases: ['rice', 'basmati rice', 'long grain rice', 'royal basmati rice'], category: 'Pantry Items' },
  onion: { name: 'Onions', unit: 'grams', aliases: ['onion', 'onions', 'red onion', 'red onions', 'white onion', 'white onions'], category: 'Fruits & Vegetable' },
  chickpea: { name: 'Cooked chickpeas', unit: 'grams', aliases: ['cooked chickpeas', 'canned chickpeas', 'boiled chickpeas'], category: 'Pantry Items' },
  potato: { name: 'Potatoes', unit: 'grams', aliases: ['potato', 'potatoes', 'baby potatoes'], category: 'Fruits & Vegetable' },
  oats: { name: 'Rolled oats', unit: 'grams', aliases: ['oats', 'rolled oats', 'porridge oats'], category: 'Pantry Items' },
  milk: { name: 'Milk', unit: 'ml', aliases: ['milk', 'whole milk', 'organic whole milk', 'full cream milk', 'skimmed milk'], category: 'Dairy & Eggs' },
  banana: { name: 'Bananas', unit: 'Pieces', aliases: ['banana', 'bananas'], category: 'Fruits & Vegetable' },
  paneer: { name: 'Paneer', unit: 'grams', aliases: ['paneer', 'fresh paneer'], category: 'Dairy & Eggs' },
  cucumber: { name: 'Cucumber', unit: 'grams', aliases: ['cucumber', 'cucumbers', 'english cucumber'], category: 'Fruits & Vegetable' },
  yogurt: { name: 'Plain yogurt', unit: 'grams', aliases: ['yogurt', 'plain yogurt', 'greek yogurt', 'curd', 'plain curd'], category: 'Dairy & Eggs' },
};

export const recipes = [
  {
    id: 'garden-egg-skillet', name: 'Garden egg skillet', subtitle: 'Soft greens, bright tomatoes, one happy pan.', minutes: 15, servings: 2, kind: 'skillet', tag: 'With eggs',
    ingredients: [{ id: 'egg', quantity: 4 }, { id: 'tomato', quantity: 200 }, { id: 'spinach', quantity: 100 }, { id: 'oil', quantity: 10 }, { id: 'salt', quantity: 2 }],
    steps: ['Wash the tomatoes and spinach. Chop the tomatoes and beat the eggs with the salt.', 'Warm the oil in a skillet over medium heat. Add the tomatoes and cook until softened, about 4 minutes.', 'Stir in the spinach until wilted. Add the eggs and stir gently until set throughout. Serve warm.'],
  },
  {
    id: 'tomato-spinach-pasta', name: 'Tomato & spinach pasta', subtitle: 'A weeknight favourite with a greener twist.', minutes: 25, servings: 2, kind: 'pasta', tag: 'Vegetarian',
    ingredients: [{ id: 'pasta', quantity: 180 }, { id: 'tomato', quantity: 300 }, { id: 'spinach', quantity: 100 }, { id: 'garlic', quantity: 10 }, { id: 'oil', quantity: 15 }, { id: 'salt', quantity: 3 }],
    steps: ['Boil the pasta in water according to its packet instructions. Reserve a little cooking water before draining.', 'Chop the tomatoes and garlic. Warm the oil in a pan, add the garlic, then the tomatoes and salt. Simmer until saucy.', 'Add the washed spinach and let it wilt. Toss in the pasta, loosening with the reserved water as needed.'],
  },
  {
    id: 'everyday-rice-bowl', name: 'Everyday rice bowl', subtitle: 'Simple pantry staples, a colourful finish.', minutes: 30, servings: 2, kind: 'bowl', tag: 'Vegetarian',
    ingredients: [{ id: 'rice', quantity: 150 }, { id: 'tomato', quantity: 200 }, { id: 'onion', quantity: 100 }, { id: 'spinach', quantity: 100 }, { id: 'oil', quantity: 15 }, { id: 'salt', quantity: 3 }],
    steps: ['Rinse the rice and cook it in water according to its packet instructions.', 'Slice the onion and chop the tomatoes. Warm the oil and soften the onion, then add the tomatoes and salt.', 'Stir in washed spinach until wilted. Fold in the hot cooked rice and serve.'],
  },
  {
    id: 'chickpea-tomato-pan', name: 'Chickpea tomato pan', subtitle: 'Hearty, cosy, and ready in twenty.', minutes: 20, servings: 2, kind: 'chickpea', tag: 'Vegetarian',
    ingredients: [{ id: 'chickpea', quantity: 300 }, { id: 'tomato', quantity: 250 }, { id: 'onion', quantity: 100 }, { id: 'garlic', quantity: 10 }, { id: 'oil', quantity: 15 }, { id: 'salt', quantity: 3 }],
    steps: ['Use already cooked or canned chickpeas; drain and rinse them. Chop the onion, garlic, and tomatoes.', 'Warm the oil in a pan. Soften the onion, then add garlic and tomatoes with the salt.', 'Add the chickpeas and simmer until everything is hot and the tomatoes have softened. Mash a few chickpeas to thicken the sauce.'],
  },
  {
    id: 'spinach-potato-saute', name: 'Spinach potato sauté', subtitle: 'Crisp edges and a generous handful of greens.', minutes: 30, servings: 2, kind: 'bowl', tag: 'Vegetarian',
    ingredients: [{ id: 'potato', quantity: 400 }, { id: 'spinach', quantity: 150 }, { id: 'onion', quantity: 100 }, { id: 'oil', quantity: 20 }, { id: 'salt', quantity: 3 }],
    steps: ['Wash the vegetables. Cut potatoes into small cubes and simmer in water until tender, then drain.', 'Warm the oil in a wide pan and soften the sliced onion. Add potatoes and cook until lightly golden.', 'Fold in the spinach and salt. Cook until wilted and serve hot.'],
  },
  {
    id: 'banana-oat-porridge', name: 'Banana oat porridge', subtitle: 'Your slow morning, in just ten minutes.', minutes: 10, servings: 2, kind: 'oats', tag: 'Vegetarian',
    ingredients: [{ id: 'oats', quantity: 100 }, { id: 'milk', quantity: 400 }, { id: 'banana', quantity: 2 }],
    steps: ['Add rolled oats and milk to a small saucepan. Bring to a gentle simmer, stirring often.', 'Cook until creamy and the oats are tender, following packet guidance if a longer time is needed.', 'Slice the bananas. Stir half into the porridge and use the remaining slices to top each bowl.'],
  },
  {
    id: 'quick-paneer-bhurji', name: 'Quick paneer bhurji', subtitle: 'A comforting crumble for a busy evening.', minutes: 20, servings: 2, kind: 'paneer', tag: 'Vegetarian',
    ingredients: [{ id: 'paneer', quantity: 200 }, { id: 'tomato', quantity: 200 }, { id: 'onion', quantity: 100 }, { id: 'oil', quantity: 15 }, { id: 'salt', quantity: 3 }],
    steps: ['Crumble the paneer. Finely chop the onion and tomatoes.', 'Warm the oil in a pan and soften the onion. Add the tomatoes and salt and cook until softened.', 'Stir in the paneer and cook gently until heated through. Serve warm.'],
  },
  {
    id: 'cucumber-yogurt-bowl', name: 'Cucumber yogurt bowl', subtitle: 'Cool, crunchy, and refreshingly uncomplicated.', minutes: 10, servings: 2, kind: 'salad', tag: 'Vegetarian',
    ingredients: [{ id: 'cucumber', quantity: 250 }, { id: 'yogurt', quantity: 250 }, { id: 'tomato', quantity: 150 }, { id: 'salt', quantity: 2 }],
    steps: ['Wash and finely dice the cucumber and tomatoes.', 'Stir the yogurt until smooth and season with the salt.', 'Fold in the vegetables and divide between bowls. Serve straight away.'],
  },
  {
    id: 'tomato-onion-omelette', name: 'Tomato onion omelette', subtitle: 'A bright, satisfying start to the day.', minutes: 15, servings: 2, kind: 'skillet', tag: 'With eggs',
    ingredients: [{ id: 'egg', quantity: 4 }, { id: 'tomato', quantity: 100 }, { id: 'onion', quantity: 60 }, { id: 'oil', quantity: 10 }, { id: 'salt', quantity: 2 }],
    steps: ['Finely dice the onion and tomatoes. Beat the eggs with salt.', 'Warm the oil in a nonstick pan. Soften the onion and tomatoes.', 'Pour in the eggs, lower the heat, and cook until set throughout. Fold and serve.'],
  },
  {
    id: 'garlicky-greens-pasta', name: 'Garlicky greens pasta', subtitle: 'Five simple ingredients, one generous bowl.', minutes: 20, servings: 2, kind: 'pasta', tag: 'Vegetarian',
    ingredients: [{ id: 'pasta', quantity: 180 }, { id: 'spinach', quantity: 150 }, { id: 'garlic', quantity: 15 }, { id: 'oil', quantity: 20 }, { id: 'salt', quantity: 3 }],
    steps: ['Cook the pasta in water according to the packet instructions. Reserve some cooking water.', 'Slice the garlic and gently warm it in the oil. Add washed spinach and salt, cooking until wilted.', 'Toss with the drained pasta and enough reserved water to lightly coat.'],
  },
  {
    id: 'savoury-tomato-oats', name: 'Savoury tomato oats', subtitle: 'A cosy breakfast with a savoury side.', minutes: 15, servings: 2, kind: 'oats', tag: 'Vegetarian',
    ingredients: [{ id: 'oats', quantity: 100 }, { id: 'tomato', quantity: 150 }, { id: 'onion', quantity: 60 }, { id: 'oil', quantity: 10 }, { id: 'salt', quantity: 2 }],
    steps: ['Chop the onion and tomatoes. Warm the oil in a saucepan and soften the onion.', 'Add tomatoes and salt. Stir until softened, then add the oats.', 'Add water gradually and simmer, stirring, until the oats are tender. Follow packet guidance for cooking time.'],
  },
  {
    id: 'paneer-spinach-pan', name: 'Paneer spinach pan', subtitle: 'Golden paneer and greens for an easy dinner.', minutes: 20, servings: 2, kind: 'paneer', tag: 'Vegetarian',
    ingredients: [{ id: 'paneer', quantity: 250 }, { id: 'spinach', quantity: 200 }, { id: 'garlic', quantity: 10 }, { id: 'oil', quantity: 15 }, { id: 'salt', quantity: 3 }],
    steps: ['Cube the paneer and wash the spinach. Finely chop the garlic.', 'Warm the oil and lightly brown the paneer. Add garlic and cook briefly.', 'Fold in spinach and salt. Cover briefly until wilted and everything is hot.'],
  },
  {
    id: 'warm-potato-yogurt-bowl', name: 'Warm potato yogurt bowl', subtitle: 'Creamy, fresh, and full of simple comfort.', minutes: 25, servings: 2, kind: 'salad', tag: 'Vegetarian',
    ingredients: [{ id: 'potato', quantity: 400 }, { id: 'yogurt', quantity: 150 }, { id: 'cucumber', quantity: 150 }, { id: 'salt', quantity: 2 }],
    steps: ['Wash and cube the potatoes. Simmer in water until tender, then drain and let cool slightly.', 'Dice the washed cucumber and stir it into the yogurt with salt.', 'Divide the warm potatoes between bowls and spoon over the cucumber yogurt.'],
  },
  {
    id: 'chickpea-cucumber-salad', name: 'Chickpea cucumber salad', subtitle: 'Crunchy vegetables meet a hearty pantry staple.', minutes: 10, servings: 2, kind: 'chickpea', tag: 'Vegetarian',
    ingredients: [{ id: 'chickpea', quantity: 300 }, { id: 'cucumber', quantity: 200 }, { id: 'tomato', quantity: 150 }, { id: 'oil', quantity: 10 }, { id: 'salt', quantity: 2 }],
    steps: ['Use already cooked or canned chickpeas. Drain and rinse them.', 'Wash and dice the cucumber and tomatoes.', 'Toss the vegetables and chickpeas with oil and salt. Divide between bowls and serve.'],
  },
];
