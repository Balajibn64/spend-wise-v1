import { STARTER_CATEGORIES } from '../domain/categories';
import { categoryIcon } from './icons';

describe('category icons', () => {
  it('gives every starter category its own icon, with the plain tag kept for Other', () => {
    const tag = categoryIcon('a name nobody has').type;
    const missing = STARTER_CATEGORIES.filter((c) => c.name !== 'Other' && categoryIcon(c.name).type === tag).map((c) => c.name);
    expect(missing).toEqual([]);
  });
});
