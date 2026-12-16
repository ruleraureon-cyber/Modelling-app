/**
 * Scroll -> cue position. Pure maths so it can be unit-tested; the DOM side
 * (ScrollCues) measures section tops and feeds them in.
 *
 * Section i's cue is fully reached when the section's top reaches the "focus
 * line" (a fraction of the viewport height from the top). Between two section
 * tops the position is fractional.
 */
export function cuePositionFromScroll(
  scrollY: number,
  viewportHeight: number,
  sectionTops: readonly number[],
  focusLine = 0.35,
): number {
  if (sectionTops.length <= 1) return 0;
  // Scroll offset at which each cue is reached; the first cue is reached at the top of the page.
  const at = sectionTops.map((top, i) => (i === 0 ? 0 : Math.max(0, top - viewportHeight * focusLine)));
  if (scrollY <= 0) return 0;
  for (let i = 0; i < at.length - 1; i++) {
    const a = at[i];
    const b = at[i + 1];
    if (scrollY < b) return i + (b > a ? (scrollY - a) / (b - a) : 1);
  }
  return at.length - 1;
}
