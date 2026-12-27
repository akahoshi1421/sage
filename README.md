# sage (セージ)

AI 時代に新しいライブラリを効率的に学ぶためのフレームワークです。任意の技術・ライブラリについて、type-challenges 風の問題を AI エージェントが生成し、ローカルの CLI または Web UI で解いて採点できます。

設計ドキュメントは [`docs/README.md`](docs/README.md) を参照してください。

## 使い方 (利用者向け)

```bash
mkdir learn-vue && cd learn-vue
npx @akahoshi1421/sage@latest create   # エージェント (Claude Code / Codex) と言語を選ぶ
```

展開後、そのディレクトリで Claude Code (または Codex) を起動し、`/sage-create vue.js` (Codex は `$sage-create vue.js`) で問題集を生成します。`questions/**/answer.*` に回答を書いて `/sage-mark <番号>` で採点するか、`npm run start` で Web 版 (http://localhost:3000) を使います。

| コマンド                        | 内容                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `npx @akahoshi1421/sage create` | 対話形式で学習環境を展開する (`sage.config.json`、`questions/`、SKILLS、`package.json` の `start`) |
| `npm run start` (`sage start`)  | Web 版を起動する。`--port <番号>`、`--no-open` (ブラウザを開かない)                                |
| `npx sage solved <番号>`        | 問題を正解済みとして記録する (`/sage-mark` が正解時に実行する)                                     |
| `npx sage test <番号>`          | 問題のテスト (`test.json`) を実行する (`/sage-mark` が採点時に実行する。自分で実行してもよい)      |

## 必要なもの

- Node.js 24 以上 (`.node-version`)
- npm

## セットアップ

```bash
npm ci
```

`npm ci` の後処理 (`prepare`) で lefthook の git hook と Chakra UI の型生成が行われます。

開発・ビルド・テスト・lint・整形は [Vite+](https://viteplus.dev/) (`vp`) にまとめてあり、設定は `vite.config.ts` に書きます (`lint` / `fmt` / `test` / `pack`)。`vp` は `node_modules` に入るので、グローバルに入れなくても下記の npm スクリプトで使えます。

## 開発用スクリプト

| コマンド                                  | 内容                                                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run dev`                             | Web 版 (TanStack Start) の開発サーバーを http://localhost:3000 で起動                                    |
| `npm run build`                           | Web 版 (`vp build`) と CLI (`vp pack`) のビルド                                                          |
| `npm run storybook`                       | デザインシステム (Storybook) を http://localhost:6006 で起動                                             |
| `npm run build-storybook`                 | Storybook の静的ビルド                                                                                   |
| `npm run check`                           | 整形の確認と lint をまとめて実行 (`vp check`)                                                            |
| `npm run lint` / `npm run lint:fix`       | lint (`vp lint`、oxlint)                                                                                 |
| `npm run format` / `npm run format:check` | 整形 (`vp fmt`、oxfmt)                                                                                   |
| `npm run typecheck`                       | `tsc --noEmit`                                                                                           |
| `npm test` / `npm run test:watch`         | テスト (`vp test`、Vitest)                                                                               |
| `npm run test:mutation`                   | ミューテーションテスト (下記)                                                                            |
| `npm run generate:tokens`                 | デジタル庁デザイントークンから `src/theme/dads-tokens.ts` を再生成                                       |
| `npm run generate:icons`                  | `docs/designsystem-assets/icon/svg` (git 管理外) から `src/components/ui/icons/dads-icons.ts` を再生成   |
| `scripts/e2e-create.sh`                   | 公開パッケージとしての導入フロー (`create` → `npm install` → `npm run start`) を通しで確認 (要 `expect`) |

commit 時には lefthook (`lefthook.yml`) が、ステージしたファイルの整形と lint、`tsc --noEmit` を実行します。CI (GitHub Actions) では check (整形の確認と lint) / typecheck / test / build / Storybook build を実行し、PR では変更したコードのミューテーションテストも実行します。

### ミューテーションテスト

[mutator](https://github.com/mizchi/mutator) で、コードをわざと壊した変異体 (条件の反転、文の削除など) をテストが検出できるかを確かめます。検出できなかった変異体は、テストがその振る舞いを確かめていないことを示します。

```bash
npm run test:mutation -- --since origin/main   # main との差分だけ (普段はこちら)
npm run test:mutation                          # 全体 (変異体が約 4,000 個あり、20 分ほどかかる)
```

- 設定は `mutator.config.json` です。生成物・ストーリー・テーマの定義は対象から外しています。
- 結果は `.mutator/` (git 管理外) に保存され、次回は変更のない部分の結果を再利用します。
- CI は PR の差分に対して実行し、結果を表示するだけです (スコアでは失敗させません)。
- テストでは区別できない変異体 (等価な変異) は `npx mutator accept <key> --reason <理由>` で `mutator.accepted.json` に記録します。

## コード規約

- `.tsx` (コンポーネント・ルート) にはレンダリングだけを書き、ロジックは同じ機能ディレクトリの `hooks/` (カスタムフック、1 フック 1 ファイル) と `utils/` (純粋関数、1 関数 1 ファイル) に分けます
- アプリ本体は `src/components/ui` の部品だけを使い、`@chakra-ui/react` を直接 import しません
- テストは目的駆動 (「ユーザがこの操作をした結果こうなる」) で書きます。`*.test.tsx` は jsdom、`*.test.ts` は Node で実行されます
- コミットは 1 小タスクごと、英語で `add:` / `fix:` などのプレフィックスを付けます

## ディレクトリ構成

```
src/
  components/ui/   デザインシステムの部品 (アプリ本体はここだけを使う)
  theme/           Chakra UI のテーマ (デジタル庁デザインシステム準拠)
  features/        画面・機能ごとのコンポーネントとロジック
  i18n/            Web 版 UI の文言 (ja / en)
  routes/          TanStack Start のルート
  test/            テスト用ヘルパーとフィクスチャ
  cli/             `sage create` / `start` / `solved` / `test` の CLI
  server/          問題の読み書き・進捗 DB・採点 (サーバー関数)
templates/         `sage create` が展開する静的テンプレート (package.json、.gitignore、sage.editor.js、SKILL.md の ja/en)。`{{key}}` を埋めて書き出す
scripts/           トークン・アイコンの生成スクリプト
docs/              設計ドキュメント
```

## 利用者プロジェクトの構成 (Web 版が読む場所)

`npx @akahoshi1421/sage create` で展開されるプロジェクトは次の構成です。開発中は `npm run dev` が `example/` をこの構成のサンプルとして使います (環境変数 `SAGE_ROOT` で切り替え)。

| パス                                      | 内容                                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `sage.config.json`                        | `{ "agent": "claude" \| "codex", "locale": "ja" \| "en" }`                                                                           |
| `questions/README.md`                     | 学習対象の名前 (先頭の `# 見出し`) と概要 (Markdown)                                                                                 |
| `questions/{難易度}/{番号}-{slug}/`       | 難易度は `warm-up` / `easy` / `medium` / `hard` / `extreme`。番号は全体で一意                                                        |
| 　`QUESTION.md` / `HINT.md` / `ANSWER.md` | 問題文 (先頭の `# 見出し` がタイトル) / ヒント / 答えと解説                                                                          |
| 　`template.{拡張子}`                     | テンプレート。リセット時の戻し先                                                                                                     |
| 　`answer.{拡張子}`                       | 回答ファイル。無ければテンプレートから作られる                                                                                       |
| 　テストコード / `test.json`              | テストで判定できる問題だけ。テストコード (名前と置き場所は対象技術の作法) と、その実行方法 (下記「テストによる採点」)                |
| `.sage/progress.db`                       | 正解済みの記録 (sqlite)                                                                                                              |
| `sage.editor.js`                          | Web エディタ (Monaco) を学習対象に合わせるアダプタ (省略可、下記)                                                                    |
| `playground/`                             | 動かして確かめるための環境 (Rails アプリ、Go モジュールなど)。`/sage-create` が必要に応じて構築し、`/sage-mark` はここで実行してよい |

### エディタのアダプタ (`sage.editor.js`)

Web 版のエディタは Monaco Editor です。sage は言語を知りません。言語サーバー (LSP) があればそれにつないで補完・ホバー・エラー表示・色付けを言語サーバーから得て、無ければ素のエディタで動きます (採点は AI が行うので学習は成立します)。プロジェクトのルートの `sage.editor.js` (ES モジュール) で足りない情報を宣言します。環境 (言語、言語サーバー) を入れるのは利用者側の AI エージェントの仕事で、`sage create` がコメント付きの雛形を書き出し、`/sage-create` が対象の技術に合わせて中身を整えます。

```js
// sage が知らない拡張子 → Monaco の言語 ID (一般的な言語は不要)
export const languages = { mbt: "moonbit" };
// 言語サーバーの起動コマンド (PATH にある既定の候補で足りるなら不要)
export const languageServers = { moonbit: { command: "moon", args: ["lsp"] } };
```

| export            | 役割                                                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `languages`       | 拡張子 (ドット無し) → 言語 ID。sage の表 (`.py` → `python` など約 40 個) より優先。未知の言語 ID は Monaco に登録され、言語サーバーの `languageId` にも使う                   |
| `languageServers` | 言語 ID → `{ command, args, cwd }`。宣言が無い言語は既定の候補 (下記) のうち PATH にあるものを使う。`cwd` (例: `playground`) を書くとそこで起動し、ワークスペースもそこになる |
| `setup` / `open`  | 上級者向け。Monaco を直接設定する (下記)                                                                                                                                      |

#### setup / open (上級者向け)

| export                                        | 呼ばれるとき                                                                                       |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `setup({ monaco, project })`                  | Monaco が読み込まれたときに 1 回。型定義の登録や言語の追加                                         |
| `open({ monaco, editor, project, question })` | 問題を開くたび。エディタ (`IStandaloneCodeEditor`) の設定。`question.language` は Monaco の言語 ID |

`project` はプロジェクト内のファイルを読む API です (プロジェクトの外は読めません)。

- `project.readFiles(dir, suffixes)`: `dir` 以下で名前が `suffixes` のどれかで終わるファイルを `{ 相対パス: 内容 }` で返す
- `project.readFile(path)`: 1 ファイルの内容 (無ければ `null`)

npm パッケージの型定義を読み込む例。回答ファイルは `file:///questions/...` として開かれるので、`file:///node_modules/...` に置けば Node と同じ解決になります。

```js
export async function setup({ monaco, project }) {
  const files = await project.readFiles("node_modules/zod", [".d.ts", ".d.cts", "package.json"]);
  for (const [file, content] of Object.entries(files)) {
    monaco.languages.typescript.typescriptDefaults.addExtraLib(content, `file:///${file}`);
  }
  const ts = monaco.languages.typescript;
  ts.typescriptDefaults.setCompilerOptions({
    ...ts.typescriptDefaults.getCompilerOptions(),
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    target: ts.ScriptTarget.ES2022,
    strict: true,
  });
}
```

アダプタの中で `import` できるのは URL だけです (npm パッケージ名は解決できません)。失敗はブラウザのコンソールに出て、エディタ自体はそのまま使えます。

#### 言語サーバー (LSP) の中継

言語サーバーがある言語では、sage がプロジェクトのルートでそのコマンドを起動し、`/_sage/lsp/{言語 ID}` の WebSocket でエディタと中継します。補完・ホバー・シグネチャ・エラー表示に加えて、セマンティックトークンによる色付けも言語サーバーから得るので、Monaco が文法を持たない言語でも色が付きます。コマンドの用意 (`pip install pyright`、`go install golang.org/x/tools/gopls@latest`、`brew install llvm` など) は利用者側の仕事です。

宣言が無い言語は既定の候補のうち PATH にあるものを使います: python (pyright-langserver, pylsp)、go (gopls)、c / cpp (clangd)、rust (rust-analyzer)、typescript / javascript (typescript-language-server)、java (jdtls)、kotlin、csharp (csharp-ls)、ruby (ruby-lsp, solargraph)、php (intelephense)、swift (sourcekit-lsp)、dart、scala (metals)、shell (bash-language-server)、html / css / json (vscode-*-language-server)、yaml。PATH に無くても `~/go/bin` (または `$GOPATH/bin`)、`~/.cargo/bin`、`~/.local/bin`、macOS の pip user install 先 (`~/Library/Python/*/bin`) は探します。それ以外の場所にあるコマンドや既定に無い言語は `languageServers` に書きます。

```js
export const languageServers = {
  python: { command: "pyright-langserver", args: ["--stdio"] },
  go: { command: "gopls" },
  c: { command: "clangd" },
  rust: { command: "rust-analyzer" },
};
```

- 起動するコマンドはプロジェクトの `sage.editor.js` からだけ決まります (ブラウザからは指定できません)。このファイルはサーバー側 (Node) でも読み込むので、トップレベルにブラウザ専用の処理を書かないでください。
- 接続は言語ごとに 1 本で、問題を切り替えると `didOpen` / `didClose` で開くファイルを変えます。編集内容は保存前でもそのまま言語サーバーに送られます。
- 回答バーに接続状態 (接続中 / 接続済み / 使えません) が出ます。起動に失敗した理由はサーバーのターミナルにも出ます。

### 採点コマンドの契約

Web 版の「回答」ボタンは、プロジェクトのルートで `claude -p "/sage-mark {番号}"` (codex なら `codex exec "$sage-mark {番号}"`) を実行し、出力の最後にある次の形式の行を判定として読み取ります。

- `🟢 正解 (一言)`
- `🟡 惜しい (一言)`
- `🔴 不正解 (一言)`

正解のときは Web 版が `.sage/progress.db` に記録します。

### テストによる採点 (`test.json`)

採点は、エージェントが要件と回答を照らし合わせる方法 (すべての問題) に加えて、テストがある問題ではその合否も使います。`/sage-create` はテストで判定できる問題にテストコードと `test.json` を用意し、`/sage-mark` は `npx sage test {番号}` でそれを実行します。テストが通らなければ正解にならず、通ったうえでテストが確かめていない要件をエージェントが確認します。テストコードの書けない技術や問題 (見た目のデザイン、設定ファイルなど) には `test.json` を置かず、従来どおり要件の読み取りだけで採点します。

```json
{ "command": "npx", "args": ["vitest", "run", "questions/easy/2-reactive-count"] }
```

| 項目      | 内容                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------ |
| `command` | テストを実行するコマンド。シェルは通さないので、複数の手順が要るときはスクリプトを書いてそれを指定する |
| `args`    | 引数 (省略可)                                                                                          |
| `cwd`     | 実行ディレクトリ (プロジェクトのルートからの相対パス、例: `playground`)。省略するとルート              |

`npx sage test {番号}` はテストの出力に続けて最後の行に結果を出し、終了コードでも返します。

| 終了コード | 最後の行                       | 意味                                                                                    |
| ---------- | ------------------------------ | --------------------------------------------------------------------------------------- |
| 0          | `sage test: passed`            | テストが通った                                                                          |
| 1          | `sage test: failed (...)`      | テストが通らなかった (コマンドが 0 以外で終了、または 5 分で終わらず打ち切られた)       |
| 2          | `sage test: unavailable (...)` | `test.json` が無い・書き方が違う・コマンドを起動できない (要件の読み取りだけで採点する) |

実行するコマンドはプロジェクトの `test.json` からだけ決まります (Web 版のブラウザからは指定できません)。

## デザインシステム

見た目は[デジタル庁デザインシステム](https://design.digital.go.jp/dads/)に準拠しています。

### スケール (選択肢)

任意の数値ではなく、次の選択肢から選びます。

| 対象                                | 選択肢                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 余白 (`gap` / `padding` / `margin`) | `none` / `xs` (4px) / `sm` (8px) / `md` (16px) / `lg` (24px) / `xl` (32px)                                          |
| 文字サイズ (`Text` の `size`)       | `xs` (14px 密) / `sm` (16px 密) / `md` (16px 本文) / `lg` (18px) / `xl` (20px)、太さは `weight` (`normal` / `bold`) |
| 見出し (`Heading` の `size`)        | デジタル庁の見出しサイズ `64` 〜 `16`                                                                               |

- 出典: デジタル庁デザインシステムウェブサイト https://design.digital.go.jp/dads/
- アイコンは「イラストレーション・アイコン素材」(デジタル庁) を元に、塗り色を `currentColor` に置き換える加工をしています。

## ライセンス

MIT
