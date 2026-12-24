/**
 * Badges as used in docs/SOURCE.md => README.md
 */
import type { BadgeEntry } from "lib-easy";
import { getCoveragePercent, getInstallSize, getPkgJson } from "lib-easy/helpers";

export default {
  npm: {
    resolve: async () => `v${String((await getPkgJson()).version)}`,
    label: "npm",
    colour: (value: string): string => {
      return /-|^v0/.test(value) ? "#d56930" : "#0f81c1";
    },
  },
  types: {
    resolve: () => "typescript",
    label: "types",
    colour: "#0f81c1",
  },
  dependencies: {
    resolve: async () => String(Object.keys((await getPkgJson()).dependencies ?? {}).length),
    label: "dependencies",
  },
  size: {
    resolve: getInstallSize,
    label: "size",
  },
  licence: {
    resolve: async () => String((await getPkgJson()).license),
    label: "",
    alt: "licence",
  },
  coverage: {
    resolve: async () => `${await getCoveragePercent()}%`,
    label: "coverage",
    colour: (value: string): string => {
      const coverage = Number.parseInt(value, 10);
      if (coverage < 70) {
        return "#d56930";
      }
      if (coverage < 75) {
        return "#ada134";
      }
      if (coverage < 80) {
        return "#85ad34";
      }
      if (coverage < 90) {
        return "#5d9a0a";
      }
      return "#3faa01";
    },
  },
} satisfies Record<string, BadgeEntry>;
