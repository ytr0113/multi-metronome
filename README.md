# Multi Metronome

スマホで片手でも快適に操作できる、モダンな高精度 Web Audio API メトロノームアプリです。

## 主な機能（v0.1）

- **高精度クリック再生**: Web Audio API のルックアヘッド・スケジューラにより、UI 描画の影響を受けずに安定したテンポで発音
- **直感的なテンポ調整**: BPM 30〜260 のスライダー、`-5 / -1 / +1 / +5` ボタン（長押し連続増減対応）、タップテンポ
- **拍子・アクセント・音符分割**: `2/4`, `3/4`, `4/4`, `5/4`, `6/8`, `7/8` と 4分/8分/3連符/16分に対応。各拍パッドをタップして **強拍 / 通常 / 無音** を切替可能
- **3種類の合成音色**: 外部音声ファイル不要の `Click` / `Wood` / `Beep`
- **モバイル最適化**: PWA マニフェスト、画面スリープ防止（Screen Wake Lock API）、設定の自動保存（`localStorage`）

## 技術構成

- **React 19** + **TypeScript** + **Vite 8**
- **Web Audio API**（カスタム Lookahead スケジューラ）
- **Vanilla CSS**（CSS Variables ベースのモバイルファースト設計）
- **Vitest** / **Oxlint**

## 開発コマンド

```bash
npm install
npm run dev       # 開発サーバー起動
npm test          # ユニットテスト実行
npm run lint      # Oxlint チェック
npm run build     # 型チェック & 本番ビルド
```
