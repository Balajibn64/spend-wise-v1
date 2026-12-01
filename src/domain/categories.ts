import type { Category } from './model';

/** Starter categories approved by the user (decision 19). All can be edited in Settings. */
export const STARTER_CATEGORIES: Category[] = [
  { id: 'food', name: 'Food' },
  { id: 'food-snacks', name: 'Snacks', parentId: 'food' },
  { id: 'food-groceries', name: 'Groceries', parentId: 'food' },
  { id: 'food-tea', name: 'Tea', parentId: 'food' },
  { id: 'food-eating-out', name: 'Eating out', parentId: 'food' },
  { id: 'food-beverages', name: 'Beverages', parentId: 'food' },
  { id: 'food-lunch', name: 'Lunch', parentId: 'food' },
  { id: 'food-dinner', name: 'Dinner', parentId: 'food' },
  { id: 'food-healthy', name: 'Healthy food', parentId: 'food' },
  { id: 'transport', name: 'Transport' },
  { id: 'transport-petrol', name: 'Petrol', parentId: 'transport' },
  { id: 'transport-auto-bus', name: 'Auto and bus', parentId: 'transport' },
  { id: 'transport-taxi', name: 'Taxi', parentId: 'transport' },
  { id: 'transport-car', name: 'Car', parentId: 'transport' },
  { id: 'bills', name: 'Bills' },
  { id: 'bills-mobile', name: 'Mobile', parentId: 'bills' },
  { id: 'bills-recharges', name: 'Recharges', parentId: 'bills' },
  { id: 'bills-electricity', name: 'Electricity', parentId: 'bills' },
  { id: 'bills-subscriptions', name: 'Subscriptions', parentId: 'bills' },
  { id: 'rent', name: 'Rent' },
  { id: 'emi', name: 'EMI' },
  { id: 'sangam', name: 'Sangam' },
  { id: 'seettu', name: 'Seettu' },
  { id: 'health', name: 'Health' },
  { id: 'health-hospital', name: 'Hospital', parentId: 'health' },
  { id: 'health-medicine', name: 'Medicine', parentId: 'health' },
  { id: 'health-doctor', name: 'Doctor', parentId: 'health' },
  { id: 'apparel', name: 'Apparel' },
  { id: 'apparel-clothing', name: 'Clothing', parentId: 'apparel' },
  { id: 'apparel-shoes', name: 'Shoes', parentId: 'apparel' },
  { id: 'apparel-laundry', name: 'Laundry', parentId: 'apparel' },
  { id: 'household', name: 'Household' },
  { id: 'household-kitchen', name: 'Kitchen', parentId: 'household' },
  { id: 'household-furniture', name: 'Furniture', parentId: 'household' },
  { id: 'household-repairs', name: 'Repairs', parentId: 'household' },
  { id: 'personal-care', name: 'Personal care' },
  { id: 'personal-care-products', name: 'Products', parentId: 'personal-care' },
  { id: 'personal-care-haircut', name: 'Haircut', parentId: 'personal-care' },
  { id: 'entertainment', name: 'Entertainment' },
  { id: 'entertainment-movie', name: 'Movie', parentId: 'entertainment' },
  { id: 'entertainment-activities', name: 'Activities', parentId: 'entertainment' },
  { id: 'festival', name: 'Festival' },
  { id: 'gift', name: 'Gift' },
  { id: 'trip', name: 'Trip' },
  { id: 'shopping', name: 'Shopping' },
  { id: 'other', name: 'Other' },
];

/** Bumped when the starter list grows. People who already have their own list get the new ones once, without losing or duplicating anything. */
export const CATEGORIES_VERSION = 4;

/** "Food › Tea" for a subcategory, just "Food" for a main category. */
export function categoryPath(category: Category, all: Category[]): string {
  const parent = category.parentId ? all.find((c) => c.id === category.parentId) : undefined;
  return parent ? `${parent.name} › ${category.name}` : category.name;
}

/** Look a category up by its path, falling back to the main category if the sub is missing. */
export function findCategoryByPath(path: string, all: Category[]): Category | undefined {
  const [main, sub] = path.split('›').map((s) => s.trim());
  const mainCat = all.find((c) => !c.parentId && c.name.toLowerCase() === main?.toLowerCase() && !c.archived);
  if (!mainCat) return undefined;
  if (!sub) return mainCat;
  return (
    all.find((c) => c.parentId === mainCat.id && c.name.toLowerCase() === sub.toLowerCase() && !c.archived) ?? mainCat
  );
}
