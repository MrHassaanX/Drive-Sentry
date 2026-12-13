/** Distribution profiles that use the attributed ForceGT publisher catalogue. */
export function usesFuelCatalogue(profile: unknown) {
  return profile === 'academic-testing' || profile === 'beta' || profile === 'stable';
}
