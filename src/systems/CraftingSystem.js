import { CRAFTING_RECIPES } from '../config/constants.js';

export class CraftingSystem {
  constructor(inventory, player) {
    this.inventory = inventory;
    this.player = player;
  }

  getRecipes() {
    return CRAFTING_RECIPES.map((r) => ({
      ...r,
      canCraft: this.canCraft(r.id)
    }));
  }

  canCraft(recipeId) {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (recipe.special === 'reinforce_bat' && this.player.batReinforced) return false;
    return recipe.ingredients.every((ing) => this.inventory.has(ing.id, ing.qty));
  }

  craft(recipeId) {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { ok: false, msg: 'Unknown recipe.' };
    if (recipe.special === 'reinforce_bat' && this.player.batReinforced) {
      return { ok: false, msg: 'Wooden Bat is already reinforced.' };
    }
    if (!this.canCraft(recipeId)) {
      return { ok: false, msg: 'Missing required materials.' };
    }

    for (const ing of recipe.ingredients) {
      this.inventory.remove(ing.id, ing.qty);
    }

    if (recipe.special === 'reinforce_bat') {
      this.player.reinforceBat();
      return { ok: true, msg: 'Wooden Bat reinforced with scrap metal!' };
    }

    const res = this.inventory.add(recipe.result.id, recipe.result.qty);
    if (res.leftover > 0) {
      return { ok: true, msg: `Crafted ${recipe.name} (${res.leftover} could not fit).` };
    }
    return { ok: true, msg: `Crafted ${recipe.name}.` };
  }
}
