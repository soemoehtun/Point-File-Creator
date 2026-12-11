// Rebuild the legend from the current column only, preserving edits only when
// the same dataset and column are still selected.
export const reconcileLegend = (categories, previous, getDefault) => Object.fromEntries(
  categories.map((category, index) => [category,
    Object.hasOwn(previous, category) ? previous[category] : getDefault(category, index)])
);

export const numericCategoryDefault = (category, fallback) => {
  const number = parseFloat(category);
  return String(Number.isFinite(number) && number > 0 ? number : fallback);
};
