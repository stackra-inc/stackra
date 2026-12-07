/**
 * Stackra file contract:
 * Purpose: `DESIGN_SOURCE_LOOKUP`, where `nodeDesignSources` finds each design source, as data: the environment
 *          variables that override a source, the skill folders the `stackra-ui` skill is looked for in (walking up from
 *          the working directory, then the home folder), and the files read inside each source. A host changes a
 *          location by setting a variable, never by editing code.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3660 (the stackra-design kit's lookups, kept so its install instructions still work).
 */

/** Where the design sources are found. */
export const DESIGN_SOURCE_LOOKUP = {
  variables: {
    /** A path to `components.json`. */
    contract: "STACKRA_CONTRACT",
    /** The folder of the `stackra-ui` skill (holds `SKILL.md` and `references/components.json`). */
    skill: "STACKRA_UI_SKILL_DIR",
    /** The folder of the installed `@stackra/ui`. */
    ui: "STACKRA_UI_DIR",
    /** The folder of the installed `@stackra/tokens`. */
    tokens: "STACKRA_TOKENS_DIR",
  },
  /** Folders, relative to the working directory or one above it, then to the home folder, that may hold the skill. */
  skillFolders: [".claude/skills/stackra-ui", ".agents/skills/stackra-ui", "skills/stackra-ui"],
  /** Inside the skill folder. */
  skillFile: "SKILL.md",
  contractFile: "references/components.json",
  /** Inside the installed `@stackra/ui`: the default icon registries. */
  webIcons: "src/react/icon/ui-icons.constant.ts",
  nativeIcons: "src/native/icon/ui-icons.constant.ts",
  /** Inside the installed `@stackra/tokens`: the stackra web theme. */
  webTheme: "assets/public/themes/stackra/web.css",
} as const;
