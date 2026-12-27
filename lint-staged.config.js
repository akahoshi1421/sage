// 整形の対象外のファイル (docs/**, routeTree.gen.ts) だけがステージされた場合に
// 「対象ファイルなし」でエラー終了しないよう --no-error-on-unmatched-pattern を付ける
const fmt = "vp fmt --no-error-on-unmatched-pattern";

export default {
  "*.{ts,tsx,js,jsx,mjs,cjs}": [fmt, "vp lint"],
  "*.{json,jsonc,css,md,yml,yaml,html}": [fmt],
  "*.{ts,tsx}": () => "tsc --noEmit",
};
