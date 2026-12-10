/** Fitness functions границ модулей. Запуск: depcruise src [tests] (входит в npm run check). */
module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    { name: "not-to-unresolvable", severity: "error", from: {}, to: { couldNotResolve: true } },
    {
      name: "shared-not-to-modules-or-app",
      comment:
        "shared/ не импортирует ни бизнес-модули, ни app/: зависимости только в сторону shared.",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/(modules|app)/" },
    },
    {
      name: "modules-not-to-app",
      comment: "Модули не знают об интерфейсе (app/): UI зависит от модулей, а не наоборот.",
      severity: "error",
      from: { path: "^src/modules/" },
      to: { path: "^src/app/" },
    },
    {
      name: "module-only-public-interface",
      comment: "Чужой модуль — только через его index.ts.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/" },
      to: {
        path: "^src/modules/[^/]+/.+",
        pathNot: ["^src/modules/$1/", "^src/modules/[^/]+/index\\.ts$"],
      },
    },
    {
      name: "outside-only-public-interface",
      comment: "app/ и tests/ видят модули только через index.ts.",
      severity: "error",
      from: { pathNot: "^src/modules/" },
      to: { path: "^src/modules/[^/]+/.+", pathNot: "^src/modules/[^/]+/index\\.ts$" },
    },
    {
      name: "core-no-io",
      comment:
        "Чистое ядро не импортирует node-модули и npm-пакеты; исключение — zod (чистая валидация).",
      severity: "error",
      from: { path: "/core/" },
      to: {
        dependencyTypes: ["core", "npm", "npm-dev", "npm-optional", "npm-peer", "npm-no-pkg"],
        pathNot: "node_modules/zod/",
      },
    },
    {
      name: "core-only-core-or-shared",
      comment: "Ядро импортирует только ядро своего модуля и shared/.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/core/" },
      to: { path: "^src/", pathNot: ["^src/shared/", "^src/modules/$1/core/"] },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "^\\.next/" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { extensions: [".ts", ".tsx", ".js"] },
  },
};
